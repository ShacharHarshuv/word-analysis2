import { parse } from "yaml";

export type LearnerLexicon = ReadonlyMap<string, readonly string[]>;

function glossList(headword: string, senses: unknown) {
  const list =
    typeof senses === "string"
      ? [senses]
      : Array.isArray(senses)
        ? senses
        : undefined;
  if (!list?.length) {
    throw new Error(
      `lexicon entry "${headword}" must be a gloss string or non-empty gloss list`,
    );
  }
  for (const gloss of list) {
    if (typeof gloss !== "string" || !gloss.trim()) {
      throw new Error(`invalid gloss under "${headword}"`);
    }
  }
  return list.map((g) => g.trim());
}

export function parseLearnerLexiconYaml(content: string): LearnerLexicon {
  const raw = parse(content) as unknown;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("learner lexicon must be a mapping of headword → gloss or gloss list");
  }

  const out = new Map<string, readonly string[]>();
  for (const [headword, senses] of Object.entries(raw)) {
    if (headword.startsWith("#")) continue;
    out.set(headword.toLowerCase(), glossList(headword, senses));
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