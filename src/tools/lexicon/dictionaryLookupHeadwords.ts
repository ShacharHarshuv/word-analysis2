import { normalizeWordToken, segmentTokens } from "../corpus/segmentWords.js";
import { languageCode } from "../language.js";

/** Headwords to pass to `getDictionaryDefinitions` for one token occurrence. */
export function dictionaryLookupHeadwords(
  spanish: string,
  headword: string,
  /** 0-based index among whole-word matches of `headword` on the line (corpus `occ_in_line`). */
  occInLine: number,
) {
  const target = normalizeWordToken(headword);
  const tokens = segmentTokens(spanish);
  const words = tokens.map(({ word }) => word);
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

  if (languageCode === "ko") {
    for (let i = Math.max(0, tokenIndex - 2); i <= tokenIndex; i += 1) {
      // Three-part patterns such as "ㄹ 수 있다".
      headwords.push(words.slice(i, i + 3).join(" "));
    }
    for (const i of [tokenIndex - 1, tokenIndex]) {
      const [left, right] = tokens.slice(Math.max(0, i), i + 2);
      if (left && right) {
        // "생각" + "나다" → "생각나다", and as written: "어떻" + "게" → "어떻게".
        headwords.push(
          left.word + right.word,
          spanish.slice(left.ranges[0][0], right.ranges[0][1]),
        );
      }
    }
  }

  return headwords;
}
