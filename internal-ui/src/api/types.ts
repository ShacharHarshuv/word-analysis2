export type DictionaryExample = {
  spanish: string;
  english: string;
};

export type CorpusSenseEstimatedCountRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  definition: {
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

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  definition: {
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
  } | null;
  occurrences: CorpusSenseAnalyzedOccurrence[];
};
