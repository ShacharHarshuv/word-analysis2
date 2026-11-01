import { normalizeWordToken, segmentWords } from "../corpus/segmentWords.js";

/** Headwords to pass to `getDictionaryDefinitions` for one token occurrence. */
export function dictionaryLookupHeadwords(
  spanish: string,
  headword: string,
  /** 0-based index among whole-word matches of `headword` on the line (corpus `occ_in_line`). */
  occInLine: number,
) {
  const target = normalizeWordToken(headword);
  const words = segmentWords(spanish);
  let tokenIndex = -1;
  let seen = 0;
  for (let i = 0; i < words.length; i += 1) {
    if (words[i] !== target) {
      continue;
    }
    if (seen === occInLine) {
      tokenIndex = i;
      break;
    }
    seen += 1;
  }
  if (tokenIndex === -1) {
    return [target];
  }

  const headwords = [target];

  const before = words[tokenIndex - 1];
  if (before) {
    headwords.push(`${before} ${target}`);
  }

  const after = words[tokenIndex + 1];
  if (after) {
    headwords.push(`${target} ${after}`);
  }

  return headwords;
}
