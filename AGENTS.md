# Style guide

Write the absolute minimum. As little code as possible. As elegant as possible. Do not add stuff you are not asked to add, including arguments, extra checks safety etc.

Do not add new public functions inside existing files, unless they are directly related to that file. Prefer a different file / folder for new things or expansions.

# Agent guide

Local TypeScript scripts for analysis tools (no server). Run via `npm run <script>` or `tsx` on entry files.

## Layout

| Path                              | Purpose                                                                                                                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/scripts/`                    | **Runnable entry points** — thin CLIs that call tools. Add each script to `package.json` `scripts`.                                                                                            |
| `src/tools/`                      | **Libraries** — functions other code imports. Group by domain (`corpus/`, …).                                                                                                                  |
| `src/tools/<domain>/*.sandbox.ts` | **Manual smoke checks** — not automated tests. Log output for human review. Name mirrors the tool (e.g. `randomSentencePair.sandbox.ts`). Add each to `package.json` with a `sandbox:` prefix. |
| `corpus/`                         | Data only (Moses `.en` / `.es`, zip, generated `.index/`). Do not commit large files or `corpus/.index/`.                                                                                      |
| `internal-ui/`                    | Local React + Tailwind internal viewer (Vite). Run `npm run dev:internal-ui`.                                                                                                                  |
| `src/tools/internal-ui/`          | Express API routes backing the internal UI.                                                                                                                                                    |

Keep helpers **in the same file as the tool** when small, or in the same `src/tools/<domain>/` folder (e.g. `byteLines.ts` for corpus indexing).

## Corpus

- Parallel Moses files: `OpenSubtitles.en-es.en` + `OpenSubtitles.en-es.es` (or `*.en-es.en.gz` / `.es.gz`).
- First use builds `corpus/.index/` (byte-offset index). Full corpus is ~105M lines; one-time pass is a few minutes on fast storage.
- `npm run index-corpus` — build/load index and print one random pair.

## TypeScript

- ESM (`"type": "module"`), `NodeNext` resolution.
- Import tool modules with `.js` extensions in TypeScript source paths.
- Strict mode on.
- **File layout:** exported entry / main function at the top; helpers and utilities at the bottom. Order functions by **call order** (how the entry runs), not by dependency graph.
- **Types:** prefer inference. Omit annotations when TypeScript can infer them — especially **return types**. Add a type only when it must be written (e.g. a value whose inferred type is wrong or too wide).
- **Type aliases:** skip them when they don’t earn their keep — used once, or only wrapping a short inline shape. Introduce a `type` / `interface` when reuse is real (multiple call sites, exported public API, or a name that clarifies non-obvious structure).

## When adding something new

1. Implement logic under `src/tools/<domain>/`.
2. Add a `src/scripts/<name>.ts` only if it is a top-level runnable.
3. Optional: `<toolName>.sandbox.ts` next to the tool for manual checks.
4. Register **every** script and sandbox in `package.json` `scripts`.
5. Run `npm run typecheck`.
