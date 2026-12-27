import { normalizeWordToken, segmentTokens } from "../corpus/segmentWords.js";

/** One marked sentence per occurrence of `targetWord` (empty if none), in corpus `segmentWords` order. */
export function markWordOccurrences(sentence: string, targetWord: string) {
  const target = normalizeWordToken(targetWord);
  return segmentTokens(sentence)
    .filter(({ word }) => word === target)
    .map(({ ranges }) =>
      ranges.reduceRight(
        (marked, [start, end]) =>
          `${marked.slice(0, start)}**${marked.slice(start, end)}**${marked.slice(end)}`,
        sentence,
      ),
    );
}

/** Marks the `occInLine`-th occurrence (0-based). */
export function markWordOccurrenceAt(
  sentence: string,
  targetWord: string,
  occInLine: number,
) {
  return markWordOccurrences(sentence, targetWord)[occInLine];
}
