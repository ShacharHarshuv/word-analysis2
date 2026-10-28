import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAnalysisDb } from "../db/sqlite.js";
import { buildCorpusWordCounts, topWordCounts } from "./wordFrequency.js";

const sampleLines = 2_000;
const tempDir = mkdtempSync(path.join(tmpdir(), "word-analysis-db-"));
const dbPath = path.join(tempDir, "sample.sqlite");

try {
  const result = await buildCorpusWordCounts({
    maxLines: sampleLines,
    dbPath,
    progressBar: true,
  });

  console.log("Sample build:", result);

  const db = openAnalysisDb(dbPath);
  const top = topWordCounts(db, 15);
  db.close();

  console.log(`Top words (first ${sampleLines.toLocaleString()} Spanish lines):`);
  for (const { word, count } of top) {
    console.log(`  ${word.padEnd(20)} ${count.toLocaleString()}`);
  }
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
