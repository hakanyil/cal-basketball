@echo off
rem Basket istatistik sitesi - yerel sunucu
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
    ".venv\Scripts\python.exe" -m pip install -q -r requirements.txt
)
start "" "http://127.0.0.1:8770"
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8770
pause
