type Props = {
  estimatedCount: number | null;
  sampleCount: number | null;
  className?: string;
};

export function CorpusSenseCountStats({
  estimatedCount,
  sampleCount,
  className = "",
}: Props) {
  if (estimatedCount == null && sampleCount == null) {
    return null;
  }

  return (
    <span
      className={`shrink-0 font-mono tabular-nums text-[0.65rem] text-stone-500 ${className}`.trim()}
    >
      {estimatedCount != null ? (
        <span>est. {estimatedCount.toLocaleString()}</span>
      ) : null}
      {estimatedCount != null && sampleCount != null ? (
        <span className="text-stone-300"> · </span>
      ) : null}
      {sampleCount != null ? (
        <span>smp. {sampleCount.toLocaleString()}</span>
      ) : null}
    </span>
  );
}
