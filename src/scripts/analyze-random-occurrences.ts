import "../loadEnv.js";

import { drawRandomWordOccurrence } from "../tools/corpus/randomWordOccurrence.js";
import { countCorpusSensePicks } from "../tools/db/corpusSensePicks.js";
import { isWordOccurrenceIndexed } from "../tools/db/corpusOccurrenceIndex.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";
import { getTopWordCountRows } from "../tools/db/wordCounts.js";
import { processCorpusSensePicks } from "../tools/lexicon/processCorpusSensePicks.js";

/** Inclusive rank in `word_counts ORDER BY count DESC` (1 = most frequent). */
const START_INDEX = 1;
const END_INDEX = 3;

/** Target stored sense picks (one per marked occurrence) per headword. */
const SAMPLE_PER_WORD = 10;

const MAX_DRAW_ATTEMPTS_PER_SAMPLE = 50;

if (START_INDEX < 1 || END_INDEX < START_INDEX) {
  throw new Error("START_INDEX must be ≥ 1 and END_INDEX must be ≥ START_INDEX");
}

const db = openAnalysisDb();

const rankedWords = getTopWordCountRows(db, END_INDEX).slice(START_INDEX - 1);

console.log(
  `Analyze random occurrences — count rank ${START_INDEX}–${END_INDEX}, ` +
    `${SAMPLE_PER_WORD} occurrence sample(s) per word\n`,
);

let totalNewOccurrences = 0;
let totalSkippedWords = 0;

for (let i = 0; i < rankedWords.length; i += 1) {
  const rank = START_INDEX + i;
  const row = rankedWords[i]!;
  const { word, word_id: wordId } = row;

  console.log(`---`);
  console.log(
    `#${rank} "${word}" (word_id ${wordId}, corpus count ${row.count.toLocaleString()})`,
  );

  if (!isWordOccurrenceIndexed(db, wordId)) {
    console.log("  not in occurrence index — skipping\n");
    continue;
  }

  const already = countCorpusSensePicks(db, word);
  const needed = Math.max(0, SAMPLE_PER_WORD - already);

  console.log(
    `  stored picks: ${already}/${SAMPLE_PER_WORD}` +
      (needed === 0 ? " — nothing to do" : ` — need ${needed} more`),
  );

  if (needed === 0) {
    totalSkippedWords += 1;
    console.log();
    continue;
  }

  let drawAttempts = 0;
  const maxAttempts = needed * MAX_DRAW_ATTEMPTS_PER_SAMPLE;

  while (
    countCorpusSensePicks(db, word) < SAMPLE_PER_WORD &&
    drawAttempts < maxAttempts
  ) {
    drawAttempts += 1;
    const before = countCorpusSensePicks(db, word);
    const hit = await drawRandomWordOccurrence(db, word);

    const results = await processCorpusSensePicks({
      headword: word,
      english: hit.english,
      spanish: hit.spanish,
      corpus: hit.corpus,
      occInLine: hit.occInLine,
    });

    const after = countCorpusSensePicks(db, word);
    const newPicks = after - before;
    totalNewOccurrences += newPicks;

    const cached = results.filter((r) => r.fromCache).length;
    const fresh = results.length - cached;

    if (newPicks === 0) {
      console.log(
        `  draw ${drawAttempts}: line ${hit.lineIndex} occ ${hit.occInLine} — ` +
          `no new pick (${fresh} new / ${cached} cached) — retry`,
      );
      continue;
    }

    console.log(
      `  draw ${drawAttempts}: line ${hit.lineIndex} occ ${hit.occInLine} — ` +
        `+${newPicks} → ${after}/${SAMPLE_PER_WORD} ` +
        `(${fresh} new / ${cached} cached)`,
    );
  }

  const finalCount = countCorpusSensePicks(db, word);
  if (finalCount < SAMPLE_PER_WORD) {
    console.log(
      `  warning: ${finalCount}/${SAMPLE_PER_WORD} after ${drawAttempts} draw(s) ` +
        `(draws may not yield markable occurrences)`,
    );
  }

  console.log();
}

console.log(
  `Done — ${totalNewOccurrences} new pick(s) stored` +
    (totalSkippedWords > 0
      ? `, ${totalSkippedWords} word(s) already at target`
      : ""),
);

db.close();
