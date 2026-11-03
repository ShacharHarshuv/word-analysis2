import { Link } from "react-router-dom";

import type { DictionarySenseGeneratedExampleListRow } from "../../api/types.js";
import { corpusSenseEstimatedCountDetailPath } from "../../lib/senseRoute.js";
import { formatDictionaryDisplayWord } from "../../lib/formatDictionaryDisplayWord.js";
import { LearnerExamplesBlock } from "./LearnerExamplesBlock.js";

type Props = {
  row: DictionarySenseGeneratedExampleListRow;
};

export function DictionarySenseGeneratedExampleRow({ row }: Props) {
  const { definition } = row;
  const senseLine = [
    definition.partOfSpeech,
    definition.meaning,
    definition.synonyms.length > 0
      ? definition.synonyms.join(", ")
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="px-3 py-3">
      <Link
        to={corpusSenseEstimatedCountDetailPath(
          row.headword,
          row.dictionaryDefinitionId,
        )}
        className="group block no-underline"
      >
        <h2 className="text-sm font-semibold text-stone-900 group-hover:underline">
          {formatDictionaryDisplayWord(row.headword, definition)}
        </h2>
        <p className="mt-0.5 text-xs text-stone-600">{senseLine}</p>
      </Link>
      <div className="mt-2.5">
        <LearnerExamplesBlock examples={row.examples} />
      </div>
    </article>
  );
}
