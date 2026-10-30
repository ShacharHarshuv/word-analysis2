import "../loadEnv.js";

import { copyFileSync, renameSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

import { clearCorpusOccurrenceIndex } from "../tools/db/corpusOccurrenceIndex.js";
import { openAnalysisDb, resolveAnalysisDbPath } from "../tools/db/sqlite.js";

const dbPath = resolveAnalysisDbPath();
const dir = path.dirname(dbPath);
const compactPath = path.join(dir, "word-analysis.compact.sqlite");
const backupPath = path.join(dir, "word-analysis.sqlite.pre-clean-backup");

function sizeGb(filePath: string) {
  return (statSync(filePath).size / 1e9).toFixed(2);
}

console.log(`Cleaning occurrence index from ${dbPath} (${sizeGb(dbPath)} GB)`);
console.log("Dropping occurrence tables (no corpus rescan)…");

const db = openAnalysisDb(dbPath);
clearCorpusOccurrenceIndex(db);

const vacuumTarget = compactPath.replace(/'/g, "''");
console.log("Writing compact database (VACUUM INTO)…");
db.exec(`VACUUM INTO '${vacuumTarget}'`);
db.close();

console.log(`Compact file: ${compactPath} (${sizeGb(compactPath)} GB)`);

try {
  renameSync(dbPath, backupPath);
} catch {
  copyFileSync(dbPath, backupPath);
  unlinkSync(dbPath);
}

for (const suffix of ["-wal", "-shm"]) {
  try {
    unlinkSync(dbPath + suffix);
  } catch {
    /* optional */
  }
}

renameSync(compactPath, dbPath);

console.log(`Done. Active DB: ${dbPath} (${sizeGb(dbPath)} GB)`);
console.log(`Previous file kept at: ${backupPath} (${sizeGb(backupPath)} GB)`);
console.log(
  "Delete the backup when you are satisfied. Occurrence index is removed; word_counts and other tables are kept.",
);
