import type { CorpusSenseAnalyzedOccurrence } from "../../api/types.js";
import { MarkedSpanishText } from "./MarkedSpanishText.js";

type Props = {
  occurrences: CorpusSenseAnalyzedOccurrence[];
  scrollContained?: boolean;
  reprocessingKey?: string;
  onReprocess?: (occurrence: CorpusSenseAnalyzedOccurrence) => void;
};

function occurrenceKey(occurrence: CorpusSenseAnalyzedOccurrence) {
  return `${occurrence.corpusLineIndex}\0${occurrence.spanishMarked}\0${occurrence.english}`;
}

export function AnalyzedOccurrencesList({
  occurrences,
  scrollContained = false,
  reprocessingKey,
  onReprocess,
}: Props) {
  if (occurrences.length === 0) {
    return <p className="text-sm text-stone-500">No analyzed lines for this sense.</p>;
  }

  const showActions = onReprocess !== undefined;
  const gridCols = showActions
    ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem]"
    : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)]";

  const rootClass = scrollContained
    ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-stone-200 bg-white text-xs"
    : "rounded border border-stone-200 bg-white text-xs";

  const headerClass = [
    `grid ${gridCols} gap-x-3 border-b border-stone-200 bg-stone-50 px-3 py-1.5 font-medium uppercase tracking-wide text-stone-500`,
    scrollContained ? "sticky top-0 z-10 shrink-0" : "",
  ].join(" ");

  const listClass = scrollContained
    ? "min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto overscroll-contain"
    : "divide-y divide-stone-100";

  return (
    <div className={rootClass}>
      <div className={headerClass}>
        <span>Original</span>
        <span className="border-l border-stone-200 pl-3">English</span>
        {showActions ? <span className="sr-only">Actions</span> : null}
      </div>
      <ul className={listClass}>
        {occurrences.map((occurrence) => {
          const key = occurrenceKey(occurrence);
          const busy = reprocessingKey === key;

          return (
            <li
              key={key}
              className={`grid ${gridCols} items-start gap-x-3 px-3 py-2 leading-snug`}
            >
              <span className="min-w-0 text-stone-800">
                <MarkedSpanishText text={occurrence.spanishMarked} />
              </span>
              <span className="min-w-0 border-l border-stone-100 pl-3 text-stone-600">
                {occurrence.english}
              </span>
              {showActions ? (
                <button
                  type="button"
                  className="rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-40"
                  title="Re-process line"
                  aria-label="Re-process line"
                  disabled={busy || reprocessingKey !== undefined}
                  onClick={() => onReprocess(occurrence)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    className={busy ? "animate-spin" : undefined}
                    aria-hidden
                  >
                    <path d="M2.5 8a5.5 5.5 0 0 1 9.3-3.9M13.5 8A5.5 5.5 0 0 1 4.2 11.9" />
                    <path d="M11.5 1.5v3h-3M4.5 14.5v-3h3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
