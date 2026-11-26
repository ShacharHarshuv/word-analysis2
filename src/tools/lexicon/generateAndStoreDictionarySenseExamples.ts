import type Database from "better-sqlite3";

import {
  readDictionaryDefinitionRowById,
  readDictionarySenseGeneratedExamples,
  storeDictionarySenseGeneratedExamples,
} from "../db/dictionarySenseGeneratedExamples.js";
import type { DictionaryExample } from "./dictionaryDefinitions.js";
import { resolveDisplayTarget } from "../anki/phraseTarget.js";
import {
  getDictionarySenseExamples,
  type DictionarySenseExamplesResult,
} from "./dictionarySenseExamples.js";

export async function generateAndStoreDictionarySenseExamples(
  db: Database.Database,
  input: {
    headword: string;
    dictionaryDefinitionId: number;
    count: number;
    skipIfStored?: boolean;
  },
): Promise<
  | { skipped: true; stored: NonNullable<ReturnType<typeof readDictionarySenseGeneratedExamples>> }
  | { skipped: false; result: DictionarySenseExamplesResult; generatedAt: string }
> {
  const headword = input.headword.toLowerCase();
  const existing = readDictionarySenseGeneratedExamples(
    db,
    headword,
    input.dictionaryDefinitionId,
  );
  if (input.skipIfStored !== false && existing) {
    return { skipped: true, stored: existing };
  }

  const row = readDictionaryDefinitionRowById(
    db,
    input.dictionaryDefinitionId,
  );
  if (!row) {
    throw new Error(`Dictionary definition ${input.dictionaryDefinitionId} not found`);
  }

  const inflected = resolveDisplayTarget(headword, row.headword, headword);

  const result = await getDictionarySenseExamples({
    inflected,
    definition: {
      word: row.headword,
      meaning: row.meaning,
      examples: JSON.parse(row.examples_json) as DictionaryExample[],
    },
    count: input.count,
  });

  const generatedAt = new Date().toISOString();
  storeDictionarySenseGeneratedExamples(db, {
    headword,
    dictionaryDefinitionId: input.dictionaryDefinitionId,
    inflected,
    examples: result.examples,
    generatedAt,
  });

  return { skipped: false, result, generatedAt };
}
