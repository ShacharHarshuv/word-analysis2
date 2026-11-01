import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";

type Definition = NonNullable<CorpusSenseEstimatedCountRow["definition"]>;

type Props = {
  definition: Definition;
  truncate?: boolean;
};

function definitionSummary(definition: Definition) {
  const parts = [
    `${definition.partOfSpeech} · ${definition.meaning}`,
  ];
  if (definition.synonyms.length > 0) {
    parts.push(definition.synonyms.join(", "));
  }
  return parts.join(" · ");
}

export function DictionaryDefinitionBlock({ definition, truncate = false }: Props) {
  const rootClass = truncate
    ? "block min-w-0 truncate text-stone-700"
    : "inline min-w-0 text-stone-700";

  return (
    <span
      className={rootClass}
      title={truncate ? definitionSummary(definition) : undefined}
    >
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
