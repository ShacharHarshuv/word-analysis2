import { getRandomSentencePair } from "./randomSentencePair.js";

const samples = 5;
console.log(`Drawing ${samples} random sentence pairs:\n`);

for (let i = 0; i < samples; i += 1) {
  const pair = await getRandomSentencePair();
  console.log(`--- ${i + 1} ---`);
  console.log("ES:", pair.spanish);
  console.log("EN:", pair.english);
  console.log();
}
