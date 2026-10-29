import {
  getStoredDictionaryDefinitions,
  getStoredDictionaryDefinitionsBatch,
} from "./storedDictionaryDefinitions.js";

const headwords = ["de", "casa", "xyznotaword123"];

const first = await getStoredDictionaryDefinitions("de");
console.log(`de (1st call): ${first.length} definitions, ids=${first.map((d) => d.id).join(",")}`);

const second = await getStoredDictionaryDefinitions("de");
console.log(`de (2nd call): ${second.length} definitions, ids=${second.map((d) => d.id).join(",")}`);

const batch = await getStoredDictionaryDefinitionsBatch(headwords);
for (const hw of headwords) {
  const key = hw.toLowerCase();
  const defs = batch.get(key) ?? [];
  console.log(`${hw}: ${defs.length} definitions`);
}
