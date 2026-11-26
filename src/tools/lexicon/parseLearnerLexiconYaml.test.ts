import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseLearnerLexiconYaml } from "./parseLearnerLexiconYaml.js";

describe("parseLearnerLexiconYaml", () => {
  it("accepts a single gloss string", () => {
    const lexicon = parseLearnerLexiconYaml("el: the\n");
    assert.deepEqual(lexicon.get("el"), ["the"]);
  });

  it("accepts a gloss list", () => {
    const lexicon = parseLearnerLexiconYaml(`no:
  - not
  - no (answer)
`);
    assert.deepEqual(lexicon.get("no"), ["not", "no (answer)"]);
  });
});