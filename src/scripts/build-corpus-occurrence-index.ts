import "../loadEnv.js";

import { buildCorpusOccurrenceIndex } from "../tools/corpus/buildOccurrenceIndex.js";

/** Include words with corpus count greater than this (when TOP_WORDS is 0). */
const COUNT_THRESHOLD = 500;

/** When > 0, index only the N most frequent words and ignore COUNT_THRESHOLD. */
const TOP_WORDS = 0;

/** Bernoulli cap: store at most ~this many random occurrences per word. */
const MAX_SAMPLES_PER_WORD = 500_000;

/** Set true to discard a partial checkpoint and scan from line 0. */
const RESTART_FROM_SCRATCH = false;

try {
  const result = await buildCorpusOccurrenceIndex({
    minCount: COUNT_THRESHOLD,
    topWords: TOP_WORDS,
    maxSample: MAX_SAMPLES_PER_WORD,
    progressBar: true,
    forceRestart: RESTART_FROM_SCRATCH,
  });

  if (result.resumed) {
    console.log("Resumed interrupted occurrence index build.");
  }
  const scope =
    TOP_WORDS > 0 ? `top ${TOP_WORDS} words` : `count > ${COUNT_THRESHOLD}`;
  console.log(
    `Done: ${scope}, ~${MAX_SAMPLES_PER_WORD.toLocaleString()} samples/word (Bernoulli), ` +
      `${result.indexedWordIds.length.toLocaleString()} words, ` +
      `${result.occurrenceRows.toLocaleString()} stored rows → ${result.dbPath}`
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
