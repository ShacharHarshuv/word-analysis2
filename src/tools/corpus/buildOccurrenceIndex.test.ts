import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildCorpusOccurrenceIndex } from "./buildOccurrenceIndex.js";
import { buildCorpusWordCounts } from "./wordFrequency.js";
import { drawRandomWordOccurrenceFromDb } from "./randomWordOccurrence.js";
import { openAnalysisDb } from "../db/sqlite.js";
import {
  countOccurrenceRows,
  getWordOccurrenceSampleCount,
} from "../db/corpusOccurrenceIndex.js";
import { getWordCountRow } from "../db/wordCounts.js";

describe("corpus occurrence index", () => {
  it("Bernoulli-samples words and draws by sample_count", async () => {
    const tempDir = mkdtempSync(path.join(tmpdir(), "word-occ-test-"));
    const dbPath = path.join(tempDir, "test.sqlite");

    try {
      await buildCorpusWordCounts({
        dbPath,
        maxLines: 5_000,
        progressBar: false,
        forceRestart: true,
      });

      await buildCorpusOccurrenceIndex({
        dbPath,
        minCount: 0,
        maxSample: 50_000,
        maxLines: 5_000,
        progressBar: false,
        fromScratch: true,
        vacuum: false,
      });

      const db = openAnalysisDb(dbPath);
      const de = getWordCountRow(db, "de");
      assert.ok(de);
      const sampleCount = getWordOccurrenceSampleCount(db, de.word_id);
      assert.ok(sampleCount > 0);
      assert.ok(sampleCount <= de.count);
      assert.equal(countOccurrenceRows(db, de.word_id), sampleCount);

      for (let i = 0; i < 50; i += 1) {
        const hit = drawRandomWordOccurrenceFromDb(db, "de");
        assert.ok(hit.occSerial >= 0 && hit.occSerial < sampleCount);
      }

      db.close();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
