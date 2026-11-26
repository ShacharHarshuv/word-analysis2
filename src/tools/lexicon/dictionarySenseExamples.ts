import { z } from "zod";

import { generateObject } from "../llm/generateObject.js";
import type { DictionaryDefinition } from "./dictionaryDefinitions.js";

export type DictionarySenseExamplesInput = {
  inflected: string;
  definition: Pick<DictionaryDefinition, "word" | "meaning" | "examples">;
  count: number;
};

const exampleSchema = z.object({
  spanish: z
    .string()
    .describe(
      "Beginner-friendly Spanish sentence only — no notes or parenthetical explanations. Mark only the given inflected target with **...**.",
    ),
  english: z
    .string()
    .describe(
      "Natural English sentence only — no notes or parenthetical explanations. Mark the part that translates the marked Spanish (including inside words: Juan**'s**, bigg**er**).",
    ),
  literal_translation: z
    .string()
    .nullable()
    .describe(
      "Optional word-aligned gloss sentence only — no notes or parenthetical explanations. null if not needed. Mark with **...** like english.",
    ),
});

export type DictionarySenseExample = z.infer<typeof exampleSchema>;

export type DictionarySenseExamplesResult = {
  scratchpad: string;
  examples: DictionarySenseExample[];
};

const system = `
You help English-speaking beginner students learn Spanish by writing short, clear example sentences for one dictionary sense.

You receive:
- The inflected Spanish surface form to use in every example (exact spelling and inflection).
- The dictionary headword or phrase in canonical form (lemma), the sense gloss, and reference example sentences from the dictionary entry for this sense.
- How many distinct examples to write. Return exactly that many — no more, no fewer.

Dictionary reference examples:
- Use them to understand what this sense means and how the word is typically used (collocations, grammar pattern, what pairs with the target).
- Prefer your own beginner-friendly sentences when that helps variety or simpler wording. You may reuse or mirror a dictionary example when it already satisfies every requirement (correct inflection, this sense only, natural English, marking rules). Do not avoid dictionary wording on purpose.
- Match the same sense as those examples, not a different sense of the same lemma (e.g. for tener “feel internally”, follow patterns like **Tengo** hambre / **Tengo** frío, not “I have a dog” possession).

When count is greater than 1, each example must be a different sentence (not minor rewrites of the same idea). Vary context, subject, or surrounding vocabulary while still using the same inflected target and the same dictionary sense only. Where this sense can correspond to different natural English wordings in different contexts, spread those across examples when you can (e.g. **I feel** cold vs **I'm** hungry for the same “feel internally” sense of tener — still one sense, different English renderings).

Requirements for each example:
1. Use the inflected form for the target. When the sense is a multi-word canonical phrase, use that phrase in context with the provided inflection applied to the relevant word(s); other words in the phrase keep natural form.
2. The sentence must illustrate only the given dictionary sense — the same sense shown in the reference examples and gloss, not other senses.
3. Keep vocabulary and grammar beginner-friendly: short, common, high-frequency words; one clear idea per sentence. Simpler than the dictionary examples is fine when you invent new ones.
4. English must be natural for a native speaker. Translate the meaning, not Spanish surface order. Wrong: "The book of Juan." Right: Juan**'s** book for El libro **de** Juan.

Output fields (spanish, english, literal_translation):
- Sentence text only. No parenthetical explanations, gloss notes, or commentary (e.g. do not append "(idiom — …)" to any field). Put reasoning only in scratchpad.

Marking (critical):
- Spanish: wrap **only** the inflected target you were given — the full string when it is multi-word (e.g. **está bien**, **por favor**), not a single token inside it. Leave the rest of the sentence unmarked.
- English: wrap **only** the part that translates the marked Spanish — usually a word or phrase, but sometimes a morpheme inside one English word. Use ** inside the word: La casa **de** Juan → Juan**'s** house; **más** grande → bigg**er**. Do not wrap the full English sentence. Do not omit ** on english when Spanish has a marked target.

Examples of correct marking:
- Target inflected "de" (possession) → ES: La casa **de** Juan es grande. EN: Juan**'s** house is big.
- Target inflected "más" (comparative) → ES: Es **más** grande. EN: It is bigg**er**.
- Target inflected "de" (acabar de) in Acabo **de** comer → EN: **I have just** eaten. literal_translation: null.
- Target inflected "estoy" → ES: **Estoy** cansado. EN: **I am** tired. literal_translation: null.
- Target inflected "Tengo hambre" → ES: **Tengo hambre**. EN: **I'm hungry**. literal_translation: **I have** hunger.

Marking pitfalls (verify in scratchpad — marks must match the inflected target only):
- **te** (object "you"): ES **Te** veo. EN: I see **you**. Wrong: marking "see", "I", or the whole sentence instead of **you**.
- **a** (personal a before people): Mark only the personal **a** before a person name — not other letters "a" inside unrelated words (e.g. not the "a" in "María" or "habla"). EN: Busco **a** María → I am looking **for** Maria — mark **for** only (the part that corresponds to personal **a**), not "looking", "Maria", or unrelated words.
- **no** (negation): ES **No** tengo dinero. EN: I do**n't** have money (mark **n't** or **not** only). ES **No** está aquí. EN: It is **not** here. Wrong: bolding the whole English sentence.
- **del** (de + el): ES El libro **del** niño. EN: The child**'s** book when possessive (mark **'s**), or the book **of the** boy when you keep "of the" (mark **of the**). Mark only the English counterpart of **del**, not the full sentence.

literal_translation (use sparingly):
- Default to null. Most examples need no literal line.
- Include it only when it helps a beginner see word order or grammar that the natural English hides.
- If the literal would say the same thing as the natural translation (same words, same order, or no extra insight), use null — do not restate english with minor tweaks.

Process in scratchpad: draft each example, check inflection and sense, check English sounds natural, verify every example has ** on english (including ** inside words like 's or -er), then verify marks are minimal before output.
`;

function buildPrompt(input: DictionarySenseExamplesInput): string {
  return `Inflected form to use: ${input.inflected}
Dictionary lemma (canonical): ${input.definition.word}
Sense (gloss): ${input.definition.meaning}
Number of examples: ${input.count}
Dictionary reference examples (may reuse if they fit all requirements):
${formatDictionaryExamples(input.definition.examples)}`;
}

function formatDictionaryExamples(
  examples: DictionaryDefinition["examples"],
): string {
  if (examples.length === 0) return "(none)";
  return examples
    .map((ex) => `- ES: ${ex.spanish}\n  EN: ${ex.english}`)
    .join("\n");
}

function buildResultSchema(count: number) {
  return z.object({
    scratchpad: z
      .string()
      .describe(
        "Plan examples; verify inflection, sense, natural English; verify ** marks match inflected target (see te/a/no/del pitfalls); literal_translation null unless it adds teaching value.",
      ),
    examples: z
      .array(exampleSchema)
      .length(count)
      .describe(
        count === 1
          ? "Exactly one example."
          : `Exactly ${count} distinct sentences for the same inflected target and dictionary sense — vary context and, when possible, show different natural English renderings of that same sense.`,
      ),
  });
}

export async function getDictionarySenseExamples(
  input: DictionarySenseExamplesInput,
): Promise<DictionarySenseExamplesResult> {
  if (input.count < 1) {
    throw new Error("count must be at least 1");
  }
  return generateObject(buildResultSchema(input.count), {
    system,
    prompt: buildPrompt(input),
    temperature: 0,
  });
}
