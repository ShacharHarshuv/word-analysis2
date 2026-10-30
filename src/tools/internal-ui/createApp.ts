import express from "express";
import type { Express } from "express";

import { listCorpusSenseEstimatedCounts } from "../db/listCorpusSenseEstimatedCounts.js";
import { openAnalysisDb } from "../db/sqlite.js";

export function createInternalUiApp() {
  const app = express();
  const db = openAnalysisDb();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/corpus-sense-estimated-counts", (_req, res) => {
    res.json({ rows: listCorpusSenseEstimatedCounts(db) });
  });

  return app;
}

export type InternalUiApp = Express;
