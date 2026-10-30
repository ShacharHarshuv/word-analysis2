import type Database from "better-sqlite3";
import { randomInt } from "node:crypto";

import {
  getWordOccurrenceSampleCount,
  isWordOccurrenceIndexed,
} from "../db/corpusOccurrenceIndex.js";
import {
  getWordCountRow,
  normalizeCountWord,
} from "../db/wordCounts.js";
import {
  getCorpusIndex,
  readCorpusLineAt,
  type IndexedSentencePair,
} from "./index.js";

export type WordOccurrenceHit = {
  wordId: number;
  word: string;
  occSerial: number;
  occInLine: number;
  lineIndex: number;
  english: string;
  spanish: string;
  corpus: IndexedSentencePair["corpus"];
};

const selectOccurrence = `
  SELECT line_index, occ_in_line
  FROM corpus_word_occurrences
  WHERE word_id = ? AND occ_serial = ?
`;

function resolveSampleCount(db: Database.Database, wordId: number) {
  const sampleCount = getWordOccurrenceSampleCount(db, wordId);
  if (sampleCount <= 0) {
    return undefined;
  }
  return sampleCount;
}

export function drawRandomWordOccurrenceFromDb(
  db: Database.Database,
  word: string,
): Omit<WordOccurrenceHit, "english" | "spanish" | "corpus"> {
  const row = getWordCountRow(db, word);
  if (!row) {
    throw new Error(`Unknown word for word_counts: ${normalizeCountWord(word)}`);
  }
  if (!isWordOccurrenceIndexed(db, row.word_id)) {
    throw new Error(
      `Word "${row.word}" (word_id ${row.word_id}) is not in the occurrence index`,
    );
  }

  const sampleCount = resolveSampleCount(db, row.word_id);
  if (sampleCount === undefined) {
    throw new Error(`Word "${row.word}" has no indexed occurrence samples`);
  }

  const occSerial = randomInt(sampleCount);
  const hit = db.prepare(selectOccurrence).get(row.word_id, occSerial) as
    | { line_index: number; occ_in_line: number }
    | undefined;

  if (!hit) {
    throw new Error(
      `Missing occurrence row for word_id ${row.word_id} occ_serial ${occSerial}`,
    );
  }

  return {
    wordId: row.word_id,
    word: row.word,
    occSerial,
    occInLine: hit.occ_in_line,
    lineIndex: hit.line_index,
  };
}

export async function drawRandomWordOccurrence(
  db: Database.Database,
  word: string,
): Promise<WordOccurrenceHit> {
  const meta = await getCorpusIndex();
  const base = drawRandomWordOccurrenceFromDb(db, word);
  const english = readCorpusLineAt(meta, "english", base.lineIndex);
  const spanish = readCorpusLineAt(meta, "spanish", base.lineIndex);

  return {
    ...base,
    english,
    spanish,
    corpus: { lineIndex: base.lineIndex, fingerprint: meta.fingerprint },
  };
}

export function prepareRandomWordOccurrenceLookup(db: Database.Database) {
  const byWord = db.prepare(
    "SELECT word_id, word FROM word_counts WHERE word = ?",
  );
  const sampleByWordId = db.prepare(
    "SELECT sample_count FROM corpus_word_occurrence_words WHERE word_id = ?",
  );
  const byOcc = db.prepare(selectOccurrence);

  return (word: string) => {
    const key = normalizeCountWord(word);
    const row = byWord.get(key) as
      | { word_id: number; word: string }
      | undefined;
    if (!row) {
      throw new Error(`Unknown word for word_counts: ${key}`);
    }
    const sampleRow = sampleByWordId.get(row.word_id) as
      | { sample_count: number }
      | undefined;
    const sampleCount = sampleRow?.sample_count ?? 0;
    if (sampleCount <= 0) {
      throw new Error(`Word "${row.word}" is not in the occurrence index`);
    }
    const occSerial = randomInt(sampleCount);
    const hit = byOcc.get(row.word_id, occSerial) as
      | { line_index: number; occ_in_line: number }
      | undefined;
    if (!hit) {
      throw new Error(
        `Missing occurrence row for word_id ${row.word_id} occ_serial ${occSerial}`,
      );
    }
    return {
      wordId: row.word_id,
      word: row.word,
      occSerial,
      occInLine: hit.occ_in_line,
      lineIndex: hit.line_index,
    };
  };
}
