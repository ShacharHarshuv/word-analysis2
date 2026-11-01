import {
  closeSync,
  openSync,
  readSync,
  statSync,
  writeSync,
} from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type Database from "better-sqlite3";

import { byteLines } from "../corpus/byteLines.js";
import {
  deleteStoredDictionaryHeadword,
  readCachedDictionaryDefinitionsBatch,
  storeDictionaryDefinitionsBatch,
  type StoredDictionaryDefinition,
} from "../db/dictionaryDefinitions.js";
import { openAnalysisDb } from "../db/sqlite.js";

const indexDirName = ".index";
const dictionaryFileName = "kaikki.org-dictionary-Spanish.jsonl";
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

type KaikkiSense = {
  glosses?: string[];
  raw_glosses?: string[];
  synonyms?: KaikkiSynonym[];
  examples?: KaikkiExample[];
};

type KaikkiForm = {
  form: string;
  tags?: string[];
};

type KaikkiEntry = {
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

const defaultDictionaryDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../dictionary",
);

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

function entryToDefinitions(
  entry: KaikkiEntry,
  headword = entry.word,
): DictionaryDefinition[] {
  const definitions: DictionaryDefinition[] = [];
  for (const sense of entry.senses) {
    const meaning = senseMeaning(sense);
    if (!meaning) {
      continue;
    }
    definitions.push({
      word: headword,
      partOfSpeech: entry.pos,
      meaning,
      synonyms: sense.synonyms?.map((s) => s.word) ?? [],
      examples: parseExamples(sense.examples),
    });
  }
  return definitions;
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
    `Building Kaikki Spanish index (one-time pass over ${dictionaryFileName})…`,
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
  const byKey = readCachedDictionaryDefinitionsBatch(database, keys);

  const missing = keys.filter((key) => byKey.get(key) === undefined);
  if (missing.length > 0) {
    const toStore = new Map<
      string,
      Awaited<ReturnType<typeof fetchKaikkiDictionaryDefinitions>>
    >();
    await Promise.all(
      missing.map(async (key) => {
        toStore.set(key, await fetchKaikkiDictionaryDefinitions(key));
      }),
    );
    const stored = storeDictionaryDefinitionsBatch(database, toStore);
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
      const fromCanonical = await fetchKaikkiDictionaryDefinitions(key);
      if (fromCanonical.length > 0) {
        deleteStoredDictionaryHeadword(database, key);
        definitions = storeDictionaryDefinitionsBatch(
          database,
          new Map([[key, fromCanonical]]),
        ).get(key);
        byKey.set(key, definitions);
      }
    }
    if (definitions?.length) {
      merged.push(...definitions);
    }
  }
  return merged;
}

let sharedDb: Database.Database | undefined;
const retriedEmptyPhraseLookups = new Set<string>();

function analysisDb() {
  sharedDb ??= openAnalysisDb();
  return sharedDb;
}

async function fetchKaikkiDictionaryDefinitions(
  word: string,
  dictionaryDir = defaultDictionaryDir,
): Promise<DictionaryDefinition[]> {
  const key = word.toLowerCase();
  const direct = await loadLemmaDictionaryDefinitions(key, dictionaryDir);
  if (direct.length > 0) {
    return direct;
  }
  if (!key.includes(" ")) {
    return [];
  }
  return loadCanonicalFormDictionaryDefinitions(key, dictionaryDir);
}

function hasCanonicalForm(entry: KaikkiEntry, phrase: string) {
  const target = phrase.toLowerCase();
  return entry.forms?.some(
    (form) =>
      form.form.toLowerCase() === target &&
      form.tags?.includes("canonical"),
  );
}

async function loadLemmaDictionaryDefinitions(
  lemma: string,
  dictionaryDir: string,
) {
  const meta = await ensureIndex(dictionaryDir);
  const wordIndex = await loadWordIndex(meta);
  const lineIndices = wordIndex[lemma];
  if (!lineIndices?.length) {
    return [];
  }

  const definitions: DictionaryDefinition[] = [];
  for (const lineIndex of lineIndices) {
    const entry = readKaikkiEntry(meta, lineIndex);
    definitions.push(...entryToDefinitions(entry));
  }
  return definitions;
}

async function loadCanonicalFormDictionaryDefinitions(
  phrase: string,
  dictionaryDir: string,
) {
  const meta = await ensureIndex(dictionaryDir);
  const wordIndex = await loadWordIndex(meta);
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
