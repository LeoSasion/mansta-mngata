@echo off
setlocal
cd /d "%~dp0"
if not exist "..\.venv\Scripts\python.exe" (
 echo Please run setup.cmd first.
 pause
 exit /b 1
)
"..\.venv\Scripts\python.exe" -X utf8 serve.py --practice --open
if errorlevel 1 pause
