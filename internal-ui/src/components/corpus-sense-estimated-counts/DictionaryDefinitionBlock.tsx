import type { DictionaryDefinitionDisplay } from "../../api/types.js";

type Props = {
  definition: DictionaryDefinitionDisplay;
  truncate?: boolean;
};

function definitionSummary(definition: DictionaryDefinitionDisplay) {
  const parts: string[] = [];
  if (definition.inflectionNote) {
    parts.push(definition.inflectionNote);
  }
  parts.push(`${definition.partOfSpeech} · ${definition.meaning}`);
  if (definition.synonyms.length > 0) {
    parts.push(definition.synonyms.join(", "));
  }
  return parts.join(" · ");
}

export function DictionaryDefinitionBlock({ definition, truncate = false }: Props) {
  const rootClass = truncate
    ? "block min-w-0 truncate text-stone-700"
    : "block min-w-0 text-stone-700";

  return (
    <span
      className={rootClass}
      title={truncate ? definitionSummary(definition) : undefined}
    >
      {definition.inflectionNote ? (
        <>
          <span className="block text-stone-500 not-italic">{definition.inflectionNote}</span>
        </>
      ) : null}
      <span className={definition.inflectionNote ? "mt-0.5 block" : "inline"}>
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
    </span>
  );
}
