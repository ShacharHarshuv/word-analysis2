import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { KiwiBuilder, type Kiwi } from "kiwi-nlp";

import { languageCode } from "../language.js";
import type { WordToken } from "./segmentWords.js";

const modelDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../dictionary/kiwi",
);
const modelFiles = [
  "combiningRule.txt",
  "cong.mdl",
  "default.dict",
  "dialect.dict",
  "extract.mdl",
  "multi.dict",
  "nounchr.mdl",
  "sj.morph",
  "typo.dict",
];

const kiwi = languageCode === "ko" ? await loadKiwi() : undefined;

/** Morphemes, with verbs and adjectives in dictionary form: "먹었어" → "먹다", "었", "어". */
export function segmentKorean(text: string) {
  const tokens: WordToken[] = [];
  let previousTag = "";
  for (const { str, tag, position, length } of kiwi!.tokenize(text)) {
    const end = position + Math.max(length, 1);
    const previous = tokens.at(-1);
    if (
      /^XS[VA]/.test(tag) &&
      /^(NN|XR|MAG)/.test(previousTag) &&
      previous?.ranges[0][1] === position
    ) {
      // "사랑" + "하" → "사랑하다"
      previous.word += `${str}다`;
      previous.ranges[0][1] = end;
    } else if (!/^[SW]/.test(tag)) {
      tokens.push({
        word: toDictionaryForm(str, tag),
        ranges: [[position, end]],
      });
    }
    previousTag = tag;
  }
  return tokens;
}

function toDictionaryForm(str: string, tag: string) {
  return /^(V|XS[VA])/.test(tag)
    ? `${str}다`
    : str
        .toLowerCase()
        .replace(/[ᆫᆯᆷᆸ]/g, (final) => "ㄴㄹㅁㅂ"["ᆫᆯᆷᆸ".indexOf(final)]!)
        .replace("예요", "에요");
}

async function loadKiwi(): Promise<Kiwi> {
  const builder = await KiwiBuilder.create(
    fileURLToPath(new URL("kiwi-wasm.wasm", import.meta.resolve("kiwi-nlp"))),
  );
  return builder.build({
    modelFiles: Object.fromEntries(
      modelFiles.map((name) => [
        name,
        new Uint8Array(readFileSync(path.join(modelDir, name))),
      ]),
    ),
    modelType: "cong",
  });
}
