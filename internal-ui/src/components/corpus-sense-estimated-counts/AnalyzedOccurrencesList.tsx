import type { CorpusSenseAnalyzedOccurrence } from "../../api/types.js";
import { MarkedSpanishText } from "./MarkedSpanishText.js";

type Props = {
  occurrences: CorpusSenseAnalyzedOccurrence[];
  scrollContained?: boolean;
};

export function AnalyzedOccurrencesList({
  occurrences,
  scrollContained = false,
}: Props) {
  if (occurrences.length === 0) {
    return <p className="text-sm text-stone-500">No analyzed lines for this sense.</p>;
  }

  const rootClass = scrollContained
    ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-stone-200 bg-white text-xs"
    : "rounded border border-stone-200 bg-white text-xs";

  const headerClass = [
    "grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 border-b border-stone-200 bg-stone-50 px-3 py-1.5 font-medium uppercase tracking-wide text-stone-500",
    scrollContained ? "sticky top-0 z-10 shrink-0" : "",
  ].join(" ");

  const listClass = scrollContained
    ? "min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto overscroll-contain"
    : "divide-y divide-stone-100";

  return (
    <div className={rootClass}>
      <div className={headerClass}>
        <span>Line</span>
        <span>Spanish</span>
        <span className="border-l border-stone-200 pl-3">English</span>
      </div>
      <ul className={listClass}>
        {occurrences.map((occurrence, index) => (
          <li
            key={`${occurrence.corpusLineIndex}-${index}`}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 px-3 py-2 leading-snug"
          >
            <span className="tabular-nums font-mono text-stone-400">
              {occurrence.corpusLineIndex.toLocaleString()}
            </span>
            <span className="min-w-0 text-stone-800">
              <MarkedSpanishText text={occurrence.spanishMarked} />
            </span>
            <span className="min-w-0 border-l border-stone-100 pl-3 text-stone-600">
              {occurrence.english}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
