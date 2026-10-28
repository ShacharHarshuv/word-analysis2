import { noul } from "@typesafe-ai/sdk";

import { getTypeSafeClient } from "./client.js";

const state = {
  spanish: "Me gusta el café de olla.",
  english: "I like pot coffee.",
  token: "de",
};

console.log("TypeSafe smoke — token in Spanish context\n");
console.log("ES:", state.spanish);
console.log("EN:", state.english);
console.log("token:", state.token);
console.log();

const client = getTypeSafeClient();
const { answers, model, usage } = await client.systemOne({
  state,
  questions: {
    part_of_de_olla: noul(
      "In `spanish`, is `token` used inside the fixed expression «café de olla»?",
      {
        true: "`token` is the «de» in «de olla», naming a style of coffee.",
        false: "`token` is not part of «de olla» in this sentence.",
      },
    ),
  },
});

const answer = answers.part_of_de_olla;
const verdict =
  answer.noul >= 0.7 ? "yes" : answer.noul <= 0.3 ? "no" : "uncertain";

console.log(`model: ${model}`);
console.log(`usage: ${usage.input_tokens} in / ${usage.output_tokens} out`);
console.log("→ part_of_de_olla (noul):", answer.noul);
console.log("→ verdict (0.7 / 0.3):", verdict);
