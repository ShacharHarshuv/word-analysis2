import path from "node:path";
import { fileURLToPath } from "node:url";

import { byteLines } from "../corpus/byteLines.js";
import { language } from "../language.js";
import type { KaikkiEntry } from "./dictionaryDefinitions.js";

export const dictionaryFileName = `kaikki.org-dictionary-${language.name}.jsonl`;

export const defaultDictionaryDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../dictionary",
);

export async function* readDictionaryEntries() {
  const dictionaryPath = path.join(defaultDictionaryDir, dictionaryFileName);
  for await (const { line } of byteLines(dictionaryPath)) {
    yield JSON.parse(line) as KaikkiEntry;
  }
}
