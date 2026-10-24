# Agent guide

Local TypeScript scripts for analysis tools (no server). Run via `npm run <script>` or `tsx` on entry files.

## Layout

| Path | Purpose |
|------|---------|
| `src/scripts/` | **Runnable entry points** — thin CLIs that call tools. Add each script to `package.json` `scripts`. |
| `src/tools/` | **Libraries** — functions other code imports. Group by domain (`corpus/`, …). |
| `src/tools/<domain>/*.sandbox.ts` | **Manual smoke checks** — not automated tests. Log output for human review. Name mirrors the tool (e.g. `randomSentencePair.sandbox.ts`). Add each to `package.json` with a `sandbox:` prefix. |
| `corpus/` | Data only (Moses `.en` / `.es`, zip, generated `.index/`). Do not commit large files or `corpus/.index/`. |

Keep helpers **in the same file as the tool** when small, or in the same `src/tools/<domain>/` folder (e.g. `byteLines.ts` for corpus indexing).

## Corpus

- Parallel Moses files: `OpenSubtitles.en-es.en` + `OpenSubtitles.en-es.es` (or `*.en-es.en.gz` / `.es.gz`).
- First use builds `corpus/.index/` (byte-offset index). Full corpus is ~105M lines; one-time pass ~12–15 minutes.
- `npm run index-corpus` — build/load index and print one random pair.
- Optional: `CORPUS_MAX_LINES` caps how many lines are indexed (for experiments).

## TypeScript

- ESM (`"type": "module"`), `NodeNext` resolution.
- Import tool modules with `.js` extensions in TypeScript source paths.
- Prefer inferred types; strict mode on.

## When adding something new

1. Implement logic under `src/tools/<domain>/`.
2. Add a `src/scripts/<name>.ts` only if it is a top-level runnable.
3. Optional: `<toolName>.sandbox.ts` next to the tool for manual checks.
4. Register **every** script and sandbox in `package.json` `scripts`.
5. Run `npm run typecheck`.
