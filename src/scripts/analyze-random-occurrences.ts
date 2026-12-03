import "../loadEnv.js";

import { SingleBar } from "cli-progress";

import {
  buildAnalyzeRandomOccurrenceJobs,
  runAnalyzeRandomOccurrences,
  type AnalyzeRandomOccurrencesOptions,
} from "../tools/corpus/analyzeRandomOccurrences.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";

const options = {
  startIndex: 1,
  endIndex: 500,
  samplesPerMillion: 10,
  minSamplesPerWord: 1,
  maxSamplesPerWord: 10,
} satisfies AnalyzeRandomOccurrencesOptions;

const db = openAnalysisDb();

console.log(
  `Analyze random occurrences — count rank ${options.startIndex}–${options.endIndex}, ` +
    `${options.samplesPerMillion} sample(s)/M (min ${options.minSamplesPerWord}, max ${options.maxSamplesPerWord})`,
);

const totalNeeded = buildAnalyzeRandomOccurrenceJobs(db, options).reduce(
  (sum, job) => sum + job.needed,
  0,
);

if (totalNeeded === 0) {
  console.log(
    `Nothing to do — no picks needed for rank ${options.startIndex}–${options.endIndex}.`,
  );
  db.close();
  process.exit(0);
}

let bar: SingleBar | undefined;

const result = await runAnalyzeRandomOccurrences(db, options, (progress) => {
  if (!bar) {
    bar = new SingleBar({
      format:
        'Analyze |{bar}| {percentage}% | #{rank} "{word}" {wordProgress} | ' +
        "word {wordIndex}/{wordCount} | picks +{runPicks}/{totalNeeded} | {status} | ETA {eta_formatted}",
      hideCursor: true,
    });
    bar.start(progress.totalNeeded, 0, {
      rank: "—",
      word: "…",
      wordProgress: "—",
      wordIndex: "0",
      wordCount: String(progress.wordCount),
      runPicks: "0",
      totalNeeded: String(progress.totalNeeded),
      status: "starting",
    });
  }

  const pct = Math.min(
    100,
    Math.round((100 * progress.picks) / progress.targetSamples),
  );
  bar.update(progress.runPicks, {
    rank: String(progress.rank),
    word: progress.word,
    wordProgress: `${progress.picks}/${progress.targetSamples} (${pct}%)`,
    wordIndex: String(progress.wordIndex),
    wordCount: String(progress.wordCount),
    runPicks: String(progress.runPicks),
    totalNeeded: String(progress.totalNeeded),
    status: progress.status,
  });
});

bar?.stop();

console.log(
  `Done — ${result.totalNewOccurrences} new pick(s) stored` +
    (result.totalSkippedWords > 0
      ? `, ${result.totalSkippedWords} word(s) already at target`
      : ""),
);

for (const line of result.warnings) {
  console.log(`  warning: ${line} (draws may not yield markable occurrences)`);
}

db.close();