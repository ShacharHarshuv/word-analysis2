import { getContextualTranslation } from "./contextualTranslation.js";

const cases = [
  {
    es: "Esa es la casa **de** María.",
    en: "That's Maria's house.",
  },
  {
    es: "Ven **con** nosotros.",
    en: "Come with us.",
  },
  {
    es: "Se mudaron **para** siempre.",
    en: "They moved away forever.",
  },
  {
    es: "Tengo **que** irme ahora.",
    en: "I have to leave now.",
  },
  {
    es: "No lo hagas **por** mí.",
    en: "Don't do it for me.",
  },
  {
    es: "Volvió del viaje **de** Madrid.",
    en: "He came back from the trip from Madrid.",
  },
] as const;

console.log(
  `LLM: ${process.env.LLM_PROVIDER ?? "openai"} / ${process.env.LLM_MODEL ?? "(default)"}\n`,
);

for (const [i, c] of cases.entries()) {
  console.log(`--- ${i + 1} ---`);
  console.log("es:", c.es);
  console.log("en:", c.en);
  const result = await getContextualTranslation({
    spanishMarked: c.es,
    english: c.en,
  });
  console.log("es:", result.spanish);
  console.log("en:", result.english);
  console.log();
}
