@echo off
rem Basket istatistik sitesi - yayinlanacak kopyayi "yayin" klasorune hazirlar
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
    ".venv\Scripts\python.exe" -m pip install -q -r requirements.txt
)
".venv\Scripts\python.exe" -m app.export
if not errorlevel 1 start "" explorer "%~dp0"
pause
