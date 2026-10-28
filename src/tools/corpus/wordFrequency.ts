import type Database from "better-sqlite3";
import { SingleBar } from "cli-progress";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { openAnalysisDb, resolveAnalysisDbPath } from "../db/sqlite.js";
import {
  beginWordCountBuild,
  completeWordCountBuild,
  countDistinctWords,
  createWordCountFlusher,
  jobMatches,
  readWordCountBuild,
  wordCountFlushIntervalLines,
  type CorpusWordCountSide,
} from "../db/wordCountBuild.js";
import { byteLines, countLinesInFile } from "./byteLines.js";
import { getCorpusTextPaths } from "./index.js";
import { segmentWords } from "./segmentWords.js";

export type { CorpusWordCountSide };

const defaultCorpusDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../corpus",
);

const progressUpdateInterval = 50_000;

export type BuildCorpusWordCountsOptions = {
  corpusDir?: string;
  dbPath?: string;
  db?: Database.Database;
  side?: CorpusWordCountSide;
  /** Cap how many lines to scan per language file (does not build or invalidate the corpus index). */
  maxLines?: number;
  /** Ignore a partial build checkpoint and start from scratch. */
  forceRestart?: boolean;
  onProgress?: (processedLines: number, totalLines: number) => void;
  progressBar?: boolean;
};

export type BuildCorpusWordCountsResult = {
  lineCount: number;
  uniqueWords: number;
  totalTokens: number;
  dbPath: string;
  resumed: boolean;
};

type ScanFile = {
  path: string;
  role: "spanish" | "english";
};

function countLine(pending: Map<string, number>, line: string) {
  let tokens = 0;
  for (const word of segmentWords(line)) {
    pending.set(word, (pending.get(word) ?? 0) + 1);
    tokens += 1;
  }
  return tokens;
}

async function scanFileForWords(
  file: ScanFile,
  pending: Map<string, number>,
  options: {
    maxLines?: number;
    startByte: bigint;
    linesAlreadyDone: number;
    flush: (linesDoneInFile: number, resumeByte: bigint) => void;
    tick: (linesDoneInFile: number) => void;
  },
) {
  let totalTokens = 0;
  let linesInFile = options.linesAlreadyDone;
  let lastTick = linesInFile;
  let nextResumeByte = options.startByte;

  for await (const { line, nextStart } of byteLines(file.path, {
    startByte: options.startByte,
  })) {
    totalTokens += countLine(pending, line.trim());
    linesInFile += 1;
    nextResumeByte = nextStart;

    if (
      linesInFile === options.linesAlreadyDone + 1 ||
      linesInFile - lastTick >= progressUpdateInterval ||
      linesInFile % wordCountFlushIntervalLines === 0 ||
      (options.maxLines !== undefined && linesInFile >= options.maxLines)
    ) {
      options.tick(linesInFile);
      lastTick = linesInFile;
    }

    if (
      linesInFile > options.linesAlreadyDone &&
      linesInFile % wordCountFlushIntervalLines === 0
    ) {
      options.flush(linesInFile, nextResumeByte);
    }

    if (options.maxLines !== undefined && linesInFile >= options.maxLines) {
      break;
    }
  }

  options.tick(linesInFile);

  if (linesInFile === options.linesAlreadyDone) {
    throw new Error(`No new lines read from ${file.path}`);
  }
  if (options.maxLines !== undefined && linesInFile < options.maxLines) {
    throw new Error(
      `Expected ${options.maxLines.toLocaleString()} lines in ${path.basename(file.path)}, got ${linesInFile.toLocaleString()}`,
    );
  }

  return { totalTokens, linesInFile, nextResumeByte };
}

export async function buildCorpusWordCounts(
  options: BuildCorpusWordCountsOptions = {},
): Promise<BuildCorpusWordCountsResult> {
  const corpusDir = options.corpusDir ?? defaultCorpusDir;
  const paths = await getCorpusTextPaths(corpusDir);
  const lineLimit = options.maxLines;
  const side = options.side ?? "spanish";

  const englishPath = path.resolve(paths.englishPath);
  const spanishPath = path.resolve(paths.spanishPath);

  const scanFiles: ScanFile[] = [];
  if (side === "spanish" || side === "both") {
    scanFiles.push({ path: spanishPath, role: "spanish" });
  }
  if (side === "english" || side === "both") {
    scanFiles.push({ path: englishPath, role: "english" });
  }

  let progressTotal = 0;
  for (const file of scanFiles) {
    progressTotal += countLinesInFile(file.path, lineLimit);
  }

  const ownsDb = options.db === undefined;
  const db = options.db ?? openAnalysisDb(options.dbPath);
  const dbPath = resolveAnalysisDbPath(options.dbPath);
  const flushToDb = createWordCountFlusher(db);

  const job = { side, englishPath, spanishPath, maxLines: lineLimit };
  const existing = readWordCountBuild(db);
  let resumed = false;

  let fileIndex = 0;
  let spanishLinesDone = 0;
  let spanishResumeByte = 0n;
  let englishLinesDone = 0;
  let englishResumeByte = 0n;
  let totalTokens = 0;

  if (
    !options.forceRestart &&
    existing &&
    existing.status === "running" &&
    jobMatches(existing, job)
  ) {
    resumed = true;
    fileIndex = existing.fileIndex;
    spanishLinesDone = existing.spanishLinesDone;
    spanishResumeByte = existing.spanishResumeByte;
    englishLinesDone = existing.englishLinesDone;
    englishResumeByte = existing.englishResumeByte;
    totalTokens = existing.totalTokens;
  } else {
    beginWordCountBuild(db, job);
  }

  if (fileIndex >= scanFiles.length) {
    const pending = new Map<string, number>();
    if (pending.size > 0) {
      createWordCountFlusher(db)(pending, {
        fileIndex,
        spanishLinesDone,
        spanishResumeByte,
        englishLinesDone,
        englishResumeByte,
        totalTokens,
      });
    }
    completeWordCountBuild(db);
    if (ownsDb) {
      db.close();
    }
    return {
      lineCount: spanishLinesDone || englishLinesDone,
      uniqueWords: countDistinctWords(db),
      totalTokens,
      dbPath,
      resumed,
    };
  }

  const pending = new Map<string, number>();
  let linesProcessed = 0;
  const initialProgress =
    side === "both"
      ? spanishLinesDone + englishLinesDone
      : scanFiles[0]?.role === "spanish"
        ? spanishLinesDone
        : englishLinesDone;

  const useBar = options.progressBar ?? options.onProgress === undefined;
  const bar = useBar
    ? new SingleBar({
        format:
          "Corpus word counts |{bar}| {percentage}% | {value}/{total} lines | ETA {eta_formatted}",
        hideCursor: true,
      })
    : undefined;
  const bumpProgress = (absoluteLine: number) => {
    if (bar) {
      bar.update(absoluteLine);
    }
    options.onProgress?.(absoluteLine, progressTotal);
  };

  if (bar) {
    bar.start(progressTotal, initialProgress);
  }

  function applyFileProgress(
    role: ScanFile["role"],
    linesDone: number,
    resumeByte: bigint,
  ) {
    if (role === "spanish") {
      spanishLinesDone = linesDone;
      spanishResumeByte = resumeByte;
    } else {
      englishLinesDone = linesDone;
      englishResumeByte = resumeByte;
    }
  }

  const persistCheckpoint = (checkpointFileIndex = fileIndex) => {
    flushToDb(pending, {
      fileIndex: checkpointFileIndex,
      spanishLinesDone,
      spanishResumeByte,
      englishLinesDone,
      englishResumeByte,
      totalTokens,
    });
  };

  for (; fileIndex < scanFiles.length; fileIndex += 1) {
    const file = scanFiles[fileIndex]!;
    const linesAlreadyDone =
      file.role === "spanish" ? spanishLinesDone : englishLinesDone;
    const startByte =
      file.role === "spanish" ? spanishResumeByte : englishResumeByte;
    const globalOffset =
      fileIndex === 0 ? 0 : side === "both" ? spanishLinesDone : 0;

    const { totalTokens: fileTokens, linesInFile, nextResumeByte } =
      await scanFileForWords(file, pending, {
        maxLines: lineLimit,
        startByte,
        linesAlreadyDone,
        flush: (linesDoneInFile, resumeByte) => {
          applyFileProgress(file.role, linesDoneInFile, resumeByte);
          persistCheckpoint(fileIndex);
        },
        tick: (linesDoneInFile) => {
          bumpProgress(globalOffset + linesDoneInFile);
        },
      });

    totalTokens += fileTokens;
    linesProcessed = linesInFile;

    applyFileProgress(file.role, linesInFile, nextResumeByte);
    persistCheckpoint(fileIndex + 1);
  }

  if (pending.size > 0) {
    persistCheckpoint();
  }

  bar?.stop();
  completeWordCountBuild(db);

  const uniqueWords = countDistinctWords(db);

  if (ownsDb) {
    db.close();
  }

  return {
    lineCount: linesProcessed,
    uniqueWords,
    totalTokens,
    dbPath,
    resumed,
  };
}

export function getWordCount(db: Database.Database, word: string) {
  const row = db
    .prepare("SELECT count FROM word_counts WHERE word = ?")
    .get(word.normalize("NFC").toLowerCase()) as { count: number } | undefined;
  return row?.count ?? 0;
}

export function topWordCounts(db: Database.Database, limit: number) {
  return db
    .prepare(
      "SELECT word, count FROM word_counts ORDER BY count DESC LIMIT ?",
    )
    .all(limit) as { word: string; count: number }[];
}
