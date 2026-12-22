$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$logs=New-Item -ItemType Directory -Force -Path logs
if (!(Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue)){& .\scripts\mysql-local.ps1}
$python=Join-Path $PWD '.venv\Scripts\python.exe'
if (!(Test-Path $python)){
    python -m venv .venv
    & $python -m pip install -r ttnn-be\requirements.txt
}
& $python ttnn-be\manage.py migrate
if ($LASTEXITCODE){throw 'Database setup failed'}
& $python ttnn-be\manage.py seed_demo
if ($LASTEXITCODE){throw 'Demo setup failed'}
if (!(Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)){
    Start-Process $python -ArgumentList 'ttnn-be/main.py --noreload' -WindowStyle Hidden -RedirectStandardError "$logs\backend.log"
}
Set-Location ttnn-fe
if (!(Test-Path node_modules)){npm.cmd ci}
if (!(Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue)){
    Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js' -WindowStyle Hidden -RedirectStandardOutput "$logs\frontend.log"
}
Write-Output 'http://127.0.0.1:5173'
