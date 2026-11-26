import { parse } from "yaml";

export type LearnerLexicon = ReadonlyMap<string, readonly string[]>;

export function parseLearnerLexiconYaml(content: string): LearnerLexicon {
  const raw = parse(content) as unknown;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("learner lexicon must be a mapping of headword → gloss list");
  }

  const out = new Map<string, readonly string[]>();
  for (const [headword, senses] of Object.entries(raw)) {
    if (headword.startsWith("#")) continue;
    if (!Array.isArray(senses) || senses.length === 0) {
      throw new Error(`lexicon entry "${headword}" must be a non-empty gloss list`);
    }
    for (const gloss of senses) {
      if (typeof gloss !== "string" || !gloss.trim()) {
        throw new Error(`invalid gloss under "${headword}"`);
      }
    }
    out.set(headword.toLowerCase(), senses.map((g) => g.trim()));
  }
  return out;
}

export function learnerLexiconCorpusHeadwords(lexicon: LearnerLexicon) {
  const headwords = new Set<string>();
  for (const key of lexicon.keys()) {
    if (!key.includes(" ")) {
      headwords.add(key);
    }
  }
  return headwords;
}