import type Database from "better-sqlite3";

import type { CorpusSourceFingerprint } from "../corpus/index.js";
import type { StoredDictionaryDefinition } from "../db/dictionaryDefinitions.js";
import {
  readCorpusSensePick,
  storeCorpusSensePick,
} from "../db/corpusSensePicks.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { pickDictionaryDefinition } from "../typesafe/pickDictionaryDefinition.js";
import { markWordOccurrenceAt, markWordOccurrences } from "./markWordOccurrences.js";
import { getStoredDictionaryDefinitions } from "./storedDictionaryDefinitions.js";

export type CorpusSentenceRef = {
  lineIndex: number;
  fingerprint: CorpusSourceFingerprint;
};

export type ProcessCorpusSensePicksInput = {
  headword: string;
  english: string;
  spanish: string;
  corpus: CorpusSentenceRef;
  /** When set, pick only this token occurrence on the line (matches occurrence index `occ_in_line`). */
  occInLine?: number;
};

export type CorpusSensePickOccurrence = {
  spanishMarked: string;
  dictionaryDefinitionId: number | null;
  fromCache: boolean;
};

let sharedDb: Database.Database | undefined;

function analysisDb() {
  sharedDb ??= openAnalysisDb();
  return sharedDb;
}

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

export async function processCorpusSensePicks(
  input: ProcessCorpusSensePicksInput,
): Promise<CorpusSensePickOccurrence[]> {
  const headword = normalizeHeadword(input.headword);
  const { english, spanish, corpus } = input;
  const db = analysisDb();

  const spanishMarkedList =
    input.occInLine === undefined
      ? markWordOccurrences(spanish, headword)
      : (() => {
          const marked = markWordOccurrenceAt(spanish, headword, input.occInLine);
          return marked === undefined ? [] : [marked];
        })();
  const results: CorpusSensePickOccurrence[] = [];

  for (const spanishMarked of spanishMarkedList) {
    const cached = readCorpusSensePick(db, {
      headword,
      spanishMarked,
      english,
    });
    if (cached) {
      results.push({
        spanishMarked,
        dictionaryDefinitionId: cached.dictionaryDefinitionId,
        fromCache: true,
      });
      continue;
    }

    const definitions = await getStoredDictionaryDefinitions(headword);
    const picked = await pickDictionaryDefinition({
      headword,
      spanishMarked,
      english,
      definitions,
    });

    const dictionaryDefinitionId =
      picked === null
        ? null
        : ((definitions as StoredDictionaryDefinition[]).find((d) => d === picked)
            ?.id ?? null);

    storeCorpusSensePick(db, {
      headword,
      spanishMarked,
      english,
      dictionaryDefinitionId,
      corpusLineIndex: corpus.lineIndex,
      corpusFingerprint: corpus.fingerprint,
    });

    results.push({
      spanishMarked,
      dictionaryDefinitionId,
      fromCache: false,
    });
  }

  return results;
}
