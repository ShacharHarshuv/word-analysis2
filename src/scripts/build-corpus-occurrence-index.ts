import "../loadEnv.js";

import { buildCorpusOccurrenceIndex } from "../tools/corpus/buildOccurrenceIndex.js";
import {
  defaultOccurrenceMaxSample,
  defaultOccurrenceMinCount,
} from "../tools/db/corpusOccurrenceIndex.js";

function readIntFlag(name: string, fallback: number) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") {
    return fallback;
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer when set`);
  }
  return value;
}

const minCount = readIntFlag(
  "WORD_OCCURRENCE_MIN_COUNT",
  defaultOccurrenceMinCount,
);
const maxSample = readIntFlag(
  "WORD_OCCURRENCE_MAX_SAMPLE",
  defaultOccurrenceMaxSample,
);

const maxLinesRaw = process.env.WORD_OCCURRENCE_MAX_LINES;
const maxLines =
  maxLinesRaw !== undefined && maxLinesRaw !== ""
    ? Number.parseInt(maxLinesRaw, 10)
    : undefined;
if (
  maxLinesRaw !== undefined &&
  maxLinesRaw !== "" &&
  (!maxLines || maxLines <= 0)
) {
  throw new Error("WORD_OCCURRENCE_MAX_LINES must be a positive integer when set");
}

const fromScratch = process.env.WORD_OCCURRENCE_NO_SCRATCH !== "1";
const vacuum = process.env.WORD_OCCURRENCE_VACUUM === "1";

try {
  const result = await buildCorpusOccurrenceIndex({
    minCount,
    maxSample,
    maxLines,
    fromScratch,
    vacuum,
    progressBar: true,
    forceRestart: process.env.WORD_OCCURRENCE_FORCE_RESTART === "1",
  });

  if (result.resumed) {
    console.log("Resumed interrupted occurrence index build.");
  }
  console.log(
    `Done: ${result.indexedWordIds.length.toLocaleString()} words (count > ${minCount}), ` +
      `Bernoulli cap ~${maxSample.toLocaleString()}/word, ` +
      `${result.occurrenceRows.toLocaleString()} stored rows → ${result.dbPath}`,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
