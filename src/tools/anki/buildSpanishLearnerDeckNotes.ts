import type Database from "better-sqlite3";

import { listDictionarySenseGeneratedExamples } from "../db/dictionarySenseGeneratedExamples.js";
import type { DictionarySenseExample } from "../lexicon/dictionarySenseExamples.js";
import {
  lemmaForCard,
  remarkMarkedSpanish,
  resolveDisplayTarget,
} from "./phraseTarget.js";

export type SpanishLearnerDeckNote = {
  noteId: string;
  estimatedCount: number;
  word: string;
  pos: string;
  definition: string;
  conjugation: string;
  lemma: string;
  examples: string;
};

type Acc = {
  dictionaryDefinitionId: number;
  estimatedCount: number;
  word: string;
  pos: string;
  definition: string;
  conjugation: string;
  lemma: string;
  examples: Map<string, Pick<DictionarySenseExample, "spanish" | "english">>;
};

function dedupeKey(displayTarget: string, dictionaryDefinitionId: number) {
  return `${displayTarget.toLowerCase()}\0${dictionaryDefinitionId}`;
}

function exampleKey(example: Pick<DictionarySenseExample, "spanish" | "english">) {
  return `${example.spanish}\0${example.english}`;
}

function mergeExamples(
  target: Map<string, Pick<DictionarySenseExample, "spanish" | "english">>,
  examples: DictionarySenseExample[],
  displayTarget: string,
) {
  for (const example of examples) {
    const normalized = {
      spanish: remarkMarkedSpanish(example.spanish, displayTarget),
      english: example.english,
    };
    const key = exampleKey(normalized);
    if (!target.has(key)) {
      target.set(key, normalized);
    }
  }
}

export function buildSpanishLearnerDeckNotes(db: Database.Database) {
  const rows = listDictionarySenseGeneratedExamples(db);
  const bySense = new Map<string, Acc>();

  for (const row of rows) {
    const displayTarget = resolveDisplayTarget(
      row.headword,
      row.definition.word,
      row.inflected,
    );
    const key = dedupeKey(displayTarget, row.dictionaryDefinitionId);
    let acc = bySense.get(key);
    if (!acc) {
      acc = {
        dictionaryDefinitionId: row.dictionaryDefinitionId,
        estimatedCount: row.estimatedCount,
        word: displayTarget,
        pos: row.definition.partOfSpeech,
        definition: row.definition.meaning,
        conjugation: row.definition.inflectionNote ?? "",
        lemma: lemmaForCard(
          displayTarget,
          row.definition.word,
          row.definition.partOfSpeech,
        ),
        examples: new Map(),
      };
      bySense.set(key, acc);
    } else {
      acc.estimatedCount = Math.max(acc.estimatedCount, row.estimatedCount);
      if (!acc.conjugation && row.definition.inflectionNote) {
        acc.conjugation = row.definition.inflectionNote;
      }
    }
    mergeExamples(acc.examples, row.examples, displayTarget);
  }

  const notes = [...bySense.values()]
    .filter((acc) => acc.examples.size > 0)
    .sort(
      (a, b) =>
        b.estimatedCount - a.estimatedCount ||
        a.word.localeCompare(b.word, "es") ||
        a.dictionaryDefinitionId - b.dictionaryDefinitionId,
    )
    .map(
      (acc): SpanishLearnerDeckNote => ({
        noteId: `${acc.word}#${acc.dictionaryDefinitionId}`,
        estimatedCount: acc.estimatedCount,
        word: acc.word,
        pos: acc.pos,
        definition: acc.definition,
        conjugation: acc.conjugation,
        lemma: acc.lemma,
        examples: JSON.stringify([...acc.examples.values()]),
      }),
    );

  return {
    notes,
    duplicateRowsMerged: rows.length - bySense.size,
  };
}
