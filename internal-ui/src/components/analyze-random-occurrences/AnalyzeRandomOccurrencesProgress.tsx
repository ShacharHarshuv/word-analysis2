import type {
  AnalyzeRandomOccurrencesProgress,
  AnalyzeRandomOccurrencesResult,
} from "../../api/types.js";

export function AnalyzeRandomOccurrencesProgressPanel({
  progress,
  result,
}: {
  progress?: AnalyzeRandomOccurrencesProgress;
  result?: AnalyzeRandomOccurrencesResult;
}) {
  if (result) {
    return (
      <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
        <p>
          Done — {result.totalNewOccurrences} new pick(s)
          {result.totalSkippedWords > 0
            ? `, ${result.totalSkippedWords} word(s) already at target`
            : null}
        </p>
        {result.warnings.length > 0 ? (
          <ul className="mt-2 max-h-32 list-disc overflow-y-auto pl-4 text-xs text-amber-900">
            {result.warnings.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  if (!progress) {
    return null;
  }

  const pct =
    progress.totalNeeded === 0
      ? 0
      : Math.min(100, Math.round((100 * progress.runPicks) / progress.totalNeeded));

  const wordPct = Math.min(
    100,
    Math.round((100 * progress.picks) / progress.targetSamples),
  );

  return (
    <div className="rounded border border-stone-200 bg-white px-3 py-2">
      <div className="mb-1 flex justify-between text-xs text-stone-600">
        <span>
          #{progress.rank} “{progress.word}” — {progress.picks}/{progress.targetSamples} (
          {wordPct}%)
        </span>
        <span className="tabular-nums">
          word {progress.wordIndex}/{progress.wordCount}
        </span>
      </div>
      <div className="mb-1 flex justify-between text-xs text-stone-500">
        <span>Overall picks</span>
        <span className="tabular-nums">
          {progress.runPicks} / {progress.totalNeeded}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-stone-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className="h-full bg-stone-600 transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-stone-500">{progress.status}</p>
    </div>
  );
}