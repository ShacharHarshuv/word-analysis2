import type Database from "better-sqlite3";

import type { DictionaryExample } from "../lexicon/dictionaryDefinitions.js";

export type CorpusSenseEstimatedCountRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  unanalyzed?: boolean;
  definition: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
    inflectionNote?: string;
  } | null;
};

type QueryRow = {
  headword: string;
  dictionary_definition_id: number | null;
  estimated_count: number;
  sample_count: number;
  dictionary_headword: string | null;
  part_of_speech: string | null;
  meaning: string | null;
  synonyms_json: string | null;
  examples_json: string | null;
  inflection_note: string | null;
};

const listSql = `
  SELECT
    c.headword,
    c.dictionary_definition_id,
    c.estimated_count,
    COALESCE(picks.sample_count, 0) AS sample_count,
    d.headword AS dictionary_headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json,
    sc.inflection_note
  FROM corpus_sense_estimated_counts c
  LEFT JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  LEFT JOIN dictionary_surface_choices sc
    ON sc.surface_headword = c.headword
    AND sc.dictionary_definition_id = c.dictionary_definition_id
  LEFT JOIN (
    SELECT
      headword,
      dictionary_definition_id,
      COUNT(*) AS sample_count
    FROM corpus_sense_picks
    GROUP BY headword, dictionary_definition_id
  ) picks ON picks.headword = c.headword
    AND picks.dictionary_definition_id IS c.dictionary_definition_id
  ORDER BY
    c.estimated_count DESC,
    c.headword ASC,
    c.dictionary_definition_id ASC
`;

function rowToDefinition(row: QueryRow) {
  if (row.dictionary_definition_id == null || row.part_of_speech == null) {
    return null;
  }
  return {
    word: row.dictionary_headword ?? "",
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning ?? "",
    synonyms: row.synonyms_json
      ? (JSON.parse(row.synonyms_json) as string[])
      : [],
    examples: row.examples_json
      ? (JSON.parse(row.examples_json) as DictionaryExample[])
      : [],
    ...(row.inflection_note ? { inflectionNote: row.inflection_note } : {}),
  };
}

export function listCorpusSenseEstimatedCounts(db: Database.Database) {
  const rows = db.prepare(listSql).all() as QueryRow[];
  return rows.map((row, index) => ({
    rank: index + 1,
    headword: row.headword,
    dictionaryDefinitionId: row.dictionary_definition_id,
    estimatedCount: row.estimated_count,
    sampleCount: row.sample_count,
    definition: rowToDefinition(row),
  })) satisfies CorpusSenseEstimatedCountRow[];
}

export function listUnanalyzedWordCounts(db: Database.Database) {
  const minEstimated = (
    db
      .prepare(
        "SELECT MIN(estimated_count) AS min_estimated FROM corpus_sense_estimated_counts",
      )
      .get() as { min_estimated: number | null }
  ).min_estimated;
  if (minEstimated == null) {
    return [];
  }

  return db
    .prepare(
      `
    SELECT word AS headword, count
    FROM word_counts
    WHERE count > ?
      AND NOT EXISTS (
        SELECT 1 FROM corpus_sense_picks p WHERE p.headword = word_counts.word
      )
    ORDER BY count DESC, word ASC
  `,
    )
    .all(minEstimated) as { headword: string; count: number }[];
}
