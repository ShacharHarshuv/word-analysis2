import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { language } from "../language.js";

type Parts = [modifier: string, head: string];

const compoundsPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../corpus",
  language.indexDirName,
  "compounds.json",
);

/** Compounds missing from the dictionary, as found by the last word count. */
export const compoundParts = new Map<string, Parts>(
  language.splitsWords && existsSync(compoundsPath)
    ? JSON.parse(readFileSync(compoundsPath, "utf8"))
    : [],
);

export function writeCompoundParts(compounds: [string, Parts][]) {
  mkdirSync(path.dirname(compoundsPath), { recursive: true });
  writeFileSync(compoundsPath, JSON.stringify(compounds));
}
