import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { clearCorpusOccurrenceIndex } from "./corpusOccurrenceIndex.js";

export const schemaVersion = 9;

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

function wordCountsHasWordId(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(word_counts)").all() as {
    name: string;
  }[];
  return columns.some((column) => column.name === "word_id");
}

function migrateToV5(db: Database.Database) {
  if (!wordCountsHasWordId(db)) {
    db.exec(`
      CREATE TABLE word_counts_v5 (
        word_id INTEGER PRIMARY KEY AUTOINCREMENT,
        word TEXT NOT NULL UNIQUE,
        count INTEGER NOT NULL
      );
      INSERT INTO word_counts_v5 (word, count)
      SELECT word, count FROM word_counts ORDER BY word;
      DROP TABLE word_counts;
      ALTER TABLE word_counts_v5 RENAME TO word_counts;
      CREATE INDEX IF NOT EXISTS word_counts_count_idx ON word_counts (count DESC);
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS corpus_word_occurrences (
      word_id INTEGER NOT NULL REFERENCES word_counts (word_id),
      occ_serial INTEGER NOT NULL,
      line_index INTEGER NOT NULL,
      occ_in_line INTEGER NOT NULL,
      PRIMARY KEY (word_id, occ_serial)
    );

    CREATE INDEX IF NOT EXISTS corpus_word_occurrences_line_idx
      ON corpus_word_occurrences (line_index);

    CREATE TABLE IF NOT EXISTS corpus_word_occurrence_words (
      word_id INTEGER PRIMARY KEY REFERENCES word_counts (word_id),
      sample_count INTEGER NOT NULL DEFAULT 0,
      indexed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corpus_occurrence_index_build (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      status TEXT NOT NULL,
      spanish_path TEXT NOT NULL,
      target_word_ids_json TEXT NOT NULL,
      resume_byte TEXT NOT NULL DEFAULT '0',
      next_line_index INTEGER NOT NULL DEFAULT 0,
      next_serials_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT ''
    );
  `);

  migrateToV6(db);
}

function occurrenceWordsHasSampleCount(db: Database.Database) {
  const columns = db
    .prepare("PRAGMA table_info(corpus_word_occurrence_words)")
    .all() as { name: string }[];
  return columns.some((column) => column.name === "sample_count");
}

function surfaceChoicesTableExists(db: Database.Database) {
  const row = db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'dictionary_surface_choices'",
    )
    .get();
  return row !== undefined;
}

function migrateToV6(db: Database.Database) {
  if (!occurrenceWordsHasSampleCount(db)) {
    db.exec(`
      ALTER TABLE corpus_word_occurrence_words
      ADD COLUMN sample_count INTEGER NOT NULL DEFAULT 0;
    `);
  }

  migrateToV7(db);
}

function generatedExamplesTableExists(db: Database.Database) {
  const row = db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'dictionary_sense_generated_examples'",
    )
    .get();
  return row !== undefined;
}

function migrateToV7(db: Database.Database) {
  if (!surfaceChoicesTableExists(db)) {
    db.exec(`
      CREATE TABLE dictionary_surface_choices (
        surface_headword TEXT NOT NULL,
        dictionary_definition_id INTEGER NOT NULL REFERENCES dictionary_definitions (id),
        sort_order INTEGER NOT NULL,
        inflection_note TEXT,
        PRIMARY KEY (surface_headword, dictionary_definition_id)
      );

      CREATE INDEX dictionary_surface_choices_headword_idx
        ON dictionary_surface_choices (surface_headword);
    `);
  }

  migrateToV8(db);
}

function definitionsHaveSenseIndex(db: Database.Database) {
  const columns = db
    .prepare("PRAGMA table_info(dictionary_definitions)")
    .all() as { name: string }[];
  return columns.some((column) => column.name === "sense_index");
}

function migrateToV8(db: Database.Database) {
  if (!generatedExamplesTableExists(db)) {
    db.exec(`
      CREATE TABLE dictionary_sense_generated_examples (
        headword TEXT NOT NULL,
        dictionary_definition_id INTEGER NOT NULL REFERENCES dictionary_definitions (id),
        inflected TEXT NOT NULL,
        examples_json TEXT NOT NULL,
        generated_at TEXT NOT NULL,
        PRIMARY KEY (headword, dictionary_definition_id)
      );

      CREATE INDEX dictionary_sense_generated_examples_generated_at_idx
        ON dictionary_sense_generated_examples (generated_at DESC);
    `);
  }

  migrateToV9(db);
}

function migrateToV9(db: Database.Database) {
  if (!definitionsHaveSenseIndex(db)) {
    db.exec(`
      ALTER TABLE dictionary_definitions ADD COLUMN sense_index INTEGER;
      CREATE UNIQUE INDEX IF NOT EXISTS dictionary_definitions_headword_sense_idx
        ON dictionary_definitions (headword, sense_index)
        WHERE sense_index IS NOT NULL;
    `);
  }

  db.prepare(
    "INSERT INTO schema_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(String(schemaVersion));
}

function applySchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS word_counts (
      word_id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT NOT NULL UNIQUE,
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

    CREATE TABLE IF NOT EXISTS corpus_sense_estimated_counts (
      headword TEXT NOT NULL,
      dictionary_definition_id INTEGER REFERENCES dictionary_definitions (id),
      estimated_count INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS corpus_sense_estimated_counts_headword_idx
      ON corpus_sense_estimated_counts (headword);

    CREATE TABLE IF NOT EXISTS dictionary_sense_generated_examples (
      headword TEXT NOT NULL,
      dictionary_definition_id INTEGER NOT NULL REFERENCES dictionary_definitions (id),
      inflected TEXT NOT NULL,
      examples_json TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      PRIMARY KEY (headword, dictionary_definition_id)
    );

    CREATE INDEX IF NOT EXISTS dictionary_sense_generated_examples_generated_at_idx
      ON dictionary_sense_generated_examples (generated_at DESC);
  `);

  migrateToV5(db);
}

export function openAnalysisDb(dbPath?: string) {
  const resolved = resolveAnalysisDbPath(dbPath);
  mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new Database(resolved);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("cache_size = -64000");
  applySchema(db);
  return db;
}

export { clearCorpusOccurrenceIndex };
