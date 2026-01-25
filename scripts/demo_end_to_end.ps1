$ErrorActionPreference = "Stop"

# End-to-end capstone demo (PowerShell)
#
# Prereqs:
# - Backend running at BACKEND_URL (default http://127.0.0.1:9999)
# - Database seeded with required users/roles/permissions (see backend/src/scripts/seed_mvp.py)
# - (Optional) Start AI worker in another terminal:
#     cd backend\src
#     ..\..\.venv\Scripts\python -m scripts.ai_worker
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

function Require-Env($name) {
  if (-not $env:$name) { throw "Missing env var: $name" }
}

$backendUrl = $env:BACKEND_URL
if (-not $backendUrl) { $backendUrl = "http://127.0.0.1:9999" }

Require-Env "LECTURER_USER"; Require-Env "LECTURER_PASS"
Require-Env "HOD_USER"; Require-Env "HOD_PASS"
Require-Env "AA_USER"; Require-Env "AA_PASS"
Require-Env "ADMIN_USER"; Require-Env "ADMIN_PASS"
Require-Env "STUDENT_USER"; Require-Env "STUDENT_PASS"

$subjectId = if ($env:SUBJECT_ID) { [int]$env:SUBJECT_ID } else { 1 }
$programId = if ($env:PROGRAM_ID) { [int]$env:PROGRAM_ID } else { 1 }

function Login($username, $password) {
  $body = @{ username = $username; password = $password } | ConvertTo-Json
  $resp = Invoke-RestMethod -Method Post -Uri "$backendUrl/auth/login" -Body $body -ContentType "application/json"
  if (-not $resp.success) { throw "Login failed: $($resp.message)" }
  return $resp.data.token
}

function PostJson($path, $token, $bodyObj) {
  $body = $bodyObj | ConvertTo-Json -Depth 10
  return Invoke-RestMethod -Method Post -Uri "$backendUrl$path" -Headers @{ Authorization = "Bearer $token" } -Body $body -ContentType "application/json"
}

function GetJson($path, $token) {
  return Invoke-RestMethod -Method Get -Uri "$backendUrl$path" -Headers @{ Authorization = "Bearer $token" }
}

Write-Host "[demo] backendUrl=$backendUrl"

# 1) Login as each role
$lecturerToken = Login $env:LECTURER_USER $env:LECTURER_PASS
$hodToken = Login $env:HOD_USER $env:HOD_PASS
$aaToken = Login $env:AA_USER $env:AA_PASS
$adminToken = Login $env:ADMIN_USER $env:ADMIN_PASS
$studentToken = Login $env:STUDENT_USER $env:STUDENT_PASS
Write-Host "[demo] logins OK"

# 2) Lecturer creates draft
$draftResp = PostJson "/syllabi/" $lecturerToken @{ subject_id = $subjectId; program_id = $programId }
$syllabusId = $draftResp.data.syllabus_id
$versionId = $draftResp.data.draft_version_id
Write-Host "[demo] created draft syllabusId=$syllabusId versionId=$versionId"

# 3) Lecturer submit
PostJson "/syllabi/$syllabusId/submit" $lecturerToken @{}
Write-Host "[demo] submitted"

# 4) HOD approve
PostJson "/syllabi/$syllabusId/hod/approve" $hodToken @{}
Write-Host "[demo] hod approved"

# 5) AA approve
PostJson "/syllabi/$syllabusId/aa/approve" $aaToken @{}
Write-Host "[demo] aa approved"

# 6) Admin publish
PostJson "/syllabi/$syllabusId/publish" $adminToken @{}
Write-Host "[demo] published"

# 7) Student view published syllabus
$public = Invoke-RestMethod -Method Get -Uri "$backendUrl/public/syllabi/$syllabusId"
if (-not $public.success) { throw "Public syllabus fetch failed: $($public.message)" }
Write-Host "[demo] student can view published syllabus"

# 8) Student subscribe + duplicate subscribe should 409/MSG07
PostJson "/public/syllabi/$syllabusId/subscribe" $studentToken @{} | Out-Null
Write-Host "[demo] subscribed"

try {
  PostJson "/public/syllabi/$syllabusId/subscribe" $studentToken @{} | Out-Null
  throw "Expected duplicate subscribe to fail but it succeeded"
} catch {
  $msg = $_.Exception.Message
  Write-Host "[demo] duplicate subscribe rejected (expected): $msg"
}

# 9) Student feedback (published only)
PostJson "/public/syllabi/$syllabusId/feedback" $studentToken @{ content = "Demo feedback"; rating = 4 } | Out-Null
Write-Host "[demo] feedback submitted"

# 10) Trigger AI summary job + poll status
$jobBody = @{ version_id = $versionId } | ConvertTo-Json
if ($env:INTERNAL_AI_TOKEN) {
  $jobResp = Invoke-RestMethod -Method Post -Uri "$backendUrl/ai/summary" -Headers @{ "X-Internal-AI-Token" = $env:INTERNAL_AI_TOKEN } -Body $jobBody -ContentType "application/json"
} else {
  # Fallback: try as admin (requires AI_SUMMARY_REQUEST permission for admin role)
  $jobResp = Invoke-RestMethod -Method Post -Uri "$backendUrl/ai/summary" -Headers @{ Authorization = "Bearer $adminToken" } -Body $jobBody -ContentType "application/json"
}
$jobId = $jobResp.data.job_id
Write-Host "[demo] ai job created jobId=$jobId (run ai_worker if it stays PENDING)"

$deadline = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 2
  $job = GetJson "/ai/jobs/$jobId" $adminToken
  $status = $job.data.status
  Write-Host "[demo] ai job status=$status"
  if ($status -eq "SUCCEEDED") {
    $text = $job.data.summary.summary_text
    Write-Host ("[demo] ai summary: {0}" -f ($text.Substring(0, [Math]::Min(120, $text.Length))))
    break
  }
  if ($status -eq "FAILED") {
    throw "AI job failed"
  }
}

# 11) Notifications (lecturer)
$noti = GetJson "/notifications?unread_only=true&limit=50&offset=0" $lecturerToken
$count = ($noti.data | Measure-Object).Count
Write-Host "[demo] lecturer unread notifications=$count"

# 12) Admin audit logs
$logs = GetJson "/admin/audit-logs?limit=20" $adminToken
Write-Host ("[demo] audit logs returned={0}" -f (($logs.data | Measure-Object).Count))

Write-Host "[demo] DONE"

