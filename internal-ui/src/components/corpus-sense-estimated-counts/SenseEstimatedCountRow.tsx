import { Link } from "react-router-dom";

import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import { corpusSenseEstimatedCountDetailPath } from "../../lib/senseRoute.js";
import { formatDictionaryDisplayWord } from "../../lib/formatDictionaryDisplayWord.js";

type Props = {
  row: CorpusSenseEstimatedCountRow;
  senseCount: number | null;
  running: boolean;
  onRun: () => void;
};

const rowGridClass =
  "grid grid-cols-[2.25rem_minmax(4.5rem,7rem)_minmax(0,1fr)_3.5rem_3rem_2.5rem_3.25rem] items-baseline gap-x-2 py-1 text-xs leading-snug";

export const senseEstimatedCountRowGridClass = rowGridClass;

function isNullSenseRow(row: CorpusSenseEstimatedCountRow) {
  return row.dictionaryDefinitionId == null;
}

export function SenseEstimatedCountRow({
  row,
  senseCount,
  running,
  onRun,
}: Props) {
  const nullSense = isNullSenseRow(row);
  const rowShellClass = nullSense
    ? "bg-red-50/70 transition-colors hover:bg-red-50"
    : "transition-colors hover:bg-stone-50";

  const main = (
    <>
      <span className="tabular-nums font-mono text-stone-400">{row.rank}</span>
      <span className="truncate font-medium text-stone-900">
        {formatDictionaryDisplayWord(row.headword, row.definition)}
      </span>
      <span className="min-w-0 truncate text-stone-600">
        {row.definition ? (
          row.definition.meaning
        ) : (
          <span className="italic text-stone-500">no sense</span>
        )}
      </span>
      <span className="text-right tabular-nums font-mono text-stone-800">
        {row.estimatedCount.toLocaleString()}
      </span>
      <span className="text-right tabular-nums font-mono text-stone-600">
        {row.sampleCount.toLocaleString()}
      </span>
      <span className="text-right tabular-nums font-mono text-stone-700">
        {senseCount == null ? "—" : senseCount.toLocaleString()}
      </span>
    </>
  );

  return (
    <div className={`${rowGridClass} text-stone-700 ${rowShellClass}`}>
      {row.unanalyzed ? (
        <div className="contents">{main}</div>
      ) : (
        <Link
          to={corpusSenseEstimatedCountDetailPath(
            row.headword,
            row.dictionaryDefinitionId,
          )}
          className="contents text-inherit no-underline"
        >
          {main}
        </Link>
      )}
      <button
        type="button"
        disabled={running}
        onClick={onRun}
        className="rounded border border-stone-300 bg-white px-1 py-0.5 text-[10px] font-medium uppercase tracking-wide text-stone-700 hover:bg-stone-50 disabled:opacity-50"
      >
        {running ? "…" : "Run"}
      </button>
    </div>
  );
}