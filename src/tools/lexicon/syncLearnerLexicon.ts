import { readFile } from "node:fs/promises";

import type Database from "better-sqlite3";

import {
  storeSurfaceDictionaryLookup,
  type SurfaceDictionaryChoice,
} from "../db/dictionaryDefinitions.js";
import type { DictionaryDefinition } from "./dictionaryDefinitions.js";
import { learnerLexiconLookupAliases } from "./learnerLexiconLookupAliases.js";
import { defaultLearnerLexiconPath } from "./learnerLexiconPaths.js";
import {
  learnerLexiconCorpusHeadwords,
  parseLearnerLexiconYaml,
  type LearnerLexicon,
} from "./parseLearnerLexiconYaml.js";

const learnerPartOfSpeech = "sense";

export async function loadLearnerLexiconFromFile(path = defaultLearnerLexiconPath) {
  const content = await readFile(path, "utf8");
  return parseLearnerLexiconYaml(content);
}

export type SyncLearnerLexiconOptions = {
  /** Headwords whose corpus_sense_picks / counts are cleared before sync. Default: none. */
  clearPicksForHeadwords?: readonly string[];
};

export function syncLearnerLexicon(
  db: Database.Database,
  lexicon: LearnerLexicon,
  options?: SyncLearnerLexiconOptions,
) {
  const corpusHeadwords = options?.clearPicksForHeadwords ?? [];

  const sync = db.transaction(() => {
    if (corpusHeadwords.length > 0) {
      const placeholders = corpusHeadwords.map(() => "?").join(", ");
      db.prepare(
        `DELETE FROM corpus_sense_picks WHERE headword IN (${placeholders})`,
      ).run(...corpusHeadwords);
      db.prepare(
        `DELETE FROM corpus_sense_estimated_counts WHERE headword IN (${placeholders})`,
      ).run(...corpusHeadwords);
    }

    purgeLexiconEntriesNotInYaml(db, lexicon);

    for (const [headword, glosses] of lexicon) {
      storeLearnerLexiconEntry(db, headword, glosses);
    }

    for (const [surface, lemma] of Object.entries(learnerLexiconLookupAliases)) {
      const choices = surfaceChoicesForHeadword(db, lemma);
      if (choices.length > 0) {
        storeSurfaceDictionaryLookup(db, surface, choices);
      }
    }
  });

  sync();
}

export async function syncLearnerLexiconFromFile(
  db: Database.Database,
  path = defaultLearnerLexiconPath,
  options?: SyncLearnerLexiconOptions,
) {
  const lexicon = await loadLearnerLexiconFromFile(path);
  syncLearnerLexicon(db, lexicon, options);
  return lexicon;
}

function purgeLexiconEntriesNotInYaml(
  db: Database.Database,
  lexicon: LearnerLexicon,
) {
  const yamlKeys = new Set(lexicon.keys());
  const rows = db
    .prepare(`SELECT DISTINCT headword FROM dictionary_headword_lookup`)
    .all() as { headword: string }[];
  for (const row of rows) {
    const key = row.headword.toLowerCase();
    if (yamlKeys.has(key)) {
      continue;
    }
    clearLearnerLexiconEntry(db, key);
  }
}

function deleteDefinitionDependents(db: Database.Database, definitionIds: number[]) {
  if (definitionIds.length === 0) {
    return;
  }
  const placeholders = definitionIds.map(() => "?").join(", ");
  db.prepare(
    `DELETE FROM corpus_sense_picks WHERE dictionary_definition_id IN (${placeholders})`,
  ).run(...definitionIds);
  db.prepare(
    `DELETE FROM dictionary_sense_generated_examples WHERE dictionary_definition_id IN (${placeholders})`,
  ).run(...definitionIds);
  db.prepare(
    `DELETE FROM corpus_sense_estimated_counts WHERE dictionary_definition_id IN (${placeholders})`,
  ).run(...definitionIds);
  db.prepare(
    `DELETE FROM dictionary_surface_choices WHERE dictionary_definition_id IN (${placeholders})`,
  ).run(...definitionIds);
}

function definitionIdsForHeadwordWhere(
  db: Database.Database,
  headword: string,
  whereSql: string,
  ...params: unknown[]
) {
  return (
    db
      .prepare(
        `SELECT id FROM dictionary_definitions WHERE headword = ? AND (${whereSql})`,
      )
      .all(headword, ...params) as { id: number }[]
  ).map((row) => row.id);
}

function clearLearnerLexiconEntry(db: Database.Database, headword: string) {
  const key = headword.toLowerCase();
  const definitionIds = (
    db
      .prepare(`SELECT id FROM dictionary_definitions WHERE headword = ?`)
      .all(key) as { id: number }[]
  ).map((row) => row.id);
  deleteDefinitionDependents(db, definitionIds);
  db.prepare(
    "DELETE FROM dictionary_surface_choices WHERE surface_headword = ?",
  ).run(key);
  db.prepare("DELETE FROM dictionary_definitions WHERE headword = ?").run(key);
  db.prepare(
    "DELETE FROM dictionary_headword_lookup WHERE headword = ?",
  ).run(key);
}

function storeLearnerLexiconEntry(
  db: Database.Database,
  headword: string,
  glosses: readonly string[],
) {
  const key = headword.toLowerCase();
  const fetchedAt = new Date().toISOString();

  const findByIndex = db.prepare(`
    SELECT id FROM dictionary_definitions
    WHERE headword = ? AND sense_index = ?
  `);
  const insertDef = db.prepare(`
    INSERT INTO dictionary_definitions (
      headword, part_of_speech, meaning, synonyms_json, examples_json, sense_index
    ) VALUES (?, ?, ?, '[]', '[]', ?)
  `);
  const updateMeaning = db.prepare(`
    UPDATE dictionary_definitions SET meaning = ? WHERE id = ?
  `);

  const storeDefs = db.transaction(() => {
    const choices: SurfaceDictionaryChoice[] = [];
    for (let senseIndex = 0; senseIndex < glosses.length; senseIndex += 1) {
      const meaning = glosses[senseIndex]!;
      const existing = findByIndex.get(key, senseIndex) as
        | { id: number }
        | undefined;
      const definitionId =
        existing?.id ??
        Number(
          insertDef.run(key, learnerPartOfSpeech, meaning, senseIndex)
            .lastInsertRowid,
        );
      if (existing) {
        updateMeaning.run(meaning, definitionId);
      }

      const definition = learnerDefinition(key, meaning);
      choices.push({ definition });
    }

    const staleIds = [
      ...definitionIdsForHeadwordWhere(
        db,
        key,
        "sense_index >= ?",
        glosses.length,
      ),
      ...definitionIdsForHeadwordWhere(db, key, "sense_index IS NULL"),
    ];
    deleteDefinitionDependents(db, staleIds);
    if (staleIds.length > 0) {
      const placeholders = staleIds.map(() => "?").join(", ");
      db.prepare(
        `DELETE FROM dictionary_definitions WHERE id IN (${placeholders})`,
      ).run(...staleIds);
    }

    db.prepare(`
      INSERT INTO dictionary_headword_lookup (headword, definition_count, fetched_at)
      VALUES (?, ?, ?)
      ON CONFLICT(headword) DO UPDATE SET
        definition_count = excluded.definition_count,
        fetched_at = excluded.fetched_at
    `).run(key, glosses.length, fetchedAt);

    return choices;
  });

  const choices = storeDefs();
  storeSurfaceDictionaryLookup(db, key, choices);
}

function surfaceChoicesForHeadword(db: Database.Database, headword: string) {
  const key = headword.toLowerCase();
  const rows = db
    .prepare(
      `
    SELECT meaning FROM dictionary_definitions
    WHERE headword = ?
    ORDER BY sense_index ASC, id ASC
  `,
    )
    .all(key) as { meaning: string }[];
  return rows.map((row) => ({
    definition: learnerDefinition(key, row.meaning),
  }));
}

function learnerDefinition(
  headword: string,
  meaning: string,
): DictionaryDefinition {
  return {
    word: headword,
    partOfSpeech: learnerPartOfSpeech,
    meaning,
    synonyms: [],
    examples: [],
  };
}