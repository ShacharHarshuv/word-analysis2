import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

import { openAnalysisDb } from "../db/sqlite.js";
import { getDictionaryDefinitions } from "../lexicon/dictionaryDefinitions.js";
import { syncLearnerLexiconFromFile } from "../lexicon/syncLearnerLexicon.js";
import { pickDictionaryDefinitionGoldenCases } from "./pickDictionaryDefinition.fixtures.js";
import { pickDictionaryDefinition } from "./pickDictionaryDefinition.js";

const hasTypeSafeKey = Boolean(process.env.TYPESAFE_API_KEY?.trim());

describe("pickDictionaryDefinition", () => {
  it("returns null when there are no dictionary senses", async () => {
    const picked = await pickDictionaryDefinition({
      headword: "de",
      spanishMarked: "Al otro lado **de** la plaza.",
      english: "On the other side of the square.",
      definitions: [],
    });
    assert.equal(picked, null);
  });

  describe("golden cases (live Jev)", {
    skip: hasTypeSafeKey ? false : "TYPESAFE_API_KEY not set",
  }, () => {
    before(async () => {
      const db = openAnalysisDb();
      await syncLearnerLexiconFromFile(db);
      db.close();
    });

    for (const testCase of pickDictionaryDefinitionGoldenCases) {
      it(testCase.name, async () => {
        let definitionHeadwords: string | readonly string[];
        if ("definitionHeadwords" in testCase) {
          definitionHeadwords = testCase.definitionHeadwords!;
        } else {
          definitionHeadwords = testCase.headword;
        }
        const definitions = await getDictionaryDefinitions(definitionHeadwords);
        const picked = await pickDictionaryDefinition({
          headword: testCase.headword,
          spanishMarked: testCase.spanishMarked,
          english: testCase.english,
          definitions,
        });

        assert.ok(picked, "expected a dictionary sense");
        if ("expectDefinitionWord" in testCase) {
          assert.equal(picked.word, testCase.expectDefinitionWord);
          return;
        }
        assert.equal(
          definitions.findIndex((d) => d === picked),
          testCase.expectSenseIndex,
          `expected sense_${testCase.expectSenseIndex}: ${definitions[testCase.expectSenseIndex]?.meaning}`,
        );
      });
    }
  });
});
