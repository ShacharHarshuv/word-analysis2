import { getRandomSentencePair } from "../corpus/randomSentencePair.js";
import { getDictionaryDefinitions } from "../lexicon/dictionaryDefinitions.js";
import { markWordOccurrences } from "../lexicon/markWordOccurrences.js";
import { pickDictionaryDefinition } from "./pickDictionaryDefinition.js";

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

    const definition = await pickDictionaryDefinition({
      headword,
      spanishMarked,
      english: pair.english,
      definitions,
    });

    console.log();
    if (!definition) {
      console.log("→ No dictionary sense fits this context.");
    } else {
      console.log(
        "→ sense:",
        `[${definition.partOfSpeech}] ${definition.meaning}`,
      );
    }
    console.log();
  }
}
