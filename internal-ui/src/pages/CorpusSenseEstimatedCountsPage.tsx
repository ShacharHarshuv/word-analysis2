import { useEffect, useMemo, useState } from "react";

import {
  fetchCorpusSenseEstimatedCounts,
  reanalyzeAllLexiconHeadwords,
  syncAndRunLexiconHeadword,
  type LexiconPicksProgress,
} from "../api/client.js";
import type { CorpusSenseEstimatedCountRow } from "../api/types.js";
import { SenseEstimatedCountsList } from "../components/corpus-sense-estimated-counts/SenseEstimatedCountsList.js";
import { exportCorpusSenseEstimatedCountsXlsx } from "../lib/exportCorpusSenseEstimatedCountsXlsx.js";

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
  const [runningHeadword, setRunningHeadword] = useState<string | null>(null);
  const [picksProgress, setPicksProgress] = useState<LexiconPicksProgress | undefined>();
  const [reanalyzeAllActive, setReanalyzeAllActive] = useState(false);

  async function reloadCounts() {
    const data = await fetchCorpusSenseEstimatedCounts();
    setRows(data.rows);
    setUnanalyzedHeadwords(data.unanalyzedHeadwords);
  }

  async function handleReanalyzeAll() {
    setError(undefined);
    setReanalyzeAllActive(true);
    setPicksProgress({ headword: "…", picks: 0, pickTarget: 1 });
    try {
      await reanalyzeAllLexiconHeadwords((progress) => {
        setPicksProgress(progress);
      });
      await reloadCounts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setReanalyzeAllActive(false);
      setPicksProgress(undefined);
    }
  }

  async function handleRunHeadword(headword: string) {
    if (reanalyzeAllActive) return;
    setError(undefined);
    setRunningHeadword(headword);
    setPicksProgress({ headword, picks: 0, pickTarget: 1 });
    try {
      await syncAndRunLexiconHeadword(headword, (progress) => {
        setPicksProgress(progress);
      });
      await reloadCounts();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunningHeadword(null);
      setPicksProgress(undefined);
    }
  }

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
    fetchCorpusSenseEstimatedCounts()
      .then((data) => {
        if (!cancelled) {
          setRows(data.rows);
          setUnanalyzedHeadwords(data.unanalyzedHeadwords);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-3">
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
      </header>

      {error ? (
        <div
          role="alert"
          className="mb-2 flex items-start justify-between gap-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
        >
          <p className="min-w-0 leading-snug">{error}</p>
          <button
            type="button"
            onClick={() => setError(undefined)}
            className="shrink-0 rounded px-1.5 py-0.5 text-xs font-medium text-red-800 hover:bg-red-100"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {picksProgress ? (
        <div className="mb-2 space-y-1">
          <label htmlFor="lexicon-picks-progress" className="sr-only block text-xs text-stone-600">
            Sample progress
          </label>
          <progress
            id="lexicon-picks-progress"
            className="h-1.5 w-full overflow-hidden rounded accent-stone-700"
            max={Math.max(
              picksProgress.overallPickTarget ?? picksProgress.pickTarget,
              1,
            )}
            value={picksProgress.overallPicks ?? picksProgress.picks}
          />
          <p className="text-xs text-stone-500">
            {picksProgress.headword} — samples {picksProgress.picks}/
            {picksProgress.pickTarget}
            {picksProgress.wordCount != null && picksProgress.wordsCompleted != null
              ? ` · word ${picksProgress.wordsCompleted}/${picksProgress.wordCount}`
              : null}
          </p>
        </div>
      ) : null}

      {rows === undefined || unanalyzedHeadwords === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : visibleRows && senseCountByHeadword ? (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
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
            <button
              type="button"
              disabled={reanalyzeAllActive || Boolean(runningHeadword)}
              onClick={() => void handleReanalyzeAll()}
              className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-800 hover:bg-stone-50 disabled:opacity-50"
            >
              Reanalyze all
            </button>
            <button
              type="button"
              onClick={() =>
                exportCorpusSenseEstimatedCountsXlsx(visibleRows, senseCountByHeadword)
              }
              className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-800 hover:bg-stone-50"
            >
              Export Excel
            </button>
          </div>
          <SenseEstimatedCountsList
            rows={visibleRows}
            senseCountByHeadword={senseCountByHeadword}
            runningHeadword={runningHeadword}
            runsDisabled={reanalyzeAllActive}
            onRunHeadword={handleRunHeadword}
          />
        </>
      ) : null}
    </div>
  );
}
