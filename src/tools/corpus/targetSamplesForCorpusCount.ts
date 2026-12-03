export type CorpusSamplingOptions = {
  samplesPerMillion: number;
  minSamplesPerWord: number;
  maxSamplesPerWord: number;
};

export function targetSamplesForCorpusCount(
  corpusCount: number,
  options: CorpusSamplingOptions,
) {
  const scaled = (corpusCount / 1_000_000) * options.samplesPerMillion;
  return Math.min(
    options.maxSamplesPerWord,
    Math.max(options.minSamplesPerWord, Math.round(scaled)),
  );
}