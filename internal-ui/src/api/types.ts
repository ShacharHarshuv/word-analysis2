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

export type ReanalyzeAllLexiconHeadwordsResult = {
  headwordCount: number;
  sampled: number;
  skippedNotIndexed: number;
  pickCount: number;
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

export type LearnerSenseExample = {
  spanish: string;
  english: string;
  literal_translation: string | null;
};

export type StoredLearnerExamples = {
  inflected: string;
  generatedAt: string;
  examples: LearnerSenseExample[];
};

export type DictionarySenseGeneratedExampleListRow = {
  rank: number;
  headword: string;
  dictionaryDefinitionId: number;
  estimatedCount: number;
  inflected: string;
  generatedAt: string;
  examples: LearnerSenseExample[];
  definition: DictionaryDefinitionDisplay;
};

export type DictionarySenseGeneratedExamplesResponse = {
  rows: DictionarySenseGeneratedExampleListRow[];
};

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  definition: DictionaryDefinitionDisplay | null;
  learnerExamples: StoredLearnerExamples | null;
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
