import type Database from "better-sqlite3";

import type { CorpusSourceFingerprint } from "../corpus/index.js";

export type CorpusSensePickKey = {
  headword: string;
  spanishMarked: string;
  english: string;
};

export type StoredCorpusSensePick = CorpusSensePickKey & {
  id: number;
  dictionaryDefinitionId: number | null;
  corpusLineIndex: number;
  corpusFingerprint: CorpusSourceFingerprint;
  pickedAt: string;
};

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

type PickRow = {
  id: number;
  headword: string;
  spanish_marked: string;
  english: string;
  dictionary_definition_id: number | null;
  corpus_line_index: number;
  corpus_fingerprint_json: string;
  picked_at: string;
};

function rowToStored(row: PickRow): StoredCorpusSensePick {
  return {
    id: row.id,
    headword: row.headword,
    spanishMarked: row.spanish_marked,
    english: row.english,
    dictionaryDefinitionId: row.dictionary_definition_id,
    corpusLineIndex: row.corpus_line_index,
    corpusFingerprint: JSON.parse(
      row.corpus_fingerprint_json,
    ) as CorpusSourceFingerprint,
    pickedAt: row.picked_at,
  };
}

const readByKeyStmt = `
  SELECT
    id,
    headword,
    spanish_marked,
    english,
    dictionary_definition_id,
    corpus_line_index,
    corpus_fingerprint_json,
    picked_at
  FROM corpus_sense_picks
  WHERE headword = ? AND spanish_marked = ? AND english = ?
`;

/** One row per marked token occurrence in context (see corpus_sense_picks dedup key). */
export function countCorpusSensePicks(db: Database.Database, headword: string) {
  const normalized = normalizeHeadword(headword);
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM corpus_sense_picks WHERE headword = ?")
    .get(normalized) as { n: number };
  return row.n;
}

export function readCorpusSensePick(
  db: Database.Database,
  key: CorpusSensePickKey,
): StoredCorpusSensePick | undefined {
  const headword = normalizeHeadword(key.headword);
  const row = db.prepare(readByKeyStmt).get(
    headword,
    key.spanishMarked,
    key.english,
  ) as PickRow | undefined;
  if (!row) {
    return undefined;
  }
  return rowToStored(row);
}

export function storeCorpusSensePick(
  db: Database.Database,
  input: CorpusSensePickKey & {
    dictionaryDefinitionId: number | null;
    corpusLineIndex: number;
    corpusFingerprint: CorpusSourceFingerprint;
  },
) {
  const headword = normalizeHeadword(input.headword);
  const pickedAt = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO corpus_sense_picks (
      headword,
      spanish_marked,
      english,
      dictionary_definition_id,
      corpus_line_index,
      corpus_fingerprint_json,
      picked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    headword,
    input.spanishMarked,
    input.english,
    input.dictionaryDefinitionId,
    input.corpusLineIndex,
    JSON.stringify(input.corpusFingerprint),
    pickedAt,
  );
}
