import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";

type Definition = NonNullable<CorpusSenseEstimatedCountRow["definition"]>;

type Props = {
  definition: Definition;
};

export function DictionaryDefinitionBlock({ definition }: Props) {
  return (
    <span className="inline min-w-0 text-stone-700">
      <span className="font-medium uppercase text-stone-500">
        {definition.partOfSpeech}
      </span>
      <span className="text-stone-300"> · </span>
      <span>{definition.meaning}</span>
      {definition.synonyms.length > 0 ? (
        <>
          <span className="text-stone-300"> · </span>
          <span className="text-stone-500">{definition.synonyms.join(", ")}</span>
        </>
      ) : null}
    </span>
  );
}
