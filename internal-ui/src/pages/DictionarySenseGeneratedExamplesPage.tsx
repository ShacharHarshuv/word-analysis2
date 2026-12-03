import { useEffect, useState } from "react";

import { fetchDictionarySenseGeneratedExamples } from "../api/client.js";
import type { DictionarySenseGeneratedExampleListRow } from "../api/types.js";
import { DictionarySenseGeneratedExamplesList } from "../components/dictionary-sense-generated-examples/DictionarySenseGeneratedExamplesList.js";

export function DictionarySenseGeneratedExamplesPage() {
  const [rows, setRows] = useState<
    DictionarySenseGeneratedExampleListRow[] | undefined
  >();
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    fetchDictionarySenseGeneratedExamples()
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
    <div className="mx-auto min-h-0 max-w-[90rem] flex-1 overflow-y-auto overscroll-contain">
      <h1 className="mb-1 text-lg font-semibold tracking-tight">
        Generated learner examples
      </h1>
      <p className="mb-4 text-xs text-stone-600">
        LLM learner examples by headword and dictionary sense.
      </p>

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : rows === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-stone-500">
          No stored examples yet. Run{" "}
          <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
            npm run build-dictionary-sense-generated-examples
          </code>
          .
        </p>
      ) : (
        <DictionarySenseGeneratedExamplesList rows={rows} />
      )}
    </div>
  );
}
