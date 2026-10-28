import { choice, type ChoiceCriteria } from "@typesafe-ai/sdk";

import type { DictionaryDefinition } from "../lexicon/dictionaryDefinitions.js";
import { getTypeSafeClient } from "./client.js";

/** One of `input.definitions`, or `null` if none fit. */
export async function pickDictionaryDefinition(input: {
  headword: string;
  spanishMarked: string;
  english: string;
  definitions: DictionaryDefinition[];
}) {
  const { headword, spanishMarked, english, definitions } = input;

  if (definitions.length === 0) {
    return null;
  }

  const client = getTypeSafeClient();
  const { answers } = await client.systemOne({
    state: {
      headword,
      spanish: spanishMarked,
      english,
    },
    questions: {
      matching_sense: choice(
        "Which dictionary sense best matches how `headword` is used in `spanish`, given `english`?",
        buildSenseCriteria(definitions)
      ),
    },
  });

  const senseChoice = answers.matching_sense.choice;
  if (senseChoice === noSenseFitsKey) {
    return null;
  }

  const definitionIndex = parseSenseIndex(senseChoice);
  if (definitionIndex === null) {
    return null;
  }

  return definitions[definitionIndex] ?? null;
}

const noSenseFitsKey = "no_sense_fits";

function buildSenseCriteria(definitions: DictionaryDefinition[]) {
  const criteria: ChoiceCriteria = {};
  for (const [index, def] of definitions.entries()) {
    criteria[senseKey(index)] = formatSenseCriterion(def);
  }
  criteria[noSenseFitsKey] =
    "None of the listed dictionary senses fit how `headword` is used in `spanish` with this `english` translation.";
  return criteria;
}

function parseSenseIndex(key: string) {
  const match = /^sense_(\d+)$/.exec(key);
  const digits = match?.[1];
  if (!digits) return null;
  return Number.parseInt(digits, 10);
}

function senseKey(index: number) {
  return `sense_${index}`;
}

function formatSenseCriterion(def: DictionaryDefinition) {
  const lines = [`[${def.partOfSpeech}] ${def.meaning}`];
  if (def.synonyms.length > 0) {
    lines.push(`Synonyms: ${def.synonyms.join(", ")}`);
  }
  for (const [i, ex] of def.examples.entries()) {
    lines.push(formatExampleLine(i, ex));
  }
  return lines.join("\n");
}

function formatExampleLine(
  index: number,
  ex: { spanish: string; english: string }
) {
  return `Example ${index + 1}: [ES] ${ex.spanish} | [EN] ${ex.english}`;
}
