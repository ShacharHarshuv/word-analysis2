import type Database from "better-sqlite3";

import { getCorpusIndex, readCorpusLineAt } from "../corpus/index.js";
import { rebuildCorpusSenseEstimatedCountsForHeadword } from "../db/rebuildCorpusSenseEstimatedCountsForHeadword.js";
import { markWordOccurrences } from "./markWordOccurrences.js";
import { processCorpusSensePicks } from "./processCorpusSensePicks.js";

type PickKeyRow = {
  spanish_marked: string;
  english: string;
  corpus_line_index: number;
  corpus_fingerprint_json: string;
};

export async function reprocessHeadwordPicks(
  db: Database.Database,
  headword: string,
  onProgress?: (completed: number, total: number) => void,
) {
  const normalized = headword.toLowerCase();
  const rows = db
    .prepare(
      `SELECT spanish_marked, english, corpus_line_index, corpus_fingerprint_json
       FROM corpus_sense_picks WHERE headword = ?`,
    )
    .all(normalized) as PickKeyRow[];

  const meta = await getCorpusIndex();
  let reprocessed = 0;
  const total = rows.length;
  onProgress?.(0, total);

  let attempted = 0;
  for (const row of rows) {
    db.prepare(
      `DELETE FROM corpus_sense_picks
       WHERE headword = ? AND spanish_marked = ? AND english = ?`,
    ).run(normalized, row.spanish_marked, row.english);

    const spanish = readCorpusLineAt(meta, "spanish", row.corpus_line_index);
    const english = readCorpusLineAt(meta, "english", row.corpus_line_index);
    const occInLine = markWordOccurrences(spanish, normalized).indexOf(
      row.spanish_marked,
    );
    if (occInLine === -1) {
      continue;
    }

    const [result] = await processCorpusSensePicks({
      headword: normalized,
      english,
      spanish,
      corpus: {
        lineIndex: row.corpus_line_index,
        fingerprint: JSON.parse(row.corpus_fingerprint_json),
      },
      occInLine,
    });
    if (result) {
      reprocessed += 1;
    }
    attempted += 1;
    onProgress?.(attempted, total);
  }

  rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);
  return { reprocessed, attempted: rows.length };
}