import type { DictionaryExample } from "../../api/types.js";

type Props = {
  examples: DictionaryExample[];
};

export function DefinitionExamplesColumn({ examples }: Props) {
  if (examples.length === 0) {
    return <span className="text-stone-300">—</span>;
  }

  return (
    <ul className="space-y-0.5">
      {examples.map((example, index) => (
        <li key={index} className="leading-snug">
          <span className="text-stone-800">{example.spanish}</span>
          <span className="mx-1 text-stone-300">/</span>
          <span className="text-stone-500">{example.english}</span>
        </li>
      ))}
    </ul>
  );
}
