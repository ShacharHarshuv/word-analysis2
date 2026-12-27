import {
  closeSync,
  openSync,
  readSync,
  statSync,
  writeSync,
} from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import type Database from "better-sqlite3";

import { byteLines } from "../corpus/byteLines.js";
import {
  deleteStoredDictionaryHeadword,
  readLookupDefinitionsBatch,
  storeSurfaceDictionaryLookup,
  storeSurfaceDictionaryLookupBatch,
  type StoredDictionaryDefinition,
  type SurfaceDictionaryChoice,
} from "../db/dictionaryDefinitions.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { language, languageCode } from "../language.js";
import { koreanDictionaryEntries } from "./koreanDictionaryEntries.js";
import {
  defaultDictionaryDir,
  dictionaryFileName,
} from "./readDictionaryEntries.js";
import { splitVerbs } from "./splitVerbs.js";

const { indexDirName } = language;
const progressInterval = 100_000;

export type DictionaryExample = {
  spanish: string;
  english: string;
};

export type DictionaryDefinition = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  synonyms: string[];
  examples: DictionaryExample[];
};

type KaikkiSynonym = { word: string };

type KaikkiExample = {
  text: string;
  translation?: string;
  english?: string;
  bold_text_offsets?: [number, number][];
  bold_translation_offsets?: [number, number][];
};

type KaikkiFormOf = { word: string; extra?: string };

type KaikkiLink = [string, string?];

type KaikkiSense = {
  glosses?: string[];
  raw_glosses?: string[];
  synonyms?: KaikkiSynonym[];
  examples?: KaikkiExample[];
  tags?: string[];
  form_of?: KaikkiFormOf[];
  alt_of?: KaikkiFormOf[];
  links?: KaikkiLink[];
};

type KaikkiForm = {
  form: string;
  tags?: string[];
};

export type KaikkiEntry = {
  word: string;
  pos: string;
  senses: KaikkiSense[];
  forms?: KaikkiForm[];
};

type WordIndex = Record<string, number[]>;

type KaikkiIndexMeta = {
  lineCount: number;
  dictionaryPath: string;
  mtimeMs: number;
  lineOffsetsPath: string;
  wordIndexPath: string;
};

let cachedMeta: KaikkiIndexMeta | undefined;
let cachedWordIndex: WordIndex | undefined;

function dictionaryPath(dictionaryDir: string) {
  return path.join(dictionaryDir, dictionaryFileName);
}

function indexDir(dictionaryDir: string) {
  return path.join(dictionaryDir, indexDirName);
}

function appendOffset(fd: number, byteOffset: bigint) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(byteOffset);
  writeSync(fd, buf);
}

function readLineAt(
  textPath: string,
  offsetsPath: string,
  lineIndex: number,
): string {
  const offsetFd = openSync(offsetsPath, "r");
  const startBuf = Buffer.alloc(8);
  readSync(offsetFd, startBuf, 0, 8, lineIndex * 8);
  const start = Number(startBuf.readBigUInt64LE());

  const nextRead = readSync(offsetFd, startBuf, 0, 8, (lineIndex + 1) * 8);
  closeSync(offsetFd);

  const end =
    nextRead === 8
      ? Number(startBuf.readBigUInt64LE())
      : statSync(textPath).size;
  const length = end - start;

  const textFd = openSync(textPath, "r");
  const lineBuf = Buffer.alloc(length);
  readSync(textFd, lineBuf, 0, length, start);
  closeSync(textFd);

  return lineBuf.toString("utf8");
}

function emphasize(
  text: string,
  offsets: [number, number][] | undefined,
  marker = "**",
) {
  if (!offsets?.length) {
    return text;
  }
  const sorted = [...offsets].sort((a, b) => b[0] - a[0]);
  let result = text;
  for (const [start, end] of sorted) {
    result =
      result.slice(0, start) +
      marker +
      result.slice(start, end) +
      marker +
      result.slice(end);
  }
  return result;
}

function senseMeaning(sense: KaikkiSense) {
  if (sense.raw_glosses?.length) {
    return sense.raw_glosses.join("; ");
  }
  return sense.glosses?.join("; ") ?? "";
}

function parseExamples(
  examples: KaikkiExample[] | undefined,
): DictionaryExample[] {
  if (!examples?.length) {
    return [];
  }
  const out: DictionaryExample[] = [];
  for (const ex of examples) {
    const english = ex.translation ?? ex.english;
    if (!english) {
      continue;
    }
    out.push({
      spanish: emphasize(ex.text, ex.bold_text_offsets),
      english: emphasize(english, ex.bold_translation_offsets),
    });
  }
  return out;
}

function senseToDefinition(
  entry: KaikkiEntry,
  sense: KaikkiSense,
  headword: string,
): DictionaryDefinition | undefined {
  const meaning = senseMeaning(sense);
  if (!meaning) {
    return undefined;
  }
  return {
    word: headword,
    partOfSpeech: entry.pos,
    meaning,
    synonyms: sense.synonyms?.map((s) => s.word) ?? [],
    examples: parseExamples(sense.examples),
  };
}

function entryToDefinitions(
  entry: KaikkiEntry,
  headword = entry.word,
): DictionaryDefinition[] {
  const definitions: DictionaryDefinition[] = [];
  for (const sense of entry.senses) {
    const def = senseToDefinition(entry, sense, headword);
    if (def) {
      definitions.push(def);
    }
  }
  return definitions;
}

function isFormOfSense(sense: KaikkiSense) {
  return (sense.form_of?.length ?? 0) > 0;
}

function isAlternativeForm(sense: KaikkiSense) {
  return (
    language.expandsAlternativeForms &&
    sense.alt_of !== undefined &&
    sense.tags?.includes("alternative") &&
    !sense.tags.includes("obsolete")
  );
}

function lemmaInIndex(word: string, wordIndex: WordIndex) {
  return wordIndex[word.toLowerCase()] !== undefined;
}

function resolveFormOfLemma(sense: KaikkiSense, wordIndex: WordIndex) {
  for (const form of sense.form_of ?? sense.alt_of ?? []) {
    if (lemmaInIndex(form.word, wordIndex)) {
      return form.word;
    }
  }
  for (const link of sense.links ?? []) {
    const target = link[0];
    if (typeof target !== "string") {
      continue;
    }
    if (link[1]?.endsWith(`#${language.name}`) && lemmaInIndex(target, wordIndex)) {
      return target;
    }
  }
  return undefined;
}

function choiceDedupKey(def: DictionaryDefinition) {
  return `${def.word.toLowerCase()}\0${def.partOfSpeech}\0${def.meaning}`;
}

function dedupeChoices(choices: SurfaceDictionaryChoice[]) {
  const byKey = new Map<string, SurfaceDictionaryChoice>();
  for (const choice of choices) {
    const key = choiceDedupKey(choice.definition);
    const seen = byKey.get(key);
    if (!seen) {
      byKey.set(key, { ...choice });
    } else if (language.detailedInflection && seen.inflectionNote) {
      seen.inflectionNote = joinInflectionNotes(
        seen.inflectionNote,
        choice.inflectionNote,
      );
    }
  }
  return [...byKey.values()];
}

function joinInflectionNotes(notes: string, note = "") {
  const reading = note.replace(/^.*inflection of [^:]*:?(; )?/, "");
  return !reading || notes.includes(reading) ? notes : `${notes}; ${reading}`;
}

/** Wiktionary often files a form and its lemma under different ones of these: "viele" adj, "viel" det. */
const declinedPos = new Set(["adj", "det", "num", "pron"]);

function expandFormOfSense(
  meta: KaikkiIndexMeta,
  wordIndex: WordIndex,
  surfaceEntry: KaikkiEntry,
  sense: KaikkiSense,
): SurfaceDictionaryChoice[] {
  const lemma = resolveFormOfLemma(sense, wordIndex);
  if (
    !lemma ||
    (surfaceEntry.pos === "pron" && language.unexpandedPronouns.includes(lemma))
  ) {
    return [];
  }
  const inflectionNote = senseMeaning(sense);
  const lineIndices = wordIndex[lemma.toLowerCase()];
  if (!lineIndices?.length) {
    return [];
  }

  const isDeclined = declinedPos.has(surfaceEntry.pos);
  const lemmaEntries = lineIndices
    .map((lineIndex) => readKaikkiEntry(meta, lineIndex))
    .filter(
      (entry) =>
        entry.word === lemma &&
        (entry.pos === surfaceEntry.pos ||
          (isDeclined && declinedPos.has(entry.pos))) &&
        !(
          entry.pos === "pron" &&
          language.unexpandedPronouns.includes(lemma.toLowerCase())
        ),
    );

  return lemmaEntries.flatMap((lemmaEntry) => {
    // "letzten" is a form of "letzter", itself a form of "letzte".
    if (
      (isDeclined ||
        (isAlternativeForm(sense) &&
          language.expandedFormPos.includes(surfaceEntry.pos))) &&
      lemmaEntry.senses.every(isFormOfSense)
    ) {
      return lemmaEntry.senses
        .filter(
          (formSense) => resolveFormOfLemma(formSense, wordIndex) !== lemma,
        )
        .flatMap((formSense) =>
          expandFormOfSense(meta, wordIndex, lemmaEntry, formSense),
        )
        .map((choice) => ({ ...choice, inflectionNote }));
    }
    return lemmaEntry.senses
      .filter((lemmaSense) => !isFormOfSense(lemmaSense))
      .flatMap((lemmaSense) => {
        const definition = senseToDefinition(lemmaEntry, lemmaSense, lemma);
        return definition ? [{ definition, inflectionNote }] : [];
      });
  });
}

function surfaceEntryChoices(
  meta: KaikkiIndexMeta,
  wordIndex: WordIndex,
  surface: string,
  entry: KaikkiEntry,
) {
  const choices: SurfaceDictionaryChoice[] = [];
  for (const sense of entry.senses) {
    if (
      isAlternativeForm(sense) ||
      (isFormOfSense(sense) && language.expandedFormPos.includes(entry.pos))
    ) {
      const expanded = expandFormOfSense(meta, wordIndex, entry, sense);
      if (expanded.length > 0) {
        choices.push(...expanded);
        continue;
      }
    }

    const def = senseToDefinition(entry, sense, entry.word);
    if (!def) {
      continue;
    }
    choices.push({ definition: def });
  }
  return choices;
}

async function readMeta(indexPath: string) {
  try {
    const raw = await readFile(path.join(indexPath, "meta.json"), "utf8");
    return JSON.parse(raw) as KaikkiIndexMeta;
  } catch {
    return undefined;
  }
}

async function buildIndex(dictionaryDir: string) {
  const dictPath = dictionaryPath(dictionaryDir);
  const idxDir = indexDir(dictionaryDir);
  await mkdir(idxDir, { recursive: true });

  const lineOffsetsPath = path.join(idxDir, "lines.offsets");
  const wordIndexPath = path.join(idxDir, "word-index.json");
  const offsetFd = openSync(lineOffsetsPath, "w");

  const wordIndex = Object.create(null) as WordIndex;
  let lineCount = 0;

  console.log(
    `Building Kaikki ${language.name} index (one-time pass over ${dictionaryFileName})…`,
  );

  for await (const { start, line } of byteLines(dictPath)) {
    appendOffset(offsetFd, start);
    const entry = JSON.parse(line) as KaikkiEntry;
    const key = entry.word.toLowerCase();
    const bucket = wordIndex[key];
    if (bucket) {
      bucket.push(lineCount);
    } else {
      wordIndex[key] = [lineCount];
    }
    lineCount += 1;

    if (lineCount % progressInterval === 0) {
      console.log(`  …${lineCount.toLocaleString()} lines indexed`);
    }
  }

  closeSync(offsetFd);

  if (lineCount === 0) {
    throw new Error(`No lines found in ${dictPath}`);
  }

  const mtimeMs = (await stat(dictPath)).mtimeMs;
  const meta: KaikkiIndexMeta = {
    lineCount,
    dictionaryPath: dictPath,
    mtimeMs,
    lineOffsetsPath,
    wordIndexPath,
  };

  await writeFile(wordIndexPath, JSON.stringify(wordIndex));
  await writeFile(
    path.join(idxDir, "meta.json"),
    JSON.stringify(meta, null, 2),
    "utf8",
  );

  console.log(`Kaikki index ready: ${lineCount.toLocaleString()} entries.`);

  cachedMeta = meta;
  cachedWordIndex = wordIndex;
  return meta;
}

async function ensureIndex(dictionaryDir = defaultDictionaryDir) {
  const dictPath = dictionaryPath(dictionaryDir);
  const idxDir = indexDir(dictionaryDir);
  const mtimeMs = (await stat(dictPath)).mtimeMs;
  const existing = await readMeta(idxDir);

  if (
    existing &&
    existing.lineCount > 0 &&
    existing.dictionaryPath === dictPath &&
    existing.mtimeMs === mtimeMs
  ) {
    cachedMeta = existing;
    if (!cachedWordIndex) {
      cachedWordIndex = Object.assign(
        Object.create(null),
        JSON.parse(await readFile(existing.wordIndexPath, "utf8")),
      ) as WordIndex;
    }
    return existing;
  }

  return buildIndex(dictionaryDir);
}

export async function getDictionaryDefinitions(
  headwords: string | readonly string[],
) {
  const list = typeof headwords === "string" ? [headwords] : headwords;
  const database = analysisDb();
  const keys = [...new Set(list.map((h) => h.toLowerCase()))];
  const byKey = readLookupDefinitionsBatch(database, keys);

  const missing = keys.filter((key) => byKey.get(key) === undefined);
  if (missing.length > 0) {
    const toStore = new Map<string, SurfaceDictionaryChoice[]>();
    await Promise.all(
      missing.map(async (key) => {
        toStore.set(key, await fetchSurfaceDictionaryChoices(key));
      }),
    );
    const stored = storeSurfaceDictionaryLookupBatch(database, toStore);
    for (const [key, definitions] of stored) {
      byKey.set(key, definitions);
    }
  }

  const merged: StoredDictionaryDefinition[] = [];
  for (const raw of list) {
    const key = raw.toLowerCase();
    let definitions = byKey.get(key);
    if (
      definitions?.length === 0 &&
      key.includes(" ") &&
      !retriedEmptyPhraseLookups.has(key)
    ) {
      retriedEmptyPhraseLookups.add(key);
      const fromCanonical = await fetchSurfaceDictionaryChoices(key);
      if (fromCanonical.length > 0) {
        deleteStoredDictionaryHeadword(database, key);
        definitions = storeSurfaceDictionaryLookup(
          database,
          key,
          fromCanonical,
        );
        byKey.set(key, definitions);
      }
    }
    if (definitions?.length) {
      merged.push(...definitions);
    }
  }
  return merged.filter(
    ({ id }, i) => merged.findIndex((other) => other.id === id) === i,
  );
}

let sharedDb: Database.Database | undefined;
const retriedEmptyPhraseLookups = new Set<string>();

function analysisDb() {
  sharedDb ??= openAnalysisDb();
  return sharedDb;
}

async function fetchSurfaceDictionaryChoices(
  word: string,
  dictionaryDir = defaultDictionaryDir,
  triedPhrases: Set<string> = new Set(),
): Promise<SurfaceDictionaryChoice[]> {
  const key = word.toLowerCase();
  if (triedPhrases.has(key)) {
    return [];
  }
  triedPhrases.add(key);

  const meta = await ensureIndex(dictionaryDir);
  const wordIndex = await loadWordIndex(meta);
  if (languageCode === "ko") {
    const lookup = (headword: string) =>
      (wordIndex[headword] ?? []).map((line) => readKaikkiEntry(meta, line));
    return dedupeChoices(
      koreanDictionaryEntries(key, lookup).flatMap((entry) =>
        surfaceEntryChoices(meta, wordIndex, key, entry),
      ),
    );
  }

  const lineIndices = wordIndex[key];

  if (lineIndices?.length) {
    const choices: SurfaceDictionaryChoice[] = [];
    for (const lineIndex of lineIndices) {
      const entry = readKaikkiEntry(meta, lineIndex);
      choices.push(...surfaceEntryChoices(meta, wordIndex, key, entry));
    }
    // Wiktionary lists "verdammte" only as a verb form, and "nächste" only under "nah", not "nächster".
    const pos = new Set(choices.map((choice) => choice.definition.partOfSpeech));
    if (
      language.adjectiveEnding?.test(key) &&
      (pos.has("adj") || (pos.has("verb") && pos.size === 1))
    ) {
      const stem = key.replace(language.adjectiveEnding, "");
      const lemma = pos.has("adj") ? `${stem}er` : stem;
      choices.push(
        ...expandFormOfSense(
          meta,
          wordIndex,
          { word: key, pos: "adj", senses: [] },
          { glosses: [`inflection of ${lemma}`], form_of: [{ word: lemma }] },
        ),
      );
    }
    return dedupeChoices(choices);
  }

  const splitVerb = splitVerbs.get(key);
  if (splitVerb) {
    return splitVerb.lemmas.flatMap(({ lemma, inflectionNote }) =>
      expandFormOfSense(
        meta,
        wordIndex,
        { word: key, pos: "verb", senses: [] },
        { glosses: [inflectionNote], form_of: [{ word: lemma }] },
      ),
    );
  }

  if (!key.includes(" ")) {
    return [];
  }

  const normalized = normalizePhraseWithCanonicalForms(meta, wordIndex, key);
  if (normalized) {
    const fromNormalized = await fetchSurfaceDictionaryChoices(
      normalized,
      dictionaryDir,
      triedPhrases,
    );
    if (fromNormalized.length > 0) {
      return fromNormalized;
    }
  }

  const definitions = await loadCanonicalFormDictionaryDefinitions(
    key,
    meta,
    wordIndex,
  );
  if (definitions.length > 0) {
    return definitions.map((definition) => ({ definition }));
  }

  return [];
}

async function fetchKaikkiDictionaryDefinitions(
  word: string,
  dictionaryDir = defaultDictionaryDir,
): Promise<DictionaryDefinition[]> {
  const choices = await fetchSurfaceDictionaryChoices(word, dictionaryDir);
  return choices.map((choice) => choice.definition);
}

function hasCanonicalForm(entry: KaikkiEntry, phrase: string) {
  const target = phrase.toLowerCase();
  return entry.forms?.some(
    (form) =>
      form.form.toLowerCase() === target &&
      form.tags?.includes("canonical"),
  );
}

function surfaceWordLemma(
  meta: KaikkiIndexMeta,
  wordIndex: WordIndex,
  word: string,
) {
  const lineIndices = wordIndex[word.toLowerCase()];
  if (!lineIndices?.length) {
    return undefined;
  }
  for (const lineIndex of lineIndices) {
    const entry = readKaikkiEntry(meta, lineIndex);
    for (const sense of entry.senses) {
      for (const form of sense.form_of ?? []) {
        if (lemmaInIndex(form.word, wordIndex)) {
          return form.word;
        }
      }
    }
  }
  return undefined;
}

function normalizePhraseWithCanonicalForms(
  meta: KaikkiIndexMeta,
  wordIndex: WordIndex,
  phrase: string,
) {
  const tokens = phrase.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return undefined;
  }
  let changed = false;
  const normalized = tokens.map((token) => {
    const lemma = surfaceWordLemma(meta, wordIndex, token);
    if (lemma && lemma.toLowerCase() !== token.toLowerCase()) {
      changed = true;
      return lemma;
    }
    return token;
  });
  if (!changed) {
    return undefined;
  }
  return normalized.join(" ");
}

async function loadCanonicalFormDictionaryDefinitions(
  phrase: string,
  meta: KaikkiIndexMeta,
  wordIndex: WordIndex,
) {
  const lemmas = [...new Set(phrase.split(/\s+/).filter(Boolean))];
  const definitions: DictionaryDefinition[] = [];

  for (const lemma of lemmas) {
    const lineIndices = wordIndex[lemma.toLowerCase()];
    if (!lineIndices?.length) {
      continue;
    }
    for (const lineIndex of lineIndices) {
      const entry = readKaikkiEntry(meta, lineIndex);
      if (!hasCanonicalForm(entry, phrase)) {
        continue;
      }
      definitions.push(...entryToDefinitions(entry, phrase));
    }
  }

  return definitions;
}

async function loadWordIndex(meta: KaikkiIndexMeta) {
  if (cachedWordIndex) {
    return cachedWordIndex;
  }
  cachedWordIndex = Object.assign(
    Object.create(null),
    JSON.parse(await readFile(meta.wordIndexPath, "utf8")),
  ) as WordIndex;
  return cachedWordIndex;
}

function readKaikkiEntry(meta: KaikkiIndexMeta, lineIndex: number) {
  const line = readLineAt(
    meta.dictionaryPath,
    meta.lineOffsetsPath,
    lineIndex,
  );
  return JSON.parse(line) as KaikkiEntry;
}
