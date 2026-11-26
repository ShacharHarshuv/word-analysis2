import type { Express } from "express";
import type Database from "better-sqlite3";

import { reanalyzeAllLexiconHeadwords } from "../lexicon/reanalyzeAllLexiconHeadwords.js";

export function registerReanalyzeAllLexiconRoute(
  app: Express,
  db: Database.Database,
) {
  app.post("/api/lexicon/reanalyze-all", async (_req, res) => {
    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");

    const writeLine = (payload: unknown) => {
      res.write(`${JSON.stringify(payload)}\n`);
    };

    try {
      const result = await reanalyzeAllLexiconHeadwords(db, (completed, total, headword) => {
        writeLine({ type: "progress", completed, total, headword });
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
}