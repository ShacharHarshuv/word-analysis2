import { performance } from "node:perf_hooks";

import { openAnalysisDb } from "../db/sqlite.js";
import {
  drawRandomWordOccurrence,
  prepareRandomWordOccurrenceLookup,
} from "./randomWordOccurrence.js";

const word = process.env.RANDOM_OCC_WORD ?? "de";
const samples = Number.parseInt(process.env.RANDOM_OCC_SAMPLES ?? "5000", 10);
const warmup = Number.parseInt(process.env.RANDOM_OCC_WARMUP ?? "200", 10);

const db = openAnalysisDb();

console.log(`Random occurrence draw — word "${word}", ${samples} samples\n`);

const drawPrepared = prepareRandomWordOccurrenceLookup(db);

for (let i = 0; i < warmup; i += 1) {
  drawPrepared(word);
}

const preparedStart = performance.now();
for (let i = 0; i < samples; i += 1) {
  drawPrepared(word);
}
const preparedMs = performance.now() - preparedStart;

console.log(
  `Prepared statements (DB only): ${samples} draws in ${preparedMs.toFixed(1)} ms ` +
    `(${(preparedMs / samples).toFixed(3)} ms/draw)`,
);

const fullStart = performance.now();
const last = await drawRandomWordOccurrence(db, word);
const oneMs = performance.now() - fullStart;

console.log(
  `Full draw (DB + corpus lines): ${oneMs.toFixed(2)} ms for one sample`,
);
console.log("Example:");
console.log("  line_index:", last.lineIndex);
console.log("  occ_serial:", last.occSerial, "occ_in_line:", last.occInLine);
console.log("  ES:", last.spanish.slice(0, 120));
console.log("  EN:", last.english.slice(0, 120));

db.close();
