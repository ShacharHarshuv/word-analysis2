function isWordChar(ch: string): boolean {
  return /[\p{L}\p{N}]/u.test(ch);
}

function isWholeWordAt(sentence: string, start: number, end: number): boolean {
  const before = start > 0 ? sentence.charAt(start - 1) : "";
  const after = end < sentence.length ? sentence.charAt(end) : "";
  return !isWordChar(before) && !isWordChar(after);
}

function findWholeWordRanges(sentence: string, targetWord: string) {
  if (targetWord === "") return [];

  const ranges: { start: number; end: number }[] = [];
  let searchFrom = 0;

  while (searchFrom <= sentence.length - targetWord.length) {
    const start = sentence.indexOf(targetWord, searchFrom);
    if (start === -1) break;

    const end = start + targetWord.length;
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
