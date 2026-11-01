import type { DictionaryExample } from "../../api/types.js";

type Props = {
  examples: DictionaryExample[];
};

function formatExample(example: DictionaryExample) {
  return `${example.spanish} / ${example.english}`;
}

export function DefinitionExamplesColumn({ examples }: Props) {
  if (examples.length === 0) {
    return <span className="text-stone-300">—</span>;
  }

  const first = examples[0]!;
  const extraCount = examples.length - 1;
  const hoverTitle =
    extraCount > 0 ? examples.map(formatExample).join("\n") : undefined;

  return (
    <p
      className="truncate leading-snug"
      title={hoverTitle}
    >
      <span className="text-stone-800">{first.spanish}</span>
      <span className="mx-1 text-stone-300">/</span>
      <span className="text-stone-500">{first.english}</span>
      {extraCount > 0 ? (
        <span className="text-stone-400"> …</span>
      ) : null}
    </p>
  );
}
