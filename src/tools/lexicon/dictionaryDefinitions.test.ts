import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { openAnalysisDb } from "../db/sqlite.js";
import { getDictionaryDefinitions } from "./dictionaryDefinitions.js";
import { syncLearnerLexiconFromFile } from "./syncLearnerLexicon.js";

describe("getDictionaryDefinitions", () => {
  it("loads learner lexicon from sqlite", async () => {
    const db = openAnalysisDb();
    await syncLearnerLexiconFromFile(db);
    db.close();

    const merged = await getDictionaryDefinitions([
      "de",
      "antes de",
      "de actuar",
    ]);
    assert.ok(merged.some((d) => d.word === "de"));
    assert.ok(merged.some((d) => d.word === "antes de"));
    assert.ok(!merged.some((d) => d.word === "de actuar"));
    assert.ok(merged.every((d) => d.id > 0));
    const deOnly = merged.filter((d) => d.word === "de");
    assert.equal(deOnly.length, 4);
    assert.equal(deOnly[0]!.meaning, "of");
  });

  it("resolves acabo de to acabar de via alias", async () => {
    const merged = await getDictionaryDefinitions([
      "de",
      "acabo de",
      "de regresar",
    ]);
    assert.ok(merged.some((d) => d.word === "acabar de"));
    assert.ok(!merged.some((d) => d.word === "de regresar"));
  });
});