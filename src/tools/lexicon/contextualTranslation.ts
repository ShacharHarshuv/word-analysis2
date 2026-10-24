import { z } from "zod";

import { generateObject } from "../llm/generateObject.js";

export type ContextualTranslationInput = {
  english: string;
  /** Spanish sentence with the token of interest wrapped once in **...** */
  spanishMarked: string;
};

export const contextualTranslationSchema = z.object({
  scratchpad: z
    .string()
    .describe(
      "Briefly work out your answer before committing. Make sure your answer satisfy the conditions before committing.\n" +
        "Pay special attention to the phase of picking the simple example. When you create the English translation of the simple example, do so naturally, ignoring the need to include the identified 'english' part. Then - see if the English part is included in the translation. If not, try to come up with a better example, until it works."
    ),
  spanish: z
    .string()
    .describe(
      "Spanish word or atomic phrase (minimal span of text that must be read together for the contextual meaning)"
    ),
  english: z
    .string()
    .nullable()
    .describe(
      "the part of the English translation that corresponds to the identified Spanish word or atomic phrase.\nEmpty if an English speaker can understand the Spanish if they drop this word, usually because the word has a grammar function that is not necessary in English. In this case populate"
    ),
  grammatical_function: z
    .string()
    .nullable()
    .describe(
      "Populate only when 'english' is empty" +
        "\nShort description explaining the need for this word, despite it being dropped in English."
    ),
  simple_example_spanish: z
    .string()
    .describe(
      "A simple using the spanish word or atomic phrase, in a context that will be translated to english in the same way as the input sentence pair. The example should be picked so that the English translation show the same meaning pairing as the example."
    ),
  simple_example_english: z
    .string()
    .describe(
      "The simple example in english, demonstrating the identified translation of the spanish word or atomic phrase. Remember the translation must be natural and also include the identified 'english' part. If you find that it's not the case (and you're still on the scratchpad phase), try to come up with a better example."
    ),
  simple_example_literal_translation: z
    .string()
    .nullable()
    .describe(
      "In the case where it's hard to understand the Spanish given the English translation, you can optionally provide a literal translation of the Spanish here. Use null if not needed."
    ),
});

export type ContextualTranslation = z.infer<typeof contextualTranslationSchema>;

export function formatEnglishAnswer(
  result: Pick<ContextualTranslation, "english" | "grammatical_function">
): string {
  const english = result.english ?? "";
  if (result.grammatical_function === null) return english;
  if (english === "") return `(${result.grammatical_function})`;
  return `${english} (${result.grammatical_function})`;
}

const system = `
You help build a spanish-english dictionary using real-world examples.

You will be given a spanish sentence with a word wrapped in **...**, as well as the English translation of that sentence.

You task is to match the given word (or a bigger atomic phrase that includes it) to a part of the English translation.

Simple example:

Spanish: Es el coche **de** Ana.
English: It's Anna's car.
→ spanish: de, english: 's

It's possible for the word in Spanish to be translated into two words in English, like so:

Spanish: Voy **contigo**.
English: I'm going with you.
→ spanish: contigo, english: with you

It's possible for the Spanish to only be understood in English if you include more than one word. In this case, you must identify the minimal phrase that includes the target word, and is translatable into English. For example:

Spanish: Hagámoslo **de** nuevo.
English: Let's do it again.
→ spanish: de nuevo, english: again

It's also possible for both parts to be more than one word:

Spanish: Tengo **hambre**.
English: I'm hungry.
→ spanish: tengo hambre, english: I'm hungry

It's also possible for the Spanish word to have meaning, but for English to Completely drop it. (Especially for grammar related words). In that case, keep English empty, and populate the grammatical_function field:

Spanish: Dije **que** sí.
English: I said yes.
→ spanish: que, english: , grammatical_function: at the beginning of a clause, like 'that'
`;

function buildPrompt(input: ContextualTranslationInput): string {
  const { plain, markedSpan } = parseMarkedSpanish(input.spanishMarked);
  return `Spanish (marked): ${input.spanishMarked}
Spanish (plain): ${plain}
Marked anchor: ${markedSpan}
English sentence: ${input.english}`;
}

export async function getContextualTranslation(
  input: ContextualTranslationInput
): Promise<ContextualTranslation> {
  parseMarkedSpanish(input.spanishMarked);
  return generateObject(contextualTranslationSchema, {
    system,
    prompt: buildPrompt(input),
    temperature: 0,
  });
}

function parseMarkedSpanish(spanishMarked: string) {
  const markPattern = /\*\*(.+?)\*\*/g;
  const matches = [...spanishMarked.matchAll(markPattern)];
  if (matches.length !== 1 || matches[0]?.[1] === undefined) {
    throw new Error(
      "spanishMarked must contain exactly one span wrapped in **...**"
    );
  }
  const markedSpan = matches[0][1];
  const plain = spanishMarked.replace(/\*\*/g, "");
  return { plain, markedSpan };
}
