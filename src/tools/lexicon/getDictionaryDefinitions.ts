import type Database from "better-sqlite3";

import {
  readLookupDefinitionsBatch,
  type StoredDictionaryDefinition,
} from "../db/dictionaryDefinitions.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { learnerLexiconLookupAliases } from "./learnerLexiconLookupAliases.js";

let sharedDb: Database.Database | undefined;

function analysisDb() {
  sharedDb ??= openAnalysisDb();
  return sharedDb;
}

function lookupDefinitionsForKey(
  byKey: Map<string, StoredDictionaryDefinition[] | undefined>,
  key: string,
) {
  const direct = byKey.get(key);
  if (direct?.length) {
    return direct;
  }
  const alias = learnerLexiconLookupAliases[key];
  if (alias) {
    return byKey.get(alias);
  }
  return undefined;
}

export async function getDictionaryDefinitions(
  headwords: string | readonly string[],
) {
  const list = typeof headwords === "string" ? [headwords] : headwords;
  const database = analysisDb();
  const lookupKeys = new Set<string>();
  for (const raw of list) {
    const key = raw.toLowerCase();
    lookupKeys.add(key);
    const alias = learnerLexiconLookupAliases[key];
    if (alias) {
      lookupKeys.add(alias);
    }
  }
  const byKey = readLookupDefinitionsBatch(database, [...lookupKeys]);

  const merged: StoredDictionaryDefinition[] = [];
  const seenIds = new Set<number>();
  for (const raw of list) {
    const key = raw.toLowerCase();
    const definitions = lookupDefinitionsForKey(byKey, key);
    if (!definitions?.length) {
      continue;
    }
    for (const def of definitions) {
      if (seenIds.has(def.id)) {
        continue;
      }
      seenIds.add(def.id);
      merged.push(def);
    }
  }
  return merged;
}