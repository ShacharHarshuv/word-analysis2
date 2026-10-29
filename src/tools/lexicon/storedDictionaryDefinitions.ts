import type Database from "better-sqlite3";

import {
  readCachedDictionaryDefinitions,
  readCachedDictionaryDefinitionsBatch,
  storeDictionaryDefinitions,
  storeDictionaryDefinitionsBatch,
  type StoredDictionaryDefinition,
} from "../db/dictionaryDefinitions.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { getDictionaryDefinitions } from "./dictionaryDefinitions.js";

export type { StoredDictionaryDefinition };

let sharedDb: Database.Database | undefined;

function analysisDb() {
  sharedDb ??= openAnalysisDb();
  return sharedDb;
}

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

export async function getStoredDictionaryDefinitions(headword: string) {
  const key = normalizeHeadword(headword);
  const db = analysisDb();

  const cached = readCachedDictionaryDefinitions(db, key);
  if (cached !== undefined) {
    return cached;
  }

  const fromDictionary = await getDictionaryDefinitions(key);
  return storeDictionaryDefinitions(db, key, fromDictionary);
}

export async function getStoredDictionaryDefinitionsBatch(
  headwords: readonly string[],
) {
  const db = analysisDb();
  const keys = [...new Set(headwords.map(normalizeHeadword))];
  const cachedByKey = readCachedDictionaryDefinitionsBatch(db, keys);

  const missing: string[] = [];
  for (const key of keys) {
    if (cachedByKey.get(key) === undefined) {
      missing.push(key);
    }
  }

  if (missing.length === 0) {
    return cachedByKey;
  }

  const toStore = new Map<string, Awaited<ReturnType<typeof getDictionaryDefinitions>>>();
  await Promise.all(
    missing.map(async (key) => {
      toStore.set(key, await getDictionaryDefinitions(key));
    }),
  );

  const stored = storeDictionaryDefinitionsBatch(db, toStore);
  for (const [key, definitions] of stored) {
    cachedByKey.set(key, definitions);
  }

  return cachedByKey;
}
