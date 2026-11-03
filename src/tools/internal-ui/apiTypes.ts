export type { CorpusSenseEstimatedCountRow } from "../db/listCorpusSenseEstimatedCounts.js";
export type { CorpusSenseEstimatedCountDetail } from "../db/getCorpusSenseEstimatedCountDetail.js";

export type CorpusSenseEstimatedCountsResponse = {
  rows: import("../db/listCorpusSenseEstimatedCounts.js").CorpusSenseEstimatedCountRow[];
  unanalyzedHeadwords: { headword: string; count: number }[];
};
