import { normalizeWordToken, segmentWords } from "../corpus/segmentWords.js";

/** Headwords to pass to `getDictionaryDefinitions` for one token occurrence. */
export function dictionaryLookupHeadwords(
  spanish: string,
  headword: string,
  occInLine: number,
) {
  const target = normalizeWordToken(headword);
  const words = segmentWords(spanish);
  const headwords = [target];

  const before = words[occInLine - 1];
  if (before) {
    headwords.push(`${before} ${target}`);
  }

  const after = words[occInLine + 1];
  if (after) {
    headwords.push(`${target} ${after}`);
  }

  return headwords;
}
