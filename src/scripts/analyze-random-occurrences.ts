import "../loadEnv.js";

import { SingleBar } from "cli-progress";

import { drawRandomWordOccurrence } from "../tools/corpus/randomWordOccurrence.js";
import { countCorpusSensePicks } from "../tools/db/corpusSensePicks.js";
import { isWordOccurrenceIndexed } from "../tools/db/corpusOccurrenceIndex.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";
import { getTopWordCountRows } from "../tools/db/wordCounts.js";
import { processCorpusSensePicks } from "../tools/lexicon/processCorpusSensePicks.js";
import {
  learnerLexiconCorpusHeadwords,
  type LearnerLexicon,
} from "../tools/lexicon/parseLearnerLexiconYaml.js";
import { syncLearnerLexiconFromFile } from "../tools/lexicon/syncLearnerLexicon.js";

/** Inclusive rank in `word_counts ORDER BY count DESC` (1 = most frequent). */
const START_INDEX = 1;
const END_INDEX = 500;

/** Target stored sense picks (one per marked occurrence) per headword. */
const SAMPLE_PER_WORD = 10;

const MAX_DRAW_ATTEMPTS_PER_SAMPLE = 50;

if (START_INDEX < 1 || END_INDEX < START_INDEX) {
  throw new Error(
    "START_INDEX must be ≥ 1 and END_INDEX must be ≥ START_INDEX"
  );
}

const db = openAnalysisDb();
const learnerLexicon: LearnerLexicon = await syncLearnerLexiconFromFile(db);
const lexiconCorpusHeadwords = learnerLexiconCorpusHeadwords(learnerLexicon);

const rankedWords = getTopWordCountRows(db, END_INDEX).slice(START_INDEX - 1);

const clearNonLexiconPicks = db.prepare(
  "DELETE FROM corpus_sense_picks WHERE headword = ?",
);
for (const row of rankedWords) {
  if (!lexiconCorpusHeadwords.has(row.word)) {
    clearNonLexiconPicks.run(row.word);
  }
}

console.log(
  `Analyze random occurrences — count rank ${START_INDEX}–${END_INDEX}, ` +
    `${SAMPLE_PER_WORD} occurrence sample(s) per word`
);

type WordJob = {
  rank: number;
  word: string;
  wordId: number;
  corpusCount: number;
  indexed: boolean;
  initialPicks: number;
  needed: number;
};

const jobs: WordJob[] = rankedWords.map((row, i) => {
  const rank = START_INDEX + i;
  const inLexicon = lexiconCorpusHeadwords.has(row.word);
  const indexed = inLexicon && isWordOccurrenceIndexed(db, row.word_id);
  const initialPicks =
    inLexicon && indexed ? countCorpusSensePicks(db, row.word) : 0;
  const needed =
    inLexicon && indexed ? Math.max(0, SAMPLE_PER_WORD - initialPicks) : 0;
  return {
    rank,
    word: row.word,
    wordId: row.word_id,
    corpusCount: row.count,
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

function wordProgressLabel(picks: number) {
  const pct = Math.min(100, Math.round((100 * picks) / SAMPLE_PER_WORD));
  return `${picks}/${SAMPLE_PER_WORD} (${pct}%)`;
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
    wordProgress: wordProgressLabel(picks),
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

  if (!lexiconCorpusHeadwords.has(job.word)) {
    refreshBar(bar, runPicks, job, wordIndex, 0, "skip — not in lexicon");
    continue;
  }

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

  while (picks < SAMPLE_PER_WORD && drawAttempts < maxAttempts) {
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

  if (picks < SAMPLE_PER_WORD) {
    warnings.push(
      `#${job.rank} "${job.word}": ${picks}/${SAMPLE_PER_WORD} after ${drawAttempts} draw(s)`
    );
  }
}

bar.stop();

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
