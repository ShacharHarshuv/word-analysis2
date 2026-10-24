import { getRandomSentencePair } from "../corpus/randomSentencePair.js";
import {
  formatEnglishAnswer,
  getContextualTranslation,
} from "./contextualTranslation.js";
import { markWordOccurrences } from "./markWordOccurrences.js";

const targetPairs = 3;
const targetWord = "de";

console.log(
  `LLM: ${process.env.LLM_PROVIDER ?? "openai"} / ${process.env.LLM_MODEL ?? "(default)"}`,
);
console.log(
  `Sampling until ${targetPairs} pairs contain whole-word "${targetWord}":\n`,
);

let pairs = 0;
while (pairs < targetPairs) {
  const pair = await getRandomSentencePair();
  const markedSentences = markWordOccurrences(pair.spanish, targetWord);
  if (markedSentences.length === 0) continue;

  pairs += 1;

  for (const spanishMarked of markedSentences) {
    console.log("---");
    console.log("ES:", spanishMarked);
    console.log("EN:", pair.english);

    const result = await getContextualTranslation({
      spanishMarked,
      english: pair.english,
    });

    console.log();
    console.log("→ es:", result.spanish);
    console.log("→ en:", formatEnglishAnswer(result));
    console.log("→ example es:", result.simple_example_spanish);
    console.log("→ example en:", result.simple_example_english);
    if (result.simple_example_literal_translation !== null) {
      console.log(
        "→ example literal:",
        result.simple_example_literal_translation,
      );
    }
    console.log();
  }
}
