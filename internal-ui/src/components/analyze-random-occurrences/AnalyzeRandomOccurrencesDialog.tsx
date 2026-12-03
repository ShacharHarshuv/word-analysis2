import { type FormEvent, useEffect, useRef, useState } from "react";

import { runAnalyzeRandomOccurrences } from "../../api/client.js";
import type {
  AnalyzeRandomOccurrencesOptions,
  AnalyzeRandomOccurrencesProgress,
  AnalyzeRandomOccurrencesResult,
} from "../../api/types.js";
import { AnalyzeRandomOccurrencesFormFields } from "./AnalyzeRandomOccurrencesFormFields.js";
import { AnalyzeRandomOccurrencesProgressPanel } from "./AnalyzeRandomOccurrencesProgress.js";
import {
  loadStoredAnalyzeOptions,
  saveStoredAnalyzeOptions,
} from "./storedAnalyzeOptions.js";

function validateClientOptions(options: AnalyzeRandomOccurrencesOptions) {
  if (options.startIndex < 1 || options.endIndex < options.startIndex) {
    return "Start index must be ≥ 1 and end index must be ≥ start index";
  }
  if (options.maxSamplesPerWord < options.minSamplesPerWord) {
    return "Max samples must be ≥ min samples";
  }
  return undefined;
}

export function AnalyzeRandomOccurrencesDialog({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState(loadStoredAnalyzeOptions);

  const updateOptions = (next: AnalyzeRandomOccurrencesOptions) => {
    setOptions(next);
    saveStoredAnalyzeOptions(next);
  };
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [progress, setProgress] = useState<AnalyzeRandomOccurrencesProgress>();
  const [result, setResult] = useState<AnalyzeRandomOccurrencesResult>();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const resetRunState = () => {
    setError(undefined);
    setProgress(undefined);
    setResult(undefined);
  };

  const handleClose = () => {
    if (running) return;
    resetRunState();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationError = validateClientOptions(options);
    if (validationError) {
      setError(validationError);
      return;
    }
    setRunning(true);
    setError(undefined);
    setProgress(undefined);
    setResult(undefined);
    try {
      const done = await runAnalyzeRandomOccurrences(options, setProgress);
      setResult(done);
      if (done.totalNewOccurrences > 0) {
        onComplete();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="m-auto w-full max-w-lg rounded-lg border border-stone-300 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/40"
      onClose={handleClose}
    >
      <form className="flex max-h-[min(90vh,32rem)] flex-col" onSubmit={handleSubmit}>
        <div className="border-b border-stone-200 px-4 py-3">
          <h2 className="text-base font-semibold">Analyze random occurrences</h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Target per word: (corpus count ÷ 1M) × samples/M, clamped to min–max.
            Skips words already at target or not indexed.
          </p>
        </div>

        <div className="overflow-y-auto px-4 py-3">
          <AnalyzeRandomOccurrencesFormFields
            options={options}
            disabled={running}
            onChange={updateOptions}
          />

          {error ? (
            <p className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : null}

          {progress ?? result ? (
            <div className="mt-3">
              <AnalyzeRandomOccurrencesProgressPanel progress={progress} result={result} />
            </div>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-200 px-4 py-3">
          <button
            type="button"
            className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            disabled={running}
            onClick={handleClose}
          >
            Close
          </button>
          <button
            type="submit"
            className="rounded border border-stone-800 bg-stone-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-900 disabled:opacity-40"
            disabled={running}
          >
            {running ? "Running…" : "Run analysis"}
          </button>
        </div>
      </form>
    </dialog>
  );
}