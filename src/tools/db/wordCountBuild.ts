import type Database from "better-sqlite3";

import { clearCorpusOccurrenceIndex } from "./corpusOccurrenceIndex.js";

export type CorpusWordCountSide = "spanish" | "english" | "both";

export const wordCountFlushIntervalLines = 100_000;

export type WordCountBuildRow = {
  status: "running" | "complete";
  side: CorpusWordCountSide;
  englishPath: string;
  spanishPath: string;
  maxLines: number | null;
  fileIndex: number;
  spanishLinesDone: number;
  spanishResumeByte: bigint;
  englishLinesDone: number;
  englishResumeByte: bigint;
  totalTokens: number;
};

type StoredRow = {
  status: string;
  side: string;
  english_path: string;
  spanish_path: string;
  max_lines: number | null;
  file_index: number;
  spanish_lines_done: number;
  spanish_resume_byte: string;
  english_lines_done: number;
  english_resume_byte: string;
  total_tokens: number;
  updated_at: string;
};

function parseRow(row: StoredRow): WordCountBuildRow {
  return {
    status: row.status as WordCountBuildRow["status"],
    side: row.side as CorpusWordCountSide,
    englishPath: row.english_path,
    spanishPath: row.spanish_path,
    maxLines: row.max_lines,
    fileIndex: row.file_index,
    spanishLinesDone: row.spanish_lines_done,
    spanishResumeByte: BigInt(row.spanish_resume_byte),
    englishLinesDone: row.english_lines_done,
    englishResumeByte: BigInt(row.english_resume_byte),
    totalTokens: row.total_tokens,
  };
}

export function jobMatches(
  row: WordCountBuildRow,
  job: {
    side: CorpusWordCountSide;
    englishPath: string;
    spanishPath: string;
    maxLines?: number;
  },
) {
  return (
    row.side === job.side &&
    row.englishPath === job.englishPath &&
    row.spanishPath === job.spanishPath &&
    row.maxLines === (job.maxLines ?? null)
  );
}

export function readWordCountBuild(
  db: Database.Database,
): WordCountBuildRow | undefined {
  const row = db
    .prepare("SELECT * FROM word_count_build WHERE id = 1")
    .get() as StoredRow | undefined;
  if (!row || row.updated_at === "") {
    return undefined;
  }
  return parseRow(row);
}

export function resetWordCountBuild(db: Database.Database) {
  db.exec("DELETE FROM word_counts");
  clearCorpusOccurrenceIndex(db);
  db.prepare("DELETE FROM word_count_build WHERE id = 1").run();
}

export function beginWordCountBuild(
  db: Database.Database,
  job: {
    side: CorpusWordCountSide;
    englishPath: string;
    spanishPath: string;
    maxLines?: number;
  },
) {
  resetWordCountBuild(db);
  db.prepare(
    `INSERT INTO word_count_build (
      id, status, side, english_path, spanish_path, max_lines,
      file_index, spanish_lines_done, spanish_resume_byte,
      english_lines_done, english_resume_byte, total_tokens, updated_at
    ) VALUES (
      1, 'running', ?, ?, ?, ?,
      0, 0, '0', 0, '0', 0, ?
    )`,
  ).run(
    job.side,
    job.englishPath,
    job.spanishPath,
    job.maxLines ?? null,
    new Date().toISOString(),
  );
}

export function createWordCountFlusher(db: Database.Database) {
  const upsert = db.prepare(`
    INSERT INTO word_counts (word, count) VALUES (?, ?)
    ON CONFLICT(word) DO UPDATE SET count = word_counts.count + excluded.count
  `);

  const updateBuild = db.prepare(`
    UPDATE word_count_build SET
      file_index = ?,
      spanish_lines_done = ?,
      spanish_resume_byte = ?,
      english_lines_done = ?,
      english_resume_byte = ?,
      total_tokens = ?,
      updated_at = ?
    WHERE id = 1
  `);

  return db.transaction(
    (
      pending: Map<string, number>,
      checkpoint: Omit<WordCountBuildRow, "status" | "side" | "englishPath" | "spanishPath" | "maxLines">,
    ) => {
      for (const [word, count] of pending) {
        upsert.run(word, count);
      }
      pending.clear();

      updateBuild.run(
        checkpoint.fileIndex,
        checkpoint.spanishLinesDone,
        checkpoint.spanishResumeByte.toString(),
        checkpoint.englishLinesDone,
        checkpoint.englishResumeByte.toString(),
        checkpoint.totalTokens,
        new Date().toISOString(),
      );
    },
  );
}

export function completeWordCountBuild(db: Database.Database) {
  db.prepare(
    `UPDATE word_count_build SET status = 'complete', updated_at = ? WHERE id = 1`,
  ).run(new Date().toISOString());
}

export function countDistinctWords(db: Database.Database) {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM word_counts")
    .get() as { n: number };
  return row.n;
}
