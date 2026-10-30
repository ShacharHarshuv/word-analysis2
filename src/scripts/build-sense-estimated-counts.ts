import "../loadEnv.js";

import { rebuildCorpusSenseEstimatedCounts } from "../tools/db/corpusSenseEstimatedCounts.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";

const db = openAnalysisDb();

const result = rebuildCorpusSenseEstimatedCounts(db);

console.log(
  `Sense estimated counts — ${result.headwordCount.toLocaleString()} headword(s), ` +
    `${result.rowCount.toLocaleString()} row(s) → ${db.name}`,
);

if (result.skippedHeadwordsMissingWordCount > 0) {
  console.log(
    `Skipped ${result.skippedHeadwordsMissingWordCount.toLocaleString()} headword(s) ` +
      "with picks but no word_counts row.",
  );
}

db.close();
