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
