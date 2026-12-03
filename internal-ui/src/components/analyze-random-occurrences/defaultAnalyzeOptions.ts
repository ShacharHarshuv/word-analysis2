import type { AnalyzeRandomOccurrencesOptions } from "../../api/types.js";

export const defaultAnalyzeRandomOccurrencesOptions = {
  startIndex: 1,
  endIndex: 500,
  samplesPerMillion: 10,
  minSamplesPerWord: 1,
  maxSamplesPerWord: 10,
} satisfies AnalyzeRandomOccurrencesOptions;