import * as XLSX from "xlsx";

import type { CorpusSenseEstimatedCountRow } from "../api/types.js";
import { formatDictionaryDisplayWord } from "./formatDictionaryDisplayWord.js";

export function exportCorpusSenseEstimatedCountsXlsx(
  rows: CorpusSenseEstimatedCountRow[],
  senseCountByHeadword: Map<string, number>,
  includeNoSenseRows: boolean,
) {
  const filtered = includeNoSenseRows
    ? rows
    : rows.filter((row) => row.definition !== null);

  const sheetRows = filtered.map((row) => ({
    Rank: row.rank,
    Word: formatDictionaryDisplayWord(row.headword, row.definition),
    Headword: row.headword,
    Inflection: row.definition?.inflectionNote ?? "",
    Sense: row.definition?.meaning ?? "",
    "Sense ID": row.dictionaryDefinitionId ?? "",
    Estimated: row.estimatedCount,
    Samples: row.sampleCount,
    Senses: senseCountByHeadword.get(row.headword) ?? "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(sheetRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Counts");
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `corpus-sense-estimated-counts-${stamp}.xlsx`);
}