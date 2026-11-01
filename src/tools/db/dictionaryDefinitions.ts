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

export type StoredDictionaryDefinition = DictionaryDefinition & { id: number };

function normalizeHeadword(headword: string) {
  return headword.toLowerCase();
}

function rowToDefinition(row: DefinitionRow): StoredDictionaryDefinition {
  return {
    id: row.id,
    word: row.headword,
    partOfSpeech: row.part_of_speech,
    meaning: row.meaning,
    synonyms: JSON.parse(row.synonyms_json) as string[],
    examples: JSON.parse(row.examples_json) as DictionaryExample[],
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
  ORDER BY d.id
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
  ORDER BY l.headword, d.id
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

export function deleteStoredDictionaryHeadword(
  db: Database.Database,
  headword: string,
) {
  const key = normalizeHeadword(headword);
  const remove = db.transaction(() => {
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
