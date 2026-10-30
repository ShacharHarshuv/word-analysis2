import type Database from "better-sqlite3";

export type RebuildCorpusSenseEstimatedCountsResult = {
  headwordCount: number;
  rowCount: number;
  skippedHeadwordsMissingWordCount: number;
};

const createTableSql = `
  CREATE TABLE corpus_sense_estimated_counts (
    headword TEXT NOT NULL,
    dictionary_definition_id INTEGER REFERENCES dictionary_definitions (id),
    estimated_count INTEGER NOT NULL
  );

  CREATE INDEX corpus_sense_estimated_counts_headword_idx
    ON corpus_sense_estimated_counts (headword);
`;

const insertSql = `
  INSERT INTO corpus_sense_estimated_counts (
    headword,
    dictionary_definition_id,
    estimated_count
  )
  SELECT
    sense_counts.headword,
    sense_counts.dictionary_definition_id,
    CAST(
      ROUND(
        1.0 * sense_counts.pick_count * word_counts.count / totals.pick_count
      ) AS INTEGER
    ) AS estimated_count
  FROM (
    SELECT
      headword,
      dictionary_definition_id,
      COUNT(*) AS pick_count
    FROM corpus_sense_picks
    GROUP BY headword, dictionary_definition_id
  ) AS sense_counts
  INNER JOIN (
    SELECT headword, COUNT(*) AS pick_count
    FROM corpus_sense_picks
    GROUP BY headword
  ) AS totals ON totals.headword = sense_counts.headword
  INNER JOIN word_counts ON word_counts.word = sense_counts.headword
`;

export function rebuildCorpusSenseEstimatedCounts(db: Database.Database) {
  const headwordsInPicks = (
    db
      .prepare("SELECT COUNT(DISTINCT headword) AS n FROM corpus_sense_picks")
      .get() as { n: number }
  ).n;

  const headwordsWithCounts = (
    db
      .prepare(
        `
        SELECT COUNT(DISTINCT corpus_sense_picks.headword) AS n
        FROM corpus_sense_picks
        INNER JOIN word_counts ON word_counts.word = corpus_sense_picks.headword
      `,
      )
      .get() as { n: number }
  ).n;

  const rebuild = db.transaction(() => {
    db.exec("DROP TABLE IF EXISTS corpus_sense_estimated_counts;");
    db.exec(createTableSql);
    db.exec(insertSql);
  });

  rebuild();

  const rowCount = (
    db
      .prepare("SELECT COUNT(*) AS n FROM corpus_sense_estimated_counts")
      .get() as { n: number }
  ).n;

  return {
    headwordCount: headwordsWithCounts,
    rowCount,
    skippedHeadwordsMissingWordCount:
      headwordsInPicks - headwordsWithCounts,
  } satisfies RebuildCorpusSenseEstimatedCountsResult;
}
