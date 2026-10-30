function isWordChar(ch: string): boolean {
  return /[\p{L}\p{N}]/u.test(ch);
}

function isWholeWordAt(sentence: string, start: number, end: number): boolean {
  const before = start > 0 ? sentence.charAt(start - 1) : "";
  const after = end < sentence.length ? sentence.charAt(end) : "";
  return !isWordChar(before) && !isWordChar(after);
}

function normalizeForWordSearch(text: string) {
  return text.normalize("NFC").toLowerCase();
}

function findWholeWordRanges(sentence: string, targetWord: string) {
  if (targetWord === "") return [];

  const target = normalizeForWordSearch(targetWord);
  const lower = normalizeForWordSearch(sentence);
  const ranges: { start: number; end: number }[] = [];
  let searchFrom = 0;

  while (searchFrom <= lower.length - target.length) {
    const start = lower.indexOf(target, searchFrom);
    if (start === -1) break;

    const end = start + target.length;
    if (isWholeWordAt(sentence, start, end)) {
      ranges.push({ start, end });
      searchFrom = end;
    } else {
      searchFrom = start + 1;
    }
  }

  return ranges;
}

function markRange(sentence: string, start: number, end: number): string {
  return (
    sentence.slice(0, start) +
    "**" +
    sentence.slice(start, end) +
    "**" +
    sentence.slice(end)
  );
}

/** One marked sentence per whole-word occurrence of `targetWord` (empty if none). */
export function markWordOccurrences(
  sentence: string,
  targetWord: string,
): string[] {
  return findWholeWordRanges(sentence, targetWord).map(({ start, end }) =>
    markRange(sentence, start, end),
  );
}

/** Marks the `occInLine`-th occurrence (0-based), same order as corpus `segmentWords` indexing. */
export function markWordOccurrenceAt(
  sentence: string,
  targetWord: string,
  occInLine: number,
) {
  const range = findWholeWordRanges(sentence, targetWord)[occInLine];
  if (range === undefined) {
    return undefined;
  }
  return markRange(sentence, range.start, range.end);
}
