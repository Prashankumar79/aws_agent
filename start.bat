@echo off
echo Starting ArchLens...

echo Starting backend server...
start /B python archlens-backend\run.py
timeout /t 3 /nobreak >nul

echo Backend started on http://localhost:8000
echo Starting frontend server...
cd frontend
npm run dev

echo Stopping backend...
taskkill /F /IM python.exe >nul 2>&1
echo ArchLens stopped.
