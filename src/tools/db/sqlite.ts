import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const schemaVersion = 4;

const defaultDbPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../data/word-analysis.sqlite",
);

export function resolveAnalysisDbPath(dbPath?: string) {
  if (dbPath) {
    return path.resolve(dbPath);
  }
  const fromEnv = process.env.WORD_ANALYSIS_DB_PATH;
  if (fromEnv) {
    return path.resolve(fromEnv);
  }
  return path.resolve(defaultDbPath);
}

function applySchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS word_counts (
      word TEXT PRIMARY KEY NOT NULL,
      count INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS word_counts_count_idx ON word_counts (count DESC);

    CREATE TABLE IF NOT EXISTS word_count_build (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      status TEXT NOT NULL,
      side TEXT NOT NULL,
      english_path TEXT NOT NULL,
      spanish_path TEXT NOT NULL,
      max_lines INTEGER,
      file_index INTEGER NOT NULL DEFAULT 0,
      spanish_lines_done INTEGER NOT NULL DEFAULT 0,
      spanish_resume_byte TEXT NOT NULL DEFAULT '0',
      english_lines_done INTEGER NOT NULL DEFAULT 0,
      english_resume_byte TEXT NOT NULL DEFAULT '0',
      total_tokens INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS dictionary_headword_lookup (
      headword TEXT PRIMARY KEY NOT NULL,
      definition_count INTEGER NOT NULL,
      fetched_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dictionary_definitions (
      id INTEGER PRIMARY KEY,
      headword TEXT NOT NULL,
      part_of_speech TEXT NOT NULL,
      meaning TEXT NOT NULL,
      synonyms_json TEXT NOT NULL,
      examples_json TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS dictionary_definitions_headword_idx
      ON dictionary_definitions (headword);

    CREATE TABLE IF NOT EXISTS corpus_sense_picks (
      id INTEGER PRIMARY KEY,
      headword TEXT NOT NULL,
      spanish_marked TEXT NOT NULL,
      english TEXT NOT NULL,
      dictionary_definition_id INTEGER REFERENCES dictionary_definitions (id),
      corpus_line_index INTEGER NOT NULL,
      corpus_fingerprint_json TEXT NOT NULL,
      picked_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS corpus_sense_picks_dedup_idx
      ON corpus_sense_picks (headword, spanish_marked, english);
  `);

  db.prepare(
    "INSERT INTO schema_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(String(schemaVersion));
}

export function openAnalysisDb(dbPath?: string) {
  const resolved = resolveAnalysisDbPath(dbPath);
  mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new Database(resolved);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  applySchema(db);
  return db;
}
