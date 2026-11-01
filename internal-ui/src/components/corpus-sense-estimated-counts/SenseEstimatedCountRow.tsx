import { Link } from "react-router-dom";

import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import { corpusSenseEstimatedCountDetailPath } from "../../lib/senseRoute.js";
import { formatDictionaryDisplayWord } from "../../lib/formatDictionaryDisplayWord.js";
import { DefinitionExamplesColumn } from "./DefinitionExamplesColumn.js";
import { DictionaryDefinitionBlock } from "./DictionaryDefinitionBlock.js";

type Props = {
  row: CorpusSenseEstimatedCountRow;
};

const rowGridClass =
  "grid grid-cols-[2.25rem_minmax(5rem,9rem)_3rem_2.75rem_2rem_minmax(0,1fr)_minmax(0,1.15fr)] items-baseline gap-x-2 py-1 text-xs leading-snug";

export const senseEstimatedCountRowGridClass = rowGridClass;

export function SenseEstimatedCountRow({ row }: Props) {
  return (
    <Link
      to={corpusSenseEstimatedCountDetailPath(row.headword, row.dictionaryDefinitionId)}
      className={`${rowGridClass} block text-inherit no-underline transition-colors hover:bg-stone-50`}
    >
      <span className="tabular-nums font-mono text-stone-400">{row.rank}</span>
      <span className="truncate font-medium text-stone-900">
        {formatDictionaryDisplayWord(row.headword, row.definition)}
      </span>
      <span className="text-right tabular-nums font-mono text-stone-800">
        {row.estimatedCount.toLocaleString()}
      </span>
      <span className="text-right tabular-nums font-mono text-stone-600">
        {row.sampleCount.toLocaleString()}
      </span>
      <span className="text-right font-mono text-stone-400">
        {row.dictionaryDefinitionId == null ? (
          <span className="text-amber-700">∅</span>
        ) : (
          row.dictionaryDefinitionId
        )}
      </span>
      <span className="min-w-0 truncate">
        {row.definition ? (
          <DictionaryDefinitionBlock definition={row.definition} truncate />
        ) : (
          <span className="block truncate italic text-stone-400">No sense detected</span>
        )}
      </span>
      <span className="min-w-0 border-l border-stone-100 pl-2">
        {row.definition ? (
          <DefinitionExamplesColumn examples={row.definition.examples} />
        ) : (
          <span className="text-stone-300">—</span>
        )}
      </span>
    </Link>
  );
}
