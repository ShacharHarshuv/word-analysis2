import {
  type ContextualTranslation,
  type ContextualTranslationInput,
  formatEnglishAnswer,
  getContextualTranslation,
} from "./contextualTranslation.js";
import { type SimpleExample, getSimpleExample } from "./simpleExample.js";

export type ContextualLexicon = {
  translation: ContextualTranslation;
  example: SimpleExample;
};

export async function getContextualLexicon(
  input: ContextualTranslationInput,
): Promise<ContextualLexicon> {
  const translation = await getContextualTranslation(input);
  const example = await getSimpleExample({
    spanish: translation.spanish,
    english: translation.english,
    grammatical_function: translation.grammatical_function,
  });
  return { translation, example };
}

export function logContextualLexiconAnswers(
  translation: ContextualTranslation,
  example: SimpleExample,
): void {
  console.log();
  console.log("→ es:", translation.spanish);
  console.log("→ en:", formatEnglishAnswer(translation));
  if (translation.grammatical_function !== null) {
    console.log("\tes:", translation.grammatical_function.spanish_phrase);
    console.log("\ten:", translation.grammatical_function.english_phrase);
  }
  console.log("→ example es:", example.spanish);
  console.log("→ example en:", example.english);
  if (example.literal_translation !== null) {
    console.log("→ example literal:", example.literal_translation);
  }
}
