import { useEffect, useState } from "react";

import { fetchCorpusSenseEstimatedCounts } from "../api/client.js";
import type { CorpusSenseEstimatedCountRow } from "../api/types.js";
import { SenseEstimatedCountsList } from "../components/corpus-sense-estimated-counts/SenseEstimatedCountsList.js";

export function CorpusSenseEstimatedCountsPage() {
  const [rows, setRows] = useState<CorpusSenseEstimatedCountRow[] | undefined>();
  const [error, setError] = useState<string | undefined>();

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
      ) : (
        <>
          <p className="mb-2 text-xs text-stone-500">{rows.length} rows</p>
          <SenseEstimatedCountsList rows={rows} />
        </>
      )}
    </div>
  );
}
