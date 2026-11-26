const minSamples = 10;
const maxSamples = 200;
const countPerSample = 100_000;

export function sampleTargetForWordCount(corpusCount: number) {
  const scaled = Math.round(corpusCount / countPerSample);
  return Math.min(maxSamples, Math.max(minSamples, scaled));
}