import { getRandomSentencePair } from "../corpus/randomSentencePair.js";
import {
  getContextualLexicon,
  logContextualLexiconAnswers,
} from "./contextualLexicon.js";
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

    const { translation, example } = await getContextualLexicon({
      spanishMarked,
      english: pair.english,
    });

    logContextualLexiconAnswers(translation, example);
    console.log();
  }
}
