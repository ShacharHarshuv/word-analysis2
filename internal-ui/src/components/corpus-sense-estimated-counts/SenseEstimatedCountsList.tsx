import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import {
  senseEstimatedCountRowGridClass,
  SenseEstimatedCountRow,
} from "./SenseEstimatedCountRow.js";

type Props = {
  rows: CorpusSenseEstimatedCountRow[];
  senseCountByHeadword: Map<string, number>;
  runningHeadword: string | null;
  runsDisabled?: boolean;
  onRunHeadword: (headword: string) => void;
};

export function SenseEstimatedCountsList({
  rows,
  senseCountByHeadword,
  runningHeadword,
  runsDisabled,
  onRunHeadword,
}: Props) {
  const firstZeroSampleIndex = rows.findIndex((row) => row.sampleCount === 0);
  const lastBeforeZeroSamplesIndex =
    firstZeroSampleIndex > 0 ? firstZeroSampleIndex - 1 : undefined;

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
        <span className="text-right">Run</span>
      </div>
      <ul className="divide-y divide-stone-100 px-2">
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
              running={runsDisabled === true || runningHeadword === row.headword}
              onRun={() => onRunHeadword(row.headword)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
