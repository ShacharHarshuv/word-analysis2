import { choice } from "@typesafe-ai/sdk";

import { getTypeSafeClient } from "./client.js";

const state = {
  spanish: "¿De verdad vas a salir tan tarde?",
  english: "Are you really going out so late?",
  token: "de verdad",
};

console.log("Jev sandbox — connectivity + typed answer\n");
console.log("ES:", state.spanish);
console.log("EN:", state.english);
console.log("token:", state.token);
console.log();

const client = getTypeSafeClient();
const { answers, model, usage } = await client.systemOne({
  state,
  questions: {
    token_role: choice(
      "In `spanish`, what role does `token` play?",
      {
        intensifier: "`token` strengthens the question (really / truly).",
        prepositional_phrase:
          "`token` is only part of a longer prepositional phrase, not an intensifier here.",
        other: "Another role, or `token` does not appear as expected.",
      },
    ),
  },
});

const pick = answers.token_role;
console.log(`model: ${model}`);
console.log(`usage: ${usage.input_tokens} in / ${usage.output_tokens} out`);
console.log("→ token_role:", pick.choice);
console.log("→ confidence:", pick.confidence);
console.log("→ probabilities:", pick.probabilities);
