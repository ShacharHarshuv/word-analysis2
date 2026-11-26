import { openAnalysisDb } from "../tools/db/sqlite.js";
import { syncLearnerLexiconFromFile } from "../tools/lexicon/syncLearnerLexicon.js";

const db = openAnalysisDb();
const lexicon = await syncLearnerLexiconFromFile(db);

console.log(
  `Learner lexicon — ${lexicon.size} entry(s) → ${db.name}`,
);

db.close();