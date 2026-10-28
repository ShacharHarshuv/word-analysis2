const wordPattern = /[\p{L}\p{N}]+/gu;

export function normalizeWordToken(raw: string) {
  return raw.normalize("NFC").toLowerCase();
}

export function segmentWords(text: string): string[] {
  const normalized = text.normalize("NFC").toLowerCase();
  const words: string[] = [];
  for (const match of normalized.matchAll(wordPattern)) {
    words.push(match[0]);
  }
  return words;
}
