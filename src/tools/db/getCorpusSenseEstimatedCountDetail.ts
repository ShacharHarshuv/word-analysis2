import type Database from "better-sqlite3";

import type { DictionaryExample } from "../lexicon/dictionaryDefinitions.js";

export type CorpusSenseAnalyzedOccurrence = {
  spanishMarked: string;
  english: string;
  corpusLineIndex: number;
  pickedAt: string;
};

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  definition: {
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
  } | null;
  occurrences: CorpusSenseAnalyzedOccurrence[];
};

type CountRow = {
  estimated_count: number;
  part_of_speech: string | null;
  meaning: string | null;
  synonyms_json: string | null;
  examples_json: string | null;
};

type OccurrenceRow = {
  spanish_marked: string;
  english: string;
  corpus_line_index: number;
  picked_at: string;
};

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

function rowToDefinition(row: CountRow, dictionaryDefinitionId: number | null) {
  if (dictionaryDefinitionId == null || row.part_of_speech == null) {
    return null;
  }
  return {
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning ?? "",
    synonyms: row.synonyms_json
      ? (JSON.parse(row.synonyms_json) as string[])
      : [],
    examples: row.examples_json
      ? (JSON.parse(row.examples_json) as DictionaryExample[])
      : [],
  };
}

const countBySenseSql = `
  SELECT
    c.estimated_count,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM corpus_sense_estimated_counts c
  LEFT JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  WHERE c.headword = ? AND c.dictionary_definition_id = ?
`;

const countByNullSenseSql = `
  SELECT
    c.estimated_count,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM corpus_sense_estimated_counts c
  LEFT JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  WHERE c.headword = ? AND c.dictionary_definition_id IS NULL
`;

const occurrencesBySenseSql = `
  SELECT spanish_marked, english, corpus_line_index, picked_at
  FROM corpus_sense_picks
  WHERE headword = ? AND dictionary_definition_id = ?
  ORDER BY corpus_line_index ASC, id ASC
`;

const occurrencesByNullSenseSql = `
  SELECT spanish_marked, english, corpus_line_index, picked_at
  FROM corpus_sense_picks
  WHERE headword = ? AND dictionary_definition_id IS NULL
  ORDER BY corpus_line_index ASC, id ASC
`;

export function getCorpusSenseEstimatedCountDetail(
  db: Database.Database,
  headword: string,
  dictionaryDefinitionId: number | null,
) {
  const normalized = normalizeHeadword(headword);

  const countRow =
    dictionaryDefinitionId == null
      ? (db.prepare(countByNullSenseSql).get(normalized) as CountRow | undefined)
      : (db
          .prepare(countBySenseSql)
          .get(normalized, dictionaryDefinitionId) as CountRow | undefined);

  if (!countRow) {
    return undefined;
  }

  const occurrenceRows =
    dictionaryDefinitionId == null
      ? (db
          .prepare(occurrencesByNullSenseSql)
          .all(normalized) as OccurrenceRow[])
      : (db
          .prepare(occurrencesBySenseSql)
          .all(normalized, dictionaryDefinitionId) as OccurrenceRow[]);

  return {
    headword: normalized,
    dictionaryDefinitionId,
    estimatedCount: countRow.estimated_count,
    definition: rowToDefinition(countRow, dictionaryDefinitionId),
    occurrences: occurrenceRows.map((row) => ({
      spanishMarked: row.spanish_marked,
      english: row.english,
      corpusLineIndex: row.corpus_line_index,
      pickedAt: row.picked_at,
    })),
  } satisfies CorpusSenseEstimatedCountDetail;
}
