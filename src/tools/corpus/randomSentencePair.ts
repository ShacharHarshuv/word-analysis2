import path from "node:path";
import { fileURLToPath } from "node:url";

import { getIndexedRandomPair } from "./index.js";

export type SentencePair = {
  english: string;
  spanish: string;
};

const defaultCorpusDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../corpus",
);

export async function getRandomSentencePair(
  corpusDir = defaultCorpusDir,
): Promise<SentencePair> {
  return getIndexedRandomPair(corpusDir);
}
