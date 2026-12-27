import { choice, type ChoiceCriteria } from "@typesafe-ai/sdk";

import type { DictionaryDefinition } from "../lexicon/dictionaryDefinitions.js";
import { language, languageCode } from "../language.js";
import { getTypeSafeClient } from "./client.js";

const sourceKey = language.name.toLowerCase();

type InflectedDefinition = DictionaryDefinition & { inflectionNote?: string };

/** One of `input.definitions`, or `null` if none fit. */
export async function pickDictionaryDefinition(input: {
  headword: string;
  spanishMarked: string;
  english: string;
  definitions: InflectedDefinition[];
}) {
  const { headword, spanishMarked, english, definitions } = input;

  if (definitions.length === 0) {
    return null;
  }

  const client = getTypeSafeClient();
  const { answers } = await client.systemOne({
    state: {
      headword,
      [sourceKey]: spanishMarked,
      english,
    },
    questions: {
      matching_sense: choice(
        languageCode === "ko" ? koreanQuestion : question,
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

const question =
  `Which dictionary sense best matches how \`headword\` is used in \`${sourceKey}\`? ` +
  `In \`english\`, find the word or phrase that translates the emphasized token in \`${sourceKey}\`, when there is one. ` +
  "Use that English wording as a hint: when a sense's gloss or examples give an English equivalent (e.g. \"of\"), " +
  "prefer senses whose equivalent appears in `english` at the matching spot. " +
  "When `headword` has no separate equivalent in `english`, ignore the English-word hint and choose from context and the sense glosses. " +
  "When one listed sense fits, pick that sense — not `no_sense_fits`. " +
  "Pick `no_sense_fits` only when `headword`'s use here is not covered by any listed sense.";

const koreanQuestion =
  "Which dictionary sense best matches how `headword` is used in `korean`? Judge by the emphasized token in `korean`. " +
  "`english` is a subtitle translation: it is often loose, or belongs to a neighbouring line, so use it only when it helps to tell senses apart, and never as a reason to reject a sense. " +
  "`headword` may be an ending or particle inside a longer word; then judge its grammatical function. " +
  "When several senses are similar, pick the closest one. " +
  "Pick `no_sense_fits` only when `headword` has a clearly different meaning or function here than every listed sense.";

const noSenseFits =
  `How \`headword\` is used in \`${sourceKey}\` here is not described by any listed sense. ` +
  `Do not pick this when a listed sense matches (including via an English equivalent in \`english\`${language.noSenseHint}).`;

const koreanNoSenseFits =
  "Every listed sense is clearly wrong for `headword` here, for example because it is part of a name or of another word. " +
  "Do not pick this because `english` does not match, because a sense is only roughly right, or because several senses fit equally well.";

function buildSenseCriteria(definitions: InflectedDefinition[]) {
  const criteria: ChoiceCriteria = {};
  for (const [index, def] of definitions.entries()) {
    criteria[senseKey(index)] = formatSenseCriterion(def);
  }
  criteria[noSenseFitsKey] =
    languageCode === "ko" ? koreanNoSenseFits : noSenseFits;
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

function formatSenseCriterion(def: InflectedDefinition) {
  const lines = [`[${def.word} · ${def.partOfSpeech}] ${def.meaning}`];
  if (language.detailedInflection && def.inflectionNote) {
    lines.push(
      `This gloss is for the base form; \`headword\` is an inflected or derived form of it, also when used as an adverb or noun: ${def.inflectionNote}`,
    );
  }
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
  return `Example ${index + 1}: [${languageCode.toUpperCase()}] ${ex.spanish} | [EN] ${ex.english}`;
}
