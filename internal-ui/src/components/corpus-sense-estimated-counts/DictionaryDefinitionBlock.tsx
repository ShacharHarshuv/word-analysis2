import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";

type Definition = NonNullable<CorpusSenseEstimatedCountRow["definition"]>;

type Props = {
  definition: Definition;
};

export function DictionaryDefinitionBlock({ definition }: Props) {
  return (
    <div className="space-y-3 text-sm">
      <p>
        <span className="rounded bg-stone-100 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-stone-600">
          {definition.partOfSpeech}
        </span>
      </p>
      <p className="leading-relaxed text-stone-800">{definition.meaning}</p>

      {definition.synonyms.length > 0 ? (
        <p className="text-stone-600">
          <span className="font-medium text-stone-700">Synonyms: </span>
          {definition.synonyms.join(", ")}
        </p>
      ) : null}

      {definition.examples.length > 0 ? (
        <div>
          <p className="mb-2 font-medium text-stone-700">Examples</p>
          <ul className="space-y-2 border-l-2 border-stone-200 pl-3">
            {definition.examples.map((example, index) => (
              <li key={index}>
                <p className="text-stone-900">{example.spanish}</p>
                <p className="text-stone-600">{example.english}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
