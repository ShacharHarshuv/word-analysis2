export type DictionaryExample = {
  spanish: string;
  english: string;
};

export type CorpusSenseEstimatedCountRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  definition: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
  } | null;
};

export type CorpusSenseEstimatedCountsResponse = {
  rows: CorpusSenseEstimatedCountRow[];
};

export type CorpusSenseAnalyzedOccurrence = {
  spanishMarked: string;
  english: string;
  corpusLineIndex: number;
  pickedAt: string;
};

export type DictionarySenseSummary = {
  dictionaryDefinitionId: number;
  definition: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
  };
  estimatedCount: number | null;
  sampleCount: number | null;
};

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  definition: {
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
  } | null;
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
