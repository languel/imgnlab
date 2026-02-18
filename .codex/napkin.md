# Napkin

## Corrections
| Date | Source | What Went Wrong | What To Do Instead |
|------|--------|----------------|-------------------|
| 2026-02-18 | self | Assumed `.codex/napkin.md` existed before checking. | In this repo, create `.codex/napkin.md` at session start if missing, then continue. |
| 2026-02-18 | self | Broke shell commands with nested quote/jq expressions in zsh. | For JSON payload + jq filters, use heredoc payload files and single jq invocation to avoid quote/glob issues. |
| 2026-02-18 | self | Ran `/api/generate` once without filtering and flooded output with base64. | Always summarize image responses with jq length fields (`image_len`, `b64_len`) instead of printing raw payloads. |
| 2026-02-18 | self | Assumed `/api/generate` image size options would be respected for `x/flux2-klein`. | Verify output dimensions; in local tests `/api/generate` returned 1024x1024 despite width/height=512, while `/v1/images/generations` honored `size`. |
| 2026-02-18 | self | Ran `git status` before confirming repo had a `.git` directory. | Check for `.git` first in ad-hoc folders to avoid unnecessary command failures. |
| 2026-02-18 | self | Used global `loadImage` in p5 instance mode, causing `loadImage is not defined`. | In instance mode, call `p.loadImage` (or store and use the p5 instance) instead of global API names. |
| 2026-02-18 | self | Ran commands without explicit workdir after renaming the folder, causing process launch errors. | After path renames, always pass explicit `workdir` in tool commands until environment cwd is updated. |

## User Preferences
- Follow `AGENTS.md` skill routing and keep execution pragmatic/concise.

## Patterns That Work
- Verify product/API capability questions against current official docs before recommending architecture.
- Local sanity tests for capability/perf: check both `/api/generate` and `/v1/images/generations` with one known prompt and report image field lengths + wall-clock time.
- For app integration simplicity, prefer `/v1/images/generations` and decode `data[0].b64_json` in clients.

## Patterns That Don\'t Work
- Relying on stale memory for rapidly changing local-model/runtime capabilities.

## Domain Notes
- Repo path: `/Users/liuboto/dev/imgnlab`.
- Git repository initialized with `main` branch; GitHub remote: `https://github.com/languel/imgnlab` (public).
- Local machine has `ollama 0.16.2` with `x/flux2-klein:latest` and `x/z-image-turbo:latest` installed.
- `x/flux2-klein` local checks: `/v1/images/generations` returned one `b64_json` in ~6.5s at `size=512x512`; `/api/generate` returned `image` with `options.steps=4` in ~24.5s.
- `/v1/images/generations` with `x/flux2-klein`: `size=256x256` ~4.1s, `512x512` ~6.5s, `1024x1024` ~26.8s in local tests.
- `/api/generate` stream mode emits progress JSON lines (`completed`/`total`) and final line with base64 `image`.
- Official Ollama FAQ confirms `OLLAMA_ORIGINS` is the CORS control; defaults include `127.0.0.1` and `0.0.0.0`, plus extension scheme patterns in docs.
- `x/flux2-klein` accepts image-to-image payloads via `/api/generate` with `images: [<base64>]` and returns `image` base64 output.
- New demo added at `/Users/liuboto/dev/imgnlab/p5-live-drawing-demo` using global p5 mode (`index.html` + `sketch.js`), with manual/auto generation controls.
- Fixed-seed verification: with `x/flux2-klein` and `options.seed=123`, outputs were byte-identical for different input images and even without any `images` input, indicating img conditioning may be ignored for this model/path.
- Live demo controls currently include button + shortcut parity: Generate `G`, Auto `A`, Feed Input `F`, Clear canvas `C`.
- Additional fixed-seed checks showed `x/z-image-turbo` also returning byte-identical images to `x/flux2-klein` for tested img2img payloads; `strength` changes had no effect in those tests, so balance controls may be model-ignored.
- Added `/Users/liuboto/dev/imgnlab/cli-generation-guide/README.md` with copy/paste CLI flows for text2img/img2img and controlled params (`resolution`, `steps`, `seed`, balance mapping).
- Added integration example folders:
  - `/Users/liuboto/dev/imgnlab/cablesgl-operator-example` (Script OP JS + README)
  - `/Users/liuboto/dev/imgnlab/touchdesigner-scriptops-example` (Script DAT callbacks + README)
