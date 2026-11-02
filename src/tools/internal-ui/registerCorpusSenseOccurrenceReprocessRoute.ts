import type { Express } from "express";
import type Database from "better-sqlite3";

import { getCorpusSenseEstimatedCountDetail } from "../db/getCorpusSenseEstimatedCountDetail.js";
import { rebuildCorpusSenseEstimatedCountsForHeadword } from "../db/rebuildCorpusSenseEstimatedCountsForHeadword.js";
import { reprocessAllCorpusSenseOccurrences } from "./reprocessAllCorpusSenseOccurrences.js";
import { reprocessCorpusSenseOccurrence } from "./reprocessCorpusSenseOccurrence.js";

function parseSenseIdParam(senseIdParam: string) {
  if (senseIdParam === "null") {
    return null;
  }
  if (Number.isInteger(Number(senseIdParam))) {
    return Number(senseIdParam);
  }
  return undefined;
}

export function registerCorpusSenseOccurrenceReprocessRoute(
  app: Express,
  db: Database.Database,
) {
  app.post(
    "/api/corpus-sense-estimated-counts/:headword/:senseId/reprocess",
    async (req, res) => {
      const headword = req.params.headword;
      const dictionaryDefinitionId = parseSenseIdParam(req.params.senseId);
      const { spanishMarked, english } = req.body as {
        spanishMarked?: unknown;
        english?: unknown;
      };

      if (dictionaryDefinitionId === undefined) {
        res.status(400).json({ error: "Invalid sense id" });
        return;
      }
      if (typeof spanishMarked !== "string" || typeof english !== "string") {
        res.status(400).json({ error: "spanishMarked and english required" });
        return;
      }

      try {
        const reprocessed = await reprocessCorpusSenseOccurrence({
          headword,
          spanishMarked,
          english,
        });
        if (!reprocessed) {
          res.status(404).json({ error: "Pick not found" });
          return;
        }

        rebuildCorpusSenseEstimatedCountsForHeadword(db, headword);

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
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
  );

  app.post(
    "/api/corpus-sense-estimated-counts/:headword/:senseId/reprocess-all",
    async (req, res) => {
      const headword = req.params.headword;
      const dictionaryDefinitionId = parseSenseIdParam(req.params.senseId);

      if (dictionaryDefinitionId === undefined) {
        res.status(400).json({ error: "Invalid sense id" });
        return;
      }

      res.setHeader("Content-Type", "application/x-ndjson");
      res.setHeader("Cache-Control", "no-cache");

      const writeLine = (payload: unknown) => {
        res.write(`${JSON.stringify(payload)}\n`);
      };

      try {
        const { reprocessed, attempted, errors } =
          await reprocessAllCorpusSenseOccurrences(
            headword,
            dictionaryDefinitionId,
            {
              onProgress(completed, total) {
                writeLine({ type: "progress", completed, total });
              },
            },
          );

        const detail = getCorpusSenseEstimatedCountDetail(
          db,
          headword,
          dictionaryDefinitionId,
        );
        if (!detail) {
          writeLine({ type: "error", error: "Not found" });
          res.end();
          return;
        }

        writeLine({ type: "done", ...detail, reprocessed, attempted, errors });
        res.end();
      } catch (err) {
        writeLine({
          type: "error",
          error: err instanceof Error ? err.message : String(err),
        });
        res.end();
      }
    },
  );
}
