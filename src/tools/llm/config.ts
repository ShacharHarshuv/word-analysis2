import "../../loadEnv.js";

import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export type LlmProvider = "openai" | "anthropic";

const defaultModels: Record<LlmProvider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-sonnet-4-20250514",
};

function parseProvider(raw: string | undefined): LlmProvider {
  if (raw === "openai" || raw === "anthropic") return raw;
  if (raw !== undefined && raw !== "") {
    throw new Error(
      `Invalid LLM_PROVIDER "${raw}". Use "openai" or "anthropic".`,
    );
  }
  return "openai";
}

export function getLlmProvider(): LlmProvider {
  return parseProvider(process.env.LLM_PROVIDER);
}

export function getLlmModelId(): string {
  const provider = getLlmProvider();
  return process.env.LLM_MODEL ?? defaultModels[provider];
}

export function getLanguageModel(): LanguageModel {
  const provider = getLlmProvider();
  const modelId = getLlmModelId();

  switch (provider) {
    case "openai":
      if (!process.env.OPENAI_API_KEY) {
        throw new Error("OPENAI_API_KEY is required when LLM_PROVIDER=openai");
      }
      return openai(modelId);
    case "anthropic":
      if (!process.env.ANTHROPIC_API_KEY) {
        throw new Error(
          "ANTHROPIC_API_KEY is required when LLM_PROVIDER=anthropic",
        );
      }
      return anthropic(modelId);
  }
}
