import type Database from "better-sqlite3";

import { isWordOccurrenceIndexed } from "../db/corpusOccurrenceIndex.js";
import { countCorpusSensePicks } from "../db/corpusSensePicks.js";
import { rebuildCorpusSenseEstimatedCounts } from "../db/corpusSenseEstimatedCounts.js";
import {
  learnerLexiconCorpusHeadwords,
  type LearnerLexicon,
} from "./parseLearnerLexiconYaml.js";
import { sampleLexiconHeadwordPicks } from "./analyzeLexiconHeadword.js";
import { sampleTargetForWordCount } from "./sampleTargetForWordCount.js";
import {
  loadLearnerLexiconFromFile,
  syncLearnerLexicon,
} from "./syncLearnerLexicon.js";

export type ReanalyzeAllLexiconHeadwordsResult = {
  headwordCount: number;
  sampled: number;
  skippedNotIndexed: number;
  pickCount: number;
};

export type ReanalyzeAllLexiconProgress = {
  headword: string;
  picks: number;
  pickTarget: number;
  wordsCompleted: number;
  wordCount: number;
  overallPicks: number;
  overallPickTarget: number;
};

export async function reanalyzeAllLexiconHeadwords(
  db: Database.Database,
  onProgress?: (progress: ReanalyzeAllLexiconProgress) => void,
) {
  const lexicon: LearnerLexicon = await loadLearnerLexiconFromFile();
  syncLearnerLexicon(db, lexicon, {
    clearPicksForHeadwords: [...learnerLexiconCorpusHeadwords(lexicon)],
  });

  const corpusHeadwords = [...learnerLexiconCorpusHeadwords(lexicon)].sort(
    (a, b) => wordCountFor(db, b) - wordCountFor(db, a),
  );

  let sampled = 0;
  let skippedNotIndexed = 0;
  let pickCount = 0;
  let wordsCompleted = 0;
  const wordCount = corpusHeadwords.length;
  let completedPickUnits = 0;

  const overallPickTarget = corpusHeadwords.reduce((sum, headword) => {
    const normalized = headword.toLowerCase();
    const pickTarget = sampleTargetForWordCount(wordCountFor(db, normalized));
    const wordRow = db
      .prepare("SELECT word_id FROM word_counts WHERE word = ?")
      .get(normalized) as { word_id: number } | undefined;
    if (!wordRow || !isWordOccurrenceIndexed(db, wordRow.word_id)) {
      return sum;
    }
    return sum + pickTarget;
  }, 0);

  const emit = (
    headword: string,
    picks: number,
    pickTarget: number,
  ) => {
    onProgress?.({
      headword,
      picks,
      pickTarget,
      wordsCompleted,
      wordCount,
      overallPicks: completedPickUnits + picks,
      overallPickTarget,
    });
  };

  for (const headword of corpusHeadwords) {
    const normalized = headword.toLowerCase();
    const pickTarget = sampleTargetForWordCount(wordCountFor(db, normalized));
    const wordRow = db
      .prepare("SELECT word_id FROM word_counts WHERE word = ?")
      .get(normalized) as { word_id: number } | undefined;
    if (!wordRow || !isWordOccurrenceIndexed(db, wordRow.word_id)) {
      skippedNotIndexed += 1;
      wordsCompleted += 1;
      emit(normalized, 0, pickTarget);
      continue;
    }

    const result = await sampleLexiconHeadwordPicks(db, normalized, (picks, target) => {
      emit(normalized, picks, target);
    });
    sampled += 1;
    pickCount += result.totalPicks;
    wordsCompleted += 1;
    emit(
      normalized,
      countCorpusSensePicks(db, normalized),
      result.sampleTarget,
    );
    completedPickUnits += result.sampleTarget;
  }

  rebuildCorpusSenseEstimatedCounts(db);

  return {
    headwordCount: wordCount,
    sampled,
    skippedNotIndexed,
    pickCount,
  } satisfies ReanalyzeAllLexiconHeadwordsResult;
}

function wordCountFor(db: Database.Database, headword: string) {
  const row = db
    .prepare("SELECT count FROM word_counts WHERE word = ?")
    .get(headword.toLowerCase()) as { count: number } | undefined;
  return row?.count ?? 0;
}