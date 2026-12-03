import type Database from "better-sqlite3";

import { rebuildCorpusSenseEstimatedCounts } from "./corpusSenseEstimatedCounts.js";

export function clearCorpusSenseAnalysis(db: Database.Database) {
  const deletedPicks = (
    db
      .prepare("SELECT COUNT(*) AS n FROM corpus_sense_picks")
      .get() as { n: number }
  ).n;

  db.exec("DELETE FROM corpus_sense_picks");
  rebuildCorpusSenseEstimatedCounts(db);

  return { deletedPicks };
}