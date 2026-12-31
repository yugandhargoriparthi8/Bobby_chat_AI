@echo off
cd /d "%~dp0"
start "BOBBY Server" /min cmd /c "uvicorn main:app --host 127.0.0.1 --port 8000 > bobby.log 2>&1"
timeout /t 2 >nul
start "" http://127.0.0.1:8000
