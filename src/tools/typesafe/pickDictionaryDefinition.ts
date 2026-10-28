import { choice, noul, type ChoiceCriteria } from "@typesafe-ai/sdk";

import type { DictionaryDefinition } from "../lexicon/dictionaryDefinitions.js";
import { getTypeSafeClient } from "./client.js";

export type PickDictionaryDefinitionInput = {
  headword: string;
  spanishMarked: string;
  english: string;
  definitions: DictionaryDefinition[];
};

export type DefinitionSenseState = {
  id: string;
  part_of_speech: string;
  meaning: string;
  synonyms: string[];
};

export type PickDictionaryDefinitionVerdict = "match" | "no_match" | "uncertain";

export type PickDictionaryDefinitionResult = {
  verdict: PickDictionaryDefinitionVerdict;
  definitionIndex: number | null;
  definition: DictionaryDefinition | null;
  anySenseFits: number;
  selectedSenseKey: string | null;
  confidence: number | null;
  probabilities: Record<string, number> | null;
};

const senseFitThresholds = { yes: 0.7, no: 0.3 };

export function senseKey(index: number): string {
  return `sense_${index}`;
}

export function definitionsToState(
  definitions: DictionaryDefinition[],
): DefinitionSenseState[] {
  return definitions.map((def, index) => ({
    id: senseKey(index),
    part_of_speech: def.partOfSpeech,
    meaning: def.meaning,
    synonyms: def.synonyms,
  }));
}

function buildSenseCriteria(
  definitions: DictionaryDefinition[],
): ChoiceCriteria {
  const criteria: ChoiceCriteria = {};
  for (const [index, def] of definitions.entries()) {
    const syn =
      def.synonyms.length > 0
        ? ` Synonyms: ${def.synonyms.join(", ")}.`
        : "";
    criteria[senseKey(index)] =
      `[${def.partOfSpeech}] ${def.meaning}.${syn}`;
  }
  return criteria;
}

function verdictFromNoul(noul: number): PickDictionaryDefinitionVerdict {
  if (noul >= senseFitThresholds.yes) return "match";
  if (noul <= senseFitThresholds.no) return "no_match";
  return "uncertain";
}

function parseSenseIndex(key: string): number | null {
  const match = /^sense_(\d+)$/.exec(key);
  const digits = match?.[1];
  if (!digits) return null;
  return Number.parseInt(digits, 10);
}

export function resolvePickDictionaryDefinition(
  definitions: DictionaryDefinition[],
  anySenseFits: number,
  matchingSense: { choice: string; confidence: number; probabilities: Record<string, number> },
): PickDictionaryDefinitionResult {
  const verdict = verdictFromNoul(anySenseFits);

  if (verdict === "no_match") {
    return {
      verdict,
      definitionIndex: null,
      definition: null,
      anySenseFits,
      selectedSenseKey: matchingSense.choice,
      confidence: matchingSense.confidence,
      probabilities: { ...matchingSense.probabilities },
    };
  }

  const definitionIndex = parseSenseIndex(matchingSense.choice);
  const definition =
    definitionIndex !== null && definitionIndex < definitions.length
      ? (definitions[definitionIndex] ?? null)
      : null;

  return {
    verdict,
    definitionIndex: definition !== null ? definitionIndex : null,
    definition,
    anySenseFits,
    selectedSenseKey: matchingSense.choice,
    confidence: matchingSense.confidence,
    probabilities: { ...matchingSense.probabilities },
  };
}

export async function pickDictionaryDefinition(
  input: PickDictionaryDefinitionInput,
): Promise<PickDictionaryDefinitionResult> {
  const { headword, spanishMarked, english, definitions } = input;

  if (definitions.length === 0) {
    return {
      verdict: "no_match",
      definitionIndex: null,
      definition: null,
      anySenseFits: 0,
      selectedSenseKey: null,
      confidence: null,
      probabilities: null,
    };
  }

  const state = {
    headword,
    spanish: spanishMarked,
    english,
    definitions: definitionsToState(definitions),
  };

  const senseCriteria = buildSenseCriteria(definitions);

  const client = getTypeSafeClient();
  const { answers } = await client.systemOne({
    state,
    questions: {
      any_sense_fits: noul(
        "Does one entry in `definitions` describe how `headword` is used in `spanish`, consistent with `english`?",
        {
          true:
            "At least one sense fits the emphasized token in this sentence pair.",
          false:
            "No listed sense fits; the usage is outside these dictionary entries.",
        },
      ),
      matching_sense: choice(
        "Which entry in `definitions` best matches how `headword` is used in `spanish`, given `english`?",
        senseCriteria,
      ),
    },
  });

  return resolvePickDictionaryDefinition(
    definitions,
    answers.any_sense_fits.noul,
    answers.matching_sense,
  );
}

export function formatPickDictionaryDefinitionMessage(
  result: PickDictionaryDefinitionResult,
): string {
  if (result.verdict === "no_match") {
    return "No dictionary definition matches this context.";
  }
  if (result.verdict === "uncertain") {
    return "Uncertain whether a dictionary definition matches this context.";
  }
  if (!result.definition) {
    return "A sense was chosen but could not be mapped to a definition.";
  }
  return `[${result.definition.partOfSpeech}] ${result.definition.meaning}`;
}
