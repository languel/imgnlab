# p5 Live Drawing Autocomplete Demo

Simple side-by-side img2img demo:

- left: doodle canvas
- right: generated output
- bottom: settings + prompt + action buttons

## Run

```bash
cd /Users/liuboto/dev/kleines/p5-live-drawing-demo
python3 -m http.server 8010
```

Open:

`http://localhost:8010`

## Controls

- Draw with mouse on left canvas
- Model selection (`x/flux2-klein` or `x/z-image-turbo`)
- Resolution (`256/512/768/1024`)
- Steps (`1-50`)
- Seed (`0` means random seed each generation)
- Balance slider (image influence vs prompt influence)
- `Generate` button or `G` key for one-shot generation
- `Auto` button or `A` key to keep generating after each finished run
- `Feed Input` button or `F` key to copy each output back into the left input canvas
- `Clear` button or `C` key to reset the left doodle canvas to white
- `Cmd/Ctrl + Enter` in prompt to generate

## Backend / Parameters

- Endpoint: `http://localhost:11434/api/generate`
- Model: selected in UI
- Request mode: image-to-image (`images: [<canvas_base64>]`)
- Sent options: `width`, `height`, `steps`, `seed`, `strength`, `guidance_scale`

Note: some models may ignore part of these options (especially img/prompt balance knobs).

If you hit CORS errors, include `http://localhost:8010` in `OLLAMA_ORIGINS` and restart Ollama.
