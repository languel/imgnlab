const OLLAMA_ENDPOINT = "http://localhost:11434/api/generate";
const AUTO_IDLE_MS = 300;

let drawingCanvas;

let promptInputEl;
let modelSelectEl;
let resolutionSelectEl;
let stepsInputEl;
let seedInputEl;
let balanceInputEl;
let balanceValueEl;
let generateBtnEl;
let autoBtnEl;
let feedBtnEl;
let clearBtnEl;
let statusEl;
let outputImageEl;
let outputPlaceholderEl;

let autoMode = false;
let feedInputMode = false;
let isGenerating = false;
let canvasDirty = false;
let queuedGeneration = false;
let lastDrawAt = 0;
let generationCount = 0;

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", Boolean(isError));
}

function updateAutoButton() {
  autoBtnEl.dataset.on = String(autoMode);
  autoBtnEl.textContent = autoMode ? "Auto: On (A)" : "Auto: Off (A)";
}

function updateFeedButton() {
  feedBtnEl.dataset.on = String(feedInputMode);
  feedBtnEl.textContent = feedInputMode
    ? "Feed Input: On (F)"
    : "Feed Input: Off (F)";
}

function updateBalanceLabel() {
  const promptPct = Number(balanceInputEl.value);
  const imagePct = 100 - promptPct;
  balanceValueEl.textContent = `${imagePct} / ${promptPct}`;
}

function mouseInsideCanvas() {
  return mouseX >= 0 && mouseX < width && mouseY >= 0 && mouseY < height;
}

function markCanvasChanged() {
  canvasDirty = true;
  lastDrawAt = Date.now();
  if (isGenerating) {
    queuedGeneration = true;
  }
}

function getCanvasSide() {
  const mount = document.getElementById("doodleMount");
  const rect = mount.getBoundingClientRect();
  return Math.max(220, Math.floor(Math.min(rect.width, rect.height)));
}

function setOutputImage(base64Png) {
  outputImageEl.src = `data:image/png;base64,${base64Png}`;
  outputImageEl.style.display = "block";
  outputPlaceholderEl.style.display = "none";
}

function toInt(value, fallback, min, max) {
  const n = Number.parseInt(String(value), 10);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, n));
}

function randomSeed() {
  return Math.floor(Math.random() * 2147483646) + 1;
}

function buildGenerationConfig() {
  const model = modelSelectEl.value.trim() || "x/flux2-klein";
  const resolution = toInt(resolutionSelectEl.value, 512, 256, 1024);
  const steps = toInt(stepsInputEl.value, 8, 1, 50);
  const userSeed = toInt(seedInputEl.value, 0, 0, 2147483647);
  const seed = userSeed === 0 ? randomSeed() : userSeed;

  const promptWeight = Math.min(1, Math.max(0, Number(balanceInputEl.value) / 100));
  const imageWeight = 1 - promptWeight;

  // These options are model-dependent and may be ignored.
  const strength = Number((0.2 + imageWeight * 0.75).toFixed(3));
  const guidanceScale = Number((1 + promptWeight * 9).toFixed(2));

  return {
    model,
    resolution,
    steps,
    seed,
    strength,
    guidanceScale
  };
}

function getCanvasAsBase64(size) {
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(drawingCanvas.elt, 0, 0, size, size);
  return off.toDataURL("image/png").split(",")[1];
}

async function placeOutputIntoInput(base64Png) {
  const url = `data:image/png;base64,${base64Png}`;
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load generated image."));
    el.src = url;
  });

  const ctx = drawingCanvas.elt.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
}

function toggleAuto() {
  autoMode = !autoMode;
  updateAutoButton();

  if (autoMode) {
    setStatus("Auto mode on.");
    if ((canvasDirty || queuedGeneration) && !isGenerating) {
      requestGeneration(false);
    }
  } else {
    setStatus("Auto mode off.");
  }
}

function toggleFeedInput() {
  feedInputMode = !feedInputMode;
  updateFeedButton();
  setStatus(feedInputMode ? "Feed Input on." : "Feed Input off.");
}

function clearCanvas() {
  const ctx = drawingCanvas.elt.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  canvasDirty = true;
  lastDrawAt = Date.now();
  if (isGenerating) {
    queuedGeneration = true;
  }
  setStatus("Canvas cleared.");
}

function shouldShowCorsHint(message) {
  return /(cors|failed to fetch|networkerror)/i.test(message);
}

function extractErrorMessage(data, statusCode) {
  if (!data) {
    return `Request failed (${statusCode})`;
  }

  if (typeof data.error === "string") {
    return data.error;
  }

  if (typeof data.error?.message === "string") {
    return data.error.message;
  }

  return `Request failed (${statusCode})`;
}

async function generateFromCanvas(sourceLabel) {
  if (isGenerating) {
    queuedGeneration = true;
    return;
  }

  const prompt = promptInputEl.value.trim();
  if (!prompt) {
    setStatus("Prompt is required.", true);
    return;
  }
  const cfg = buildGenerationConfig();

  isGenerating = true;
  generateBtnEl.disabled = true;
  setStatus(
    sourceLabel === "auto"
      ? `Generating (auto)... ${cfg.model}, ${cfg.resolution}, steps ${cfg.steps}, seed ${cfg.seed}`
      : `Generating... ${cfg.model}, ${cfg.resolution}, steps ${cfg.steps}, seed ${cfg.seed}`
  );

  canvasDirty = false;
  queuedGeneration = false;

  const inputImageB64 = getCanvasAsBase64(cfg.resolution);

  try {
    const response = await fetch(OLLAMA_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: cfg.model,
        prompt,
        stream: false,
        images: [inputImageB64],
        options: {
          width: cfg.resolution,
          height: cfg.resolution,
          steps: cfg.steps,
          seed: cfg.seed,
          strength: cfg.strength,
          guidance_scale: cfg.guidanceScale
        }
      })
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      throw new Error(extractErrorMessage(data, response.status));
    }

    const outputB64 = data.image || data?.data?.[0]?.b64_json;
    if (!outputB64) {
      throw new Error("No image returned by Ollama.");
    }

    setOutputImage(outputB64);
    if (feedInputMode) {
      await placeOutputIntoInput(outputB64);
      canvasDirty = autoMode;
      lastDrawAt = Date.now();
      queuedGeneration = autoMode;
    }

    generationCount += 1;
    const fed = feedInputMode ? ", fed to input" : "";
    setStatus(
      `Done #${generationCount} (${sourceLabel}${fed}). ` +
        `w/h:${cfg.resolution}, steps:${cfg.steps}, seed:${cfg.seed}, ` +
        `balance(image/prompt):${Math.round((1 - Number(balanceInputEl.value) / 100) * 100)}/${Number(balanceInputEl.value)}`
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    const corsHint = shouldShowCorsHint(message)
      ? " If this is CORS, configure OLLAMA_ORIGINS."
      : "";
    setStatus(`${message}${corsHint}`, true);
  } finally {
    isGenerating = false;
    generateBtnEl.disabled = false;

    if (autoMode && (queuedGeneration || canvasDirty)) {
      setTimeout(() => generateFromCanvas("auto"), 0);
    }
  }
}

function requestGeneration(isManual = true) {
  if (isGenerating) {
    queuedGeneration = true;
    return;
  }
  generateFromCanvas(isManual ? "manual" : "auto");
}

function setup() {
  promptInputEl = document.getElementById("promptInput");
  modelSelectEl = document.getElementById("modelSelect");
  resolutionSelectEl = document.getElementById("resolutionSelect");
  stepsInputEl = document.getElementById("stepsInput");
  seedInputEl = document.getElementById("seedInput");
  balanceInputEl = document.getElementById("balanceInput");
  balanceValueEl = document.getElementById("balanceValue");
  generateBtnEl = document.getElementById("generateBtn");
  autoBtnEl = document.getElementById("autoBtn");
  feedBtnEl = document.getElementById("feedBtn");
  clearBtnEl = document.getElementById("clearBtn");
  statusEl = document.getElementById("status");
  outputImageEl = document.getElementById("outputImage");
  outputPlaceholderEl = document.getElementById("outputPlaceholder");

  const side = getCanvasSide();
  drawingCanvas = createCanvas(side, side);
  drawingCanvas.parent("doodleMount");

  pixelDensity(1);
  background(255);
  stroke(0);
  strokeWeight(6);
  strokeCap(ROUND);
  strokeJoin(ROUND);

  generateBtnEl.addEventListener("click", () => requestGeneration(true));
  autoBtnEl.addEventListener("click", toggleAuto);
  feedBtnEl.addEventListener("click", toggleFeedInput);
  clearBtnEl.addEventListener("click", clearCanvas);
  balanceInputEl.addEventListener("input", updateBalanceLabel);
  updateAutoButton();
  updateFeedButton();
  updateBalanceLabel();

  promptInputEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      requestGeneration(true);
    }
  });

  document.addEventListener("keydown", (event) => {
    const isTypingInField =
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement;

    if (isTypingInField) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "g") {
      event.preventDefault();
      requestGeneration(true);
      return;
    }

    if (key === "a") {
      event.preventDefault();
      toggleAuto();
      return;
    }

    if (key === "f") {
      event.preventDefault();
      toggleFeedInput();
      return;
    }

    if (key === "c") {
      event.preventDefault();
      clearCanvas();
    }
  });

  setInterval(() => {
    if (!autoMode || isGenerating || !canvasDirty) {
      return;
    }

    if (Date.now() - lastDrawAt < AUTO_IDLE_MS) {
      return;
    }

    requestGeneration(false);
  }, 120);
}

function draw() {
  if (!mouseIsPressed || mouseButton !== LEFT || !mouseInsideCanvas()) {
    return;
  }

  line(pmouseX, pmouseY, mouseX, mouseY);
  markCanvasChanged();
}

function windowResized() {
  const snapshot = get();
  const nextSide = getCanvasSide();
  resizeCanvas(nextSide, nextSide);
  background(255);
  image(snapshot, 0, 0, width, height);
}
