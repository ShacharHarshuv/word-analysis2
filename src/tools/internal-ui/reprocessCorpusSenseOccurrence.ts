import {
  readCorpusSensePick,
  type CorpusSensePickKey,
} from "../db/corpusSensePicks.js";
import { openAnalysisDb } from "../db/sqlite.js";
import { getCorpusIndex, readCorpusLineAt } from "../corpus/index.js";
import {
  processCorpusSensePicks,
  type CorpusSensePickOccurrence,
} from "../lexicon/processCorpusSensePicks.js";
import { markWordOccurrences } from "../lexicon/markWordOccurrences.js";

export async function reprocessCorpusSenseOccurrence(
  key: CorpusSensePickKey,
): Promise<CorpusSensePickOccurrence | undefined> {
  const db = openAnalysisDb();
  const stored = readCorpusSensePick(db, key);
  if (!stored) {
    return undefined;
  }

  const headword = key.headword.toLowerCase();
  db.prepare(
    `DELETE FROM corpus_sense_picks
     WHERE headword = ? AND spanish_marked = ? AND english = ?`,
  ).run(headword, key.spanishMarked, key.english);

  const meta = await getCorpusIndex();
  const spanish = readCorpusLineAt(meta, "spanish", stored.corpusLineIndex);
  const english = readCorpusLineAt(meta, "english", stored.corpusLineIndex);
  const occInLine = markWordOccurrences(spanish, headword).indexOf(
    stored.spanishMarked,
  );
  if (occInLine === -1) {
    throw new Error(
      `Could not locate marked occurrence on corpus line ${stored.corpusLineIndex}`,
    );
  }

  const [result] = await processCorpusSensePicks({
    headword,
    english,
    spanish,
    corpus: {
      lineIndex: stored.corpusLineIndex,
      fingerprint: stored.corpusFingerprint,
    },
    occInLine,
  });
  return result;
}
