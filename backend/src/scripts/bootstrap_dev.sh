#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"   # backend/src/scripts
REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
BACKEND_SRC="$REPO_ROOT/backend/src"
VENV_PATH="$REPO_ROOT/.venv"

echo "[bootstrap] repoRoot=$REPO_ROOT"

if [[ ! -d "$VENV_PATH" ]]; then
  echo "[bootstrap] Creating venv at $VENV_PATH"
  python3 -m venv "$VENV_PATH"
fi

echo "[bootstrap] Activating venv"
# shellcheck disable=SC1090
source "$VENV_PATH/bin/activate"

echo "[bootstrap] Installing backend dependencies"
pip install -r "$BACKEND_SRC/requirements.txt"

ENV_EXAMPLE="$REPO_ROOT/backend/.env.example"
ENV_FILE="$REPO_ROOT/backend/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "[bootstrap] Creating backend/.env from .env.example (edit values before running in prod)"
  cp "$ENV_EXAMPLE" "$ENV_FILE"
fi

echo "[bootstrap] Starting backend at http://127.0.0.1:9999"
cd "$BACKEND_SRC"
python app.py

