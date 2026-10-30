import type { CorpusSenseEstimatedCountsResponse } from "./types.js";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

export function fetchCorpusSenseEstimatedCounts() {
  return getJson<CorpusSenseEstimatedCountsResponse>(
    "/api/corpus-sense-estimated-counts",
  );
}
