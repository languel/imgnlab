# p5 + Ollama Image Demo

Minimal p5.js demo that sends prompts to local Ollama and draws the returned image.

## Requirements

- Ollama running on `http://localhost:11434`
- Model available, e.g. `x/flux2-klein`

## Run

1. Start a static server in this folder:

```bash
cd /Users/liuboto/dev/kleines/p5-ollama-demo
python3 -m http.server 8000
```

2. Open:

`http://localhost:8000`

## Notes

- The demo uses `POST /v1/images/generations`.
- Defaults are tuned for simple interactive use, not max quality.

## Configure `OLLAMA_ORIGINS` (CORS) in detail

If your browser console shows CORS errors, your page origin is not currently allowed by Ollama.

Important:

- Ollama already allows `127.0.0.1` and `0.0.0.0` by default.
- Your frontend origin must match exactly, including protocol and port.
- Use a local web server (`http://localhost:8000`) instead of opening the file directly (`file://`).

### 1) Pick your allowed origins

For this demo, a common value is:

```bash
http://localhost:8000,http://127.0.0.1:8000
```

If you also run another dev server, add it too (comma-separated):

```bash
http://localhost:8000,http://127.0.0.1:8000,http://localhost:5173
```

### 2) Apply it based on your OS

#### macOS (Ollama app)

Set the variable with `launchctl`, then restart the Ollama app:

```bash
launchctl setenv OLLAMA_ORIGINS "http://localhost:8000,http://127.0.0.1:8000"
```

Then quit and re-open Ollama from Applications/menu bar.

Check current value:

```bash
launchctl getenv OLLAMA_ORIGINS
```

Remove/reset later:

```bash
launchctl unsetenv OLLAMA_ORIGINS
```

#### Linux (systemd service)

Create/edit an override:

```bash
sudo systemctl edit ollama.service
```

Add:

```ini
[Service]
Environment="OLLAMA_ORIGINS=http://localhost:8000,http://127.0.0.1:8000"
```

Reload and restart:

```bash
sudo systemctl daemon-reload
sudo systemctl restart ollama
```

Verify:

```bash
sudo systemctl show ollama --property=Environment
```

#### Windows

1. Quit Ollama from the taskbar.
2. Open "Edit environment variables for your account".
3. Add or edit `OLLAMA_ORIGINS`.
4. Set value, for example:
   `http://localhost:8000,http://127.0.0.1:8000`
5. Save, then start Ollama again.

### 3) Test quickly

1. Start this demo server:

```bash
cd /Users/liuboto/dev/kleines/p5-ollama-demo
python3 -m http.server 8000
```

2. Open `http://localhost:8000`.
3. Generate an image and check browser devtools console.

If it still fails, make sure:

- origin string includes exact protocol + host + port
- no extra spaces in the comma-separated value
- Ollama was fully restarted after setting env vars
- your page is not running from `file://`

### Browser extensions

If needed for extension workflows, Ollama docs show this pattern:

```bash
OLLAMA_ORIGINS=chrome-extension://*,moz-extension://*,safari-web-extension://* ollama serve
```

Official reference: [Ollama FAQ](https://docs.ollama.com/faq)
