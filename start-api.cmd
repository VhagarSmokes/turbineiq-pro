@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3.15 -m venv .venv || py -3.12 -m venv .venv || python -m venv .venv || goto failed
)
if not exist ".venv\Scripts\python.exe" goto failed
".venv\Scripts\python.exe" setup_assets.py || goto failed
.venv\Scripts\python.exe -m pip install --disable-pip-version-check -r requirements.txt || goto failed
echo Open http://127.0.0.1:8000 when startup completes. Press Ctrl+C to stop.
".venv\Scripts\python.exe" -m uvicorn app:app --host 127.0.0.1 --port 8000
if errorlevel 1 goto failed
exit /b 0
:failed
echo API setup failed. Check Python 3.15 or 3.12 and check the messages above.
pause
exit /b 1
