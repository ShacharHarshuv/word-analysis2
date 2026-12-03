import "../loadEnv.js";

import { clearCorpusSenseAnalysis } from "../tools/db/clearCorpusSenseAnalysis.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";

const db = openAnalysisDb();
const { deletedPicks } = clearCorpusSenseAnalysis(db);
console.log(
  `Cleared corpus sense analysis — ${deletedPicks.toLocaleString()} pick(s) deleted → ${db.name}`,
);
db.close();