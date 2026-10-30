import type Database from "better-sqlite3";

export const occurrenceFlushIntervalLines = 100_000;
export const occurrenceInsertBatchSize = 10_000;

export const defaultOccurrenceMinCount = 500;
export const defaultOccurrenceMaxSample = 50_000;

export type OccurrenceIndexJobSpec = {
  minCount: number;
  maxSample: number;
  /** When > 0, only the N most frequent words; otherwise `count > minCount`. */
  topWords: number;
};

export type OccurrenceIndexBuildRow = {
  status: "running" | "complete";
  spanishPath: string;
  job: OccurrenceIndexJobSpec;
  resumeByte: bigint;
  nextLineIndex: number;
  nextSerials: Record<number, number>;
};

type StoredBuildRow = {
  status: string;
  spanish_path: string;
  target_word_ids_json: string;
  resume_byte: string;
  next_line_index: number;
  next_serials_json: string;
  updated_at: string;
};

export function encodeOccurrenceJobSpec(job: OccurrenceIndexJobSpec) {
  return JSON.stringify(job);
}

export function decodeOccurrenceJobSpec(raw: string): OccurrenceIndexJobSpec {
  const parsed = JSON.parse(raw) as Partial<OccurrenceIndexJobSpec>;
  if (
    typeof parsed.minCount !== "number" ||
    typeof parsed.maxSample !== "number"
  ) {
    throw new Error(
      "Outdated occurrence index job metadata; change settings or set RESTART_FROM_SCRATCH",
    );
  }
  return {
    minCount: parsed.minCount,
    maxSample: parsed.maxSample,
    topWords: typeof parsed.topWords === "number" ? parsed.topWords : 0,
  };
}

export function keepProbability(corpusCount: number, maxSample: number) {
  if (corpusCount <= maxSample) {
    return 1;
  }
  return maxSample / corpusCount;
}

export function clearCorpusOccurrenceIndex(db: Database.Database) {
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.exec(`
    DROP TABLE IF EXISTS corpus_word_occurrences;
    CREATE TABLE corpus_word_occurrences (
      word_id INTEGER NOT NULL REFERENCES word_counts (word_id),
      occ_serial INTEGER NOT NULL,
      line_index INTEGER NOT NULL,
      occ_in_line INTEGER NOT NULL,
      PRIMARY KEY (word_id, occ_serial)
    );
    CREATE INDEX corpus_word_occurrences_line_idx
      ON corpus_word_occurrences (line_index);

    DROP TABLE IF EXISTS corpus_word_occurrence_words;
    CREATE TABLE corpus_word_occurrence_words (
      word_id INTEGER PRIMARY KEY REFERENCES word_counts (word_id),
      sample_count INTEGER NOT NULL DEFAULT 0,
      indexed_at TEXT NOT NULL
    );

    DELETE FROM corpus_occurrence_index_build WHERE id = 1;
  `);
}

export function isWordOccurrenceIndexed(
  db: Database.Database,
  wordId: number,
) {
  const row = db
    .prepare(
      "SELECT 1 AS ok FROM corpus_word_occurrence_words WHERE word_id = ? AND sample_count > 0",
    )
    .get(wordId) as { ok: 1 } | undefined;
  return row !== undefined;
}

export function getWordOccurrenceSampleCount(
  db: Database.Database,
  wordId: number,
) {
  const row = db
    .prepare(
      "SELECT sample_count FROM corpus_word_occurrence_words WHERE word_id = ?",
    )
    .get(wordId) as { sample_count: number } | undefined;
  return row?.sample_count ?? 0;
}

export function listIndexedOccurrenceWordIds(db: Database.Database) {
  const rows = db
    .prepare(
      "SELECT word_id FROM corpus_word_occurrence_words WHERE sample_count > 0 ORDER BY word_id",
    )
    .all() as { word_id: number }[];
  return rows.map((r) => r.word_id);
}

export function markWordsOccurrenceIndexed(
  db: Database.Database,
  samples: { wordId: number; sampleCount: number }[],
) {
  const insert = db.prepare(`
    INSERT INTO corpus_word_occurrence_words (word_id, sample_count, indexed_at)
    VALUES (?, ?, ?)
    ON CONFLICT(word_id) DO UPDATE SET
      sample_count = excluded.sample_count,
      indexed_at = excluded.indexed_at
  `);
  const now = new Date().toISOString();
  const mark = db.transaction((rows: { wordId: number; sampleCount: number }[]) => {
    for (const row of rows) {
      insert.run(row.wordId, row.sampleCount, now);
    }
  });
  mark(samples);
}

export function readOccurrenceIndexBuild(
  db: Database.Database,
): OccurrenceIndexBuildRow | undefined {
  const row = db
    .prepare("SELECT * FROM corpus_occurrence_index_build WHERE id = 1")
    .get() as StoredBuildRow | undefined;
  if (!row || row.updated_at === "") {
    return undefined;
  }
  const nextSerialsRaw = JSON.parse(row.next_serials_json) as Record<
    string,
    number
  >;
  const nextSerials: Record<number, number> = {};
  for (const [key, value] of Object.entries(nextSerialsRaw)) {
    nextSerials[Number(key)] = value;
  }
  return {
    status: row.status as OccurrenceIndexBuildRow["status"],
    spanishPath: row.spanish_path,
    job: decodeOccurrenceJobSpec(row.target_word_ids_json),
    resumeByte: BigInt(row.resume_byte),
    nextLineIndex: row.next_line_index,
    nextSerials,
  };
}

export function beginOccurrenceIndexBuild(
  db: Database.Database,
  job: {
    spanishPath: string;
    spec: OccurrenceIndexJobSpec;
    nextSerials: Record<number, number>;
  },
) {
  db.prepare("DELETE FROM corpus_occurrence_index_build WHERE id = 1").run();
  db.prepare(
    `INSERT INTO corpus_occurrence_index_build (
      id, status, spanish_path, target_word_ids_json,
      resume_byte, next_line_index, next_serials_json, updated_at
    ) VALUES (1, 'running', ?, ?, '0', 0, ?, ?)`,
  ).run(
    job.spanishPath,
    encodeOccurrenceJobSpec(job.spec),
    JSON.stringify(job.nextSerials),
    new Date().toISOString(),
  );
}

export function writeOccurrenceIndexCheckpoint(
  db: Database.Database,
  checkpoint: {
    resumeByte: bigint;
    nextLineIndex: number;
    nextSerials: Record<number, number>;
  },
) {
  db.prepare(
    `UPDATE corpus_occurrence_index_build SET
      resume_byte = ?,
      next_line_index = ?,
      next_serials_json = ?,
      updated_at = ?
    WHERE id = 1`,
  ).run(
    checkpoint.resumeByte.toString(),
    checkpoint.nextLineIndex,
    JSON.stringify(checkpoint.nextSerials),
    new Date().toISOString(),
  );
}

export function completeOccurrenceIndexBuild(db: Database.Database) {
  db.prepare(
    `UPDATE corpus_occurrence_index_build SET status = 'complete', updated_at = ? WHERE id = 1`,
  ).run(new Date().toISOString());
}

export function countOccurrenceRows(db: Database.Database, wordId: number) {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS n FROM corpus_word_occurrences WHERE word_id = ?",
    )
    .get(wordId) as { n: number };
  return row.n;
}

export function totalOccurrenceRows(db: Database.Database) {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM corpus_word_occurrences")
    .get() as { n: number };
  return row.n;
}
