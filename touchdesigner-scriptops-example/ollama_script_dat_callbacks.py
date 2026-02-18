"""
TouchDesigner Script DAT callbacks for Ollama image generation.

Use in a Script DAT callback DAT.
It creates custom parameters for:
- text prompt
- input image file path
- model / endpoint
- resolution / steps / seed / balance

Pulse "Generate" to run.
"""

import base64
import json
import random
import urllib.request
from pathlib import Path


def clamp(value, min_value, max_value):
    return max(min_value, min(max_value, value))


def _get_str(par):
    return str(par.eval()).strip()


def _read_image_b64(path_str):
    path = Path(path_str).expanduser()
    if not path.exists():
        raise FileNotFoundError("Input image not found: {}".format(path))
    return base64.b64encode(path.read_bytes()).decode("ascii")


def _write_output_image(path_str, image_b64):
    out_path = Path(path_str).expanduser()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(base64.b64decode(image_b64))
    return out_path


def _build_payload(scriptOp):
    model = _get_str(scriptOp.par.Model) or "x/flux2-klein"
    endpoint = _get_str(scriptOp.par.Endpoint) or "http://localhost:11434/api/generate"
    prompt = _get_str(scriptOp.par.Prompt)
    input_image_path = _get_str(scriptOp.par.Inputimage)

    if not prompt:
        raise ValueError("Prompt is empty.")
    if not input_image_path:
        raise ValueError("Input image path is empty.")

    resolution = clamp(int(scriptOp.par.Resolution.eval()), 256, 1024)
    steps = clamp(int(scriptOp.par.Steps.eval()), 1, 50)
    seed = int(scriptOp.par.Seed.eval())
    if seed <= 0:
        seed = random.randint(1, 2147483646)

    prompt_balance = clamp(float(scriptOp.par.Balanceprompt.eval()), 0.0, 100.0)
    image_weight = 1.0 - prompt_balance / 100.0
    prompt_weight = prompt_balance / 100.0

    # Model-dependent steering options. Some models may ignore them.
    strength = round(0.2 + image_weight * 0.75, 3)
    guidance_scale = round(1.0 + prompt_weight * 9.0, 2)

    image_b64 = _read_image_b64(input_image_path)

    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "images": [image_b64],
        "options": {
            "width": resolution,
            "height": resolution,
            "steps": steps,
            "seed": seed,
            "strength": strength,
            "guidance_scale": guidance_scale,
        },
    }

    return endpoint, payload, seed, model, resolution, steps, prompt_balance


def _post_json(endpoint, payload):
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=300) as response:
        return json.loads(response.read().decode("utf-8"))


def setupParameters(scriptOp):
    scriptOp.destroyCustomPars()
    page = scriptOp.appendCustomPage("Ollama")

    endpoint = page.appendStr("Endpoint", label="Endpoint")[0]
    endpoint.default = "http://localhost:11434/api/generate"

    model = page.appendStr("Model", label="Model")[0]
    model.default = "x/flux2-klein"

    prompt = page.appendStr("Prompt", label="Prompt")[0]
    prompt.default = "turn this sketch into a clean colorful illustration"

    input_img = page.appendStr("Inputimage", label="Input Image Path")[0]
    input_img.default = ""

    output_img = page.appendStr("Outputimage", label="Output Image Path")[0]
    output_img.default = str(Path.home() / "ollama_td_output.png")

    output_top = page.appendStr("Outputtop", label="Output TOP Path (optional)")[0]
    output_top.default = ""

    resolution = page.appendInt("Resolution", label="Resolution")[0]
    resolution.default = 512
    resolution.normMin = 256
    resolution.normMax = 1024

    steps = page.appendInt("Steps", label="Steps")[0]
    steps.default = 8
    steps.normMin = 1
    steps.normMax = 50

    seed = page.appendInt("Seed", label="Seed (0=random)")[0]
    seed.default = 0

    balance = page.appendFloat("Balanceprompt", label="Prompt Balance (0..100)")[0]
    balance.default = 50.0
    balance.normMin = 0.0
    balance.normMax = 100.0

    status = page.appendStr("Status", label="Status")[0]
    status.default = "Ready."

    page.appendPulse("Generate", label="Generate")


def onPulse(par):
    if par.name != "Generate":
        return

    scriptOp = par.owner
    try:
        (
            endpoint,
            payload,
            used_seed,
            model,
            resolution,
            steps,
            prompt_balance,
        ) = _build_payload(scriptOp)

        scriptOp.par.Status = "Generating..."
        data = _post_json(endpoint, payload)

        if data.get("error"):
            raise RuntimeError(str(data["error"]))

        output_b64 = data.get("image")
        if not output_b64:
            # OpenAI-compatible fallback shape
            output_b64 = (
                data.get("data", [{}])[0].get("b64_json")
                if isinstance(data.get("data"), list)
                else None
            )
        if not output_b64:
            raise RuntimeError("No image payload in response.")

        output_file = _write_output_image(scriptOp.par.Outputimage.eval(), output_b64)

        output_top_path = _get_str(scriptOp.par.Outputtop)
        if output_top_path:
            top_op = op(output_top_path)
            if top_op is not None and hasattr(top_op.par, "file"):
                top_op.par.file = str(output_file)
                if hasattr(top_op.par, "reloadpulse"):
                    top_op.par.reloadpulse.pulse()

        scriptOp.par.Status = (
            "Done. model={}, res={}, steps={}, seed={}, promptBalance={}".format(
                model, resolution, steps, used_seed, round(prompt_balance, 1)
            )
        )
    except Exception as exc:
        scriptOp.par.Status = "Error: {}".format(exc)
        debug("Ollama generate error:", exc)

