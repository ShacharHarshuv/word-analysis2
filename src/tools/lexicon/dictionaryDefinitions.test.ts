import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { clearSurfaceDictionaryLookup } from "../db/dictionaryDefinitions.js";
import { openAnalysisDb } from "../db/sqlite.js";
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

  it("resolves acabo de to acabar de via lemma normalization", async () => {
    const merged = await getDictionaryDefinitions([
      "de",
      "acabo de",
      "de regresar",
    ]);
    assert.ok(merged.some((d) => d.word === "acabar de"));
    assert.ok(!merged.some((d) => d.word === "de regresar"));
  });

  it("es expands ser verb senses and keeps plural-of-e as one choice", async () => {
    const db = openAnalysisDb();
    clearSurfaceDictionaryLookup(db, "es");

    const choices = await getDictionaryDefinitions("es");
    assert.equal(choices.length, 4);
    assert.ok(choices.every((d) => d.id > 0));
    assert.equal(new Set(choices.map((d) => d.id)).size, 4);

    const serVerb = choices.filter(
      (d) => d.word === "ser" && d.partOfSpeech === "verb",
    );
    assert.equal(serVerb.length, 3);
    assert.ok(
      serVerb.every((d) =>
        d.inflectionNote?.includes("third-person singular present indicative"),
      ),
    );

    const pluralE = choices.filter((d) => d.meaning.includes("plural of e"));
    assert.equal(pluralE.length, 1);
    assert.equal(pluralE[0]!.word, "es");
    assert.equal(pluralE[0]!.partOfSpeech, "noun");
  });
});
