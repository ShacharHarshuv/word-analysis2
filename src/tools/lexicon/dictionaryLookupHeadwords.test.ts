import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dictionaryLookupHeadwords } from "./dictionaryLookupHeadwords.js";

describe("dictionaryLookupHeadwords", () => {
  it("includes adjacent two-word phrases", () => {
    const spanish = "Antes de actuar, piense en las consecuencias.";
    assert.deepEqual(dictionaryLookupHeadwords(spanish, "de", 0), [
      "de",
      "antes de",
      "de actuar",
    ]);
  });

  it("does not surface acabar de from conjugated acabo de", () => {
    const spanish =
      "Acabo de regresar a Komori porque no puedo enfrentarme a mis problemas.";
    assert.deepEqual(dictionaryLookupHeadwords(spanish, "de", 0), [
      "de",
      "acabo de",
      "de regresar",
    ]);
  });
});
