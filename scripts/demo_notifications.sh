#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   export BACKEND_URL="http://127.0.0.1:9999"
#   export USERNAME="admin"
#   export PASSWORD="admin123"
#   bash scripts/demo_notifications.sh

BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:9999}"
USERNAME="${USERNAME:-}"
PASSWORD="${PASSWORD:-}"

if [[ -z "$USERNAME" || -z "$PASSWORD" ]]; then
  echo "Set USERNAME and PASSWORD env vars before running."
  exit 1
fi

echo "[demo] backendUrl=$BACKEND_URL"

# Login (requires python for JSON parsing if jq is unavailable)
LOGIN_JSON="$(curl -sS -X POST "$BACKEND_URL/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}")"

TOKEN=""
if command -v jq >/dev/null 2>&1; then
  TOKEN="$(echo "$LOGIN_JSON" | jq -r '.data.token')"
else
  TOKEN="$(python -c "import json,sys; print(json.loads(sys.stdin.read()).get('data',{}).get('token',''))" <<<"$LOGIN_JSON")"
fi

if [[ -z "$TOKEN" || "$TOKEN" == "null" ]]; then
  echo "[demo] login failed: $LOGIN_JSON"
  exit 1
fi
echo "[demo] login OK"

# List notifications
LIST_JSON="$(curl -sS "$BACKEND_URL/notifications?limit=50&offset=0" -H "Authorization: Bearer $TOKEN")"
echo "[demo] list response: $LIST_JSON" | sed -e 's/"token":"[^"]*"/"token":"***"/g' >/dev/null || true

# Mark first as read if possible
FIRST_ID=""
if command -v jq >/dev/null 2>&1; then
  FIRST_ID="$(echo "$LIST_JSON" | jq -r '.data[0].noti_id // empty')"
else
  FIRST_ID="$(python -c "import json,sys; d=json.loads(sys.stdin.read()).get('data') or []; print(d[0].get('noti_id','') if d else '')" <<<"$LIST_JSON")"
fi

if [[ -n "$FIRST_ID" ]]; then
  curl -sS -X POST "$BACKEND_URL/notifications/read" \
    -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' \
    -d "{\"noti_ids\":[$FIRST_ID]}" >/dev/null
  echo "[demo] marked read noti_id=$FIRST_ID"
else
  echo "[demo] no notifications to mark read"
fi

# Unread-only
UNREAD_JSON="$(curl -sS "$BACKEND_URL/notifications?unread_only=true&limit=50&offset=0" -H "Authorization: Bearer $TOKEN")"
echo "[demo] unread response: $UNREAD_JSON" | sed -e 's/"token":"[^"]*"/"token":"***"/g' >/dev/null || true
echo "[demo] done"

