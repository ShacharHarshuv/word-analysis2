import { z } from "zod";

import { generateObject } from "../llm/generateObject.js";
import type { ContextualTranslation } from "./contextualTranslation.js";

export type SimpleExampleInput = {
  spanish: string;
  english: string | null;
  grammatical_function: ContextualTranslation["grammatical_function"];
};

export const simpleExampleSchema = z.object({
  scratchpad: z
    .string()
    .describe(
      "Work out a short Spanish example using the given word or phrase. Translate it to English naturally first, without forcing the identified English gloss. Check whether that natural translation still reflects the same meaning pairing; if not, try another example until it works. Make sure your example is a valid full sentence, not a noun phrase."
    ),
  spanish: z
    .string()
    .describe(
      "A simple sentence using the given Spanish word or phrase, in a context that translates to English the same way as the identified pair. Must be a sentence, not a noun phrase."
    ),
  english: z
    .string()
    .describe(
      "Natural English translation of the simple Spanish example. It should demonstrate the identified meaning pairing (including the identified English gloss when one was given)."
    ),
  literal_translation: z
    .string()
    .nullable()
    .describe(
      "Optional word-for-word or literal gloss of the Spanish example when the natural English alone would be hard to understand. Use null if not needed."
    ),
});

export type SimpleExample = z.infer<typeof simpleExampleSchema>;

const system = `
You help English-speaking students learn Spanish by coming up with simple examples that demonstrate the meaning of a given Spanish word or phrase.

You are given a Spanish word or phrase and how it can map into English in a certain context.

You need to come up with a simple example, that when translated naturally to English, will include the given English part, in a way that demonstrates how the Spanish meaning will be used in this case. 

The example must be at least a sentence (Not a noun phrase). 

If you might be given a demonstration, that may or may not be a full sentence. In this case, see if you can think of a more common example. Then, make sure to put it in the context of a full sentence.

Process:
1. Draft a natural English translation of your Spanish example first.
2. Check that this translation shows the same Spanish→English pairing as the input (the gloss must appear in the English when a gloss was provided). Important: if the English is empty, the translation must also not have any translation of the target word, to show the same grammatical relation.
3. If it does not work, change the Spanish example and repeat until it does.

When English drops the word, the example should still make clear why the Spanish word is needed (the natural English will not contain a separate gloss). In that case, you will also be provided with the grammatical function of why this word is needed in Spanish.
`;

function buildPrompt(input: SimpleExampleInput): string {
  const englishLine =
    input.english === null || input.english === ""
      ? "(empty — see grammatical function)"
      : input.english;
  const grammarLine =
    input.grammatical_function === null
      ? ""
      : `\nGrammatical function: ${input.grammatical_function.short_explanation}
Demonstration ES: ${input.grammatical_function.spanish_phrase}
Demonstration EN: ${input.grammatical_function.english_phrase}`;

  return `Spanish word or phrase: ${input.spanish}
English gloss: ${englishLine}${grammarLine}`;
}

export async function getSimpleExample(
  input: SimpleExampleInput
): Promise<SimpleExample> {
  return generateObject(simpleExampleSchema, {
    system,
    prompt: buildPrompt(input),
    temperature: 0,
  });
}
