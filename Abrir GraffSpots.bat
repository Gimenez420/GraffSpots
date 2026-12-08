@echo off
setlocal
cd /d "%~dp0"

start "GraffSpots - servidor local" powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0server.ps1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:5080"

endlocal
