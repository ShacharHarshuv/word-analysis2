import express from "express";
import type { Express } from "express";

import { getCorpusSenseEstimatedCountDetail } from "../db/getCorpusSenseEstimatedCountDetail.js";
import { listDictionarySenseGeneratedExamples } from "../db/dictionarySenseGeneratedExamples.js";
import {
  listCorpusSenseEstimatedCounts,
  listUnanalyzedWordCounts,
} from "../db/listCorpusSenseEstimatedCounts.js";
import { clearCorpusSenseAnalysis } from "../db/clearCorpusSenseAnalysis.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { getDictionaryDefinitions } from "../lexicon/dictionaryDefinitions.js";
import { listWordCountsPage } from "../db/wordCounts.js";
import { registerAnalyzeRandomOccurrencesRoute } from "./registerAnalyzeRandomOccurrencesRoute.js";
import { registerCorpusSenseOccurrenceReprocessRoute } from "./registerCorpusSenseOccurrenceReprocessRoute.js";

export function createInternalUiApp() {
  const app = express();
  app.use(express.json());
  const db = openAnalysisDb();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/corpus-sense-estimated-counts", (_req, res) => {
    res.json({
      rows: listCorpusSenseEstimatedCounts(db),
      unanalyzedHeadwords: listUnanalyzedWordCounts(db),
    });
  });

  app.post("/api/corpus-sense-analysis/clear", (_req, res) => {
    try {
      res.json(clearCorpusSenseAnalysis(db));
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.get("/api/dictionary-sense-generated-examples", (_req, res) => {
    res.json({ rows: listDictionarySenseGeneratedExamples(db) });
  });

  app.get("/api/raw-word-frequencies", (req, res) => {
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
    res.json(listWordCountsPage(db, offset, limit));
  });

  app.get(
    "/api/corpus-sense-estimated-counts/:headword/:senseId",
    async (req, res) => {
      const headword = req.params.headword;
      const senseIdParam = req.params.senseId;
      const dictionaryDefinitionId =
        senseIdParam === "null"
          ? null
          : Number.isInteger(Number(senseIdParam))
            ? Number(senseIdParam)
            : undefined;

      if (dictionaryDefinitionId === undefined) {
        res.status(400).json({ error: "Invalid sense id" });
        return;
      }

      try {
        await getDictionaryDefinitions(headword);
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : String(err),
        });
        return;
      }

      const detail = getCorpusSenseEstimatedCountDetail(
        db,
        headword,
        dictionaryDefinitionId,
      );
      if (!detail) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      res.json(detail);
    },
  );

  registerCorpusSenseOccurrenceReprocessRoute(app, db);
  registerAnalyzeRandomOccurrencesRoute(app, db);

  return app;
}

export type InternalUiApp = Express;
