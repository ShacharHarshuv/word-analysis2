import type Database from "better-sqlite3";
import { SingleBar } from "cli-progress";
import path from "node:path";

import {
  beginOccurrenceIndexBuild,
  clearCorpusOccurrenceIndex,
  completeOccurrenceIndexBuild,
  defaultOccurrenceMaxSample,
  defaultOccurrenceMinCount,
  keepProbability,
  listIndexedOccurrenceWordIds,
  markWordsOccurrenceIndexed,
  occurrenceFlushIntervalLines,
  occurrenceInsertBatchSize,
  readOccurrenceIndexBuild,
  totalOccurrenceRows,
  writeOccurrenceIndexCheckpoint,
  type OccurrenceIndexJobSpec,
} from "../db/corpusOccurrenceIndex.js";
import { openAnalysisDb, resolveAnalysisDbPath } from "../db/sqlite.js";
import { byteLines, countLinesInFile } from "./byteLines.js";
import { getCorpusIndex, getCorpusTextPaths } from "./index.js";
import { segmentWords } from "./segmentWords.js";

export type BuildCorpusOccurrenceIndexOptions = {
  dbPath?: string;
  db?: Database.Database;
  minCount?: number;
  maxSample?: number;
  topWords?: number;
  maxLines?: number;
  forceRestart?: boolean;
  progressBar?: boolean;
  onProgress?: (lineIndex: number, totalLines: number) => void;
};

export type BuildCorpusOccurrenceIndexResult = {
  dbPath: string;
  indexedWordIds: number[];
  occurrenceRows: number;
  resumed: boolean;
};

type AllowlistEntry = {
  wordId: number;
  keepProbability: number;
};

type Allowlist = Map<string, AllowlistEntry>;

type PendingRow = [wordId: number, occSerial: number, lineIndex: number, occInLine: number];

function buildAllowlist(
  db: Database.Database,
  minCount: number,
  maxSample: number,
  topWords: number,
) {
  const rows =
    topWords > 0
      ? (db
          .prepare(
            "SELECT word_id, word, count FROM word_counts ORDER BY count DESC LIMIT ?",
          )
          .all(topWords) as { word_id: number; word: string; count: number }[])
      : (db
          .prepare(
            "SELECT word_id, word, count FROM word_counts WHERE count > ? ORDER BY word_id",
          )
          .all(minCount) as { word_id: number; word: string; count: number }[]);

  const allowlist: Allowlist = new Map();
  const wordIds: number[] = [];
  for (const row of rows) {
    wordIds.push(row.word_id);
    allowlist.set(row.word, {
      wordId: row.word_id,
      keepProbability: keepProbability(row.count, maxSample),
    });
  }
  return { allowlist, wordIds };
}

function initialSerials(wordIds: number[]) {
  const serials: Record<number, number> = {};
  for (const wordId of wordIds) {
    serials[wordId] = 0;
  }
  return serials;
}

function jobMatches(
  row: ReturnType<typeof readOccurrenceIndexBuild>,
  spanishPath: string,
  job: OccurrenceIndexJobSpec,
) {
  if (!row) {
    return false;
  }
  return (
    row.spanishPath === spanishPath &&
    row.job.minCount === job.minCount &&
    row.job.maxSample === job.maxSample &&
    row.job.topWords === job.topWords
  );
}

function rollbackPartialLines(db: Database.Database, fromLineIndex: number) {
  db.prepare(
    "DELETE FROM corpus_word_occurrences WHERE line_index >= ?",
  ).run(fromLineIndex);
}

function createBatchInserter(db: Database.Database) {
  const insert = db.prepare(`
    INSERT INTO corpus_word_occurrences (word_id, occ_serial, line_index, occ_in_line)
    VALUES (?, ?, ?, ?)
  `);

  return db.transaction((rows: PendingRow[]) => {
    for (const row of rows) {
      insert.run(...row);
    }
  });
}

function shouldKeepOccurrence(keepProbability: number) {
  if (keepProbability >= 1) {
    return true;
  }
  return Math.random() < keepProbability;
}

function collectLineOccurrences(
  line: string,
  lineIndex: number,
  allowlist: Allowlist,
  serials: Record<number, number>,
  pending: PendingRow[],
) {
  const perWordOccInLine = new Map<number, number>();
  for (const token of segmentWords(line)) {
    const entry = allowlist.get(token);
    if (entry === undefined) {
      continue;
    }
    if (!shouldKeepOccurrence(entry.keepProbability)) {
      continue;
    }
    const occInLine = perWordOccInLine.get(entry.wordId) ?? 0;
    perWordOccInLine.set(entry.wordId, occInLine + 1);
    const occSerial = serials[entry.wordId] ?? 0;
    serials[entry.wordId] = occSerial + 1;
    pending.push([entry.wordId, occSerial, lineIndex, occInLine]);
  }
}

export async function buildCorpusOccurrenceIndex(
  options: BuildCorpusOccurrenceIndexOptions = {},
): Promise<BuildCorpusOccurrenceIndexResult> {
  const minCount = options.minCount ?? defaultOccurrenceMinCount;
  const maxSample = options.maxSample ?? defaultOccurrenceMaxSample;
  const topWords = options.topWords ?? 0;
  const job: OccurrenceIndexJobSpec = { minCount, maxSample, topWords };

  if (minCount < 0 || maxSample <= 0 || topWords < 0) {
    throw new Error("Invalid occurrence index parameters");
  }

  await getCorpusIndex();
  const paths = await getCorpusTextPaths();
  const spanishPath = path.resolve(paths.spanishPath);

  const ownsDb = options.db === undefined;
  const db = options.db ?? openAnalysisDb(options.dbPath);
  const dbPath = resolveAnalysisDbPath(options.dbPath);

  const { allowlist, wordIds } = buildAllowlist(
    db,
    minCount,
    maxSample,
    topWords,
  );
  if (wordIds.length === 0) {
    const indexedWordIds = listIndexedOccurrenceWordIds(db);
    if (ownsDb) {
      db.close();
    }
    return {
      dbPath,
      indexedWordIds,
      occurrenceRows: totalOccurrenceRows(db),
      resumed: false,
    };
  }

  let serials = initialSerials(wordIds);
  let resumeByte = 0n;
  let nextLineIndex = 0;
  let resumed = false;

  const existing = readOccurrenceIndexBuild(db);
  const canResume =
    !options.forceRestart &&
    existing !== undefined &&
    existing.status === "running" &&
    jobMatches(existing, spanishPath, job);

  if (canResume) {
    resumed = true;
    resumeByte = existing.resumeByte;
    nextLineIndex = existing.nextLineIndex;
    serials = initialSerials(wordIds);
    for (const wordId of wordIds) {
      serials[wordId] = existing.nextSerials[wordId] ?? 0;
    }
    rollbackPartialLines(db, nextLineIndex);
  } else {
    clearCorpusOccurrenceIndex(db);
    beginOccurrenceIndexBuild(db, {
      spanishPath,
      spec: job,
      nextSerials: serials,
    });
  }

  const meta = await getCorpusIndex();
  const lineLimit = options.maxLines;
  const corpusLineCount =
    lineLimit ?? Math.min(meta.lineCount, countLinesInFile(spanishPath));
  const progressTotal = Math.max(corpusLineCount - nextLineIndex, 1);

  const flushInsert = createBatchInserter(db);
  const pending: PendingRow[] = [];

  const useBar = options.progressBar ?? options.onProgress === undefined;
  const bar = useBar
    ? new SingleBar({
        format:
          "Occurrence index |{bar}| {percentage}% | {value}/{total} lines | ETA {eta_formatted}",
        hideCursor: true,
      })
    : undefined;

  if (bar) {
    bar.start(progressTotal, 0);
  }

  let linesProcessed = 0;
  let lineIndex = nextLineIndex;
  let lastResumeByte = resumeByte;

  for await (const { line, nextStart } of byteLines(spanishPath, {
    startByte: resumeByte,
  })) {
    lastResumeByte = nextStart;
    collectLineOccurrences(line.trim(), lineIndex, allowlist, serials, pending);

    if (pending.length >= occurrenceInsertBatchSize) {
      flushInsert(pending.splice(0, pending.length));
    }

    lineIndex += 1;
    linesProcessed += 1;

    if (linesProcessed % 50_000 === 0 || linesProcessed === 1) {
      bar?.update(linesProcessed);
      options.onProgress?.(linesProcessed, progressTotal);
    }

    if (
      lineIndex % occurrenceFlushIntervalLines === 0 ||
      (lineLimit !== undefined && lineIndex >= lineLimit)
    ) {
      if (pending.length > 0) {
        flushInsert(pending.splice(0, pending.length));
      }
      writeOccurrenceIndexCheckpoint(db, {
        resumeByte: nextStart,
        nextLineIndex: lineIndex,
        nextSerials: serials,
      });
    }

    if (lineLimit !== undefined && lineIndex >= lineLimit) {
      break;
    }
  }

  if (pending.length > 0) {
    flushInsert(pending);
  }

  bar?.stop();

  writeOccurrenceIndexCheckpoint(db, {
    resumeByte: lastResumeByte,
    nextLineIndex: lineIndex,
    nextSerials: serials,
  });
  completeOccurrenceIndexBuild(db);

  const samples = wordIds.map((wordId) => ({
    wordId,
    sampleCount: serials[wordId] ?? 0,
  }));
  markWordsOccurrenceIndexed(db, samples);

  verifySampleCounts(db, samples);

  const occurrenceRows = totalOccurrenceRows(db);
  const indexedWordIds = listIndexedOccurrenceWordIds(db);

  if (ownsDb) {
    db.close();
  }

  return {
    dbPath,
    indexedWordIds,
    occurrenceRows,
    resumed,
  };
}

function verifySampleCounts(
  db: Database.Database,
  samples: { wordId: number; sampleCount: number }[],
) {
  const countRow = db.prepare(
    "SELECT COUNT(*) AS n FROM corpus_word_occurrences WHERE word_id = ?",
  );
  for (const sample of samples) {
    if (sample.sampleCount === 0) {
      continue;
    }
    const actual = countRow.get(sample.wordId) as { n: number };
    if (actual.n !== sample.sampleCount) {
      throw new Error(
        `Sample count mismatch for word_id ${sample.wordId}: expected ${sample.sampleCount}, got ${actual.n}`,
      );
    }
  }
}
