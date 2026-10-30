import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import { DictionaryDefinitionBlock } from "./DictionaryDefinitionBlock.js";

type Props = {
  row: CorpusSenseEstimatedCountRow;
};

export function SenseEstimatedCountRow({ row }: Props) {
  return (
    <article className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-stone-100 pb-3">
        <span className="font-mono text-xs text-stone-500">#{row.rank}</span>
        <h2 className="text-lg font-medium">{row.headword}</h2>
        <span className="text-sm text-stone-600">
          estimated{" "}
          <span className="font-mono font-semibold text-stone-900">
            {row.estimatedCount.toLocaleString()}
          </span>
        </span>
        <span className="text-xs text-stone-500">
          definition id:{" "}
          {row.dictionaryDefinitionId == null ? (
            <span className="italic text-amber-700">null</span>
          ) : (
            <span className="font-mono">{row.dictionaryDefinitionId}</span>
          )}
        </span>
      </div>

      <div className="pt-3">
        {row.definition ? (
          <DictionaryDefinitionBlock definition={row.definition} />
        ) : (
          <p className="text-sm italic text-stone-500">No dictionary definition</p>
        )}
      </div>
    </article>
  );
}
