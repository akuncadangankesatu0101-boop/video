#!/usr/bin/env bash
# Launch the MoneyPrinterTurbo Streamlit WebUI.
#
#   ./scripts/moneyprinterturbo/run-webui.sh          # http://localhost:8501
#   MPT_WEBUI_PORT=8600 ./scripts/moneyprinterturbo/run-webui.sh
#
# Binds 0.0.0.0 so the sandbox preview proxy can reach it; CORS/XSRF checks are
# relaxed because the preview is served from a different origin than the app.

set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${MPT_DIR:-$ROOT/moneyprinterturbo}"
HOST="${MPT_WEBUI_HOST:-0.0.0.0}"
PORT="${MPT_WEBUI_PORT:-8501}"

if [ ! -x "$TARGET/.venv/bin/python" ]; then
  echo "MoneyPrinterTurbo is not installed yet. Run ./scripts/moneyprinterturbo/setup.sh first." >&2
  exit 1
fi

cd "$TARGET"
export PYTHONPATH="$TARGET${PYTHONPATH:+:$PYTHONPATH}"

exec .venv/bin/python -m streamlit run webui/Main.py \
  --server.address="$HOST" \
  --server.port="$PORT" \
  --server.headless=true \
  --browser.gatherUsageStats=false \
  --server.enableCORS=false \
  --server.enableXsrfProtection=false \
  --client.toolbarMode=minimal \
  --logger.hideWelcomeMessage=True
