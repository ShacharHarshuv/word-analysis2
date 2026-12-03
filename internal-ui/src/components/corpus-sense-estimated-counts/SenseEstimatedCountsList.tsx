import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import {
  senseEstimatedCountRowGridClass,
  SenseEstimatedCountRow,
} from "./SenseEstimatedCountRow.js";

type Props = {
  rows: CorpusSenseEstimatedCountRow[];
  senseCountByHeadword: Map<string, number>;
  scrollContained?: boolean;
};

export function SenseEstimatedCountsList({
  rows,
  senseCountByHeadword,
  scrollContained = false,
}: Props) {
  const firstZeroSampleIndex = rows.findIndex((row) => row.sampleCount === 0);
  const lastBeforeZeroSamplesIndex =
    firstZeroSampleIndex > 0 ? firstZeroSampleIndex - 1 : undefined;

  const rootClass = scrollContained
    ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-stone-200 bg-white text-xs"
    : "rounded border border-stone-200 bg-white text-xs";

  const headerClass = [
    `${senseEstimatedCountRowGridClass} border-b border-stone-200 bg-stone-50 px-2 py-1 font-medium uppercase tracking-wide text-stone-500`,
    scrollContained ? "shrink-0" : "",
  ].join(" ");

  const listClass = scrollContained
    ? "min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto overscroll-contain px-2"
    : "divide-y divide-stone-100 px-2";

  return (
    <div className={rootClass}>
      <div className={headerClass}>
        <span>#</span>
        <span>Word</span>
        <span className="text-right">Senses</span>
        <span className="text-right">Est.</span>
        <span className="text-right">Smp.</span>
        <span>Sense</span>
        <span className="border-l border-stone-200 pl-2">Dictionary examples</span>
      </div>
      <ul className={listClass}>
        {rows.map((row, index) => (
          <li
            key={
              row.unanalyzed
                ? `unanalyzed-${row.headword}`
                : `${row.rank}-${row.headword}-${row.dictionaryDefinitionId}`
            }
            className={
              index === lastBeforeZeroSamplesIndex
                ? "-mx-2 border-b-2 border-amber-400 bg-amber-50/80 px-2"
                : "-mx-2 px-2"
            }
          >
            <SenseEstimatedCountRow
              row={row}
              senseCount={
                row.unanalyzed ? null : (senseCountByHeadword.get(row.headword) ?? 0)
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
