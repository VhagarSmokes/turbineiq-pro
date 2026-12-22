@echo off
setlocal
cd /d "%~dp0"
set "runtime=python"
where py >nul 2>&1 && set "runtime=py -3"
if not exist "public\voice.bundle.js" (
  %runtime% setup_assets.py || goto failed
)
%runtime% preview.py
if not errorlevel 1 exit /b 0
:failed
if exist "offline.html" (
  start "" "%~dp0offline.html"
  exit /b 0
)
echo Preview unavailable. Check your network and Python installation.
pause
exit /b 1
