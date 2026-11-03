import type Database from "better-sqlite3";

import type { DictionarySenseExample } from "../lexicon/dictionarySenseExamples.js";
import type { DictionaryExample } from "../lexicon/dictionaryDefinitions.js";

export type StoredDictionarySenseGeneratedExamples = {
  headword: string;
  dictionaryDefinitionId: number;
  inflected: string;
  examples: DictionarySenseExample[];
  generatedAt: string;
};

type DefinitionRow = {
  headword: string;
  part_of_speech: string;
  meaning: string;
  synonyms_json: string;
  examples_json: string;
};

export type DictionarySenseGeneratedExampleListRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number;
  estimatedCount: number;
  inflected: string;
  generatedAt: string;
  examples: DictionarySenseExample[];
  definition: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
    inflectionNote?: string;
  };
};

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

function rowToDefinition(
  row: DefinitionRow,
  inflectionNote?: string | null,
) {
  return {
    word: row.headword,
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning,
    synonyms: JSON.parse(row.synonyms_json) as string[],
    examples: JSON.parse(row.examples_json) as DictionaryExample[],
    ...(inflectionNote ? { inflectionNote } : {}),
  };
}

const readSql = `
  SELECT headword, dictionary_definition_id, inflected, examples_json, generated_at
  FROM dictionary_sense_generated_examples
  WHERE headword = ? AND dictionary_definition_id = ?
`;

const upsertSql = `
  INSERT INTO dictionary_sense_generated_examples (
    headword, dictionary_definition_id, inflected, examples_json, generated_at
  ) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(headword, dictionary_definition_id) DO UPDATE SET
    inflected = excluded.inflected,
    examples_json = excluded.examples_json,
    generated_at = excluded.generated_at
`;

const definitionByIdSql = `
  SELECT headword, part_of_speech, meaning, synonyms_json, examples_json
  FROM dictionary_definitions
  WHERE id = ?
`;

const pairsPendingSql = `
  SELECT c.headword, c.dictionary_definition_id, c.estimated_count
  FROM corpus_sense_estimated_counts c
  WHERE c.dictionary_definition_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM dictionary_sense_generated_examples g
      WHERE g.headword = c.headword
        AND g.dictionary_definition_id = c.dictionary_definition_id
    )
  ORDER BY c.estimated_count DESC, c.headword ASC, c.dictionary_definition_id ASC
`;

const listSql = `
  SELECT
    g.headword,
    g.dictionary_definition_id,
    g.inflected,
    g.examples_json,
    g.generated_at,
    c.estimated_count,
    d.headword AS dictionary_headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json AS dict_examples_json,
    sc.inflection_note
  FROM dictionary_sense_generated_examples g
  INNER JOIN corpus_sense_estimated_counts c
    ON c.headword = g.headword
    AND c.dictionary_definition_id = g.dictionary_definition_id
  INNER JOIN dictionary_definitions d ON d.id = g.dictionary_definition_id
  LEFT JOIN dictionary_surface_choices sc
    ON sc.surface_headword = g.headword
    AND sc.dictionary_definition_id = g.dictionary_definition_id
  ORDER BY c.estimated_count DESC, g.headword ASC, g.dictionary_definition_id ASC
`;

export function readDictionaryDefinitionRowById(
  db: Database.Database,
  dictionaryDefinitionId: number,
) {
  return db.prepare(definitionByIdSql).get(dictionaryDefinitionId) as
    | DefinitionRow
    | undefined;
}

export function readDictionarySenseGeneratedExamples(
  db: Database.Database,
  headword: string,
  dictionaryDefinitionId: number,
): StoredDictionarySenseGeneratedExamples | undefined {
  const row = db.prepare(readSql).get(
    normalizeHeadword(headword),
    dictionaryDefinitionId,
  ) as
    | {
        headword: string;
        dictionary_definition_id: number;
        inflected: string;
        examples_json: string;
        generated_at: string;
      }
    | undefined;
  if (!row) {
    return undefined;
  }
  return {
    headword: row.headword,
    dictionaryDefinitionId: row.dictionary_definition_id,
    inflected: row.inflected,
    examples: JSON.parse(row.examples_json) as DictionarySenseExample[],
    generatedAt: row.generated_at,
  };
}

export function storeDictionarySenseGeneratedExamples(
  db: Database.Database,
  stored: StoredDictionarySenseGeneratedExamples,
) {
  db.prepare(upsertSql).run(
    normalizeHeadword(stored.headword),
    stored.dictionaryDefinitionId,
    stored.inflected,
    JSON.stringify(stored.examples),
    stored.generatedAt,
  );
}

export function listCorpusSensePairsPendingGeneratedExamples(
  db: Database.Database,
) {
  return db.prepare(pairsPendingSql).all() as {
    headword: string;
    dictionary_definition_id: number;
    estimated_count: number;
  }[];
}

export function listDictionarySenseGeneratedExamples(db: Database.Database) {
  type Row = {
    headword: string;
    dictionary_definition_id: number;
    inflected: string;
    examples_json: string;
    generated_at: string;
    estimated_count: number;
    dictionary_headword: string;
    part_of_speech: string;
    meaning: string;
    synonyms_json: string;
    dict_examples_json: string;
    inflection_note: string | null;
  };
  const rows = db.prepare(listSql).all() as Row[];
  return rows.map((row, index) => ({
    rank: index + 1,
    headword: row.headword,
    dictionaryDefinitionId: row.dictionary_definition_id,
    estimatedCount: row.estimated_count,
    inflected: row.inflected,
    generatedAt: row.generated_at,
    examples: JSON.parse(row.examples_json) as DictionarySenseExample[],
    definition: rowToDefinition(
      {
        headword: row.dictionary_headword,
        part_of_speech: row.part_of_speech,
        meaning: row.meaning,
        synonyms_json: row.synonyms_json,
        examples_json: row.dict_examples_json,
      },
      row.inflection_note,
    ),
  })) satisfies DictionarySenseGeneratedExampleListRow[];
}
