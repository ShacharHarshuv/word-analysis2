import type { LearnerSenseExample } from "../../api/types.js";
import { MarkedSentence } from "../MarkedSentence.js";

type Props = {
  examples: LearnerSenseExample[];
};

export function LearnerExamplesBlock({ examples }: Props) {
  if (examples.length === 0) {
    return <span className="text-stone-300">—</span>;
  }

  return (
    <ul className="space-y-2">
      {examples.map((ex, i) => (
        <li
          key={i}
          className="border-l-2 border-stone-200 pl-3 text-xs leading-snug"
        >
          <p className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-stone-800">
              <MarkedSentence text={ex.spanish} />
            </span>
            <span className="text-stone-300" aria-hidden>
              /
            </span>
            <span className="text-stone-600">
              <MarkedSentence text={ex.english} />
            </span>
          </p>
          {ex.literal_translation ? (
            <p className="mt-0.5 pl-2 text-stone-500 italic">
              <MarkedSentence text={ex.literal_translation} />
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
