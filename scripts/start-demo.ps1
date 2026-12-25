# ResQ-Nova Windows PowerShell Demo Startup Script
# Team Nova Minds — Road Safety Hackathon 2027 (IIT Madras)
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Write-Host "=== Starting ResQ-Nova Local Demo ===" -ForegroundColor Cyan

$VenvPython = Join-Path $Root "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "Creating backend virtual environment with uv..." -ForegroundColor Yellow
    uv venv (Join-Path $Root "backend\.venv")
    uv pip install --python $VenvPython -r (Join-Path $Root "backend\requirements.txt")
}

if (-not (Test-Path (Join-Path $Root "machine-learning\models\crash_severity_model.json"))) {
    Write-Host "Training synthetic crash ML pipeline..." -ForegroundColor Yellow
    & $VenvPython (Join-Path $Root "machine-learning\training\train_models.py")
}

Write-Host "Ensuring fictional Chennai seed dataset exists..." -ForegroundColor Green
& $VenvPython (Join-Path $Root "scripts\seed-data.py")

if (-not (Test-Path (Join-Path $Root "frontend\node_modules"))) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    npm --prefix (Join-Path $Root "frontend") install
}

Write-Host "Starting FastAPI backend on http://localhost:8000 (Swagger: /docs)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

Start-Sleep -Seconds 2

Write-Host "Starting React + Vite frontend on http://localhost:5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm run dev"

Write-Host "`nResQ-Nova is launching!" -ForegroundColor Green
Write-Host "  Web App:      http://localhost:5173"
Write-Host "  Backend API:  http://localhost:8000"
Write-Host "  Swagger Docs: http://localhost:8000/docs"
Write-Host "  Demo Login:   dispatcher@resqnova.demo / DemoPassword@2027 (or 1-click Demo buttons)"
