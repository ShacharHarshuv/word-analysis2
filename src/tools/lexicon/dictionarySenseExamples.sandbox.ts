import { getDictionaryDefinitions } from "./dictionaryDefinitions.js";
import { getDictionarySenseExamples } from "./dictionarySenseExamples.js";

const exampleCount = 3;

const cases = [
  {
    lookupHeadword: "acabar de",
    inflected: "de",
    senseIndex: 0,
    note: "Token de in acabar de; mark Acabo **de** … and **I have just** …",
  },
  {
    lookupHeadword: "de",
    inflected: "de",
    senseIndex: 1,
    note: "Genitive de; natural EN with Juan**'s**, not book of Juan",
  },
  {
    lookupHeadword: "tener",
    inflected: "Tengo",
    senseIndex: 4,
    note: "tener + state noun; literal_translation when EN hides have + noun",
  },
];

console.log(
  `LLM: ${process.env.LLM_PROVIDER ?? "openai"} / ${process.env.LLM_MODEL ?? "(default)"}\n`
);

for (const [i, c] of cases.entries()) {
  const definitions = await getDictionaryDefinitions(c.lookupHeadword);
  const def = definitions[c.senseIndex];
  if (def === undefined) {
    throw new Error(
      `No sense ${c.senseIndex} for "${c.lookupHeadword}" (${definitions.length} senses)`
    );
  }

  console.log(`--- ${i + 1} ---`);
  console.log("Inflected:", c.inflected);
  console.log("Lemma:", def.word);
  console.log(`Sense [${def.partOfSpeech}]:`, def.meaning);
  console.log("Note:", c.note);

  const result = await getDictionarySenseExamples({
    inflected: c.inflected,
    definition: {
      word: def.word,
      meaning: def.meaning,
      examples: def.examples,
    },
    count: exampleCount,
  });
  for (const [j, ex] of result.examples.entries()) {
    console.log(`  [${j + 1}] ES:`, ex.spanish);
    console.log(`      EN:`, ex.english);
    if (ex.literal_translation !== null) {
      console.log(`      literal:`, ex.literal_translation);
    }
  }
  console.log();
}
