#!/usr/bin/env bash
# Demo: DRAFT syllabus attachment flow (login -> create draft -> upload file -> list files)
#
# Prereqs:
# - Backend running at BACKEND_URL (default http://127.0.0.1:9999)
# - FILE_STORAGE_ENABLED=true, Supabase configured (see docs/07_file_storage_supabase.md)
# - DB seeded (e.g. backend/src/scripts/seed_mvp.py)
#
# Env: LECTURER_USER, LECTURER_PASS (required). Optional: BACKEND_URL, SUBJECT_ID, PROGRAM_ID.

set -euo pipefail

BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:9999}"
SUBJECT_ID="${SUBJECT_ID:-1}"
PROGRAM_ID="${PROGRAM_ID:-1}"

req_env() { [[ -n "${!1:-}" ]] || { echo "Missing env var: $1" >&2; exit 1; }; }
req_env LECTURER_USER
req_env LECTURER_PASS

# Minimal PDF (valid header)
SAMPLE_PDF="/tmp/demo_upload_sample_$$.pdf"
printf '%%PDF-1.4\n%%\xe2\xe3\xcf\xd3\n' > "$SAMPLE_PDF"
trap "rm -f '$SAMPLE_PDF'" EXIT

json_get() {
  local path="$1" token="$2"
  curl -sS "$BACKEND_URL$path" -H "Authorization: Bearer $token"
}

json_post() {
  local path="$1" token="$2" body="$3"
  curl -sS -X POST "$BACKEND_URL$path" \
    -H "Authorization: Bearer $token" \
    -H "Content-Type: application/json" \
    -d "$body"
}

login() {
  local u="$1" p="$2"
  local resp
  resp="$(curl -sS -X POST "$BACKEND_URL/auth/login" -H "Content-Type: application/json" -d "{\"username\":\"$u\",\"password\":\"$p\"}")"
  if command -v jq >/dev/null 2>&1; then
    echo "$resp" | jq -r '.data.token'
  else
    python3 -c "import json,sys; print(json.load(sys.stdin).get('data',{}).get('token',''))" <<<"$resp"
  fi
}

echo "[demo] 1. Health check"
health="$(curl -sS "$BACKEND_URL/files/health")"
if command -v jq >/dev/null 2>&1; then
  enabled="$(echo "$health" | jq -r '.data.enabled')"
  configured="$(echo "$health" | jq -r '.data.configured')"
else
  enabled="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('enabled',False))" <<<"$health")"
  configured="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('configured',False))" <<<"$health")"
fi
echo "[demo]   enabled=$enabled configured=$configured"
if [[ "$enabled" != "true" ]]; then
  echo "File storage is disabled. Set FILE_STORAGE_ENABLED=true and Supabase env vars." >&2
  exit 1
fi

echo "[demo] 2. Login as lecturer"
token="$(login "$LECTURER_USER" "$LECTURER_PASS")"
echo "[demo]   token obtained"

echo "[demo] 3. Create draft syllabus"
draft_resp="$(json_post "/syllabi/" "$token" "{\"subject_id\":$SUBJECT_ID,\"program_id\":$PROGRAM_ID}")"
if command -v jq >/dev/null 2>&1; then
  syllabus_id="$(echo "$draft_resp" | jq -r '.data.syllabus_id')"
  version_id="$(echo "$draft_resp" | jq -r '.data.draft_version_id')"
else
  syllabus_id="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('syllabus_id'))" <<<"$draft_resp")"
  version_id="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('draft_version_id'))" <<<"$draft_resp")"
fi
echo "[demo]   syllabus_id=$syllabus_id draft_version_id=$version_id"

echo "[demo] 4. Upload file (multipart)"
upload_resp="$(curl -sS -X POST "$BACKEND_URL/files/upload" \
  -H "Authorization: Bearer $token" \
  -F "file=@$SAMPLE_PDF" \
  -F "version_id=$version_id")"
if command -v jq >/dev/null 2>&1; then
  success="$(echo "$upload_resp" | jq -r '.success')"
  file_id="$(echo "$upload_resp" | jq -r '.data.file_id')"
  object_key="$(echo "$upload_resp" | jq -r '.data.object_key // .data.object_path')"
  size_bytes="$(echo "$upload_resp" | jq -r '.data.size_bytes // .data.size')"
else
  success="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('success',False))" <<<"$upload_resp")"
  file_id="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('file_id'))" <<<"$upload_resp")"
  object_key="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('object_key') or d.get('data',{}).get('object_path',''))" <<<"$upload_resp")"
  size_bytes="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('data',{}).get('size_bytes') or d.get('data',{}).get('size',''))" <<<"$upload_resp")"
fi
if [[ "$success" != "True" && "$success" != "true" ]]; then
  echo "Upload failed: $upload_resp" >&2
  exit 1
fi
echo "[demo]   file_id=$file_id object_key=$object_key size=$size_bytes"

echo "[demo] 5. List files for version"
list_resp="$(json_get "/files/version/$version_id" "$token")"
if command -v jq >/dev/null 2>&1; then
  list_success="$(echo "$list_resp" | jq -r '.success')"
  count="$(echo "$list_resp" | jq -r '.data | length')"
  first_file="$(echo "$list_resp" | jq -r '.data[0].original_filename // empty')"
  first_created="$(echo "$list_resp" | jq -r '.data[0].created_at // empty')"
else
  list_success="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('success',False))" <<<"$list_resp")"
  count="$(python3 -c "import json,sys; d=json.load(sys.stdin); print(len(d.get('data',[])))" <<<"$list_resp")"
  first_file="$(python3 -c "import json,sys; d=json.load(sys.stdin); a=d.get('data',[]); print(a[0].get('original_filename','') if a else '')" <<<"$list_resp")"
  first_created="$(python3 -c "import json,sys; d=json.load(sys.stdin); a=d.get('data',[]); print(a[0].get('created_at','') if a else '')" <<<"$list_resp")"
fi
echo "[demo]   files count=$count"
[[ -n "$first_file" ]] && echo "[demo]   first: filename=$first_file created_at=$first_created"

echo "[demo] Done. End-to-end attachment flow verified."
