export function formatDictionaryDisplayWord(
  corpusHeadword: string,
  definition: { word: string } | null | undefined,
) {
  if (!definition?.word) {
    return corpusHeadword;
  }
  if (definition.word.toLowerCase() === corpusHeadword.toLowerCase()) {
    return definition.word;
  }
  return `${definition.word} (${corpusHeadword})`;
}
