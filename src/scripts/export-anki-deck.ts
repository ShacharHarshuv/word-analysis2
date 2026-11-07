import { writeFile } from "node:fs/promises";
import path from "node:path";

import AnkiExport from "anki-apkg-export";

import { buildSpanishLearnerDeckNotes } from "../tools/anki/buildSpanishLearnerDeckNotes.js";
import { spanishLearnerDeckModel } from "../tools/anki/spanishLearnerDeckModel.js";
import { openAnalysisDb } from "../tools/db/sqlite.js";

const defaultDeckName = "Spanish corpus senses";
const defaultOutput = path.join("data", "spanish-corpus-senses.apkg");

const deckName =
  process.argv.find((arg) => arg.startsWith("--deck="))?.slice(7) ??
  defaultDeckName;
const outputArg = process.argv.find((arg) => arg.startsWith("--out="))?.slice(6);
const outputPath = path.resolve(outputArg ?? defaultOutput);

const db = openAnalysisDb();
const { notes, duplicateRowsMerged } = buildSpanishLearnerDeckNotes(db);
db.close();

if (notes.length === 0) {
  console.error("No generated learner examples in the database — run build-dictionary-sense-generated-examples first.");
  process.exit(1);
}

const apkg = await AnkiExport.create(deckName, { model: spanishLearnerDeckModel });
try {
  apkg.addNotes(
    notes.map((note) => ({
      noteId: note.noteId,
      fields: {
        Id: note.noteId,
        Word: note.word,
        POS: note.pos,
        Definition: note.definition,
        Conjugation: note.conjugation,
        Lemma: note.lemma,
        Examples: note.examples,
      },
    })),
  );
  await writeFile(outputPath, await apkg.save({ type: "nodebuffer" }));
} finally {
  apkg.close();
}

console.log(
  `Wrote ${notes.length.toLocaleString()} note(s) (${(notes.length * 2).toLocaleString()} cards) → ${outputPath}`,
);
if (duplicateRowsMerged > 0) {
  console.log(
    `Merged ${duplicateRowsMerged.toLocaleString()} duplicate inflected×sense row(s) (same phrase under different lookup headwords).`,
  );
}
