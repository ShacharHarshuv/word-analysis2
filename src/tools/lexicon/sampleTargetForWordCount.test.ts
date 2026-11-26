import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sampleTargetForWordCount } from "./sampleTargetForWordCount.js";

describe("sampleTargetForWordCount", () => {
  it("clamps to 10–200 from count/100K", () => {
    assert.equal(sampleTargetForWordCount(500_000), 10);
    assert.equal(sampleTargetForWordCount(17_653_612), 177);
    assert.equal(sampleTargetForWordCount(25_000_000), 200);
  });
});