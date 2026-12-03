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

export type ClearCorpusSenseAnalysisResponse = {
  deletedPicks: number;
  deletedDictionaryDefinitions: number;
};

export type AnalyzeRandomOccurrencesOptions = {
  startIndex: number;
  endIndex: number;
  samplesPerMillion: number;
  minSamplesPerWord: number;
  maxSamplesPerWord: number;
};

export type AnalyzeRandomOccurrencesProgress = {
  runPicks: number;
  totalNeeded: number;
  wordIndex: number;
  wordCount: number;
  rank: number;
  word: string;
  picks: number;
  targetSamples: number;
  status: string;
};

export type AnalyzeRandomOccurrencesResult = {
  totalNewOccurrences: number;
  totalSkippedWords: number;
  warnings: string[];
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

export type RawWordFrequencyRow = {
  rank: number;
  word: string;
  count: number;
};

export type RawWordFrequenciesResponse = {
  rows: { word: string; count: number }[];
  total: number;
  offset: number;
  limit: number;
};
