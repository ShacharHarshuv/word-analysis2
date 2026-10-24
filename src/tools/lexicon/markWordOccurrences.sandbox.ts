import { markWordOccurrences } from "./markWordOccurrences.js";

const cases = [
  { sentence: "Esa es la casa de María.", word: "de" },
  { sentence: "Volvió del viaje de Madrid.", word: "de" },
  { sentence: "No hay nadie aquí.", word: "de" },
  { sentence: "Dije que sí y que no.", word: "que" },
  { sentence: "Esa es la casa de María.", word: "casa" },
] as const;

for (const { sentence, word } of cases) {
  console.log("sentence:", sentence);
  console.log("word:", word);
  console.log("marked:", markWordOccurrences(sentence, word));
  console.log();
}
