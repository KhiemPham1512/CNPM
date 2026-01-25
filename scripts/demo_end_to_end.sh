#!/usr/bin/env bash
set -euo pipefail

# End-to-end capstone demo (bash)
#
# Prereqs:
# - Backend running at BACKEND_URL (default http://127.0.0.1:9999)
# - DB seeded with users/roles/permissions (see backend/src/scripts/seed_mvp.py)
# - (Optional) run AI worker in another terminal:
#     cd backend/src
#     ../../.venv/bin/python -m scripts.ai_worker
#
# Env vars required:
#   BACKEND_URL
#   LECTURER_USER / LECTURER_PASS
#   HOD_USER      / HOD_PASS
#   AA_USER       / AA_PASS
#   ADMIN_USER    / ADMIN_PASS
#   STUDENT_USER  / STUDENT_PASS
#
# Optional:
#   INTERNAL_AI_TOKEN (if set, use internal AI auth for POST /ai/summary)
#   SUBJECT_ID (default 1)
#   PROGRAM_ID (default 1)

BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:9999}"
SUBJECT_ID="${SUBJECT_ID:-1}"
PROGRAM_ID="${PROGRAM_ID:-1}"

req_env() { [[ -n "${!1:-}" ]] || { echo "Missing env var: $1" >&2; exit 1; }; }
req_env LECTURER_USER; req_env LECTURER_PASS
req_env HOD_USER; req_env HOD_PASS
req_env AA_USER; req_env AA_PASS
req_env ADMIN_USER; req_env ADMIN_PASS
req_env STUDENT_USER; req_env STUDENT_PASS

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

extract() {
  local key="$1"
  if command -v jq >/dev/null 2>&1; then
    jq -r "$key"
  else
    python -c "import json,sys; d=json.loads(sys.stdin.read());\nprint(eval(\"d$key\"))" 2>/dev/null || true
  fi
}

login() {
  local u="$1" p="$2"
  local resp
  resp="$(curl -sS -X POST "$BACKEND_URL/auth/login" -H "Content-Type: application/json" -d "{\"username\":\"$u\",\"password\":\"$p\"}")"
  if command -v jq >/dev/null 2>&1; then
    echo "$resp" | jq -r '.data.token'
  else
    python -c "import json,sys; print(json.loads(sys.stdin.read()).get('data',{}).get('token',''))" <<<"$resp"
  fi
}

echo "[demo] backendUrl=$BACKEND_URL"

LECTURER_TOKEN="$(login "$LECTURER_USER" "$LECTURER_PASS")"
HOD_TOKEN="$(login "$HOD_USER" "$HOD_PASS")"
AA_TOKEN="$(login "$AA_USER" "$AA_PASS")"
ADMIN_TOKEN="$(login "$ADMIN_USER" "$ADMIN_PASS")"
STUDENT_TOKEN="$(login "$STUDENT_USER" "$STUDENT_PASS")"

[[ -n "$LECTURER_TOKEN" && "$LECTURER_TOKEN" != "null" ]] || { echo "Login failed" >&2; exit 1; }
echo "[demo] logins OK"

# Create draft
DRAFT_JSON="$(json_post "/syllabi/" "$LECTURER_TOKEN" "{\"subject_id\":$SUBJECT_ID,\"program_id\":$PROGRAM_ID}")"
SYLLABUS_ID="$(echo "$DRAFT_JSON" | (command -v jq >/dev/null 2>&1 && jq -r '.data.syllabus_id' || python -c "import json,sys; print(json.loads(sys.stdin.read())['data']['syllabus_id'])" ))"
VERSION_ID="$(echo "$DRAFT_JSON" | (command -v jq >/dev/null 2>&1 && jq -r '.data.draft_version_id' || python -c "import json,sys; print(json.loads(sys.stdin.read())['data']['draft_version_id'])" ))"
echo "[demo] created draft syllabusId=$SYLLABUS_ID versionId=$VERSION_ID"

# Submit → HOD approve → AA approve → Publish
json_post "/syllabi/$SYLLABUS_ID/submit" "$LECTURER_TOKEN" "{}" >/dev/null
echo "[demo] submitted"
json_post "/syllabi/$SYLLABUS_ID/hod/approve" "$HOD_TOKEN" "{}" >/dev/null
echo "[demo] hod approved"
json_post "/syllabi/$SYLLABUS_ID/aa/approve" "$AA_TOKEN" "{}" >/dev/null
echo "[demo] aa approved"
json_post "/syllabi/$SYLLABUS_ID/publish" "$ADMIN_TOKEN" "{}" >/dev/null
echo "[demo] published"

# Student view published
curl -sS "$BACKEND_URL/public/syllabi/$SYLLABUS_ID" >/dev/null
echo "[demo] student can view published syllabus"

# Subscribe + duplicate (expect 409 / MSG07)
json_post "/public/syllabi/$SYLLABUS_ID/subscribe" "$STUDENT_TOKEN" "{}" >/dev/null
echo "[demo] subscribed"

set +e
DUP_STATUS="$(curl -sS -o /tmp/dup.json -w "%{http_code}" -X POST "$BACKEND_URL/public/syllabi/$SYLLABUS_ID/subscribe" \
  -H "Authorization: Bearer $STUDENT_TOKEN" -H "Content-Type: application/json" -d "{}")"
set -e
echo "[demo] duplicate subscribe http=$DUP_STATUS (expected 409)"

# Feedback
json_post "/public/syllabi/$SYLLABUS_ID/feedback" "$STUDENT_TOKEN" "{\"content\":\"Demo feedback\",\"rating\":4}" >/dev/null
echo "[demo] feedback submitted"

# AI async job + poll
if [[ -n "${INTERNAL_AI_TOKEN:-}" ]]; then
  JOB_JSON="$(curl -sS -X POST "$BACKEND_URL/ai/summary" \
    -H "X-Internal-AI-Token: $INTERNAL_AI_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"version_id\":$VERSION_ID}")"
else
  # Fallback: try as admin (requires AI_SUMMARY_REQUEST permission for admin role)
  JOB_JSON="$(json_post "/ai/summary" "$ADMIN_TOKEN" "{\"version_id\":$VERSION_ID}")"
fi
JOB_ID="$(echo "$JOB_JSON" | (command -v jq >/dev/null 2>&1 && jq -r '.data.job_id' || python -c "import json,sys; print(json.loads(sys.stdin.read())['data']['job_id'])" ))"
echo "[demo] ai job created jobId=$JOB_ID (run ai_worker if it stays PENDING)"

for _i in $(seq 1 30); do
  sleep 2
  J="$(json_get "/ai/jobs/$JOB_ID" "$ADMIN_TOKEN")"
  STATUS="$(echo "$J" | (command -v jq >/dev/null 2>&1 && jq -r '.data.status' || python -c "import json,sys; print(json.loads(sys.stdin.read())['data']['status'])" ))"
  echo "[demo] ai job status=$STATUS"
  if [[ "$STATUS" == "SUCCEEDED" ]]; then
    break
  fi
  if [[ "$STATUS" == "FAILED" ]]; then
    echo "[demo] ai job failed" >&2
    exit 1
  fi
done

# Lecturer notifications
json_get "/notifications?unread_only=true&limit=50&offset=0" "$LECTURER_TOKEN" >/dev/null
echo "[demo] fetched lecturer notifications"

# Admin audit logs
json_get "/admin/audit-logs?limit=20" "$ADMIN_TOKEN" >/dev/null
echo "[demo] fetched audit logs"

echo "[demo] DONE"

