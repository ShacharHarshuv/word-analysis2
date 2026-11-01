import type Database from "better-sqlite3";

const insertForHeadwordSql = `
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
    WHERE headword = ?
    GROUP BY headword, dictionary_definition_id
  ) AS sense_counts
  INNER JOIN (
    SELECT headword, COUNT(*) AS pick_count
    FROM corpus_sense_picks
    WHERE headword = ?
    GROUP BY headword
  ) AS totals ON totals.headword = sense_counts.headword
  INNER JOIN word_counts ON word_counts.word = sense_counts.headword
`;

export function rebuildCorpusSenseEstimatedCountsForHeadword(
  db: Database.Database,
  headword: string,
) {
  const normalized = headword.toLowerCase();
  const rebuild = db.transaction(() => {
    db.prepare(
      "DELETE FROM corpus_sense_estimated_counts WHERE headword = ?",
    ).run(normalized);
    db.prepare(insertForHeadwordSql).run(normalized, normalized);
  });
  rebuild();
}
