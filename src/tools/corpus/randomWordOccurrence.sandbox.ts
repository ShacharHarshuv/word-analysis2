import { openAnalysisDb } from "../db/sqlite.js";
import { drawRandomWordOccurrence } from "./randomWordOccurrence.js";

const word = "melancolico";

const db = openAnalysisDb();
const hit = await drawRandomWordOccurrence(db, word);

console.log(`Random occurrence — "${word}"\n`);
console.log("  line_index:", hit.lineIndex);
console.log("  occ_serial:", hit.occSerial, "occ_in_line:", hit.occInLine);
console.log("  ES:", hit.spanish);
console.log("  EN:", hit.english);

db.close();
