import { getIndexedRandomPairWithRef } from "../corpus/index.js";
import { getStoredDictionaryDefinitions } from "./storedDictionaryDefinitions.js";
import { processCorpusSensePicks } from "./processCorpusSensePicks.js";

const headword = "de";
const targetPairs = 2;

console.log(
  `Process corpus sense picks for "${headword}" (until ${targetPairs} pairs with occurrences)\n`,
);

let pairs = 0;
while (pairs < targetPairs) {
  const pair = await getIndexedRandomPairWithRef();
  const preview = await processCorpusSensePicks({
    headword,
    english: pair.english,
    spanish: pair.spanish,
    corpus: pair.corpus,
  });
  if (preview.length === 0) {
    continue;
  }

  pairs += 1;
  console.log("---");
  console.log(`corpus line ${pair.corpus.lineIndex}`);
  console.log("EN:", pair.english);
  console.log("ES:", pair.spanish);

  const definitions = await getStoredDictionaryDefinitions(headword);
  const byId = new Map(definitions.map((d) => [d.id, d]));

  for (const occurrence of preview) {
    console.log();
    console.log("marked:", occurrence.spanishMarked);
    console.log(occurrence.fromCache ? "(cached)" : "(new pick)");
    if (occurrence.dictionaryDefinitionId === null) {
      console.log("→ No dictionary sense fits this context.");
    } else {
      const def = byId.get(occurrence.dictionaryDefinitionId);
      console.log(
        "→ sense:",
        def
          ? `[${def.partOfSpeech}] ${def.meaning}`
          : `(id ${occurrence.dictionaryDefinitionId}, gloss not loaded)`,
      );
    }
  }
  console.log();
}
