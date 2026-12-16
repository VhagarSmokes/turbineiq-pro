@echo off
cd /d "%~dp0"
py -3 -V >nul 2>&1
if not errorlevel 1 (
  py -3 preview.py
  exit /b
)
python -V >nul 2>&1
if not errorlevel 1 (
  python preview.py
  exit /b
)
echo Python unavailable. Opening the offline copy instead.
start "" "%~dp0offline.html"
