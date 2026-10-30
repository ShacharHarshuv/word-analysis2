import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import { SenseEstimatedCountRow } from "./SenseEstimatedCountRow.js";

type Props = {
  rows: CorpusSenseEstimatedCountRow[];
};

export function SenseEstimatedCountsList({ rows }: Props) {
  return (
    <ul className="space-y-4">
      {rows.map((row) => (
        <li key={`${row.rank}-${row.headword}-${row.dictionaryDefinitionId}`}>
          <SenseEstimatedCountRow row={row} />
        </li>
      ))}
    </ul>
  );
}
