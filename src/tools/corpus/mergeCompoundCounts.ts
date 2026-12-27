import type Database from "better-sqlite3";

import type { KaikkiEntry } from "../lexicon/dictionaryDefinitions.js";
import { readDictionaryEntries } from "../lexicon/readDictionaryEntries.js";
import { byteLines } from "./byteLines.js";
import { writeCompoundParts } from "./compoundParts.js";
import { getCorpusTextPaths } from "./index.js";
import { segmentWords } from "./segmentWords.js";

const minCompoundLength = 8;
const minPartLength = 3;
const minPartCount = 50;
/** A word this common on the English side, relative to its own count, is a name or loanword. */
const maxEnglishRatio = 0.1;
const contentPos = new Set(["noun", "verb", "adj", "adv", "num", "prep"]);
const linkingElements = ["", "es", "s", "en", "n", "er", "e"];
const inflectionEndings = ["e", "en", "er", "es", "em", "n", "s"];

type Lexicon = Awaited<ReturnType<typeof readLexicon>>;

/** Moves counts of compounds missing from the dictionary onto their two parts. */
export async function mergeCompoundCounts(db: Database.Database) {
  const lexicon = await readLexicon();
  const counts = new Map(
    db.prepare("SELECT word, count FROM word_counts").raw().all() as [
      string,
      number,
    ][],
  );
  const englishCounts = await countEnglishWords();

  const compounds = [...counts].flatMap(([word, count]) => {
    if (
      word.length < minCompoundLength ||
      word.includes(" ") ||
      isKnownOrInflected(word, lexicon) ||
      (englishCounts.get(word) ?? 0) > count * maxEnglishRatio
    ) {
      return [];
    }
    const parts = splitCompound(word, lexicon, counts);
    return parts ? [{ word, count, parts }] : [];
  });

  const add = db.prepare(
    "UPDATE word_counts SET count = count + ? WHERE word = ?",
  );
  const remove = db.prepare("DELETE FROM word_counts WHERE word = ?");
  db.transaction(() => {
    for (const { word, count, parts } of compounds) {
      for (const part of parts) {
        add.run(count, part);
      }
      remove.run(word);
    }
  })();
  writeCompoundParts(compounds.map(({ word, parts }) => [word, parts]));

  return compounds;
}

async function readLexicon() {
  const known = new Set<string>();
  const content = new Set<string>();
  const nouns = new Set<string>();
  const verbLemmas = new Set<string>();
  for await (const { word, pos, senses } of readDictionaryEntries()) {
    const key = word.toLowerCase();
    known.add(key);
    if (contentPos.has(pos) && !senses.every(isGenitiveSingular)) {
      content.add(key);
    }
    if (pos === "noun") {
      nouns.add(key);
    }
    if (pos === "verb" && senses.some((sense) => !sense.form_of)) {
      verbLemmas.add(key);
    }
  }
  return { known, content, nouns, verbLemmas };
}

/** "Geschäfts" in "Geschäftsführer" is Geschäft plus a linking -s, not its genitive. */
function isGenitiveSingular({ tags }: KaikkiEntry["senses"][number]) {
  return tags?.includes("genitive") && tags.includes("singular");
}

/** Inflected forms of listed words, such as "Handgelenken", often have no entry of their own. */
function isKnownOrInflected(word: string, { known }: Lexicon) {
  return (
    known.has(word) ||
    inflectionEndings.some(
      (ending) =>
        word.endsWith(ending) && known.has(word.slice(0, -ending.length)),
    )
  );
}

async function countEnglishWords() {
  const counts = new Map<string, number>();
  const { englishPath } = await getCorpusTextPaths();
  for await (const { line } of byteLines(englishPath)) {
    for (const word of segmentWords(line)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return counts;
}

/** Best modifier + head by the geometric mean of their corpus counts. */
function splitCompound(
  word: string,
  { content, nouns, verbLemmas }: Lexicon,
  counts: Map<string, number>,
) {
  let best: [string, string] | undefined;
  let bestScore = 0;
  for (let i = minPartLength; i <= word.length - minPartLength; i += 1) {
    const head = word.slice(i);
    const headCount = counts.get(head) ?? 0;
    if (
      headCount < minPartCount ||
      !nouns.has(head) ||
      verbLemmas.has(head)
    ) {
      continue;
    }
    const modifier = modifierCandidates(word.slice(0, i), nouns).find(
      (candidate) =>
        candidate.length >= minPartLength &&
        content.has(candidate) &&
        (counts.get(candidate) ?? 0) >= minPartCount,
    );
    if (modifier && counts.get(modifier)! * headCount > bestScore) {
      best = [modifier, head];
      bestScore = counts.get(modifier)! * headCount;
    }
  }
  return best;
}

function modifierCandidates(modifier: string, nouns: Set<string>) {
  return [
    ...linkingElements
      .filter((link) => modifier.endsWith(link))
      .map((link) => modifier.slice(0, modifier.length - link.length))
      // "Hilfs" is Hilfe, not the imperative "hilf".
      .map((stem) =>
        modifier === `${stem}s` && !nouns.has(stem) ? `${stem}e` : stem,
      ),
    `${modifier}e`,
    `${modifier}en`,
  ];
}
