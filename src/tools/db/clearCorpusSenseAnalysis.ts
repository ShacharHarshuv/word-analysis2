import type Database from "better-sqlite3";

import { rebuildCorpusSenseEstimatedCounts } from "./corpusSenseEstimatedCounts.js";

export function clearCorpusSenseAnalysis(db: Database.Database) {
  const deletedPicks = (
    db
      .prepare("SELECT COUNT(*) AS n FROM corpus_sense_picks")
      .get() as { n: number }
  ).n;
  const deletedDictionaryDefinitions = (
    db
      .prepare("SELECT COUNT(*) AS n FROM dictionary_definitions")
      .get() as { n: number }
  ).n;

  db.exec("DELETE FROM corpus_sense_picks");
  rebuildCorpusSenseEstimatedCounts(db);
  db.exec("DELETE FROM dictionary_sense_generated_examples");
  db.exec("DELETE FROM dictionary_surface_choices");
  db.exec("DELETE FROM dictionary_headword_lookup");
  db.exec("DELETE FROM dictionary_definitions");

  return { deletedPicks, deletedDictionaryDefinitions };
}