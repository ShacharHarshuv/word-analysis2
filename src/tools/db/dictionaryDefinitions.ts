import type Database from "better-sqlite3";

import type {
  DictionaryDefinition,
  DictionaryExample,
} from "../lexicon/dictionaryDefinitions.js";

type DefinitionRow = {
  id: number;
  headword: string;
  part_of_speech: string;
  meaning: string;
  synonyms_json: string;
  examples_json: string;
};

type CacheJoinRow = DefinitionRow & {
  definition_count: number;
};

export type StoredDictionaryDefinition = DictionaryDefinition & {
  id: number;
  inflectionNote?: string;
};

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

function rowToDefinition(
  row: DefinitionRow,
  inflectionNote?: string | null,
): StoredDictionaryDefinition {
  return {
    id: row.id,
    word: row.headword,
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning,
    synonyms: JSON.parse(row.synonyms_json) as string[],
    examples: JSON.parse(row.examples_json) as DictionaryExample[],
    ...(inflectionNote ? { inflectionNote } : {}),
  };
}

const readCachedStmt = `
  SELECT
    l.definition_count,
    d.id,
    d.headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM dictionary_headword_lookup l
  LEFT JOIN dictionary_definitions d ON d.headword = l.headword
  WHERE l.headword = ?
  ORDER BY d.sense_index ASC, d.id ASC
`;

const readCachedBatchStmt = `
  SELECT
    l.headword AS lookup_headword,
    l.definition_count,
    d.id,
    d.headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json
  FROM dictionary_headword_lookup l
  LEFT JOIN dictionary_definitions d ON d.headword = l.headword
  WHERE l.headword IN (SELECT value FROM json_each(?))
  ORDER BY l.headword, d.sense_index ASC, d.id ASC
`;

const readSurfaceChoicesBatchStmt = `
  SELECT
    c.surface_headword,
    d.id,
    d.headword,
    d.part_of_speech,
    d.meaning,
    d.synonyms_json,
    d.examples_json,
    c.inflection_note
  FROM dictionary_surface_choices c
  INNER JOIN dictionary_definitions d ON d.id = c.dictionary_definition_id
  WHERE c.surface_headword IN (SELECT value FROM json_each(?))
  ORDER BY c.surface_headword, c.sort_order, d.sense_index ASC, d.id ASC
`;

const findDefinitionIdStmt = `
  SELECT id FROM dictionary_definitions
  WHERE headword = ? AND part_of_speech = ? AND meaning = ?
`;

export function readCachedDictionaryDefinitions(
  db: Database.Database,
  headword: string,
): StoredDictionaryDefinition[] | undefined {
  const key = normalizeHeadword(headword);
  const rows = db.prepare(readCachedStmt).all(key) as CacheJoinRow[];
  if (rows.length === 0) {
    return undefined;
  }
  if (rows[0]!.definition_count === 0) {
    return [];
  }
  const definitions: StoredDictionaryDefinition[] = [];
  for (const row of rows) {
    if (row.id == null) {
      continue;
    }
    definitions.push(rowToDefinition(row));
  }
  return definitions;
}

export function readCachedDictionaryDefinitionsBatch(
  db: Database.Database,
  headwords: readonly string[],
): Map<string, StoredDictionaryDefinition[] | undefined> {
  const keys = [...new Set(headwords.map(normalizeHeadword))];
  const out = new Map<string, StoredDictionaryDefinition[] | undefined>();
  for (const key of keys) {
    out.set(key, undefined);
  }
  if (keys.length === 0) {
    return out;
  }

  type BatchRow = CacheJoinRow & { lookup_headword: string };
  const rows = db
    .prepare(readCachedBatchStmt)
    .all(JSON.stringify(keys)) as BatchRow[];

  const rowsByHeadword = new Map<string, BatchRow[]>();
  for (const row of rows) {
    const bucket = rowsByHeadword.get(row.lookup_headword);
    if (bucket) {
      bucket.push(row);
    } else {
      rowsByHeadword.set(row.lookup_headword, [row]);
    }
  }

  for (const key of keys) {
    const group = rowsByHeadword.get(key);
    if (!group) {
      continue;
    }
    if (group[0]!.definition_count === 0) {
      out.set(key, []);
      continue;
    }
    const definitions: StoredDictionaryDefinition[] = [];
    for (const row of group) {
      if (row.id != null) {
        definitions.push(rowToDefinition(row));
      }
    }
    out.set(key, definitions);
  }

  return out;
}

export function readLookupDefinitionsBatch(
  db: Database.Database,
  headwords: readonly string[],
): Map<string, StoredDictionaryDefinition[] | undefined> {
  const keys = [...new Set(headwords.map(normalizeHeadword))];
  const out = new Map<string, StoredDictionaryDefinition[] | undefined>();
  for (const key of keys) {
    out.set(key, undefined);
  }
  if (keys.length === 0) {
    return out;
  }

  const legacy = readCachedDictionaryDefinitionsBatch(db, keys);

  type SurfaceBatchRow = DefinitionRow & {
    surface_headword: string;
    inflection_note: string | null;
  };
  const surfaceRows = db
    .prepare(readSurfaceChoicesBatchStmt)
    .all(JSON.stringify(keys)) as SurfaceBatchRow[];

  const bySurface = new Map<string, StoredDictionaryDefinition[]>();
  for (const row of surfaceRows) {
    const bucket = bySurface.get(row.surface_headword);
    const def = rowToDefinition(row, row.inflection_note);
    if (bucket) {
      bucket.push(def);
    } else {
      bySurface.set(row.surface_headword, [def]);
    }
  }

  for (const key of keys) {
    const fromSurface = bySurface.get(key);
    if (fromSurface?.length) {
      out.set(key, fromSurface);
      continue;
    }
    out.set(key, legacy.get(key));
  }

  return out;
}

export type SurfaceDictionaryChoice = {
  definition: DictionaryDefinition;
  inflectionNote?: string;
};

export function storeSurfaceDictionaryLookup(
  db: Database.Database,
  surfaceHeadword: string,
  choices: readonly SurfaceDictionaryChoice[],
) {
  const key = normalizeHeadword(surfaceHeadword);
  const fetchedAt = new Date().toISOString();

  const findId = db.prepare(findDefinitionIdStmt);
  const insertDefinition = db.prepare(`
    INSERT INTO dictionary_definitions (
      headword, part_of_speech, meaning, synonyms_json, examples_json
    ) VALUES (?, ?, ?, ?, ?)
  `);
  const upsertLookup = db.prepare(`
    INSERT INTO dictionary_headword_lookup (headword, definition_count, fetched_at)
    VALUES (?, ?, ?)
    ON CONFLICT(headword) DO UPDATE SET
      definition_count = excluded.definition_count,
      fetched_at = excluded.fetched_at
  `);
  const insertChoice = db.prepare(`
    INSERT INTO dictionary_surface_choices (
      surface_headword, dictionary_definition_id, sort_order, inflection_note
    ) VALUES (?, ?, ?, ?)
  `);

  const store = db.transaction(() => {
    db.prepare(
      "DELETE FROM dictionary_surface_choices WHERE surface_headword = ?",
    ).run(key);

    const stored: StoredDictionaryDefinition[] = [];
    for (const [sortOrder, choice] of choices.entries()) {
      const def = choice.definition;
      const defHeadword = normalizeHeadword(def.word);
      const existing = findId.get(
        defHeadword,
        def.partOfSpeech,
        def.meaning,
      ) as { id: number } | undefined;
      const definitionId =
        existing?.id ??
        Number(
          insertDefinition.run(
            defHeadword,
            def.partOfSpeech,
            def.meaning,
            JSON.stringify(def.synonyms),
            JSON.stringify(def.examples),
          ).lastInsertRowid,
        );

      insertChoice.run(
        key,
        definitionId,
        sortOrder,
        choice.inflectionNote ?? null,
      );

      stored.push({
        id: definitionId,
        word: defHeadword,
        partOfSpeech: def.partOfSpeech,
        meaning: def.meaning,
        synonyms: def.synonyms,
        examples: def.examples,
        ...(choice.inflectionNote
          ? { inflectionNote: choice.inflectionNote }
          : {}),
      });
    }

    upsertLookup.run(key, stored.length, fetchedAt);
    return stored;
  });

  return store();
}

export function storeSurfaceDictionaryLookupBatch(
  db: Database.Database,
  entries: ReadonlyMap<string, readonly SurfaceDictionaryChoice[]>,
) {
  const out = new Map<string, StoredDictionaryDefinition[]>();
  for (const [headword, choices] of entries) {
    out.set(headword, storeSurfaceDictionaryLookup(db, headword, choices));
  }
  return out;
}

export function clearSurfaceDictionaryLookup(
  db: Database.Database,
  surfaceHeadword: string,
) {
  const key = normalizeHeadword(surfaceHeadword);
  db.transaction(() => {
    db.prepare(
      "DELETE FROM dictionary_surface_choices WHERE surface_headword = ?",
    ).run(key);
    db.prepare(
      "DELETE FROM dictionary_headword_lookup WHERE headword = ?",
    ).run(key);
  })();
}

export function deleteStoredDictionaryHeadword(
  db: Database.Database,
  headword: string,
) {
  const key = normalizeHeadword(headword);
  const remove = db.transaction(() => {
    db.prepare(
      "DELETE FROM dictionary_surface_choices WHERE surface_headword = ?",
    ).run(key);
    db.prepare("DELETE FROM dictionary_definitions WHERE headword = ?").run(
      key,
    );
    db.prepare(
      "DELETE FROM dictionary_headword_lookup WHERE headword = ?",
    ).run(key);
  });
  remove();
}

export function storeDictionaryDefinitions(
  db: Database.Database,
  headword: string,
  definitions: DictionaryDefinition[],
) {
  const key = normalizeHeadword(headword);
  const fetchedAt = new Date().toISOString();

  const insertLookup = db.prepare(`
    INSERT INTO dictionary_headword_lookup (headword, definition_count, fetched_at)
    VALUES (?, ?, ?)
  `);
  const insertDefinition = db.prepare(`
    INSERT INTO dictionary_definitions (
      headword, part_of_speech, meaning, synonyms_json, examples_json
    ) VALUES (?, ?, ?, ?, ?)
  `);

  const store = db.transaction((defs: DictionaryDefinition[]) => {
    insertLookup.run(key, defs.length, fetchedAt);
    const stored: StoredDictionaryDefinition[] = [];
    for (const def of defs) {
      const result = insertDefinition.run(
        key,
        def.partOfSpeech,
        def.meaning,
        JSON.stringify(def.synonyms),
        JSON.stringify(def.examples),
      );
      stored.push({
        id: Number(result.lastInsertRowid),
        word: key,
        partOfSpeech: def.partOfSpeech,
        meaning: def.meaning,
        synonyms: def.synonyms,
        examples: def.examples,
      });
    }
    return stored;
  });

  return store(definitions);
}

export function storeDictionaryDefinitionsBatch(
  db: Database.Database,
  entries: ReadonlyMap<string, DictionaryDefinition[]>,
) {
  const fetchedAt = new Date().toISOString();
  const insertLookup = db.prepare(`
    INSERT INTO dictionary_headword_lookup (headword, definition_count, fetched_at)
    VALUES (?, ?, ?)
  `);
  const insertDefinition = db.prepare(`
    INSERT INTO dictionary_definitions (
      headword, part_of_speech, meaning, synonyms_json, examples_json
    ) VALUES (?, ?, ?, ?, ?)
  `);

  const store = db.transaction(() => {
    const out = new Map<string, StoredDictionaryDefinition[]>();
    for (const [headword, defs] of entries) {
      const key = normalizeHeadword(headword);
      insertLookup.run(key, defs.length, fetchedAt);
      const stored: StoredDictionaryDefinition[] = [];
      for (const def of defs) {
        const result = insertDefinition.run(
          key,
          def.partOfSpeech,
          def.meaning,
          JSON.stringify(def.synonyms),
          JSON.stringify(def.examples),
        );
        stored.push({
          id: Number(result.lastInsertRowid),
          word: key,
          partOfSpeech: def.partOfSpeech,
          meaning: def.meaning,
          synonyms: def.synonyms,
          examples: def.examples,
        });
      }
      out.set(key, stored);
    }
    return out;
  });

  return store();
}
