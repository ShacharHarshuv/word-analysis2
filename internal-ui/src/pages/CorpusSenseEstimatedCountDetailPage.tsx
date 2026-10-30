import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { fetchCorpusSenseEstimatedCountDetail } from "../api/client.js";
import type { CorpusSenseEstimatedCountDetail } from "../api/types.js";
import { AnalyzedOccurrencesList } from "../components/corpus-sense-estimated-counts/AnalyzedOccurrencesList.js";
import { DefinitionExamplesColumn } from "../components/corpus-sense-estimated-counts/DefinitionExamplesColumn.js";
import { DictionaryDefinitionBlock } from "../components/corpus-sense-estimated-counts/DictionaryDefinitionBlock.js";
import { parseSenseIdRouteParam } from "../lib/senseRoute.js";

export function CorpusSenseEstimatedCountDetailPage() {
  const { headword = "", senseId = "" } = useParams();
  const decodedHeadword = decodeURIComponent(headword);
  const parsedSenseId = parseSenseIdRouteParam(senseId);

  const [detail, setDetail] = useState<CorpusSenseEstimatedCountDetail | undefined>();
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (parsedSenseId === undefined) {
      setError("Invalid sense id in URL");
      setDetail(undefined);
      return;
    }

    let cancelled = false;
    setError(undefined);
    setDetail(undefined);

    fetchCorpusSenseEstimatedCountDetail(decodedHeadword, senseId)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDetail(undefined);
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [decodedHeadword, senseId, parsedSenseId]);

  return (
    <div className="mx-auto max-w-6xl">
      <p className="mb-3 text-xs">
        <Link
          to="/corpus-sense-estimated-counts"
          className="text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-900"
        >
          ← Sense estimated counts
        </Link>
      </p>

      {parsedSenseId === undefined ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Invalid sense id in URL
        </p>
      ) : error ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : detail === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : (
        <>
          <header className="mb-4">
            <h1 className="text-lg font-semibold tracking-tight">
              <span className="font-medium">{detail.headword}</span>
              <span className="mx-2 font-normal text-stone-300">·</span>
              {detail.dictionaryDefinitionId == null ? (
                <span className="font-normal italic text-stone-500">No sense detected</span>
              ) : (
                <span className="font-mono text-sm font-normal text-stone-500">
                  definition {detail.dictionaryDefinitionId}
                </span>
              )}
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              Estimated count{" "}
              <span className="font-mono tabular-nums text-stone-800">
                {detail.estimatedCount.toLocaleString()}
              </span>
              {" · "}
              {detail.occurrences.length} analyzed line
              {detail.occurrences.length === 1 ? "" : "s"}
            </p>
          </header>

          <section className="mb-6 rounded border border-stone-200 bg-white px-3 py-2 text-xs">
            <h2 className="mb-2 text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
              Dictionary
            </h2>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-x-3">
              <div className="min-w-0">
                {detail.definition ? (
                  <DictionaryDefinitionBlock definition={detail.definition} />
                ) : (
                  <span className="italic text-stone-400">No sense detected</span>
                )}
              </div>
              <div className="min-w-0 border-l border-stone-100 pl-3">
                {detail.definition ? (
                  <DefinitionExamplesColumn examples={detail.definition.examples} />
                ) : (
                  <span className="text-stone-300">—</span>
                )}
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
              Analyzed corpus lines
            </h2>
            <AnalyzedOccurrencesList occurrences={detail.occurrences} />
          </section>
        </>
      )}
    </div>
  );
}
