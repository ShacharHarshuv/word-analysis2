import "../loadEnv.js";

import { openAnalysisDb } from "../tools/db/sqlite.js";
import { generateAndStoreDictionarySenseExamples } from "../tools/lexicon/generateAndStoreDictionarySenseExamples.js";

const exampleCount = 3;

const pairs = [
  { headword: "te", dictionaryDefinitionId: 401 },
  { headword: "a", dictionaryDefinitionId: 152 },
  { headword: "no", dictionaryDefinitionId: 27 },
  { headword: "del", dictionaryDefinitionId: 517 },
] as const;

const db = openAnalysisDb();

console.log(`Regenerating ${pairs.length} pair(s), ${exampleCount} examples each…\n`);

for (const pair of pairs) {
  const label = `${pair.headword} #${pair.dictionaryDefinitionId}`;
  process.stdout.write(`${label} … `);
  try {
    await generateAndStoreDictionarySenseExamples(db, {
      headword: pair.headword,
      dictionaryDefinitionId: pair.dictionaryDefinitionId,
      count: exampleCount,
      skipIfStored: false,
    });
    console.log("ok");
  } catch (err) {
    console.log("failed");
    console.error(err instanceof Error ? err.message : err);
  }
}

db.close();
