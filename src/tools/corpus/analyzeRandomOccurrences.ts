import type Database from "better-sqlite3";

import { countCorpusSensePicks } from "../db/corpusSensePicks.js";
import { isWordOccurrenceIndexed } from "../db/corpusOccurrenceIndex.js";
import { getTopWordCountRows } from "../db/wordCounts.js";
import { processCorpusSensePicks } from "../lexicon/processCorpusSensePicks.js";
import { drawRandomWordOccurrence } from "./randomWordOccurrence.js";
import {
  targetSamplesForCorpusCount,
  type CorpusSamplingOptions,
} from "./targetSamplesForCorpusCount.js";

const MAX_DRAW_ATTEMPTS_PER_SAMPLE = 50;

export type AnalyzeRandomOccurrencesOptions = {
  startIndex: number;
  endIndex: number;
} & CorpusSamplingOptions;

export type AnalyzeRandomOccurrencesProgress = {
  runPicks: number;
  totalNeeded: number;
  wordIndex: number;
  wordCount: number;
  rank: number;
  word: string;
  picks: number;
  targetSamples: number;
  status: string;
};

export type AnalyzeRandomOccurrencesResult = {
  totalNewOccurrences: number;
  totalSkippedWords: number;
  warnings: string[];
};

export function validateAnalyzeRandomOccurrencesOptions(
  options: AnalyzeRandomOccurrencesOptions,
) {
  if (options.startIndex < 1 || options.endIndex < options.startIndex) {
    throw new Error("startIndex must be ≥ 1 and endIndex must be ≥ startIndex");
  }
  if (options.samplesPerMillion < 0) {
    throw new Error("samplesPerMillion must be ≥ 0");
  }
  if (
    options.minSamplesPerWord < 0 ||
    options.maxSamplesPerWord < options.minSamplesPerWord
  ) {
    throw new Error(
      "minSamplesPerWord must be ≥ 0 and maxSamplesPerWord must be ≥ minSamplesPerWord",
    );
  }
}

export function buildAnalyzeRandomOccurrenceJobs(
  db: Database.Database,
  options: AnalyzeRandomOccurrencesOptions,
) {
  validateAnalyzeRandomOccurrencesOptions(options);
  const rankedWords = getTopWordCountRows(db, options.endIndex).slice(
    options.startIndex - 1,
  );

  return rankedWords.map((row, i) => {
    const rank = options.startIndex + i;
    const targetSamples = targetSamplesForCorpusCount(row.count, options);
    const indexed = isWordOccurrenceIndexed(db, row.word_id);
    const initialPicks = indexed ? countCorpusSensePicks(db, row.word) : 0;
    const needed = indexed ? Math.max(0, targetSamples - initialPicks) : 0;
    return {
      rank,
      word: row.word,
      wordId: row.word_id,
      corpusCount: row.count,
      targetSamples,
      indexed,
      initialPicks,
      needed,
    };
  });
}

export async function runAnalyzeRandomOccurrences(
  db: Database.Database,
  options: AnalyzeRandomOccurrencesOptions,
  onProgress?: (progress: AnalyzeRandomOccurrencesProgress) => void,
) {
  const jobs = buildAnalyzeRandomOccurrenceJobs(db, options);
  const totalNeeded = jobs.reduce((sum, job) => sum + job.needed, 0);
  let totalNewOccurrences = 0;
  let totalSkippedWords = 0;
  const warnings: string[] = [];
  let runPicks = 0;

  const emit = (
    job: (typeof jobs)[number],
    wordIndex: number,
    picks: number,
    status: string,
  ) => {
    onProgress?.({
      runPicks,
      totalNeeded,
      wordIndex,
      wordCount: jobs.length,
      rank: job.rank,
      word: job.word,
      picks,
      targetSamples: job.targetSamples,
      status,
    });
  };

  if (totalNeeded === 0) {
    return {
      totalNewOccurrences: 0,
      totalSkippedWords: jobs.filter((job) => job.indexed && job.needed === 0)
        .length,
      warnings: [],
    } satisfies AnalyzeRandomOccurrencesResult;
  }

  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i]!;
    const wordIndex = i + 1;

    if (!job.indexed) {
      emit(job, wordIndex, 0, "skip — not indexed");
      continue;
    }

    if (job.needed === 0) {
      totalSkippedWords += 1;
      emit(job, wordIndex, job.initialPicks, "skip — at target");
      continue;
    }

    let drawAttempts = 0;
    const maxAttempts = job.needed * MAX_DRAW_ATTEMPTS_PER_SAMPLE;
    let picks = job.initialPicks;

    emit(job, wordIndex, picks, "drawing");

    while (picks < job.targetSamples && drawAttempts < maxAttempts) {
      drawAttempts += 1;
      const before = picks;
      const hit = await drawRandomWordOccurrence(db, job.word);

      await processCorpusSensePicks({
        headword: job.word,
        english: hit.english,
        spanish: hit.spanish,
        corpus: hit.corpus,
        occInLine: hit.occInLine,
      });

      picks = countCorpusSensePicks(db, job.word);
      const newPicks = picks - before;
      if (newPicks > 0) {
        runPicks += newPicks;
        totalNewOccurrences += newPicks;
      }

      emit(job, wordIndex, picks, "drawing");
    }

    if (picks < job.targetSamples) {
      warnings.push(
        `#${job.rank} "${job.word}": ${picks}/${job.targetSamples} after ${drawAttempts} draw(s)`,
      );
    }
  }

  return {
    totalNewOccurrences,
    totalSkippedWords,
    warnings,
  } satisfies AnalyzeRandomOccurrencesResult;
}