export type { CorpusSenseEstimatedCountRow } from "../db/listCorpusSenseEstimatedCounts.js";
export type { CorpusSenseEstimatedCountDetail } from "../db/getCorpusSenseEstimatedCountDetail.js";

export type { DictionarySenseGeneratedExampleListRow } from "../db/dictionarySenseGeneratedExamples.js";

export type DictionarySenseGeneratedExamplesResponse = {
  rows: import("../db/dictionarySenseGeneratedExamples.js").DictionarySenseGeneratedExampleListRow[];
};

export type CorpusSenseEstimatedCountsResponse = {
  rows: import("../db/listCorpusSenseEstimatedCounts.js").CorpusSenseEstimatedCountRow[];
  unanalyzedHeadwords: { headword: string; count: number }[];
};

export type { SyncAndRunLexiconHeadwordResult } from "../lexicon/analyzeLexiconHeadword.js";
export type { ReanalyzeAllLexiconHeadwordsResult } from "../lexicon/reanalyzeAllLexiconHeadwords.js";
