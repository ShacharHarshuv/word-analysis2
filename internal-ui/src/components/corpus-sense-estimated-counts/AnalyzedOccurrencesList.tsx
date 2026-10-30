import type { CorpusSenseAnalyzedOccurrence } from "../../api/types.js";
import { MarkedSpanishText } from "./MarkedSpanishText.js";

type Props = {
  occurrences: CorpusSenseAnalyzedOccurrence[];
};

export function AnalyzedOccurrencesList({ occurrences }: Props) {
  if (occurrences.length === 0) {
    return <p className="text-sm text-stone-500">No analyzed lines for this sense.</p>;
  }

  return (
    <div className="rounded border border-stone-200 bg-white text-xs">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 border-b border-stone-200 bg-stone-50 px-3 py-1.5 font-medium uppercase tracking-wide text-stone-500">
        <span>Line</span>
        <span>Spanish</span>
        <span className="border-l border-stone-200 pl-3">English</span>
      </div>
      <ul className="divide-y divide-stone-100">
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
