import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import {
  senseEstimatedCountRowGridClass,
  SenseEstimatedCountRow,
} from "./SenseEstimatedCountRow.js";

type Props = {
  rows: CorpusSenseEstimatedCountRow[];
  senseCountByHeadword: Map<string, number>;
};

export function SenseEstimatedCountsList({ rows, senseCountByHeadword }: Props) {
  return (
    <div className="rounded border border-stone-200 bg-white text-xs">
      <div
        className={`${senseEstimatedCountRowGridClass} border-b border-stone-200 bg-stone-50 px-2 py-1 font-medium uppercase tracking-wide text-stone-500`}
      >
        <span>#</span>
        <span>Word</span>
        <span className="text-right">Senses</span>
        <span className="text-right">Est.</span>
        <span className="text-right">Smp.</span>
        <span>Sense</span>
        <span className="border-l border-stone-200 pl-2">Dictionary examples</span>
      </div>
      <ul className="divide-y divide-stone-100 px-2">
        {rows.map((row) => (
          <li key={`${row.rank}-${row.headword}-${row.dictionaryDefinitionId}`} className="-mx-2 px-2">
            <SenseEstimatedCountRow
              row={row}
              senseCount={senseCountByHeadword.get(row.headword) ?? 0}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
