import { useEffect, useState } from "react";

import { fetchRawWordFrequencies } from "../api/client.js";
import type { RawWordFrequencyRow } from "../api/types.js";

const pageSize = 100;

export function RawFrequenciesPage() {
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<RawWordFrequencyRow[] | undefined>();
  const [total, setTotal] = useState<number | undefined>();
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    setRows(undefined);
    fetchRawWordFrequencies(offset, pageSize)
      .then((data) => {
        if (!cancelled) {
          setRows(
            data.rows.map((row, index) => ({
              ...row,
              rank: data.offset + index + 1,
            })),
          );
          setTotal(data.total);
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
  }, [offset]);

  const page = Math.floor(offset / pageSize) + 1;
  const pageCount = total === undefined ? undefined : Math.ceil(total / pageSize);

  return (
    <div className="mx-auto min-h-0 max-w-3xl flex-1 overflow-y-auto overscroll-contain">
      <h1 className="mb-1 text-lg font-semibold tracking-tight">Raw frequencies</h1>
      <p className="mb-4 text-xs text-stone-600">
        Corpus token counts from{" "}
        <code className="rounded bg-stone-200 px-1 py-0.5 text-xs">word_counts</code>, by
        frequency (descending).
      </p>

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : rows === undefined || total === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-stone-500">
          No counts yet. Run{" "}
          <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">npm run build-word-counts</code>
          .
        </p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
            <p>
              {total.toLocaleString()} words · page {page}
              {pageCount !== undefined ? ` / ${pageCount.toLocaleString()}` : null}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100 disabled:opacity-40"
                disabled={offset === 0}
                onClick={() => setOffset((value) => Math.max(0, value - pageSize))}
              >
                Previous
              </button>
              <button
                type="button"
                className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100 disabled:opacity-40"
                disabled={offset + pageSize >= total}
                onClick={() => setOffset((value) => value + pageSize)}
              >
                Next
              </button>
            </div>
          </div>
          <ul className="divide-y divide-stone-100 rounded border border-stone-200 bg-white text-xs">
            <li className="grid grid-cols-[2.5rem_1fr_5rem] gap-2 px-3 py-1.5 font-medium text-stone-500">
              <span>#</span>
              <span>Word</span>
              <span className="text-right">Count</span>
            </li>
            {rows.map((row) => (
              <li
                key={row.word}
                className="grid grid-cols-[2.5rem_1fr_5rem] gap-2 px-3 py-1 tabular-nums leading-snug"
              >
                <span className="font-mono text-stone-400">{row.rank}</span>
                <span className="font-medium text-stone-900">{row.word}</span>
                <span className="text-right font-mono text-stone-800">
                  {row.count.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}