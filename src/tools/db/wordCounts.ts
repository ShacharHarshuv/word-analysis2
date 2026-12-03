import type Database from "better-sqlite3";

export function normalizeCountWord(word: string) {
  return word.normalize("NFC").toLowerCase();
}

export function getWordCountRow(db: Database.Database, word: string) {
  const key = normalizeCountWord(word);
  return db
    .prepare(
      "SELECT word_id, word, count FROM word_counts WHERE word = ?",
    )
    .get(key) as
    | { word_id: number; word: string; count: number }
    | undefined;
}

export function getWordCount(db: Database.Database, word: string) {
  return getWordCountRow(db, word)?.count ?? 0;
}

export function getTopWordCountRows(db: Database.Database, limit: number) {
  return db
    .prepare(
      "SELECT word_id, word, count FROM word_counts ORDER BY count DESC LIMIT ?",
    )
    .all(limit) as { word_id: number; word: string; count: number }[];
}

export function listWordCountsPage(
  db: Database.Database,
  offset: number,
  limit: number,
) {
  const total = (
    db.prepare("SELECT COUNT(*) AS total FROM word_counts").get() as {
      total: number;
    }
  ).total;
  const rows = db
    .prepare(
      "SELECT word, count FROM word_counts ORDER BY count DESC, word ASC LIMIT ? OFFSET ?",
    )
    .all(limit, offset) as { word: string; count: number }[];
  return { rows, total, offset, limit };
}

export function getWordCountRowById(db: Database.Database, wordId: number) {
  return db
    .prepare(
      "SELECT word_id, word, count FROM word_counts WHERE word_id = ?",
    )
    .get(wordId) as
    | { word_id: number; word: string; count: number }
    | undefined;
}
