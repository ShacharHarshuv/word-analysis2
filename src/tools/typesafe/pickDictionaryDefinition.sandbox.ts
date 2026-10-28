import { getRandomSentencePair } from "../corpus/randomSentencePair.js";
import {
  getDictionaryDefinitions,
  type DictionaryDefinition,
} from "../lexicon/dictionaryDefinitions.js";
import { markWordOccurrences } from "../lexicon/markWordOccurrences.js";
import { pickDictionaryDefinitionGoldenCases } from "./pickDictionaryDefinition.fixtures.js";
import { pickDictionaryDefinition } from "./pickDictionaryDefinition.js";

const headword = "de";
const randomPairCount = 2;

const fixedCases = pickDictionaryDefinitionGoldenCases.map(
  ({ spanishMarked, english }) => ({ spanishMarked, english }),
);

// We need to detect "acabar de" as its own meaning. This is particularly tricky
// because there is both a verb to deconjugate, and it's a 2-word phrase. We need
// to solve both two word phrases and verbs separately first.
// {
//   spanishMarked:
//     "Acabo **de** regresar a Komori porque no puedo enfrentarme a mis problemas.",
//   english:
//     "I just came back to Komori because I can't face my problems.",
// },

const definitions = await getDictionaryDefinitions(headword);
console.log(
  `Jev — pick dictionary sense for "${headword}" (${definitions.length} senses)\n`,
);

for (const { spanishMarked, english } of fixedCases) {
  await runCase({ headword, spanishMarked, english, definitions });
}

let pairs = 0;
while (pairs < randomPairCount) {
  const pair = await getRandomSentencePair();
  const markedSentences = markWordOccurrences(pair.spanish, headword);
  if (markedSentences.length === 0) continue;

  pairs += 1;

  for (const spanishMarked of markedSentences) {
    await runCase({
      headword,
      spanishMarked,
      english: pair.english,
      definitions,
    });
  }
}

async function runCase(input: {
  headword: string;
  spanishMarked: string;
  english: string;
  definitions: DictionaryDefinition[];
}) {
  console.log("---");
  console.log("ES:", input.spanishMarked);
  console.log("EN:", input.english);

  const definition = await pickDictionaryDefinition(input);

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
