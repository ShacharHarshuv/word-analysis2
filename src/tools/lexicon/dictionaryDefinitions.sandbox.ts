import { getDictionaryDefinitions } from "./dictionaryDefinitions.js";

const definitions = await getDictionaryDefinitions("de verdad");

console.log(`Definitions: ${definitions.length}\n`);

for (const [i, m] of definitions.entries()) {
  console.log(`--- ${i + 1} [${m.partOfSpeech}] ---`);
  console.log(m.meaning);
  if (m.synonyms.length) {
    console.log("Synonyms:", m.synonyms.join(", "));
  }
  for (const ex of m.examples) {
    console.log(`  ES: ${ex.spanish}`);
    console.log(`  EN: ${ex.english}`);
  }
  console.log();
}
