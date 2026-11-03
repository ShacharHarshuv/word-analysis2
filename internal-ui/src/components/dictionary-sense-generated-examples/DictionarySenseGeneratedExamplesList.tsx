import type { DictionarySenseGeneratedExampleListRow } from "../../api/types.js";
import { DictionarySenseGeneratedExampleRow } from "./DictionarySenseGeneratedExampleRow.js";

type Props = {
  rows: DictionarySenseGeneratedExampleListRow[];
};

export function DictionarySenseGeneratedExamplesList({ rows }: Props) {
  return (
    <div className="divide-y divide-stone-200 rounded border border-stone-200 bg-white">
      {rows.map((row) => (
        <DictionarySenseGeneratedExampleRow
          key={`${row.headword}\0${row.dictionaryDefinitionId}`}
          row={row}
        />
      ))}
    </div>
  );
}
