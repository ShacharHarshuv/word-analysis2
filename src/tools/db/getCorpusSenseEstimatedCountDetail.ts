import type Database from "better-sqlite3";

import { readLookupDefinitionsBatch } from "./dictionaryDefinitions.js";
import type { DictionaryExample } from "../lexicon/dictionaryDefinitions.js";
import { readDictionarySenseGeneratedExamples } from "./dictionarySenseGeneratedExamples.js";
import type { DictionarySenseExample } from "../lexicon/dictionarySenseExamples.js";

export type DictionaryDefinitionDisplay = {
  word: string;
  partOfSpeech: string;
  meaning: string;
  synonyms: string[];
  examples: DictionaryExample[];
  inflectionNote?: string;
};

export type CorpusSenseAnalyzedOccurrence = {
  spanishMarked: string;
  english: string;
  corpusLineIndex: number;
  pickedAt: string;
};

export type DictionarySenseSummary = {
  dictionaryDefinitionId: number;
  definition: DictionaryDefinitionDisplay;
  estimatedCount: number | null;
  sampleCount: number | null;
};

export type StoredLearnerExamples = {
  inflected: string;
  generatedAt: string;
  examples: DictionarySenseExample[];
};

export type CorpusSenseEstimatedCountDetail = {
  headword: string;
  dictionaryDefinitionId: number | null;
  estimatedCount: number;
  sampleCount: number;
  definition: DictionaryDefinitionDisplay | null;
  learnerExamples: StoredLearnerExamples | null;
  occurrences: CorpusSenseAnalyzedOccurrence[];
  dictionarySenses: DictionarySenseSummary[];
  nullSenseEstimatedCount: number | null;
  nullSenseSampleCount: number | null;
};

type CountRow = {
  estimated_count: number;
  dictionary_headword: string | null;
  part_of_speech: string | null;
  meaning: string | null;
  synonyms_json: string | null;
  examples_json: string | null;
};

type OccurrenceRow = {
  spanish_marked: string;
  english: string;
  corpus_line_index: number;
  picked_at: string;
};

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

function rowToDefinition(
  row: CountRow,
  dictionaryDefinitionId: number | null,
  inflectionNote?: string,
) {
  if (dictionaryDefinitionId == null || row.part_of_speech == null) {
    return null;
  }
  return {
    word: row.dictionary_headword ?? "",
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning ?? "",
    synonyms: row.synonyms_json
      ? (JSON.parse(row.synonyms_json) as string[])
      : [],
    examples: row.examples_json
      ? (JSON.parse(row.examples_json) as DictionaryExample[])
      : [],
    ...(inflectionNote ? { inflectionNote } : {}),
  };
}

const inflectionNoteByDefinitionSql = `
  SELECT dictionary_definition_id, inflection_note
  FROM dictionary_surface_choices
  WHERE surface_headword = ?
`;

const countBySenseSql = `
  SELECT
    c.estimated_count,
    d.headword AS dictionary_headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM corpus_sense_estimated_counts c
  LEFT JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  WHERE c.headword = ? AND c.dictionary_definition_id = ?
`;

const countByNullSenseSql = `
  SELECT
    c.estimated_count,
    d.headword AS dictionary_headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM corpus_sense_estimated_counts c
  LEFT JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  WHERE c.headword = ? AND c.dictionary_definition_id IS NULL
`;

const occurrencesBySenseSql = `
  SELECT spanish_marked, english, corpus_line_index, picked_at
  FROM corpus_sense_picks
  WHERE headword = ? AND dictionary_definition_id = ?
  ORDER BY corpus_line_index ASC, id ASC
`;

const occurrencesByNullSenseSql = `
  SELECT spanish_marked, english, corpus_line_index, picked_at
  FROM corpus_sense_picks
  WHERE headword = ? AND dictionary_definition_id IS NULL
  ORDER BY corpus_line_index ASC, id ASC
`;

const estimatedCountsByHeadwordSql = `
  SELECT dictionary_definition_id, estimated_count
  FROM corpus_sense_estimated_counts
  WHERE headword = ?
`;

const sampleCountsByHeadwordSql = `
  SELECT dictionary_definition_id, COUNT(*) AS sample_count
  FROM corpus_sense_picks
  WHERE headword = ?
  GROUP BY dictionary_definition_id
`;

type EstimatedCountRow = {
  dictionary_definition_id: number | null;
  estimated_count: number;
};

type SampleCountRow = {
  dictionary_definition_id: number | null;
  sample_count: number;
};

function countsByDefinitionId<T extends { dictionary_definition_id: number | null }, V>(
  rows: T[],
  value: (row: T) => V,
) {
  const byId = new Map<number | null, V>();
  for (const row of rows) {
    byId.set(row.dictionary_definition_id, value(row));
  }
  return byId;
}

function inflectionNotesByDefinitionId(
  db: Database.Database,
  surfaceHeadword: string,
) {
  type NoteRow = { dictionary_definition_id: number; inflection_note: string | null };
  const rows = db
    .prepare(inflectionNoteByDefinitionSql)
    .all(surfaceHeadword) as NoteRow[];
  const byId = new Map<number, string>();
  for (const row of rows) {
    if (row.inflection_note) {
      byId.set(row.dictionary_definition_id, row.inflection_note);
    }
  }
  return byId;
}

function lookupDefinitionDisplay(
  stored: {
    id: number;
    word: string;
    partOfSpeech: string;
    meaning: string;
    synonyms: string[];
    examples: DictionaryExample[];
    inflectionNote?: string;
  },
): DictionaryDefinitionDisplay {
  return {
    word: stored.word,
    partOfSpeech: stored.partOfSpeech,
    meaning: stored.meaning,
    synonyms: stored.synonyms,
    examples: stored.examples,
    ...(stored.inflectionNote ? { inflectionNote: stored.inflectionNote } : {}),
  };
}

export function getCorpusSenseEstimatedCountDetail(
  db: Database.Database,
  headword: string,
  dictionaryDefinitionId: number | null,
) {
  const normalized = normalizeHeadword(headword);

  const countRow =
    dictionaryDefinitionId == null
      ? (db.prepare(countByNullSenseSql).get(normalized) as CountRow | undefined)
      : (db
          .prepare(countBySenseSql)
          .get(normalized, dictionaryDefinitionId) as CountRow | undefined);

  const occurrenceRows =
    dictionaryDefinitionId == null
      ? (db
          .prepare(occurrencesByNullSenseSql)
          .all(normalized) as OccurrenceRow[])
      : (db
          .prepare(occurrencesBySenseSql)
          .all(normalized, dictionaryDefinitionId) as OccurrenceRow[]);

  const lookupDefinitions =
    readLookupDefinitionsBatch(db, [normalized]).get(normalized) ?? [];
  const inflectionNotes = inflectionNotesByDefinitionId(db, normalized);

  if (!countRow) {
    if (dictionaryDefinitionId != null) {
      const stored = lookupDefinitions.find(
        (row) => row.id === dictionaryDefinitionId,
      );
      if (!stored) {
        return undefined;
      }
    } else if (
      lookupDefinitions.length === 0 &&
      occurrenceRows.length === 0 &&
      !db.prepare("SELECT 1 FROM word_counts WHERE word = ?").get(normalized)
    ) {
      return undefined;
    }
  }

  const estimatedCountRows = db
    .prepare(estimatedCountsByHeadwordSql)
    .all(normalized) as EstimatedCountRow[];
  const estimatedByDefinitionId = countsByDefinitionId(
    estimatedCountRows,
    (row) => row.estimated_count,
  );

  const sampleCountRows = db
    .prepare(sampleCountsByHeadwordSql)
    .all(normalized) as SampleCountRow[];
  const samplesByDefinitionId = countsByDefinitionId(
    sampleCountRows,
    (row) => row.sample_count,
  );

  const dictionarySenses = lookupDefinitions.map((stored) => ({
    dictionaryDefinitionId: stored.id,
    definition: lookupDefinitionDisplay(stored),
    estimatedCount: estimatedByDefinitionId.get(stored.id) ?? null,
    sampleCount: samplesByDefinitionId.get(stored.id) ?? null,
  }));

  const definitionFromLookup =
    dictionaryDefinitionId == null
      ? null
      : lookupDefinitions.find((row) => row.id === dictionaryDefinitionId);

  const inflectionNote =
    dictionaryDefinitionId == null
      ? undefined
      : (definitionFromLookup?.inflectionNote ??
        inflectionNotes.get(dictionaryDefinitionId));

  const storedLearnerExamples =
    dictionaryDefinitionId == null
      ? null
      : readDictionarySenseGeneratedExamples(
          db,
          normalized,
          dictionaryDefinitionId,
        );

  return {
    headword: normalized,
    dictionaryDefinitionId,
    estimatedCount: countRow?.estimated_count ?? 0,
    sampleCount: occurrenceRows.length,
    definition: countRow
      ? rowToDefinition(countRow, dictionaryDefinitionId, inflectionNote)
      : definitionFromLookup
        ? lookupDefinitionDisplay(definitionFromLookup)
        : null,
    learnerExamples: storedLearnerExamples
      ? {
          inflected: storedLearnerExamples.inflected,
          generatedAt: storedLearnerExamples.generatedAt,
          examples: storedLearnerExamples.examples,
        }
      : null,
    occurrences: occurrenceRows.map((row) => ({
      spanishMarked: row.spanish_marked,
      english: row.english,
      corpusLineIndex: row.corpus_line_index,
      pickedAt: row.picked_at,
    })),
    dictionarySenses,
    nullSenseEstimatedCount: estimatedByDefinitionId.get(null) ?? null,
    nullSenseSampleCount: samplesByDefinitionId.get(null) ?? null,
  } satisfies CorpusSenseEstimatedCountDetail;
}
