import { useEffect, useMemo, useState } from "react";

import {
  clearCorpusSenseAnalysis,
  fetchCorpusSenseEstimatedCounts,
} from "../api/client.js";
import type { CorpusSenseEstimatedCountRow } from "../api/types.js";
import { AnalyzeRandomOccurrencesDialog } from "../components/analyze-random-occurrences/AnalyzeRandomOccurrencesDialog.js";
import { ExportCorpusSenseEstimatedCountsDialog } from "../components/corpus-sense-estimated-counts/ExportCorpusSenseEstimatedCountsDialog.js";
import { SenseEstimatedCountsList } from "../components/corpus-sense-estimated-counts/SenseEstimatedCountsList.js";

function mergeVisibleCorpusSenseEstimatedCounts(
  rows: CorpusSenseEstimatedCountRow[],
  unanalyzedHeadwords: { headword: string; count: number }[],
  hideSingleSampleRows: boolean,
) {
  const analyzed = hideSingleSampleRows
    ? rows.filter((row) => row.sampleCount !== 1)
    : rows;

  const minEstimated =
    analyzed.length === 0
      ? undefined
      : Math.min(...analyzed.map((row) => row.estimatedCount));

  const unanalyzed =
    minEstimated === undefined
      ? []
      : unanalyzedHeadwords
          .filter((row) => row.count > minEstimated)
          .map(
            (row) =>
              ({
                rank: 0,
                headword: row.headword,
                dictionaryDefinitionId: null,
                estimatedCount: row.count,
                sampleCount: 0,
                definition: null,
                unanalyzed: true,
              }) satisfies CorpusSenseEstimatedCountRow,
          );

  return [...analyzed, ...unanalyzed]
    .sort(
      (a, b) =>
        b.estimatedCount - a.estimatedCount ||
        a.headword.localeCompare(b.headword) ||
        (a.dictionaryDefinitionId ?? -1) - (b.dictionaryDefinitionId ?? -1),
    )
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export function CorpusSenseEstimatedCountsPage() {
  const [rows, setRows] = useState<CorpusSenseEstimatedCountRow[] | undefined>();
  const [unanalyzedHeadwords, setUnanalyzedHeadwords] = useState<
    { headword: string; count: number }[] | undefined
  >();
  const [error, setError] = useState<string | undefined>();
  const [hideSingleSampleRows, setHideSingleSampleRows] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [analyzeDialogOpen, setAnalyzeDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const loadCounts = () =>
    fetchCorpusSenseEstimatedCounts().then((data) => {
      setRows(data.rows);
      setUnanalyzedHeadwords(data.unanalyzedHeadwords);
    });

  const visibleRows = useMemo(() => {
    if (!rows || !unanalyzedHeadwords) return undefined;
    return mergeVisibleCorpusSenseEstimatedCounts(
      rows,
      unanalyzedHeadwords,
      hideSingleSampleRows,
    );
  }, [rows, unanalyzedHeadwords, hideSingleSampleRows]);

  const senseCountByHeadword = useMemo(() => {
    if (!rows) return undefined;
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.dictionaryDefinitionId == null) continue;
      if (hideSingleSampleRows && row.sampleCount === 1) continue;
      map.set(row.headword, (map.get(row.headword) ?? 0) + 1);
    }
    return map;
  }, [rows, hideSingleSampleRows]);

  useEffect(() => {
    let cancelled = false;
    loadCounts().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClearAnalysis = async () => {
    if (
      !window.confirm(
        "Are you sure? This deletes all corpus sense picks and cached dictionary definitions (lookup + surface choices). Cannot be undone.",
      )
    ) {
      return;
    }
    setClearBusy(true);
    setError(undefined);
    try {
      await clearCorpusSenseAnalysis();
      await loadCounts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setClearBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-0 max-w-6xl flex-1 flex-col">
      <header className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Corpus sense estimated counts
          </h1>
          <p className="mt-0.5 text-xs text-stone-600">
            Rows from{" "}
            <code className="rounded bg-stone-200 px-1 py-0.5 text-xs">
              corpus_sense_estimated_counts
            </code>
            , sorted by estimated count (descending). Null definition IDs are kept.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-40"
            disabled={!visibleRows?.length}
            onClick={() => setExportDialogOpen(true)}
          >
            Export Excel
          </button>
          <button
            type="button"
            className="rounded border border-stone-800 bg-stone-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-900 disabled:opacity-40"
            disabled={clearBusy}
            onClick={() => setAnalyzeDialogOpen(true)}
          >
            Analyze occurrences
          </button>
          <button
            type="button"
            className="rounded border border-red-700 bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40"
            disabled={clearBusy}
            onClick={() => void handleClearAnalysis()}
          >
            {clearBusy ? "Clearing…" : "Clear analysis"}
          </button>
        </div>
      </header>

      <AnalyzeRandomOccurrencesDialog
        open={analyzeDialogOpen}
        onClose={() => setAnalyzeDialogOpen(false)}
        onComplete={() => void loadCounts()}
      />

      {visibleRows && senseCountByHeadword ? (
        <ExportCorpusSenseEstimatedCountsDialog
          open={exportDialogOpen}
          onClose={() => setExportDialogOpen(false)}
          rows={visibleRows}
          senseCountByHeadword={senseCountByHeadword}
        />
      ) : null}

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : rows === undefined || unanalyzedHeadwords === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : visibleRows && senseCountByHeadword ? (
        <>
          <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
            <p>
              {visibleRows.length} rows
              {hideSingleSampleRows
                ? (() => {
                    const hidden = rows.filter((row) => row.sampleCount === 1).length;
                    return hidden ? ` (${hidden} single-sample hidden)` : null;
                  })()
                : null}
            </p>
            <label className="flex cursor-pointer items-center gap-1.5 text-stone-700">
              <input
                type="checkbox"
                checked={hideSingleSampleRows}
                onChange={(e) => setHideSingleSampleRows(e.target.checked)}
                className="size-3.5 rounded border-stone-300"
              />
              Hide rows with only 1 sample
            </label>
          </div>
          <SenseEstimatedCountsList
            rows={visibleRows}
            senseCountByHeadword={senseCountByHeadword}
            scrollContained
          />
        </>
      ) : null}
    </div>
  );
}
