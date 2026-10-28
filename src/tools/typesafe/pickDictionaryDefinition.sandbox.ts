import { getRandomSentencePair } from "../corpus/randomSentencePair.js";
import { getDictionaryDefinitions } from "../lexicon/dictionaryDefinitions.js";
import { markWordOccurrences } from "../lexicon/markWordOccurrences.js";
import {
  formatPickDictionaryDefinitionMessage,
  pickDictionaryDefinition,
} from "./pickDictionaryDefinition.js";

const headword = "de";
const targetPairs = 2;

const definitions = await getDictionaryDefinitions(headword);
console.log(
  `Jev — pick dictionary sense for "${headword}" (${definitions.length} senses)\n`,
);

let pairs = 0;
while (pairs < targetPairs) {
  const pair = await getRandomSentencePair();
  const markedSentences = markWordOccurrences(pair.spanish, headword);
  if (markedSentences.length === 0) continue;

  pairs += 1;

  for (const spanishMarked of markedSentences) {
    console.log("---");
    console.log("ES:", spanishMarked);
    console.log("EN:", pair.english);

    const result = await pickDictionaryDefinition({
      headword,
      spanishMarked,
      english: pair.english,
      definitions,
    });

    console.log();
    console.log("→", formatPickDictionaryDefinitionMessage(result));
    console.log("→ verdict:", result.verdict);
    console.log("→ any_sense_fits:", result.anySenseFits);
    if (result.definitionIndex !== null) {
      console.log("→ index:", result.definitionIndex);
    }
    if (result.selectedSenseKey) {
      console.log(
        "→ choice:",
        result.selectedSenseKey,
        `(confidence ${result.confidence?.toFixed(3) ?? "n/a"})`,
      );
    }
    if (result.definition) {
      console.log(
        "→ leading sense:",
        `[${result.definition.partOfSpeech}] ${result.definition.meaning}`,
      );
    }
    if (result.probabilities) {
      const ranked = Object.entries(result.probabilities)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3);
      console.log(
        "→ top probabilities:",
        ranked.map(([key, p]) => `${key}=${p.toFixed(3)}`).join(", "),
      );
    }
    console.log();
  }
}
