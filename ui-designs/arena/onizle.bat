@echo off
rem CAL Basketball Arena Tasarimi Onizleme (port 8777)
cd /d "%~dp0"
start "" "http://127.0.0.1:8777"
if exist "..\..\.venv\Scripts\python.exe" (
    "..\..\.venv\Scripts\python.exe" preview_server.py
) else (
    python preview_server.py
)
pause
