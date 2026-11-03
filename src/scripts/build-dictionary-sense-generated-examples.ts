import "../loadEnv.js";

import { listCorpusSensePairsPendingGeneratedExamples } from "../tools/db/dictionarySenseGeneratedExamples.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";
import { generateAndStoreDictionarySenseExamples } from "../tools/lexicon/generateAndStoreDictionarySenseExamples.js";

const exampleCount = 3;
const pairLimit: number | undefined = 562;
const force = process.argv.includes("--force");

const db = openAnalysisDb();

let pairs = listCorpusSensePairsPendingGeneratedExamples(db);
if (force) {
  pairs = db
    .prepare(
      `
    SELECT headword, dictionary_definition_id, estimated_count
    FROM corpus_sense_estimated_counts
    WHERE dictionary_definition_id IS NOT NULL
    ORDER BY estimated_count DESC, headword ASC, dictionary_definition_id ASC
  `
    )
    .all() as typeof pairs;
}

if (pairLimit !== undefined) {
  pairs = pairs.slice(0, pairLimit);
}

console.log(
  `Generating learner examples (${exampleCount} each) for ${pairs.length.toLocaleString()} headword×sense pair(s)…\n`
);

let generated = 0;
let skipped = 0;
let failed = 0;

for (const [i, pair] of pairs.entries()) {
  const label = `${pair.headword} #${pair.dictionary_definition_id} (est. ${pair.estimated_count.toLocaleString()})`;
  process.stdout.write(`[${i + 1}/${pairs.length}] ${label} … `);
  try {
    const outcome = await generateAndStoreDictionarySenseExamples(db, {
      headword: pair.headword,
      dictionaryDefinitionId: pair.dictionary_definition_id,
      count: exampleCount,
      skipIfStored: !force,
    });
    if (outcome.skipped) {
      skipped += 1;
      console.log("skipped (already stored)");
    } else {
      generated += 1;
      console.log("ok");
    }
  } catch (err) {
    failed += 1;
    console.log("failed");
    console.error(err instanceof Error ? err.message : err);
  }
}

console.log(
  `\nDone — generated ${generated}, skipped ${skipped}, failed ${failed}.`
);

db.close();
