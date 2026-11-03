import { useEffect, useMemo, useState } from "react";

import { fetchCorpusSenseEstimatedCounts } from "../api/client.js";
import type { CorpusSenseEstimatedCountRow } from "../api/types.js";
import { SenseEstimatedCountsList } from "../components/corpus-sense-estimated-counts/SenseEstimatedCountsList.js";

export function CorpusSenseEstimatedCountsPage() {
  const [rows, setRows] = useState<CorpusSenseEstimatedCountRow[] | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [hideSingleSampleRows, setHideSingleSampleRows] = useState(false);

  const visibleRows = useMemo(() => {
    if (!rows) return undefined;
    if (!hideSingleSampleRows) return rows;
    return rows.filter((row) => row.sampleCount !== 1);
  }, [rows, hideSingleSampleRows]);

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
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : rows === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : visibleRows && senseCountByHeadword ? (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
            <p>
              {visibleRows.length} rows
              {hideSingleSampleRows && visibleRows.length !== rows.length
                ? ` (${rows.length - visibleRows.length} hidden)`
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
          />
        </>
      ) : null}
    </div>
  );
}
