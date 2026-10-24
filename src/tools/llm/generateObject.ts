import { generateObject as aiGenerateObject } from "ai";
import type { z } from "zod";

import { getLanguageModel } from "./config.js";

export async function generateObject<T extends z.ZodTypeAny>(
  schema: T,
  options: {
    system?: string;
    prompt: string;
    temperature?: number;
  },
): Promise<z.infer<T>> {
  const { object } = await aiGenerateObject({
    model: getLanguageModel(),
    schema,
    system: options.system,
    prompt: options.prompt,
    temperature: options.temperature,
  });
  return object as z.infer<T>;
}
