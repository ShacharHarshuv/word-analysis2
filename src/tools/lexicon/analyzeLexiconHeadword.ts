import type Database from "better-sqlite3";

import { drawRandomWordOccurrence } from "../corpus/randomWordOccurrence.js";
import { isWordOccurrenceIndexed } from "../db/corpusOccurrenceIndex.js";
import { countCorpusSensePicks } from "../db/corpusSensePicks.js";
import { rebuildCorpusSenseEstimatedCountsForHeadword } from "../db/rebuildCorpusSenseEstimatedCountsForHeadword.js";
import { processCorpusSensePicks } from "./processCorpusSensePicks.js";
import { learnerLexiconCorpusHeadwords } from "./parseLearnerLexiconYaml.js";
import { reprocessHeadwordPicks } from "./reprocessHeadwordPicks.js";
import { sampleTargetForWordCount } from "./sampleTargetForWordCount.js";
import { syncLearnerLexiconFromFile } from "./syncLearnerLexicon.js";

const maxDrawAttemptsPerSample = 50;

function corpusCountFor(db: Database.Database, headword: string) {
  const row = db
    .prepare("SELECT count FROM word_counts WHERE word = ?")
    .get(headword.toLowerCase()) as { count: number } | undefined;
  return row?.count ?? 0;
}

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
  onPicksProgress?: (picks: number, pickTarget: number) => void,
) {
  const normalized = headword.toLowerCase();
  const sampleTarget = sampleTargetForWordCount(corpusCountFor(db, normalized));
  let picks = countCorpusSensePicks(db, normalized);
  let newPicks = 0;
  const maxAttempts = sampleTarget * maxDrawAttemptsPerSample;
  let drawAttempts = 0;

  onPicksProgress?.(picks, sampleTarget);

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
    onPicksProgress?.(picks, sampleTarget);
  }

  return { totalPicks: picks, newPicks, sampleTarget };
}

export async function syncAndRunLexiconHeadword(
  db: Database.Database,
  headword: string,
  onPicksProgress?: (picks: number, pickTarget: number) => void,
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

  const target = sampleTargetForWordCount(corpusCountFor(db, normalized));

  if (!inLexicon) {
    if (existingPicks > 0) {
      await reprocessHeadwordPicks(db, normalized, (done, total) => {
        onPicksProgress?.(done, total);
      });
      return {
        headword: normalized,
        synced: true,
        analyzed: true,
        totalPicks: countCorpusSensePicks(db, normalized),
        newPicks: 0,
        sampleTarget: target,
      } satisfies SyncAndRunLexiconHeadwordResult;
    }

    const sampled = await sampleLexiconHeadwordPicks(
      db,
      normalized,
      onPicksProgress,
    );
    rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);
    return {
      headword: normalized,
      synced: true,
      analyzed: true,
      totalPicks: sampled.totalPicks,
      newPicks: sampled.newPicks,
      sampleTarget: sampled.sampleTarget,
    } satisfies SyncAndRunLexiconHeadwordResult;
  }

  db.prepare("DELETE FROM corpus_sense_picks WHERE headword = ?").run(normalized);
  db.prepare(
    "DELETE FROM corpus_sense_estimated_counts WHERE headword = ?",
  ).run(normalized);

  const sampled = await sampleLexiconHeadwordPicks(db, normalized, onPicksProgress);

  rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);

  return {
    headword: normalized,
    synced: true,
    analyzed: true,
    totalPicks: sampled.totalPicks,
    newPicks: sampled.newPicks,
    sampleTarget: sampled.sampleTarget,
  } satisfies SyncAndRunLexiconHeadwordResult;
}