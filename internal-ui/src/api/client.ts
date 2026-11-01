import type {
  CorpusSenseEstimatedCountDetail,
  CorpusSenseEstimatedCountsResponse,
} from "./types.js";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  return response.json() as Promise<T>;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    let message: string | undefined;
    if (text) {
      try {
        const payload = JSON.parse(text) as { error?: string };
        if (typeof payload.error === "string") {
          message = payload.error;
        }
      } catch {
        // ignore non-JSON bodies
      }
    }
    if (!message && response.status === 404 && !text) {
      message =
        "Re-process API missing — stop and run npm run dev:internal-ui again";
    }
    throw new Error(message ?? `${response.status} ${response.statusText}`);
  }
  return JSON.parse(text) as T;
}

export function fetchCorpusSenseEstimatedCounts() {
  return getJson<CorpusSenseEstimatedCountsResponse>(
    "/api/corpus-sense-estimated-counts",
  );
}

export function fetchCorpusSenseEstimatedCountDetail(
  headword: string,
  senseId: string,
) {
  return getJson<CorpusSenseEstimatedCountDetail>(
    `/api/corpus-sense-estimated-counts/${encodeURIComponent(headword)}/${encodeURIComponent(senseId)}`,
  );
}

export function reprocessCorpusSenseOccurrence(
  headword: string,
  senseId: string,
  occurrence: Pick<
    CorpusSenseEstimatedCountDetail["occurrences"][number],
    "spanishMarked" | "english"
  >,
) {
  return postJson<CorpusSenseEstimatedCountDetail>(
    `/api/corpus-sense-estimated-counts/${encodeURIComponent(headword)}/${encodeURIComponent(senseId)}/reprocess`,
    occurrence,
  );
}
