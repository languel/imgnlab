# cables.gl Operator Example (Text + Image Input)

This example is a Script OP that sends:

- text prompt
- input image (Data URL or raw Base64)

to local Ollama and returns generated image as:

- Data URL string
- Base64 string

File to use:

- `ollama_img2img_op.js`

## Setup

1. Create a Script OP in your patch.
2. Paste code from `ollama_img2img_op.js`.
3. Ensure Ollama is running locally (`http://localhost:11434`).
4. Set ports:
   - `Prompt`
   - `Input Image (DataURL/Base64)`
   - optional model/steps/seed/resolution/balance
5. Trigger `Generate`.

## Input image format

Supported input on `Input Image (DataURL/Base64)`:

- `data:image/png;base64,....`
- raw base64 only (`iVBORw0KGgo...`)

## Output ports

- `Output Image DataURL`: `data:image/png;base64,...` (easy for web/image elements)
- `Output Image Base64`: raw base64 only
- `Status`: human-readable status/errors
- `Busy`: `1` while generating, else `0`
- `Used Seed`: actual seed used (randomized when seed input is `0`)

## Notes

- Steering options (`strength`, `guidance_scale`) are model-dependent and may be ignored by some models.
- If your patch is served via HTTPS and browser blocks local HTTP calls, use a local proxy or local serving mode.
