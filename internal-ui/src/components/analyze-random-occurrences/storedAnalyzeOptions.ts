import type { AnalyzeRandomOccurrencesOptions } from "../../api/types.js";
import { defaultAnalyzeRandomOccurrencesOptions } from "./defaultAnalyzeOptions.js";

const storageKey = "word-analysis2:analyze-random-occurrences-options";

function isOptions(
  value: unknown,
): value is AnalyzeRandomOccurrencesOptions {
  if (!value || typeof value !== "object") {
    return false;
  }
  const raw = value as Record<string, unknown>;
  const keys = [
    "startIndex",
    "endIndex",
    "samplesPerMillion",
    "minSamplesPerWord",
    "maxSamplesPerWord",
  ] as const;
  return keys.every((key) => typeof raw[key] === "number" && Number.isFinite(raw[key]));
}

export function loadStoredAnalyzeOptions() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return defaultAnalyzeRandomOccurrencesOptions;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!isOptions(parsed)) {
      return defaultAnalyzeRandomOccurrencesOptions;
    }
    return parsed;
  } catch {
    return defaultAnalyzeRandomOccurrencesOptions;
  }
}

export function saveStoredAnalyzeOptions(options: AnalyzeRandomOccurrencesOptions) {
  localStorage.setItem(storageKey, JSON.stringify(options));
}