import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getDictionaryDefinitions } from "./dictionaryDefinitions.js";

describe("getDictionaryDefinitions", () => {
  it("includes antes de senses when requested with de", async () => {
    const merged = await getDictionaryDefinitions([
      "de",
      "antes de",
      "de actuar",
    ]);
    assert.ok(merged.some((d) => d.word === "antes de"));
    assert.ok(!merged.some((d) => d.word === "de actuar"));
    assert.ok(merged.every((d) => d.id > 0));
  });
});
