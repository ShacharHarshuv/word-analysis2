import type {
  AnalyzeRandomOccurrencesOptions,
  AnalyzeRandomOccurrencesProgress,
  AnalyzeRandomOccurrencesResult,
  ClearCorpusSenseAnalysisResponse,
  CorpusSenseEstimatedCountDetail,
  CorpusSenseEstimatedCountsResponse,
  DictionarySenseGeneratedExamplesResponse,
  RawWordFrequenciesResponse,
  ReprocessAllCorpusSenseOccurrencesResponse,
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

export function fetchDictionarySenseGeneratedExamples() {
  return getJson<DictionarySenseGeneratedExamplesResponse>(
    "/api/dictionary-sense-generated-examples",
  );
}

export function fetchCorpusSenseEstimatedCounts() {
  return getJson<CorpusSenseEstimatedCountsResponse>(
    "/api/corpus-sense-estimated-counts",
  );
}

export function fetchRawWordFrequencies(offset: number, limit: number) {
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  return getJson<RawWordFrequenciesResponse>(
    `/api/raw-word-frequencies?${params}`,
  );
}

export function clearCorpusSenseAnalysis() {
  return postJson<ClearCorpusSenseAnalysisResponse>(
    "/api/corpus-sense-analysis/clear",
    {},
  );
}

type AnalyzeRandomOccurrencesStreamEvent =
  | ({ type: "progress" } & AnalyzeRandomOccurrencesProgress)
  | ({ type: "done" } & AnalyzeRandomOccurrencesResult)
  | { type: "error"; error: string };

export async function runAnalyzeRandomOccurrences(
  options: AnalyzeRandomOccurrencesOptions,
  onProgress?: (progress: AnalyzeRandomOccurrencesProgress) => void,
) {
  const response = await fetch("/api/analyze-random-occurrences", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    const text = await response.text();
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
    throw new Error(message ?? `${response.status} ${response.statusText}`);
  }

  return readNdjsonStream<AnalyzeRandomOccurrencesResult>(response, (event) => {
    const line = event as AnalyzeRandomOccurrencesStreamEvent;
    if (line.type === "progress") {
      const { type: _type, ...progress } = line;
      onProgress?.(progress);
      return undefined;
    }
    if (line.type === "error") {
      throw new Error(line.error);
    }
    if (line.type === "done") {
      const { type: _type, ...result } = line;
      return result;
    }
    return undefined;
  });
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

type ReprocessAllStreamEvent =
  | { type: "progress"; completed: number; total: number }
  | ({ type: "done" } & ReprocessAllCorpusSenseOccurrencesResponse)
  | { type: "error"; error: string };

async function readNdjsonStream<T>(
  response: Response,
  onLine: (event: unknown) => T | undefined,
): Promise<T> {
  if (!response.body) {
    throw new Error("No response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: T | undefined;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }
      const parsed = onLine(JSON.parse(line) as unknown);
      if (parsed !== undefined) {
        result = parsed;
      }
    }
  }

  if (buffer.trim()) {
    const parsed = onLine(JSON.parse(buffer) as unknown);
    if (parsed !== undefined) {
      result = parsed;
    }
  }

  if (result === undefined) {
    throw new Error("Stream ended without a result");
  }
  return result;
}

export async function reprocessAllCorpusSenseOccurrences(
  headword: string,
  senseId: string,
  onProgress?: (completed: number, total: number) => void,
) {
  const response = await fetch(
    `/api/corpus-sense-estimated-counts/${encodeURIComponent(headword)}/${encodeURIComponent(senseId)}/reprocess-all`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    },
  );

  if (!response.ok) {
    const text = await response.text();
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
    throw new Error(message ?? `${response.status} ${response.statusText}`);
  }

  return readNdjsonStream<ReprocessAllCorpusSenseOccurrencesResponse>(
    response,
    (event) => {
      const line = event as ReprocessAllStreamEvent;
      if (line.type === "progress") {
        onProgress?.(line.completed, line.total);
        return undefined;
      }
      if (line.type === "error") {
        throw new Error(line.error);
      }
      if (line.type === "done") {
        const { type: _type, ...detail } = line;
        return detail;
      }
      return undefined;
    },
  );
}
