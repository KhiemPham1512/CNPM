Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Run from anywhere
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path          # backend/src/scripts
$repoRoot  = Resolve-Path (Join-Path $scriptDir "..\\..\\..")         # repo root
$backendSrc = Join-Path $repoRoot "backend\\src"
$venvPath  = Join-Path $repoRoot ".venv"

Write-Host "[bootstrap] repoRoot=$repoRoot"

# Create venv if needed
if (-not (Test-Path $venvPath)) {
  Write-Host "[bootstrap] Creating venv at $venvPath"
  python -m venv $venvPath
}

# Activate venv
$activate = Join-Path $venvPath "Scripts\\Activate.ps1"
Write-Host "[bootstrap] Activating venv"
. $activate

# Install deps
Write-Host "[bootstrap] Installing backend dependencies"
pip install -r (Join-Path $backendSrc "requirements.txt")

# Ensure backend/.env exists (do NOT write secrets)
$envExample = Join-Path $repoRoot "backend\\.env.example"
$envFile    = Join-Path $repoRoot "backend\\.env"
if (-not (Test-Path $envFile)) {
  Write-Host "[bootstrap] Creating backend/.env from .env.example (edit values before running in prod)"
  Copy-Item -Force $envExample $envFile
}

# Run backend
Write-Host "[bootstrap] Starting backend at http://127.0.0.1:9999"
Set-Location $backendSrc
python app.py

