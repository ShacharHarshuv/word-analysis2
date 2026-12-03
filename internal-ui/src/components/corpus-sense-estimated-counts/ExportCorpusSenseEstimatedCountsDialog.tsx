import { useEffect, useRef, useState } from "react";

import type { CorpusSenseEstimatedCountRow } from "../../api/types.js";
import { exportCorpusSenseEstimatedCountsXlsx } from "../../lib/exportCorpusSenseEstimatedCountsXlsx.js";

export function ExportCorpusSenseEstimatedCountsDialog({
  open,
  onClose,
  rows,
  senseCountByHeadword,
}: {
  open: boolean;
  onClose: () => void;
  rows: CorpusSenseEstimatedCountRow[];
  senseCountByHeadword: Map<string, number>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [includeNoSenseRows, setIncludeNoSenseRows] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const noSenseCount = rows.filter((row) => row.definition === null).length;
  const exportCount = includeNoSenseRows
    ? rows.length
    : rows.length - noSenseCount;

  const handleDownload = () => {
    exportCorpusSenseEstimatedCountsXlsx(rows, senseCountByHeadword, includeNoSenseRows);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto max-w-sm rounded-lg border border-stone-200 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/40"
    >
      <div className="border-b border-stone-100 px-4 py-3">
        <h2 className="text-sm font-semibold">Export Excel</h2>
        <p className="mt-0.5 text-xs text-stone-500">
          Uses the same rows as the table ({rows.length.toLocaleString()} visible).
        </p>
      </div>
      <div className="space-y-3 px-4 py-3 text-sm">
        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={includeNoSenseRows}
            onChange={(e) => setIncludeNoSenseRows(e.target.checked)}
            className="mt-0.5 size-3.5 rounded border-stone-300"
          />
          <span>
            Include rows with no sense
            {noSenseCount > 0 ? (
              <span className="text-stone-500"> ({noSenseCount.toLocaleString()})</span>
            ) : null}
          </span>
        </label>
        <p className="text-xs text-stone-500">
          {exportCount.toLocaleString()} row{exportCount === 1 ? "" : "s"} in the file.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-stone-100 px-4 py-3">
        <button
          type="button"
          className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={exportCount === 0}
          className="rounded border border-stone-800 bg-stone-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-900 disabled:opacity-40"
          onClick={handleDownload}
        >
          Download
        </button>
      </div>
    </dialog>
  );
}