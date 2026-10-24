import { generateText, Output } from "ai";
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
  const { output } = await generateText({
    model: getLanguageModel(),
    output: Output.object({ schema }),
    system: options.system,
    prompt: options.prompt,
    temperature: options.temperature,
  });
  return output as z.infer<T>;
}
