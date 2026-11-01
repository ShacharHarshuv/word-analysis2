import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dictionaryLookupHeadwords } from "./dictionaryLookupHeadwords.js";

describe("dictionaryLookupHeadwords", () => {
  it("includes adjacent two-word phrases", () => {
    const spanish = "Antes de actuar, piense en las consecuencias.";
    assert.deepEqual(dictionaryLookupHeadwords(spanish, "de", 1), [
      "de",
      "antes de",
      "de actuar",
    ]);
  });
});
