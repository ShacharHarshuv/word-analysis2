import "../../loadEnv.js";

import { TypeSafeClient } from "@typesafe-ai/sdk";

let client: TypeSafeClient | undefined;

export function getTypeSafeClient(): TypeSafeClient {
  if (!process.env.TYPESAFE_API_KEY?.trim()) {
    throw new Error(
      "TYPESAFE_API_KEY is required. Copy example.env to .env and set your key.",
    );
  }
  client ??= new TypeSafeClient();
  return client;
}
