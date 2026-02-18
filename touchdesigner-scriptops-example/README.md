# TouchDesigner Script OPs Example (Text + Image Input)

This example uses a Script DAT callback script to call local Ollama with:

- text prompt
- input image file path

and writes generated output PNG to disk (optionally auto-reloads a TOP).

File to use:

- `ollama_script_dat_callbacks.py`

## Setup in TouchDesigner

1. Add a **Script DAT** (for example: `ollamaGen`).
2. Create or assign its **Callbacks DAT**.
3. Paste `ollama_script_dat_callbacks.py` into that callbacks DAT.
4. In Script DAT parameters, press **Setup Parameters**.
5. Fill new custom parameters:
   - `Endpoint` (default: `http://localhost:11434/api/generate`)
   - `Model` (default: `x/flux2-klein`)
   - `Prompt`
   - `Input Image Path` (absolute path to PNG/JPG)
   - `Output Image Path` (where generated PNG will be written)
   - optional `Output TOP Path` (example: `/project1/moviefilein1`)
   - `Resolution`, `Steps`, `Seed`, `Prompt Balance`
6. Press **Generate** pulse parameter.

## Inputs/Outputs

Inputs:

- text prompt (`Prompt`)
- image path (`Input Image Path`)

Outputs:

- output image file written to `Output Image Path`
- optional auto update on `Output TOP Path` if it has `file` and `reloadpulse` parameters
- status in custom `Status` parameter

## Notes

- Seed `0` means random seed.
- Balance maps to model-dependent options (`strength`, `guidance_scale`) and may be ignored by some models.
- Keep resolution/steps low for interactive speed (`256/512`, steps `4..10`).
