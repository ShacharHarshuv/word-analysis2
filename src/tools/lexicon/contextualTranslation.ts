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
      "Briefly work out your answer before committing. Make sure your answer satisfies the conditions before committing."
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
    .object({
      short_explanation: z
        .string()
        .describe("Short explanation of the grammatical function"),
      spanish_phrase: z
        .string()
        .describe(
          "The shortest substring of the Spanish input that demonstrates the word. If the input is short, it may be the entire input, but shorter / simplify when possible"
        ),
      english_phrase: z
        .string()
        .describe(
          "The translation of spanish_phrase, demonstrating the grammatical function"
        ),
    })
    .nullable()
    .describe(
      "Populate only when 'english' is empty" +
        "\nIt should help us understand in what context the spanish word is dropped when translating to English."
    ),
});

export type ContextualTranslation = z.infer<typeof contextualTranslationSchema>;

export function formatEnglishAnswer(
  result: Pick<ContextualTranslation, "english" | "grammatical_function">,
): string {
  const english = result.english ?? "";
  if (result.grammatical_function === null) return english;
  const note = `(${result.grammatical_function.short_explanation})`;
  if (english === "") return note;
  return `${english} ${note}`;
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

Spanish: Este salón **de** café es famoso.
English: This coffee house is famous.
→ spanish: de, english: , grammatical_function: connects to halves of a compound noun (salón de café / coffee house)

Spanish: Dije **que** sí.
English: I said yes.
→ spanish: que, english: , grammatical_function: at the beginning of a clause, like 'that' (Dije que sí / I said yes)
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
