import type { Express } from "express";
import type Database from "better-sqlite3";

import {
  runAnalyzeRandomOccurrences,
  validateAnalyzeRandomOccurrencesOptions,
  type AnalyzeRandomOccurrencesOptions,
} from "../corpus/analyzeRandomOccurrences.js";
import { rebuildCorpusSenseEstimatedCounts } from "../db/corpusSenseEstimatedCounts.js";

function parseAnalyzeOptions(body: unknown): AnalyzeRandomOccurrencesOptions {
  if (!body || typeof body !== "object") {
    throw new Error("Invalid body");
  }
  const raw = body as Record<string, unknown>;
  const options = {
    startIndex: Number(raw.startIndex),
    endIndex: Number(raw.endIndex),
    samplesPerMillion: Number(raw.samplesPerMillion),
    minSamplesPerWord: Number(raw.minSamplesPerWord),
    maxSamplesPerWord: Number(raw.maxSamplesPerWord),
  } satisfies AnalyzeRandomOccurrencesOptions;
  if (
    !Number.isFinite(options.startIndex) ||
    !Number.isFinite(options.endIndex) ||
    !Number.isFinite(options.samplesPerMillion) ||
    !Number.isFinite(options.minSamplesPerWord) ||
    !Number.isFinite(options.maxSamplesPerWord)
  ) {
    throw new Error("All fields must be numbers");
  }
  validateAnalyzeRandomOccurrencesOptions(options);
  return options;
}

export function registerAnalyzeRandomOccurrencesRoute(
  app: Express,
  db: Database.Database,
) {
  app.post("/api/analyze-random-occurrences", async (req, res) => {
    let options: AnalyzeRandomOccurrencesOptions;
    try {
      options = parseAnalyzeOptions(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");

    const writeLine = (payload: unknown) => {
      res.write(`${JSON.stringify(payload)}\n`);
    };

    try {
      const result = await runAnalyzeRandomOccurrences(
        db,
        options,
        (progress) => {
          writeLine({ type: "progress", ...progress });
        },
      );

      if (result.totalNewOccurrences > 0) {
        rebuildCorpusSenseEstimatedCounts(db);
      }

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