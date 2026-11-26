import type Database from "better-sqlite3";

import { isWordOccurrenceIndexed } from "../db/corpusOccurrenceIndex.js";
import { countCorpusSensePicks } from "../db/corpusSensePicks.js";
import { rebuildCorpusSenseEstimatedCounts } from "../db/corpusSenseEstimatedCounts.js";
import {
  learnerLexiconCorpusHeadwords,
  type LearnerLexicon,
} from "./parseLearnerLexiconYaml.js";
import { sampleLexiconHeadwordPicks } from "./analyzeLexiconHeadword.js";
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

export async function reanalyzeAllLexiconHeadwords(
  db: Database.Database,
  onProgress?: (completed: number, total: number, headword: string) => void,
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
  let completed = 0;
  const total = corpusHeadwords.length;

  for (const headword of corpusHeadwords) {
    const normalized = headword.toLowerCase();
    const wordRow = db
      .prepare("SELECT word_id FROM word_counts WHERE word = ?")
      .get(normalized) as { word_id: number } | undefined;
    if (!wordRow || !isWordOccurrenceIndexed(db, wordRow.word_id)) {
      skippedNotIndexed += 1;
      completed += 1;
      onProgress?.(completed, total, normalized);
      continue;
    }

    const result = await sampleLexiconHeadwordPicks(db, normalized);
    sampled += 1;
    pickCount += result.totalPicks;
    completed += 1;
    onProgress?.(completed, total, normalized);
  }

  rebuildCorpusSenseEstimatedCounts(db);

  return {
    headwordCount: total,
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