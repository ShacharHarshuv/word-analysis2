# word-analysis2

Local TypeScript tooling for parallel-corpus word sense analysis. See [AGENTS.md](./AGENTS.md) for layout and scripts.

## Local files (not in git)

### Required for full pipeline

| Path | What | How to get |
| --- | --- | --- |
| `corpus/` parallel en–es lines | Moses-style English + Spanish (~100M lines) | [OPUS OpenSubtitles en–es](https://opus.nlpl.eu/OpenSubtitles.php): drop `OpenSubtitles.en-es.en` + `.es` (or `.gz`), or put `en-es.txt.zip` in `corpus/` (auto-extracts on first use). Alternatives: `en-es.txt.gz`, `en.txt.gz` + `es.txt.gz`. |
| `dictionary/kaikki.org-dictionary-Spanish.jsonl` | Spanish Wiktionary senses (~1 GB) | [Kaikki Spanish dictionary](https://kaikki.org/dictionary/Spanish/index.html) → download postprocessed JSONL; save under `dictionary/` with this exact name. |
| `.env` | API keys | `cp example.env .env` and set keys below. |

### Environment (`.env`)

| Variable | When |
| --- | --- |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Analysis & LLM tools (`LLM_PROVIDER`, optional `LLM_MODEL`) |
| `TYPESAFE_API_KEY` | TypeSafe / Jev sandboxes |
| `WORD_ANALYSIS_DB_PATH` | Optional; default `data/word-analysis.sqlite` |

### Generated on first use (keep or delete freely)

| Path | Created by |
| --- | --- |
| `data/word-analysis.sqlite` | DB opens on first script run |
| `corpus/.index/` | `npm run index-corpus` |
| `dictionary/.index/` | First dictionary lookup / analysis |

## German

Set `CORPUS_LANGUAGE=de` (default `es`) for any script or the internal UI. Uses its own database (`data/word-analysis.de.sqlite`; `WORD_ANALYSIS_DB_PATH` applies to Spanish only) and `.index-de/` folders.

- `corpus/`: `de-en.txt.zip` from [OPUS OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles.php), or the extracted `OpenSubtitles.de-en.de` + `.en`
- `dictionary/`: `kaikki.org-dictionary-German.jsonl` from [Kaikki](https://kaikki.org/dictionary/German/index.html)

Split verbs count as one word (`ruf mich an` → `ruf an`). `build-word-counts` also splits compounds the dictionary lacks into their two parts (`Zeugenstand` → `zeugen` + `stand`).

## Korean

Set `CORPUS_LANGUAGE=ko`. Uses `data/word-analysis.ko.sqlite` and `.index-ko/` folders.

- `corpus/`: `en-ko.txt.zip` from [OPUS OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles.php)
- `dictionary/`: `kaikki.org-dictionary-Korean.jsonl` from [Kaikki](https://kaikki.org/dictionary/Korean/index.html)
- `dictionary/kiwi/`: the model files inside the [`kiwipiepy_model`](https://pypi.org/project/kiwipiepy-model/) package, same version as `kiwi-nlp`

[Kiwi](https://github.com/bab2min/Kiwi) splits words into morphemes and gives verbs their dictionary form (`먹었어` → `먹다` + `었` + `어`). Noun + `하다` counts as one word (`사랑해` → `사랑하다` + `어`).

## Minimal bootstrap

```bash
npm install
# add corpus + dictionary + .env as above
npm run index-corpus
npm run build-word-counts
npm run build-corpus-occurrence-index
npm run analyze-random-occurrences   # or use Internal UI
npm run build-sense-estimated-counts
npm run dev:internal-ui
```