# ArchLens Startup Script
# Runs both backend and frontend together

Write-Host "Starting ArchLens..." -ForegroundColor Green

# Start Backend
Write-Host "Starting backend server..." -ForegroundColor Yellow
$backendProcess = Start-Process -FilePath "python" -ArgumentList "archlens-backend/run.py" -WorkingDirectory (Get-Location) -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 3

# Check if backend is running
if ($backendProcess.HasExited) {
    Write-Host "Backend failed to start. Check for errors." -ForegroundColor Red
    exit 1
}

Write-Host "Backend started on http://localhost:8000" -ForegroundColor Green

# Start Frontend
Write-Host "Starting frontend server..." -ForegroundColor Yellow
Set-Location frontend
npm run dev

# Cleanup when frontend exits
Write-Host "Stopping backend..." -ForegroundColor Yellow
Stop-Process -Id $backendProcess.Id -Force
Write-Host "ArchLens stopped." -ForegroundColor Green
