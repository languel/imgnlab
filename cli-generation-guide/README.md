# CLI Generation Guide (Ollama)

This folder is a copy/paste guide for running local image generations from terminal.

## Prereqs

- Ollama running on `http://localhost:11434`
- `curl`, `jq`, `python3`
- At least one image model installed (for example `x/flux2-klein`)

Quick checks:

```bash
ollama --version
ollama list
```

## 1) Text-to-image (OpenAI-compatible endpoint)

```bash
MODEL="x/flux2-klein"
PROMPT="minimal geometric poster, orange circle over blue grid"
SIZE="512x512" # 256x256 | 512x512 | 1024x1024

cat > /tmp/ollama_text2img.json <<JSON
{"model":"$MODEL","prompt":"$PROMPT","size":"$SIZE","n":1}
JSON

curl -s http://localhost:11434/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ollama" \
  --data-binary @/tmp/ollama_text2img.json \
| jq -r '.data[0].b64_json' \
| base64 --decode > /tmp/text2img.png

file /tmp/text2img.png
```

## 2) Image-to-image (doodle/input image -> output)

```bash
MODEL="x/flux2-klein"
PROMPT="turn this sketch into a clean colorful illustration"
INPUT="/absolute/path/to/input.png"

INPUT_B64=$(base64 < "$INPUT" | tr -d '\n')

cat > /tmp/ollama_img2img.json <<JSON
{"model":"$MODEL","prompt":"$PROMPT","stream":false,"images":["$INPUT_B64"]}
JSON

curl -s http://localhost:11434/api/generate \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/ollama_img2img.json \
| jq -r '.image' \
| base64 --decode > /tmp/img2img.png

file /tmp/img2img.png
```

## 3) Image-to-image with controls

This version adds model steering knobs:

- `RES`: output size (`width`/`height`)
- `STEPS`: quality/speed tradeoff
- `SEED`: reproducibility (`0` means random)
- `BALANCE_PROMPT`: prompt-vs-image bias (`0..100`, higher = more prompt)

```bash
MODEL="x/flux2-klein"
PROMPT="turn this sketch into a clean colorful illustration"
INPUT="/absolute/path/to/input.png"

RES=512
STEPS=8
SEED=0
BALANCE_PROMPT=50

if [ "$SEED" -eq 0 ]; then
  SEED=$(python3 - <<'PY'
import random
print(random.randint(1, 2147483646))
PY
)
fi

INPUT_B64=$(base64 < "$INPUT" | tr -d '\n')

# Balance mapping (model-dependent; may be ignored by some models)
BALANCE_IMAGE=$((100 - BALANCE_PROMPT))
STRENGTH=$(python3 - <<PY
image_weight = $BALANCE_IMAGE / 100
print(round(0.2 + image_weight * 0.75, 3))
PY
)
GUIDANCE_SCALE=$(python3 - <<PY
prompt_weight = $BALANCE_PROMPT / 100
print(round(1 + prompt_weight * 9, 2))
PY
)

cat > /tmp/ollama_img2img_controlled.json <<JSON
{
  "model": "$MODEL",
  "prompt": "$PROMPT",
  "stream": false,
  "images": ["$INPUT_B64"],
  "options": {
    "width": $RES,
    "height": $RES,
    "steps": $STEPS,
    "seed": $SEED,
    "strength": $STRENGTH,
    "guidance_scale": $GUIDANCE_SCALE
  }
}
JSON

curl -s http://localhost:11434/api/generate \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/ollama_img2img_controlled.json \
| tee /tmp/ollama_response.json \
| jq '{model,done,total_duration,error,image_len:(.image|length)}'

jq -r '.image' /tmp/ollama_response.json | base64 --decode > /tmp/img2img_controlled.png
```

## 4) Fast settings for class demos

- Use `RES=256` or `RES=512`
- Use `STEPS=4..10`
- Use `SEED=0` for variety
- Keep prompts short and concrete

## 5) Troubleshooting

- No image in output:
  - Inspect: `jq . /tmp/ollama_response.json`
- Endpoint issue:
  - `curl -s http://localhost:11434/api/tags | jq .`
- Huge terminal spam:
  - Always decode with `jq -r '.image' | base64 --decode > out.png`
- Browser CORS problems are unrelated to CLI.
