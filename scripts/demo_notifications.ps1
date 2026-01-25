$ErrorActionPreference = "Stop"

# Usage:
#   $env:BACKEND_URL = "http://127.0.0.1:9999"
#   $env:USERNAME = "admin"
#   $env:PASSWORD = "admin123"
#   .\scripts\demo_notifications.ps1

$backendUrl = $env:BACKEND_URL
if (-not $backendUrl) { $backendUrl = "http://127.0.0.1:9999" }

$username = $env:USERNAME
$password = $env:PASSWORD
if (-not $username -or -not $password) {
  throw "Set USERNAME and PASSWORD env vars (e.g. admin/admin123) before running."
}

Write-Host "[demo] backendUrl=$backendUrl"

# 1) Login
$loginBody = @{ username = $username; password = $password } | ConvertTo-Json
$loginResp = Invoke-RestMethod -Method Post -Uri "$backendUrl/auth/login" -Body $loginBody -ContentType "application/json"
if (-not $loginResp.success) { throw "Login failed: $($loginResp.message)" }

$token = $loginResp.data.token
if (-not $token) { throw "Missing token in login response" }
Write-Host "[demo] login OK"

$headers = @{ Authorization = "Bearer $token" }

# 2) List notifications
$listResp = Invoke-RestMethod -Method Get -Uri "$backendUrl/notifications?limit=50&offset=0" -Headers $headers
Write-Host ("[demo] notifications count={0}" -f ($listResp.data | Measure-Object).Count)

# 3) Mark first notification as read (if any)
if ($listResp.data -and $listResp.data.Count -gt 0) {
  $firstId = $listResp.data[0].noti_id
  $readBody = @{ noti_ids = @($firstId) } | ConvertTo-Json
  $readResp = Invoke-RestMethod -Method Post -Uri "$backendUrl/notifications/read" -Headers $headers -Body $readBody -ContentType "application/json"
  Write-Host ("[demo] marked read updated={0}" -f $readResp.data.updated)
} else {
  Write-Host "[demo] no notifications to mark read"
}

# 4) Unread-only list
$unreadResp = Invoke-RestMethod -Method Get -Uri "$backendUrl/notifications?unread_only=true&limit=50&offset=0" -Headers $headers
Write-Host ("[demo] unread count={0}" -f ($unreadResp.data | Measure-Object).Count)

