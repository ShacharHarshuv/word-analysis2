import "../loadEnv.js";

import { mergeCompoundCounts } from "../tools/corpus/mergeCompoundCounts.js";
import { buildCorpusWordCounts } from "../tools/corpus/wordFrequency.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";
import { language } from "../tools/language.js";

const maxLinesRaw = process.env.WORD_COUNT_MAX_LINES;
const maxLines =
  maxLinesRaw !== undefined && maxLinesRaw !== ""
    ? Number.parseInt(maxLinesRaw, 10)
    : undefined;

if (maxLinesRaw && (!maxLines || maxLines <= 0)) {
  throw new Error("WORD_COUNT_MAX_LINES must be a positive integer when set");
}

const result = await buildCorpusWordCounts({
  maxLines,
  progressBar: true,
  forceRestart: process.env.WORD_COUNT_FORCE_RESTART === "1",
});

if (result.resumed) {
  console.log("Resumed interrupted build from checkpoint (word_counts not cleared).");
} else {
  console.log("Started fresh build (cleared word_counts and checkpoint).");
}

console.log(
  `Done: ${result.lineCount.toLocaleString()} lines, ` +
    `${result.totalTokens.toLocaleString()} tokens, ` +
    `${result.uniqueWords.toLocaleString()} unique words → ${result.dbPath}`,
);

if (language.splitsWords) {
  const db = openAnalysisDb();
  const compounds = await mergeCompoundCounts(db);
  console.log(`Merged ${compounds.length.toLocaleString()} compounds into their parts.`);
  db.close();
}
