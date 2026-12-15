@echo off
rem CAL Basketball V1 Cinema Scroll Onizleme (port 8775)
cd /d "%~dp0"
start "" "http://127.0.0.1:8775"
if exist "..\..\.venv\Scripts\python.exe" (
    "..\..\.venv\Scripts\python.exe" preview_server.py
) else (
    python preview_server.py
)
pause
