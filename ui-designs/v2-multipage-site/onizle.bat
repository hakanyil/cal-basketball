@echo off
rem CAL Basketball V2 Cok Sayfali 3B Site Onizleme (port 8776)
cd /d "%~dp0"
start "" "http://127.0.0.1:8776"
if exist "..\..\.venv\Scripts\python.exe" (
    "..\..\.venv\Scripts\python.exe" preview_server.py
) else (
    python preview_server.py
)
pause
