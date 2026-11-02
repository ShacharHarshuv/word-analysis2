import { rebuildCorpusSenseEstimatedCountsForHeadword } from "../db/rebuildCorpusSenseEstimatedCountsForHeadword.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { reprocessCorpusSenseOccurrence } from "./reprocessCorpusSenseOccurrence.js";

type PickKeyRow = {
  spanish_marked: string;
  english: string;
};

export async function reprocessAllCorpusSenseOccurrences(
  headword: string,
  dictionaryDefinitionId: number | null,
  options?: { onProgress?: (completed: number, total: number) => void },
) {
  const db = openAnalysisDb();
  const normalized = headword.toLowerCase();
  const keys =
    dictionaryDefinitionId == null
      ? (db
          .prepare(
            `SELECT spanish_marked, english
             FROM corpus_sense_picks
             WHERE headword = ? AND dictionary_definition_id IS NULL`,
          )
          .all(normalized) as PickKeyRow[])
      : (db
          .prepare(
            `SELECT spanish_marked, english
             FROM corpus_sense_picks
             WHERE headword = ? AND dictionary_definition_id = ?`,
          )
          .all(normalized, dictionaryDefinitionId) as PickKeyRow[]);

  const total = keys.length;
  options?.onProgress?.(0, total);

  const errors: string[] = [];
  let reprocessed = 0;
  for (let i = 0; i < keys.length; i++) {
    const row = keys[i]!;
    try {
      const result = await reprocessCorpusSenseOccurrence({
        headword: normalized,
        spanishMarked: row.spanish_marked,
        english: row.english,
      });
      if (result) {
        reprocessed++;
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
    options?.onProgress?.(i + 1, total);
  }

  rebuildCorpusSenseEstimatedCountsForHeadword(db, normalized);
  return { reprocessed, attempted: keys.length, errors };
}
