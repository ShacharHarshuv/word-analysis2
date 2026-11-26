import type Database from "better-sqlite3";

import { drawRandomWordOccurrence } from "../corpus/randomWordOccurrence.js";
import { isWordOccurrenceIndexed } from "../db/corpusOccurrenceIndex.js";
import { countCorpusSensePicks } from "../db/corpusSensePicks.js";
import { rebuildCorpusSenseEstimatedCountsForHeadword } from "../db/rebuildCorpusSenseEstimatedCountsForHeadword.js";
import { processCorpusSensePicks } from "./processCorpusSensePicks.js";
import { learnerLexiconCorpusHeadwords } from "./parseLearnerLexiconYaml.js";
import { reprocessHeadwordPicks } from "./reprocessHeadwordPicks.js";
import { syncLearnerLexiconFromFile } from "./syncLearnerLexicon.js";

const sampleTarget = 10;
const maxDrawAttemptsPerSample = 50;

export type SyncAndRunLexiconHeadwordResult =
  | {
      headword: string;
      synced: true;
      analyzed: false;
    }
  | {
      headword: string;
      synced: true;
      analyzed: true;
      totalPicks: number;
      newPicks: number;
      sampleTarget: number;
    };

export async function sampleLexiconHeadwordPicks(
  db: Database.Database,
  headword: string,
) {
  const normalized = headword.toLowerCase();
  let picks = countCorpusSensePicks(db, normalized);
  let newPicks = 0;
  const maxAttempts = sampleTarget * maxDrawAttemptsPerSample;
  let drawAttempts = 0;

  while (picks < sampleTarget && drawAttempts < maxAttempts) {
    drawAttempts += 1;
    const before = picks;
    const hit = await drawRandomWordOccurrence(db, normalized);
    await processCorpusSensePicks({
      headword: normalized,
      english: hit.english,
      spanish: hit.spanish,
      corpus: hit.corpus,
      occInLine: hit.occInLine,
    });
    picks = countCorpusSensePicks(db, normalized);
    newPicks += Math.max(0, picks - before);
  }

  return { totalPicks: picks, newPicks, sampleTarget };
}

export async function syncAndRunLexiconHeadword(
  db: Database.Database,
  headword: string,
) {
  const normalized = headword.toLowerCase();
  const lexicon = await syncLearnerLexiconFromFile(db, undefined, {
    clearPicksForHeadwords: [],
  });

  const wordRow = db
    .prepare("SELECT word_id FROM word_counts WHERE word = ?")
    .get(normalized) as { word_id: number } | undefined;
  if (!wordRow) {
    throw new Error(`"${normalized}" is not in word_counts`);
  }
  if (!isWordOccurrenceIndexed(db, wordRow.word_id)) {
    throw new Error(
      `"${normalized}" is not in the occurrence index — build index first`,
    );
  }

  const inLexicon = learnerLexiconCorpusHeadwords(lexicon).has(normalized);
  const existingPicks = countCorpusSensePicks(db, normalized);

  if (!inLexicon) {
    if (existingPicks > 0) {
      await reprocessHeadwordPicks(db, normalized);
      return {
        headword: normalized,
        synced: true,
        analyzed: true,
        totalPicks: countCorpusSensePicks(db, normalized),
        newPicks: 0,
        sampleTarget,
      } satisfies SyncAndRunLexiconHeadwordResult;
    }

    const { totalPicks, newPicks, sampleTarget: target } =
      await sampleLexiconHeadwordPicks(db, normalized);
    rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);
    return {
      headword: normalized,
      synced: true,
      analyzed: true,
      totalPicks,
      newPicks,
      sampleTarget: target,
    } satisfies SyncAndRunLexiconHeadwordResult;
  }

  db.prepare("DELETE FROM corpus_sense_picks WHERE headword = ?").run(normalized);
  db.prepare(
    "DELETE FROM corpus_sense_estimated_counts WHERE headword = ?",
  ).run(normalized);

  const { totalPicks, newPicks, sampleTarget: target } =
    await sampleLexiconHeadwordPicks(db, normalized);

  rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);

  return {
    headword: normalized,
    synced: true,
    analyzed: true,
    totalPicks,
    newPicks,
    sampleTarget: target,
  } satisfies SyncAndRunLexiconHeadwordResult;
}