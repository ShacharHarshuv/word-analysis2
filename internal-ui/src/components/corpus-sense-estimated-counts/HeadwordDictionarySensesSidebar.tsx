import { Link } from "react-router-dom";

import type {
  CorpusSenseEstimatedCountDetail,
  DictionarySenseSummary,
} from "../../api/types.js";
import { corpusSenseEstimatedCountDetailPath } from "../../lib/senseRoute.js";
import { CorpusSenseCountStats } from "./CorpusSenseCountStats.js";
import { DefinitionExamplesColumn } from "./DefinitionExamplesColumn.js";
import { DictionaryDefinitionBlock } from "./DictionaryDefinitionBlock.js";

type Props = {
  detail: CorpusSenseEstimatedCountDetail;
};

function SenseCard({
  headword,
  dictionaryDefinitionId,
  definition,
  estimatedCount,
  sampleCount,
  isActive,
}: {
  headword: string;
  dictionaryDefinitionId: number | null;
  definition: DictionarySenseSummary["definition"] | null;
  estimatedCount: number | null;
  sampleCount: number | null;
  isActive: boolean;
}) {
  const hasCorpusEstimate = estimatedCount != null;
  const hasCorpusSamples = sampleCount != null && sampleCount > 0;
  const inner = (
    <>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="font-mono text-[0.65rem] text-stone-400">
          {dictionaryDefinitionId == null ? (
            <span className="text-amber-700">∅</span>
          ) : (
            dictionaryDefinitionId
          )}
        </span>
        <CorpusSenseCountStats
          estimatedCount={estimatedCount}
          sampleCount={sampleCount}
        />
      </div>
      {definition ? (
        <>
          <DictionaryDefinitionBlock definition={definition} />
          <div className="mt-1.5 border-t border-stone-100 pt-1.5">
            <DefinitionExamplesColumn examples={definition.examples} />
          </div>
        </>
      ) : (
        <span className="italic text-stone-400">No sense detected</span>
      )}
    </>
  );

  const className = [
    "block rounded border px-2.5 py-2 text-xs leading-snug no-underline transition-colors",
    isActive
      ? "border-amber-300 bg-amber-50/80 ring-1 ring-amber-200"
      : hasCorpusEstimate
        ? "border-stone-200 bg-white text-inherit hover:border-stone-300 hover:bg-stone-50"
        : "border-stone-100 bg-stone-50/80 text-inherit",
  ].join(" ");

  if ((hasCorpusEstimate || hasCorpusSamples) && !isActive) {
    return (
      <Link
        to={corpusSenseEstimatedCountDetailPath(headword, dictionaryDefinitionId)}
        className={className}
      >
        {inner}
      </Link>
    );
  }

  return <div className={className}>{inner}</div>;
}

export function HeadwordDictionarySensesSidebar({ detail }: Props) {
  const showNullCard =
    detail.nullSenseEstimatedCount != null || detail.nullSenseSampleCount != null;

  return (
    <aside className="flex h-full min-h-0 w-[22rem] shrink-0 flex-col">
      <h2 className="mb-2 shrink-0 text-[0.65rem] font-medium uppercase tracking-wide text-stone-500">
        Dictionary senses
      </h2>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded border border-stone-200 bg-stone-50/50 p-2">
        {detail.dictionarySenses.length === 0 && !showNullCard ? (
          <p className="rounded border border-stone-200 bg-white px-3 py-2 text-xs text-stone-500">
            No dictionary entries cached for this headword.
          </p>
        ) : (
          <div className="space-y-2">
            {showNullCard ? (
              <SenseCard
                headword={detail.headword}
              dictionaryDefinitionId={null}
              definition={null}
              estimatedCount={detail.nullSenseEstimatedCount}
              sampleCount={detail.nullSenseSampleCount}
              isActive={detail.dictionaryDefinitionId == null}
              />
            ) : null}
            {detail.dictionarySenses.map((sense) => (
              <SenseCard
                key={sense.dictionaryDefinitionId}
                headword={detail.headword}
                dictionaryDefinitionId={sense.dictionaryDefinitionId}
              definition={sense.definition}
              estimatedCount={sense.estimatedCount}
              sampleCount={sense.sampleCount}
              isActive={sense.dictionaryDefinitionId === detail.dictionaryDefinitionId}
              />
            ))}
          </div>
        )}
      </div>
      <p className="mt-2 shrink-0 text-[0.65rem] leading-snug text-stone-400">
        Highlighted sense matches this page. Linked cards have corpus estimates — open
        to compare analyzed lines.
      </p>
    </aside>
  );
}
