export type DictionaryExample = {
  spanish: string;
  english: string;
};

export type DictionaryDefinition = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  synonyms: string[];
  examples: DictionaryExample[];
};

export { getDictionaryDefinitions } from "./getDictionaryDefinitions.js";