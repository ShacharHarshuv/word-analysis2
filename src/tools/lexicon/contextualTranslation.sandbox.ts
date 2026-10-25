import {
  getContextualLexicon,
  logContextualLexiconAnswers,
} from "./contextualLexicon.js";

const cases = [
  {
    es: "Hace apenas 50 años, este salón **de** café fue.. ..un infame salón de café en los suburbios de Viena.",
    en: "Just 50 years ago, this coffee house was an infamous coffee house in the suburbs of Vienna.",
  },
] as const;

console.log(
  `LLM: ${process.env.LLM_PROVIDER ?? "openai"} / ${process.env.LLM_MODEL ?? "(default)"}\n`,
);

for (const [i, c] of cases.entries()) {
  console.log(`--- ${i + 1} ---`);
  console.log("ES:", c.es);
  console.log("EN:", c.en);

  const { translation, example } = await getContextualLexicon({
    spanishMarked: c.es,
    english: c.en,
  });

  logContextualLexiconAnswers(translation, example);
  console.log();
}
