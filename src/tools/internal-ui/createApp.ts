import express from "express";
import type { Express } from "express";

import { getCorpusSenseEstimatedCountDetail } from "../db/getCorpusSenseEstimatedCountDetail.js";
import { listDictionarySenseGeneratedExamples } from "../db/dictionarySenseGeneratedExamples.js";
import {
  listCorpusSenseEstimatedCounts,
  listUnanalyzedWordCounts,
} from "../db/listCorpusSenseEstimatedCounts.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { syncAndRunLexiconHeadword } from "../lexicon/analyzeLexiconHeadword.js";
import { getDictionaryDefinitions } from "../lexicon/dictionaryDefinitions.js";
import { registerCorpusSenseOccurrenceReprocessRoute } from "./registerCorpusSenseOccurrenceReprocessRoute.js";
import { registerReanalyzeAllLexiconRoute } from "./registerReanalyzeAllLexiconRoute.js";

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

  app.post("/api/lexicon/analyze-headword", async (req, res) => {
    const headword = req.body?.headword;
    if (typeof headword !== "string" || !headword.trim()) {
      res.status(400).json({ error: "headword required" });
      return;
    }

    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");

    const writeLine = (payload: unknown) => {
      res.write(`${JSON.stringify(payload)}\n`);
    };

    try {
      const result = await syncAndRunLexiconHeadword(db, headword.trim(), (picks, pickTarget) => {
        writeLine({
          type: "progress",
          headword: headword.trim().toLowerCase(),
          picks,
          pickTarget,
        });
      });
      writeLine({ type: "done", ...result });
      res.end();
    } catch (err) {
      writeLine({
        type: "error",
        error: err instanceof Error ? err.message : String(err),
      });
      res.end();
    }
  });

  app.get("/api/dictionary-sense-generated-examples", (_req, res) => {
    res.json({ rows: listDictionarySenseGeneratedExamples(db) });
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
  registerReanalyzeAllLexiconRoute(app, db);

  return app;
}

export type InternalUiApp = Express;
