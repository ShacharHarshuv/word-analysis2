import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  lemmaForCard,
  remarkMarkedSpanish,
  resolveDisplayTarget,
} from "./phraseTarget.js";

describe("resolveDisplayTarget", () => {
  it("keeps single-word inflection", () => {
    assert.equal(resolveDisplayTarget("tengo", "tener", "tengo"), "tengo");
  });

  it("uses full dictionary phrase when sense is multi-word", () => {
    assert.equal(
      resolveDisplayTarget("está", "está bien", "está"),
      "está bien",
    );
    assert.equal(
      resolveDisplayTarget("favor", "por favor", "favor"),
      "por favor",
    );
  });
});

describe("remarkMarkedSpanish", () => {
  it("wraps the full phrase when the LLM only marked the corpus token", () => {
    assert.equal(
      remarkMarkedSpanish("Si quieres, **está** bien.", "está bien"),
      "Si quieres, **está bien**.",
    );
  });
});

describe("lemmaForCard", () => {
  it("omits lemma for multi-word dictionary senses", () => {
    assert.equal(lemmaForCard("está bien", "está bien", "phrase"), "");
  });

  it("keeps lemma when it differs from the surface form", () => {
    assert.equal(lemmaForCard("tengo", "tener", "verb"), "tener");
  });
});
