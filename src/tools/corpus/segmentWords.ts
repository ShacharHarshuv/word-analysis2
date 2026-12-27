import { language, languageCode } from "../language.js";
import { splitVerbParticles, splitVerbs } from "../lexicon/splitVerbs.js";
import { compoundParts } from "./compoundParts.js";
import { segmentKorean } from "./segmentKorean.js";

type WordRange = [start: number, end: number];

export type WordToken = {
  word: string;
  /** Where the word stands in the text; a split verb has two places. */
  ranges: [WordRange, ...WordRange[]];
};

const clauseConjunctions = new Set(["und", "oder", "aber", "denn", "sondern"]);

export function normalizeWordToken(raw: string) {
  return raw.normalize("NFC").toLowerCase().replace(/[’`´]/g, "'");
}

export function segmentWords(text: string) {
  return segmentTokens(text).map(({ word }) => word);
}

export function segmentTokens(text: string) {
  return segmentUnsplitTokens(text).flatMap(splitCompoundToken);
}

/** Tokens with compounds left whole; the compound list is built from their counts. */
export function segmentUnsplitTokens(text: string) {
  if (languageCode === "ko") {
    return segmentKorean(text);
  }
  const normalized = normalizeWordToken(text);
  const tokens: WordToken[] = [];
  for (const match of normalized.matchAll(language.wordPattern)) {
    tokens.push({
      word: match[0],
      ranges: [[match.index, match.index + match[0].length]],
    });
  }
  return language.splitsWords ? joinSplitVerbs(text, tokens) : tokens;
}

/** "ruf mich an" → "ruf an", "mich": a clause-final particle joins the nearest verb before it. */
function joinSplitVerbs(text: string, tokens: WordToken[]) {
  const joined = new Set<WordToken>();
  let clauseStart = 0;
  for (const [i, particle] of tokens.entries()) {
    const next = tokens[i + 1];
    const gap = text.slice(particle.ranges[0][1], next?.ranges[0][0]);
    const endsAtPunctuation = !next || /[^\s'"]/.test(gap);
    if (
      splitVerbParticles.has(particle.word) &&
      !(particle.word === "weg" && isCapitalized(text, particle)) &&
      (endsAtPunctuation || clauseConjunctions.has(next.word))
    ) {
      const verb = tokens
        .slice(clauseStart, i)
        .reverse()
        .find((token) => {
          const splitVerb = splitVerbs.get(`${token.word} ${particle.word}`);
          const opensClause = token === tokens[clauseStart];
          return (
            splitVerb &&
            (opensClause || (!splitVerb.isAdverb && !isCapitalized(text, token)))
          );
        });
      if (verb) {
        verb.word += ` ${particle.word}`;
        verb.ranges.push(...particle.ranges);
        joined.add(particle);
      }
    }
    if (endsAtPunctuation) {
      clauseStart = i + 1;
    }
  }
  return tokens.filter((token) => !joined.has(token));
}

function isCapitalized(text: string, { ranges: [[start]] }: WordToken) {
  return text.charAt(start) !== text.charAt(start).toLowerCase();
}

function splitCompoundToken(token: WordToken): WordToken[] {
  const parts = compoundParts.get(token.word);
  if (!parts) {
    return [token];
  }
  const [modifier, head] = parts;
  const [start, end] = token.ranges[0];
  const headStart = end - head.length;
  return [
    { word: modifier, ranges: [[start, headStart]] },
    { word: head, ranges: [[headStart, end]] },
  ];
}
