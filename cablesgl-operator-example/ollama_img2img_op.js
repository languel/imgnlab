"use strict";

// cables.gl Script OP example:
// text + image input -> Ollama image generation
// Endpoint defaults to local Ollama.

const inTrigger = op.inTrigger("Generate");
const inPrompt = op.inString(
  "Prompt",
  "turn this sketch into a clean colorful illustration"
);
const inImage = op.inString("Input Image (DataURL/Base64)", "");
const inModel = op.inString("Model", "x/flux2-klein");
const inEndpoint = op.inString("Endpoint", "http://localhost:11434/api/generate");
const inResolution = op.inInt("Resolution", 512);
const inSteps = op.inInt("Steps", 8);
const inSeed = op.inInt("Seed (0=random)", 0);
const inPromptBalance = op.inFloat("Prompt Balance (0..100)", 50);

const outStatus = op.outString("Status");
const outBusy = op.outNumber("Busy");
const outUsedSeed = op.outNumber("Used Seed");
const outImageDataUrl = op.outString("Output Image DataURL");
const outImageBase64 = op.outString("Output Image Base64");

let isGenerating = false;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeInputImage(raw) {
  const str = String(raw || "").trim();
  if (!str) {
    return "";
  }
  if (str.startsWith("data:image")) {
    const comma = str.indexOf(",");
    if (comma >= 0) {
      return str.slice(comma + 1);
    }
  }
  return str.replace(/\s+/g, "");
}

function randomSeed() {
  return 1 + Math.floor(Math.random() * 2147483646);
}

async function runGeneration() {
  if (isGenerating) {
    outStatus.set("Busy; wait for current generation.");
    return;
  }

  const prompt = String(inPrompt.get() || "").trim();
  const inputImageB64 = normalizeInputImage(inImage.get());
  const model = String(inModel.get() || "x/flux2-klein").trim();
  const endpoint = String(inEndpoint.get() || "http://localhost:11434/api/generate").trim();

  if (!prompt) {
    outStatus.set("Prompt is empty.");
    return;
  }

  if (!inputImageB64) {
    outStatus.set("Input image is empty. Provide DataURL or Base64.");
    return;
  }

  const resolution = clamp(parseInt(inResolution.get(), 10) || 512, 256, 1024);
  const steps = clamp(parseInt(inSteps.get(), 10) || 8, 1, 50);
  const seedValue = parseInt(inSeed.get(), 10) || 0;
  const usedSeed = seedValue <= 0 ? randomSeed() : seedValue;

  const promptBalance = clamp(Number(inPromptBalance.get()) || 50, 0, 100);
  const imageWeight = 1 - promptBalance / 100;
  const promptWeight = promptBalance / 100;

  // Model-dependent steering knobs. Some models may ignore these.
  const strength = Number((0.2 + imageWeight * 0.75).toFixed(3));
  const guidanceScale = Number((1 + promptWeight * 9).toFixed(2));

  const payload = {
    model: model,
    prompt: prompt,
    stream: false,
    images: [inputImageB64],
    options: {
      width: resolution,
      height: resolution,
      steps: steps,
      seed: usedSeed,
      strength: strength,
      guidance_scale: guidanceScale
    }
  };

  isGenerating = true;
  outBusy.set(1);
  outUsedSeed.set(usedSeed);
  outStatus.set("Generating...");

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      const msg =
        (data && data.error && data.error.message) ||
        (data && data.error) ||
        ("HTTP " + res.status);
      throw new Error(msg);
    }

    const outputB64 = data.image || (data.data && data.data[0] && data.data[0].b64_json);
    if (!outputB64) {
      throw new Error("No image payload in response.");
    }

    outImageBase64.set(outputB64);
    outImageDataUrl.set("data:image/png;base64," + outputB64);
    outStatus.set(
      "Done. model=" + model +
        ", res=" + resolution +
        ", steps=" + steps +
        ", seed=" + usedSeed
    );
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    outStatus.set("Error: " + message);
  } finally {
    isGenerating = false;
    outBusy.set(0);
  }
}

inTrigger.onTriggered = runGeneration;

outStatus.set("Ready.");
outBusy.set(0);
