import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { fetchCorpusSenseEstimatedCountDetail, reprocessAllCorpusSenseOccurrences, reprocessCorpusSenseOccurrence } from "../api/client.js";
import type { CorpusSenseEstimatedCountDetail } from "../api/types.js";
import { LearnerExamplesBlock } from "../components/dictionary-sense-generated-examples/LearnerExamplesBlock.js";
import { AnalyzedOccurrencesList } from "../components/corpus-sense-estimated-counts/AnalyzedOccurrencesList.js";
import { DefinitionExamplesColumn } from "../components/corpus-sense-estimated-counts/DefinitionExamplesColumn.js";
import { DictionaryDefinitionBlock } from "../components/corpus-sense-estimated-counts/DictionaryDefinitionBlock.js";
import { HeadwordDictionarySensesSidebar } from "../components/corpus-sense-estimated-counts/HeadwordDictionarySensesSidebar.js";
import { CorpusSenseCountStats } from "../components/corpus-sense-estimated-counts/CorpusSenseCountStats.js";
import { parseSenseIdRouteParam } from "../lib/senseRoute.js";
import { formatDictionaryDisplayWord } from "../lib/formatDictionaryDisplayWord.js";

export function CorpusSenseEstimatedCountDetailPage() {
  const { headword = "", senseId = "" } = useParams();
  const decodedHeadword = decodeURIComponent(headword);
  const parsedSenseId = parseSenseIdRouteParam(senseId);

  const [detail, setDetail] = useState<CorpusSenseEstimatedCountDetail | undefined>();
  const [loadError, setLoadError] = useState<string | undefined>();
  const [reprocessError, setReprocessError] = useState<string | undefined>();
  const [reprocessNotice, setReprocessNotice] = useState<string | undefined>();
  const [reprocessingKey, setReprocessingKey] = useState<string | undefined>();
  const [reprocessAllProgress, setReprocessAllProgress] = useState<
    { completed: number; total: number } | undefined
  >();

  const reprocessAll = () => {
    setReprocessingKey("all");
    setReprocessError(undefined);
    setReprocessNotice(undefined);
    setReprocessAllProgress({
      completed: 0,
      total: detail?.occurrences.length ?? 0,
    });

    reprocessAllCorpusSenseOccurrences(decodedHeadword, senseId, (completed, total) => {
      setReprocessAllProgress({ completed, total });
    })
      .then((data) => {
        const { reprocessed, attempted, errors, ...detail } = data;
        setDetail(detail);
        if (errors.length > 0) {
          setReprocessError(
            `${errors.length} line(s) failed: ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? "…" : ""}`,
          );
        }
        setReprocessNotice(
          reprocessed === attempted && detail.sampleCount === 0 && attempted > 0
            ? `Re-analyzed ${reprocessed} line(s). None remain on this sense — check the sidebar for where they went.`
            : `Re-analyzed ${reprocessed} of ${attempted} line(s) that were assigned to this sense.`,
        );
      })
      .catch((err: unknown) => {
        setReprocessError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        setReprocessingKey(undefined);
        setReprocessAllProgress(undefined);
      });
  };

  const reprocessAllBusy = reprocessingKey === "all";

  const reprocessOccurrence = (occurrence: CorpusSenseEstimatedCountDetail["occurrences"][number]) => {
    const key = `${occurrence.corpusLineIndex}\0${occurrence.spanishMarked}\0${occurrence.english}`;
    setReprocessingKey(key);
    setReprocessError(undefined);
    setReprocessNotice(undefined);

    reprocessCorpusSenseOccurrence(decodedHeadword, senseId, {
      spanishMarked: occurrence.spanishMarked,
      english: occurrence.english,
    })
      .then((data) => {
        const stillOnThisSense = data.occurrences.some(
          (row) =>
            row.corpusLineIndex === occurrence.corpusLineIndex &&
            row.spanishMarked === occurrence.spanishMarked &&
            row.english === occurrence.english,
        );
        setDetail(data);
        if (parsedSenseId === null && stillOnThisSense) {
          setReprocessNotice(
            "Re-processed. Jev still chose no matching dictionary sense for this line.",
          );
        } else if (parsedSenseId === null && !stillOnThisSense) {
          setReprocessNotice(
            "Re-processed. This line now has a sense — check another sense in the sidebar.",
          );
        } else {
          setReprocessNotice("Re-processed.");
        }
      })
      .catch((err: unknown) => {
        setReprocessError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        setReprocessingKey(undefined);
      });
  };

  useEffect(() => {
    if (parsedSenseId === undefined) {
      setLoadError("Invalid sense id in URL");
      setDetail(undefined);
      return;
    }

    let cancelled = false;
    setLoadError(undefined);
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
          setLoadError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [decodedHeadword, senseId, parsedSenseId]);

  return (
    <div className="mx-auto flex min-h-0 max-w-[90rem] flex-1 flex-col">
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
      ) : loadError ? (
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {loadError}
        </p>
      ) : detail === undefined ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <header className="mb-4 shrink-0">
            <h1 className="text-lg font-semibold tracking-tight">
              <span className="font-medium">
                {formatDictionaryDisplayWord(detail.headword, detail.definition)}
              </span>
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
              <CorpusSenseCountStats
                estimatedCount={detail.estimatedCount}
                sampleCount={detail.sampleCount}
                className="text-xs"
              />
            </p>
          </header>

          <div className="flex min-h-0 flex-1 gap-6">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <section className="mb-4 shrink-0 rounded border border-stone-200 bg-white px-3 py-2 text-xs">
                <h2 className="mb-2 text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
                  Detected sense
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

              {detail.learnerExamples ? (
                <section className="mb-4 shrink-0 rounded border border-stone-200 bg-white px-3 py-2 text-xs">
                  <h2 className="mb-2 text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
                    Generated learner examples
                  </h2>
                  <LearnerExamplesBlock examples={detail.learnerExamples.examples} />
                </section>
              ) : null}

              <section className="flex min-h-0 flex-1 flex-col">
                <div className="mb-2 flex shrink-0 items-center justify-between gap-3">
                  <h2 className="text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
                    Analyzed corpus lines
                  </h2>
                  {detail.occurrences.length > 0 ? (
                    <button
                      type="button"
                      className="rounded border border-stone-300 bg-white px-2 py-1 text-[0.65rem] font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 disabled:opacity-40"
                      disabled={reprocessingKey !== undefined}
                      onClick={reprocessAll}
                    >
                      {reprocessAllBusy ? "Re-analyzing…" : "Re-analyze all"}
                    </button>
                  ) : null}
                </div>
                {reprocessAllProgress ? (
                  <div className="mb-2 rounded border border-stone-200 bg-white px-3 py-2">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-stone-600">
                      <span>Re-analyzing lines</span>
                      <span className="tabular-nums">
                        {reprocessAllProgress.completed} / {reprocessAllProgress.total}
                      </span>
                    </div>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-stone-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={reprocessAllProgress.total}
                      aria-valuenow={reprocessAllProgress.completed}
                    >
                      <div
                        className="h-full rounded-full bg-stone-700 transition-[width] duration-150"
                        style={{
                          width:
                            reprocessAllProgress.total === 0
                              ? "0%"
                              : `${(100 * reprocessAllProgress.completed) / reprocessAllProgress.total}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}
                {reprocessNotice ? (
                  <p className="mb-2 rounded border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700">
                    {reprocessNotice}
                  </p>
                ) : null}
                {reprocessError ? (
                  <p className="mb-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {reprocessError}
                  </p>
                ) : null}
                <AnalyzedOccurrencesList
                  occurrences={detail.occurrences}
                  scrollContained
                  reprocessingKey={reprocessingKey}
                  onReprocess={reprocessOccurrence}
                />
              </section>
            </div>

            <HeadwordDictionarySensesSidebar detail={detail} />
          </div>
        </div>
      )}
    </div>
  );
}
