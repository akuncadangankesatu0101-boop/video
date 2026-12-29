#!/usr/bin/env bash
# Install (or re-install) MoneyPrinterTurbo as a local, untracked app.
#
#   ./scripts/moneyprinterturbo/setup.sh            # clone + venv + deps
#   ./scripts/moneyprinterturbo/setup.sh --update   # git pull, then re-sync deps
#
# The checkout lives in ./moneyprinterturbo and is git-ignored: it is a
# third-party repository (~210 MB of fonts/songs) plus a virtualenv, so it must
# not be committed into this workspace.

set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET="${MPT_DIR:-$ROOT/moneyprinterturbo}"
REPO="${MPT_REPO:-https://github.com/harry0703/MoneyPrinterTurbo.git}"
UPDATE=0

for arg in "$@"; do
  case "$arg" in
    --update) UPDATE=1 ;;
    -h|--help) sed -n '2,9p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

command -v git >/dev/null || { echo "git is required" >&2; exit 1; }
PY="${PYTHON:-python3}"
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' || {
  echo "MoneyPrinterTurbo needs Python >= 3.11 (found: $("$PY" -V 2>&1))" >&2
  exit 1
}

if [ -d "$TARGET/.git" ]; then
  if [ "$UPDATE" = "1" ]; then
    echo "==> updating existing checkout in $TARGET"
    git -C "$TARGET" pull --ff-only
  else
    echo "==> reusing existing checkout in $TARGET (pass --update to pull)"
  fi
elif [ -d "$TARGET" ] && [ -n "$(ls -A "$TARGET" 2>/dev/null)" ]; then
  echo "==> $TARGET exists without .git, keeping its files as-is"
else
  echo "==> cloning $REPO into $TARGET"
  git clone --depth 1 "$REPO" "$TARGET"
fi

echo "==> creating virtualenv at $TARGET/.venv"
[ -x "$TARGET/.venv/bin/python" ] || "$PY" -m venv "$TARGET/.venv"
"$TARGET/.venv/bin/python" -m pip install --upgrade pip wheel >/dev/null

echo "==> installing requirements (a few minutes on first run)"
"$TARGET/.venv/bin/python" -m pip install -r "$TARGET/requirements.txt"

if [ ! -f "$TARGET/config.toml" ]; then
  echo "==> creating config.toml from config.example.toml"
  cp "$TARGET/config.example.toml" "$TARGET/config.toml"
fi

echo "==> verifying FFmpeg (bundled with imageio-ffmpeg) and imports"
( cd "$TARGET" && PYTHONPATH=. .venv/bin/python - <<'PY'
from app.utils.utils import get_ffmpeg_binary, check_ffmpeg_ready
print("ffmpeg:", get_ffmpeg_binary(), "| ready:", check_ffmpeg_ready())
import app.config, app.services.task  # noqa: F401
print("app imports: ok")
PY
)

cat <<EOF

Done.

  WebUI : ./scripts/moneyprinterturbo/run-webui.sh
  API   : cd moneyprinterturbo && PYTHONPATH=. .venv/bin/python main.py
  CLI   : cd moneyprinterturbo && PYTHONPATH=. .venv/bin/python cli.py --help

Before generating a video, add API keys to moneyprinterturbo/config.toml
(LLM provider + a stock-footage source such as pexels_api_keys).
EOF
