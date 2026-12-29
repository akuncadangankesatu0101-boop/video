# MoneyPrinterTurbo (local install)

[MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) is a Python app
that turns a topic into a short vertical video: it writes a script with an LLM,
picks stock footage, generates a voice-over and burns in subtitles.

It is installed **alongside** this workspace, not as part of the Diffusion Studio
build. The checkout lives in `moneyprinterturbo/` and is git-ignored, because it
is a third-party repository (~210 MB of fonts and music) plus a ~1 GB virtualenv.

## Install / update

```bash
./scripts/moneyprinterturbo/setup.sh            # clone, create .venv, install deps
./scripts/moneyprinterturbo/setup.sh --update   # pull the latest source, reinstall
```

Requirements: Python ≥ 3.11, git. FFmpeg does **not** need to be installed
system-wide — the app falls back to the binary bundled with `imageio-ffmpeg`,
which `setup.sh` verifies (`/…/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-…`).

Override the location with `MPT_DIR=/path/to/checkout`.

## Run

```bash
./scripts/moneyprinterturbo/run-webui.sh                 # WebUI on :8501
MPT_WEBUI_PORT=8600 ./scripts/moneyprinterturbo/run-webui.sh
```

Other entry points, from inside `moneyprinterturbo/`:

```bash
PYTHONPATH=. .venv/bin/python main.py          # FastAPI service, /docs on :8080
PYTHONPATH=. .venv/bin/python cli.py --help    # CLI
.venv/bin/python -m pytest test -q             # upstream test suite (offline)
```

## Configuration

`setup.sh` copies `config.example.toml` to `config.toml` the first time.
Nothing else works until you add keys, and `config.toml` holds secrets — it stays
local and must never be committed.

| Key | Purpose |
| --- | --- |
| `llm_provider` + the matching `*_api_key` | script generation (openai, gemini, deepseek, moonshot, …) |
| `pexels_api_keys` (or `pixabay_api_keys`, …) | stock footage; set by `video_source` |
| `listen_host` / `listen_port` | FastAPI bind address (default `0.0.0.0:8080`) |

For stock footage the free [Pexels](https://www.pexels.com/api/) key is the
quickest path; `edge_tts` voice-over needs no key at all.

### Sandbox network limits

Only GitHub, npm and PyPI are reachable from this workspace. So the app boots,
renders and runs offline-safe paths, but **actual video generation will fail at
the first outbound call** to a footage host (`api.pexels.com`), an LLM endpoint,
or an Azure/Google speech endpoint. Generate inside a normal machine or Docker
(`moneyprinterturbo/docker-compose.yml`) where those hosts are reachable.
The upstream GitHub update check also fails here (TLS interception); it is only a
log line and does not affect the WebUI.

## Layout

```
moneyprinterturbo/     git-ignored checkout + .venv + config.toml
scripts/moneyprinterturbo/setup.sh
scripts/moneyprinterturbo/run-webui.sh
```

Generated media lands in `moneyprinterturbo/storage/` (also git-ignored upstream).
