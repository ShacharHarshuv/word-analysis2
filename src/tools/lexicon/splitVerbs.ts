import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { language } from "../language.js";
import {
  defaultDictionaryDir,
  readDictionaryEntries,
} from "./readDictionaryEntries.js";

type SplitVerb = {
  lemmas: { lemma: string; inflectionNote: string }[];
  /** The verb form is also an adverb, like "mal" in "sieh dir das mal an". */
  isAdverb: boolean;
};

/** "ruft an" → anrufen, for every form of every separable verb in the dictionary. */
export const splitVerbs = language.splitsWords
  ? await loadSplitVerbs()
  : new Map<string, SplitVerb>();

export const splitVerbParticles = new Set(
  [...splitVerbs.keys()].map((form) => form.split(" ")[1]!),
);

async function loadSplitVerbs() {
  const indexDir = path.join(defaultDictionaryDir, language.indexDirName);
  const cachePath = path.join(indexDir, "split-verbs.json");
  if (!existsSync(cachePath)) {
    mkdirSync(indexDir, { recursive: true });
    writeFileSync(cachePath, JSON.stringify([...(await buildSplitVerbs())]));
  }
  return new Map<string, SplitVerb>(
    JSON.parse(readFileSync(cachePath, "utf8")),
  );
}

async function buildSplitVerbs() {
  const separable: { lemma: string; particle: string }[] = [];
  const formsByBase = new Map<string, Map<string, string>>();
  const adverbs = new Set<string>();

  for await (const { word, pos, senses, forms } of readDictionaryEntries()) {
    if (pos === "adv" || pos === "particle") {
      adverbs.add(word);
    }
    if (pos !== "verb" || word.includes(" ")) {
      continue;
    }
    for (const { form_of, tags, glosses } of senses) {
      if (tags?.includes("participle")) {
        continue;
      }
      const base = form_of?.[0]?.word ?? word;
      const baseForms = formsByBase.get(base) ?? new Map<string, string>();
      formsByBase.set(base, baseForms);
      if (!baseForms.has(word)) {
        baseForms.set(word, form_of ? (glosses?.join("; ") ?? "") : "");
      }
    }
    const particle = forms
      ?.map(({ form }) => form.split(" "))
      .find((parts) => parts.length === 2 && word.startsWith(parts[1]!))?.[1];
    if (particle) {
      separable.push({ lemma: word, particle });
    }
  }

  const splitForms = new Map<string, SplitVerb>();
  for (const { lemma, particle } of separable) {
    const base = lemma.slice(particle.length);
    for (const [form, note] of formsByBase.get(base) ?? []) {
      const splitForm = `${form} ${particle}`.toLowerCase();
      const splitVerb = splitForms.get(splitForm) ?? {
        lemmas: [],
        isAdverb: adverbs.has(form),
      };
      splitVerb.lemmas.push({
        lemma,
        inflectionNote: note.replaceAll(base, lemma),
      });
      splitForms.set(splitForm, splitVerb);
    }
  }
  return splitForms;
}
