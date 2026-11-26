import "../loadEnv.js";

import { SingleBar } from "cli-progress";

import { drawRandomWordOccurrence } from "../tools/corpus/randomWordOccurrence.js";
import { countCorpusSensePicks } from "../tools/db/corpusSensePicks.js";
import { isWordOccurrenceIndexed } from "../tools/db/corpusOccurrenceIndex.js";
import { rebuildCorpusSenseEstimatedCounts } from "../tools/db/corpusSenseEstimatedCounts.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";
import { getTopWordCountRows } from "../tools/db/wordCounts.js";
import { processCorpusSensePicks } from "../tools/lexicon/processCorpusSensePicks.js";
import { sampleTargetForWordCount } from "../tools/lexicon/sampleTargetForWordCount.js";
import { syncLearnerLexiconFromFile } from "../tools/lexicon/syncLearnerLexicon.js";

/** Inclusive rank in `word_counts ORDER BY count DESC` (1 = most frequent). */
const START_INDEX = 1;
const END_INDEX = 500;

const MAX_DRAW_ATTEMPTS_PER_SAMPLE = 50;

if (START_INDEX < 1 || END_INDEX < START_INDEX) {
  throw new Error(
    "START_INDEX must be ≥ 1 and END_INDEX must be ≥ START_INDEX"
  );
}

const db = openAnalysisDb();
await syncLearnerLexiconFromFile(db, undefined, { clearPicksForHeadwords: [] });

const rankedWords = getTopWordCountRows(db, END_INDEX).slice(START_INDEX - 1);

console.log(
  `Analyze random occurrences — count rank ${START_INDEX}–${END_INDEX}, ` +
    "samples = round(count/100K), clamped 10–200 (null sense when no lexicon entry)",
);

type WordJob = {
  rank: number;
  word: string;
  wordId: number;
  corpusCount: number;
  sampleTarget: number;
  indexed: boolean;
  initialPicks: number;
  needed: number;
};

const jobs: WordJob[] = rankedWords.map((row, i) => {
  const rank = START_INDEX + i;
  const sampleTarget = sampleTargetForWordCount(row.count);
  const indexed = isWordOccurrenceIndexed(db, row.word_id);
  const initialPicks = indexed ? countCorpusSensePicks(db, row.word) : 0;
  const needed = indexed ? Math.max(0, sampleTarget - initialPicks) : 0;
  return {
    rank,
    word: row.word,
    wordId: row.word_id,
    corpusCount: row.count,
    sampleTarget,
    indexed,
    initialPicks,
    needed,
  };
});

const totalNeeded = jobs.reduce((sum, job) => sum + job.needed, 0);
let totalNewOccurrences = 0;
let totalSkippedWords = jobs.filter(
  (job) => job.indexed && job.needed === 0
).length;
const warnings: string[] = [];

function wordProgressLabel(picks: number, sampleTarget: number) {
  const pct = Math.min(100, Math.round((100 * picks) / sampleTarget));
  return `${picks}/${sampleTarget} (${pct}%)`;
}

function refreshBar(
  bar: SingleBar,
  runPicks: number,
  job: WordJob,
  wordIndex: number,
  picks: number,
  status: string
) {
  bar.update(runPicks, {
    rank: String(job.rank),
    word: job.word,
    wordProgress: wordProgressLabel(picks, job.sampleTarget),
    wordIndex: String(wordIndex),
    wordCount: String(jobs.length),
    runPicks: String(runPicks),
    totalNeeded: String(totalNeeded),
    status,
  });
}

if (totalNeeded === 0) {
  console.log(
    `Nothing to do — no picks needed for rank ${START_INDEX}–${END_INDEX}.`
  );
  db.close();
  process.exit(0);
}

const bar = new SingleBar({
  format:
    'Analyze |{bar}| {percentage}% | #{rank} "{word}" {wordProgress} | ' +
    "word {wordIndex}/{wordCount} | picks +{runPicks}/{totalNeeded} | {status} | ETA {eta_formatted}",
  hideCursor: true,
});

bar.start(totalNeeded, 0, {
  rank: "—",
  word: "…",
  wordProgress: "—",
  wordIndex: "0",
  wordCount: String(jobs.length),
  runPicks: "0",
  totalNeeded: String(totalNeeded),
  status: "starting",
});

let runPicks = 0;

for (let i = 0; i < jobs.length; i += 1) {
  const job = jobs[i]!;
  const wordIndex = i + 1;

  if (!job.indexed) {
    refreshBar(bar, runPicks, job, wordIndex, 0, "skip — not indexed");
    continue;
  }

  if (job.needed === 0) {
    refreshBar(
      bar,
      runPicks,
      job,
      wordIndex,
      job.initialPicks,
      "skip — at target"
    );
    continue;
  }

  let drawAttempts = 0;
  const maxAttempts = job.needed * MAX_DRAW_ATTEMPTS_PER_SAMPLE;
  let picks = job.initialPicks;

  refreshBar(bar, runPicks, job, wordIndex, picks, "drawing");

  while (picks < job.sampleTarget && drawAttempts < maxAttempts) {
    drawAttempts += 1;
    const before = picks;
    const hit = await drawRandomWordOccurrence(db, job.word);

    await processCorpusSensePicks({
      headword: job.word,
      english: hit.english,
      spanish: hit.spanish,
      corpus: hit.corpus,
      occInLine: hit.occInLine,
    });

    picks = countCorpusSensePicks(db, job.word);
    const newPicks = picks - before;
    if (newPicks > 0) {
      runPicks += newPicks;
      totalNewOccurrences += newPicks;
    }

    refreshBar(bar, runPicks, job, wordIndex, picks, "drawing");
  }

  if (picks < job.sampleTarget) {
    warnings.push(
      `#${job.rank} "${job.word}": ${picks}/${job.sampleTarget} after ${drawAttempts} draw(s)`
    );
  }
}

bar.stop();

rebuildCorpusSenseEstimatedCounts(db);

console.log(
  `Done — ${totalNewOccurrences} new pick(s) stored` +
    (totalSkippedWords > 0
      ? `, ${totalSkippedWords} word(s) already at target`
      : "")
);

for (const line of warnings) {
  console.log(`  warning: ${line} (draws may not yield markable occurrences)`);
}

db.close();