export type DictionaryExample = {
  spanish: string;
  english: string;
};

export type DictionaryDefinitionDisplay = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  synonyms: string[];
  examples: DictionaryExample[];
  inflectionNote?: string;
};

export type CorpusSenseEstimatedCountRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  unanalyzed?: boolean;
  definition: DictionaryDefinitionDisplay | null;
};

export type CorpusSenseEstimatedCountsResponse = {
  rows: CorpusSenseEstimatedCountRow[];
  unanalyzedHeadwords: { headword: string; count: number }[];
};

export type CorpusSenseAnalyzedOccurrence = {
  spanishMarked: string;
  english: string;
  corpusLineIndex: number;
  pickedAt: string;
};

export type DictionarySenseSummary = {
  dictionaryDefinitionId: number;
  definition: DictionaryDefinitionDisplay;
  estimatedCount: number | null;
  sampleCount: number | null;
};

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  definition: DictionaryDefinitionDisplay | null;
  occurrences: CorpusSenseAnalyzedOccurrence[];
  dictionarySenses: DictionarySenseSummary[];
  nullSenseEstimatedCount: number | null;
  nullSenseSampleCount: number | null;
};

export type ReprocessAllCorpusSenseOccurrencesResponse =
  CorpusSenseEstimatedCountDetail & {
    reprocessed: number;
    attempted: number;
    errors: string[];
  };
