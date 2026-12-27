import "../../loadEnv.js";

import { SingleBar } from "cli-progress";
import { randomInt } from "node:crypto";
import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import {
  closeSync,
  createWriteStream,
  openSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";

import {
  BufferedOffsetWriter,
  scanLineStarts,
  type LineStartRecord,
} from "./byteLines.js";
import { language, languageCode } from "../language.js";

const execFileAsync = promisify(execFile);

const corpusDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../corpus",
);

const { indexDirName, corpusPair } = language;
const mosesZipName = `${corpusPair}.txt.zip`;
type CorpusSources =
  | { kind: "tab"; filePath: string }
  | { kind: "moses"; englishPath: string; spanishPath: string };

export type CorpusSourceFingerprint = {
  kind: CorpusSources["kind"];
  paths: string[];
  mtimesMs: number[];
};

type SourceFingerprint = CorpusSourceFingerprint;

type IndexMeta = {
  lineCount: number;
  englishPath: string;
  spanishPath: string;
  englishOffsets: string;
  spanishOffsets: string;
  fingerprint: SourceFingerprint;
};

function lineReader(filePath: string) {
  const fileStream = createReadStream(filePath);
  const input = filePath.endsWith(".gz")
    ? fileStream.pipe(createGunzip())
    : fileStream;
  return createInterface({ input, crlfDelay: Infinity });
}

async function fileMtimeMs(filePath: string) {
  return (await stat(filePath)).mtimeMs;
}

async function fingerprintForSources(sources: CorpusSources) {
  if (sources.kind === "tab") {
    return {
      kind: sources.kind,
      paths: [sources.filePath],
      mtimesMs: [await fileMtimeMs(sources.filePath)],
    } satisfies SourceFingerprint;
  }

  return {
    kind: sources.kind,
    paths: [sources.englishPath, sources.spanishPath],
    mtimesMs: [
      await fileMtimeMs(sources.englishPath),
      await fileMtimeMs(sources.spanishPath),
    ],
  } satisfies SourceFingerprint;
}

function findMosesPair(names: string[]) {
  const english = names.find(
    (name) =>
      name.endsWith(`.${corpusPair}.en`) ||
      name.endsWith(`.${corpusPair}.en.gz`) ||
      (name.endsWith(".en.gz") && name.includes(corpusPair)),
  );
  const spanish = names.find(
    (name) =>
      name.endsWith(`.${corpusPair}.${languageCode}`) ||
      name.endsWith(`.${corpusPair}.${languageCode}.gz`) ||
      (name.endsWith(`.${languageCode}.gz`) && name.includes(corpusPair)),
  );
  if (english && spanish) {
    return { english, spanish };
  }
  return undefined;
}

async function ensureMosesExtracted(corpusDir: string) {
  const zipPath = path.join(corpusDir, mosesZipName);
  let zipStat: Awaited<ReturnType<typeof stat>>;
  try {
    zipStat = await stat(zipPath);
  } catch {
    return;
  }

  const names = await readdir(corpusDir);
  const pair = findMosesPair(names);
  if (pair) {
    const enStat = await stat(path.join(corpusDir, pair.english));
    const esStat = await stat(path.join(corpusDir, pair.spanish));
    if (enStat.size > 0 && esStat.size > 0) {
      return;
    }
  }

  const { stdout } = await execFileAsync("tar", ["-tf", zipPath], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  const members = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const enMember = members.find((member) => member.endsWith(`.${corpusPair}.en`));
  const esMember = members.find((member) => member.endsWith(`.${corpusPair}.${languageCode}`));
  if (!enMember || !esMember) {
    throw new Error(
      `${mosesZipName} does not contain *.${corpusPair}.en and *.${corpusPair}.${languageCode} members`,
    );
  }

  console.log(`Extracting ${enMember} and ${esMember} from ${mosesZipName}…`);
  await execFileAsync("tar", ["-xf", zipPath, enMember, esMember], {
    cwd: corpusDir,
    maxBuffer: 10 * 1024 * 1024,
  });
}

async function resolveCorpusSources(corpusDir: string): Promise<CorpusSources> {
  await ensureMosesExtracted(corpusDir);

  const names = await readdir(corpusDir);
  const hasFile = (name: string) => names.includes(name);

  const tabCandidates = [`${corpusPair}.txt.gz`, "pairs.txt.gz"].filter(hasFile);
  if (tabCandidates[0]) {
    return { kind: "tab", filePath: path.join(corpusDir, tabCandidates[0]) };
  }

  const pair = findMosesPair(names);
  if (pair) {
    return {
      kind: "moses",
      englishPath: path.join(corpusDir, pair.english),
      spanishPath: path.join(corpusDir, pair.spanish),
    };
  }

  if (hasFile("en.txt.gz") && hasFile(`${languageCode}.txt.gz`)) {
    return {
      kind: "moses",
      englishPath: path.join(corpusDir, "en.txt.gz"),
      spanishPath: path.join(corpusDir, `${languageCode}.txt.gz`),
    };
  }

  throw new Error(
    `No supported corpus found in corpus/. Add Moses files (*.${corpusPair}.en + *.${corpusPair}.${languageCode}), ` +
      `${mosesZipName}, or tab-separated ${corpusPair}.txt.gz.`,
  );
}

function appendOffset(fd: number, byteOffset: bigint) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(byteOffset);
  writeSync(fd, buf);
}

type LineIteratorState =
  | { done: true }
  | { done: false; value: LineStartRecord };

function nextLineStart(
  iterator: Generator<LineStartRecord, void, void>,
): LineIteratorState {
  const next = iterator.next();
  if (next.done) {
    return { done: true };
  }
  return { done: false, value: next.value };
}

function replaceIndexedFile(tmpPath: string, destPath: string) {
  try {
    unlinkSync(destPath);
  } catch (error) {
    if (
      !(
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      )
    ) {
      throw error;
    }
  }
  renameSync(tmpPath, destPath);
}

function createByteIndexProgressBar(totalBytes: number) {
  const mbTotal = (totalBytes / (1024 * 1024)).toFixed(1);
  const bar = new SingleBar({
    format:
      "Indexing corpus |{bar}| {percentage}% | {mbRead} / {mbTotal} MB read | ETA {eta_formatted}",
    hideCursor: true,
  });
  bar.start(totalBytes, 0, { mbTotal, mbRead: "0.0" });
  let lastTick = 0;

  return {
    tick(bytesRead: number) {
      if (
        bytesRead <= 0 ||
        bytesRead - lastTick >= 64 * 1024 * 1024 ||
        bytesRead >= totalBytes
      ) {
        bar.update(bytesRead, {
          mbRead: (bytesRead / (1024 * 1024)).toFixed(1),
          mbTotal,
        });
        lastTick = bytesRead;
      }
    },
    stop(bytesRead: number) {
      bar.update(Math.min(bytesRead, totalBytes), {
        mbRead: (Math.min(bytesRead, totalBytes) / (1024 * 1024)).toFixed(1),
        mbTotal,
      });
      bar.stop();
    },
  };
}

async function buildMosesOffsetIndex(
  englishPath: string,
  spanishPath: string,
  indexDir: string,
  fingerprint: SourceFingerprint,
) {
  await mkdir(indexDir, { recursive: true });

  const englishOffsetsPath = path.join(indexDir, "en.offsets");
  const spanishOffsetsPath = path.join(indexDir, "es.offsets");
  const englishOffsetsTmp = `${englishOffsetsPath}.tmp`;
  const spanishOffsetsTmp = `${spanishOffsetsPath}.tmp`;
  const enOffsets = new BufferedOffsetWriter(englishOffsetsTmp);
  const esOffsets = new BufferedOffsetWriter(spanishOffsetsTmp);

  const englishSize = statSync(englishPath).size;
  const started = performance.now();

  console.log(
    `Building line offset index (one pass, ${(englishSize / (1024 * 1024 * 1024)).toFixed(2)} GB EN file)…`,
  );

  const englishReader = scanLineStarts(englishPath);
  const spanishReader = scanLineStarts(spanishPath);
  const progress = createByteIndexProgressBar(englishSize);

  let lineCount = 0;

  let enNext = nextLineStart(englishReader);
  let esNext = nextLineStart(spanishReader);

  while (true) {
    while (enNext.done !== esNext.done) {
      if (enNext.done && !esNext.done) {
        if (esNext.value.blank) {
          esNext = nextLineStart(spanishReader);
          continue;
        }
        throw new Error(
          `Moses files diverged near line ${lineCount + 1}: ` +
            `${path.basename(spanishPath)} has extra non-empty lines after ${path.basename(englishPath)} ended.`,
        );
      }
      if (!enNext.done && esNext.done) {
        if (enNext.value.blank) {
          enNext = nextLineStart(englishReader);
          continue;
        }
        throw new Error(
          `Moses files diverged near line ${lineCount + 1}: ` +
            `${path.basename(englishPath)} has extra non-empty lines after ${path.basename(spanishPath)} ended.`,
        );
      }
    }

    if (enNext.done && esNext.done) {
      break;
    }

    if (!enNext.done && !esNext.done) {
      enOffsets.write(enNext.value.start);
      esOffsets.write(esNext.value.start);
      lineCount += 1;
      progress.tick(Number(enNext.value.nextStart));
    }

    enNext = nextLineStart(englishReader);
    esNext = nextLineStart(spanishReader);
  }

  enOffsets.close();
  esOffsets.close();
  progress.stop(englishSize);

  replaceIndexedFile(englishOffsetsTmp, englishOffsetsPath);
  replaceIndexedFile(spanishOffsetsTmp, spanishOffsetsPath);

  if (lineCount === 0) {
    throw new Error("Corpus indexing produced zero sentence pairs");
  }

  const meta: IndexMeta = {
    lineCount,
    englishPath,
    spanishPath,
    englishOffsets: englishOffsetsPath,
    spanishOffsets: spanishOffsetsPath,
    fingerprint,
  };

  await writeFile(
    path.join(indexDir, "meta.json"),
    JSON.stringify(meta, null, 2),
    "utf8",
  );

  const elapsedSec = (performance.now() - started) / 1000;
  const linesPerSec =
    elapsedSec > 0 ? Math.round(lineCount / elapsedSec) : lineCount;
  console.log(
    `Index ready: ${lineCount.toLocaleString()} aligned lines in ${elapsedSec.toFixed(1)}s (${linesPerSec.toLocaleString()} lines/s).`,
  );
}

function readLineAt(
  textPath: string,
  offsetsPath: string,
  lineIndex: number,
): string {
  const offsetFd = openSync(offsetsPath, "r");
  const startBuf = Buffer.alloc(8);
  readSync(offsetFd, startBuf, 0, 8, lineIndex * 8);
  const start = Number(startBuf.readBigUInt64LE());

  const nextRead = readSync(offsetFd, startBuf, 0, 8, (lineIndex + 1) * 8);
  closeSync(offsetFd);

  const end =
    nextRead === 8
      ? Number(startBuf.readBigUInt64LE())
      : statSync(textPath).size;
  const length = end - start;

  const textFd = openSync(textPath, "r");
  const lineBuf = Buffer.alloc(length);
  readSync(textFd, lineBuf, 0, length, start);
  closeSync(textFd);

  return lineBuf.toString("utf8");
}

async function buildTabOffsetIndex(
  tabPath: string,
  indexDir: string,
  fingerprint: SourceFingerprint,
) {
  await mkdir(indexDir, { recursive: true });

  const englishExtractPath = path.join(indexDir, "tab.en.lines");
  const spanishExtractPath = path.join(indexDir, "tab.es.lines");
  const englishOffsetsPath = path.join(indexDir, "en.offsets");
  const spanishOffsetsPath = path.join(indexDir, "es.offsets");

  const enOut = createWriteStream(englishExtractPath);
  const esOut = createWriteStream(spanishExtractPath);
  const enOffsetFd = openSync(englishOffsetsPath, "w");
  const esOffsetFd = openSync(spanishOffsetsPath, "w");

  let enByte = 0n;
  let esByte = 0n;
  let lineCount = 0;

  for await (const line of lineReader(tabPath)) {
    const tab = line.indexOf("\t");
    if (tab === -1) {
      continue;
    }
    const english = line.slice(0, tab);
    const spanish = line.slice(tab + 1);
    if (!english || !spanish) {
      continue;
    }

    const enLine = `${english}\n`;
    const esLine = `${spanish}\n`;

    appendOffset(enOffsetFd, enByte);
    appendOffset(esOffsetFd, esByte);
    enOut.write(enLine);
    esOut.write(esLine);
    enByte += BigInt(Buffer.byteLength(enLine, "utf8"));
    esByte += BigInt(Buffer.byteLength(esLine, "utf8"));
    lineCount += 1;
  }

  await Promise.all([
    new Promise<void>((resolve, reject) => {
      enOut.end(() => resolve());
      enOut.on("error", reject);
    }),
    new Promise<void>((resolve, reject) => {
      esOut.end(() => resolve());
      esOut.on("error", reject);
    }),
  ]);
  closeSync(enOffsetFd);
  closeSync(esOffsetFd);

  const meta: IndexMeta = {
    lineCount,
    englishPath: englishExtractPath,
    spanishPath: spanishExtractPath,
    englishOffsets: englishOffsetsPath,
    spanishOffsets: spanishOffsetsPath,
    fingerprint,
  };
  await writeFile(
    path.join(indexDir, "meta.json"),
    JSON.stringify(meta, null, 2),
    "utf8",
  );
}

async function readMeta(indexDir: string) {
  try {
    const raw = await readFile(path.join(indexDir, "meta.json"), "utf8");
    return JSON.parse(raw) as IndexMeta;
  } catch {
    return undefined;
  }
}

function fingerprintsMatch(
  stored: SourceFingerprint | undefined,
  current: SourceFingerprint,
) {
  if (!stored) {
    return false;
  }
  return JSON.stringify(stored) === JSON.stringify(current);
}

async function ensureIndex(corpusDir: string) {
  const indexDir = path.join(corpusDir, indexDirName);
  const sources = await resolveCorpusSources(corpusDir);
  const fingerprint = await fingerprintForSources(sources);
  const existing = await readMeta(indexDir);

  if (
    existing &&
    existing.lineCount > 0 &&
    fingerprintsMatch(existing.fingerprint, fingerprint)
  ) {
    return existing;
  }

  if (sources.kind === "tab") {
    await buildTabOffsetIndex(sources.filePath, indexDir, fingerprint);
  } else {
    await buildMosesOffsetIndex(
      sources.englishPath,
      sources.spanishPath,
      indexDir,
      fingerprint,
    );
  }

  const meta = await readMeta(indexDir);
  if (!meta) {
    throw new Error("Failed to write corpus index metadata");
  }
  return meta;
}

export type CorpusIndexMeta = IndexMeta;

export type CorpusTextPaths = {
  englishPath: string;
  spanishPath: string;
};

/** Moses paths from the corpus dir, or tab-extracted line files from an existing index. Never builds an index. */
export async function getCorpusTextPaths(): Promise<CorpusTextPaths> {
  const sources = await resolveCorpusSources(corpusDir);
  if (sources.kind === "moses") {
    return {
      englishPath: sources.englishPath,
      spanishPath: sources.spanishPath,
    };
  }

  const meta = await readMeta(path.join(corpusDir, indexDirName));
  if (!meta) {
    throw new Error(
      "Tab-separated corpus needs a line index first. Run: npm run index-corpus",
    );
  }
  return {
    englishPath: meta.englishPath,
    spanishPath: meta.spanishPath,
  };
}

export async function getCorpusIndex() {
  return ensureIndex(corpusDir);
}

export function readCorpusLineAt(
  meta: CorpusIndexMeta,
  side: "english" | "spanish",
  lineIndex: number,
): string {
  const textPath =
    side === "english" ? meta.englishPath : meta.spanishPath;
  const offsetsPath =
    side === "english" ? meta.englishOffsets : meta.spanishOffsets;
  return readLineAt(textPath, offsetsPath, lineIndex).trim();
}

export type IndexedSentencePair = {
  english: string;
  spanish: string;
  corpus: {
    lineIndex: number;
    fingerprint: CorpusSourceFingerprint;
  };
};

export async function getIndexedRandomPairWithRef(): Promise<IndexedSentencePair> {
  const meta = await ensureIndex(corpusDir);
  const lineIndex = randomInt(meta.lineCount);

  const english = readLineAt(
    meta.englishPath,
    meta.englishOffsets,
    lineIndex,
  ).trim();
  const spanish = readLineAt(
    meta.spanishPath,
    meta.spanishOffsets,
    lineIndex,
  ).trim();

  if (!english || !spanish) {
    throw new Error(`Empty sentence at line index ${lineIndex}`);
  }

  return {
    english,
    spanish,
    corpus: { lineIndex, fingerprint: meta.fingerprint },
  };
}

export async function getIndexedRandomPair() {
  const { english, spanish } = await getIndexedRandomPairWithRef();
  return { english, spanish };
}
