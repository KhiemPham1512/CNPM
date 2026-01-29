# Demo: DRAFT syllabus attachment flow (login -> create draft -> upload file -> list files)
#
# Prereqs:
# - Backend running at BACKEND_URL (default http://127.0.0.1:9999)
# - FILE_STORAGE_ENABLED=true, Supabase configured (see docs/07_file_storage_supabase.md)
# - DB seeded (e.g. backend/src/scripts/seed_mvp.py)
#
# Env: LECTURER_USER, LECTURER_PASS (required). Optional: BACKEND_URL, SUBJECT_ID, PROGRAM_ID.

$ErrorActionPreference = "Stop"

$backendUrl = if ($env:BACKEND_URL) { $env:BACKEND_URL } else { "http://127.0.0.1:9999" }
if (-not $env:LECTURER_USER -or -not $env:LECTURER_PASS) {
  Write-Error "Set LECTURER_USER and LECTURER_PASS"
}
$subjectId = if ($env:SUBJECT_ID) { [int]$env:SUBJECT_ID } else { 1 }
$programId = if ($env:PROGRAM_ID) { [int]$env:PROGRAM_ID } else { 1 }

# Minimal PDF bytes (valid minimal PDF)
$pdfBytes = [byte[]](0x25,0x50,0x44,0x46,0x2D,0x31,0x2E,0x34,0x0A,0x25,0xE2,0xE3,0xCF,0xD3,0x0A)
$samplePath = Join-Path $env:TEMP "demo_upload_sample.pdf"
[System.IO.File]::WriteAllBytes($samplePath, $pdfBytes)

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

Write-Host "[demo] 1. Health check"
$health = Invoke-RestMethod -Method Get -Uri "$backendUrl/files/health"
if (-not $health.data.enabled) {
  Write-Error "File storage is disabled. Set FILE_STORAGE_ENABLED=true and Supabase env vars."
}
Write-Host "[demo]   enabled=$($health.data.enabled) configured=$($health.data.configured)"

Write-Host "[demo] 2. Login as lecturer"
$token = Login $env:LECTURER_USER $env:LECTURER_PASS
Write-Host "[demo]   token obtained"

Write-Host "[demo] 3. Create draft syllabus"
$draftResp = PostJson "/syllabi/" $token @{ subject_id = $subjectId; program_id = $programId }
$syllabusId = $draftResp.data.syllabus_id
$versionId = $draftResp.data.draft_version_id
Write-Host "[demo]   syllabus_id=$syllabusId draft_version_id=$versionId"

Write-Host "[demo] 4. Upload file (multipart)"
# Prefer curl.exe for reliable multipart upload on Windows
$curlExe = Get-Command curl.exe -ErrorAction SilentlyContinue
if ($curlExe) {
  $uploadJson = & curl.exe -sS -X POST "$backendUrl/files/upload" `
    -H "Authorization: Bearer $token" `
    -F "file=@$samplePath" `
    -F "version_id=$versionId"
  $uploadResp = $uploadJson | ConvertFrom-Json
} else {
  # Fallback: Invoke-WebRequest with -Form (PS 6+)
  $form = @{
    file = Get-Item -LiteralPath $samplePath
    version_id = $versionId
  }
  $uploadResp = Invoke-RestMethod -Method Post -Uri "$backendUrl/files/upload" `
    -Headers @{ Authorization = "Bearer $token" } `
    -Form $form
}
if (-not $uploadResp.success) { throw "Upload failed: $($uploadResp.message)" }
$fileId = $uploadResp.data.file_id
Write-Host "[demo]   file_id=$fileId object_key=$($uploadResp.data.object_key) size=$($uploadResp.data.size_bytes)"

Write-Host "[demo] 5. List files for version"
$listResp = GetJson "/files/version/$versionId" $token
if (-not $listResp.success) { throw "List failed: $($listResp.message)" }
$count = $listResp.data.Count
Write-Host "[demo]   files count=$count"
if ($count -gt 0) {
  $first = $listResp.data[0]
  Write-Host "[demo]   first: file_id=$($first.file_id) filename=$($first.original_filename) created_at=$($first.created_at)"
}

Remove-Item -Path $samplePath -ErrorAction SilentlyContinue
Write-Host "[demo] Done. End-to-end attachment flow verified."
