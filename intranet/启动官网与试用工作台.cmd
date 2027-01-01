@echo off
setlocal
cd /d "%~dp0"
if not exist "..\.venv\Scripts\python.exe" (
  echo Please run setup.cmd first.
  pause
  exit /b 1
)
if not exist "..\docs\index.html" (
  echo Please run build_site.py from the project directory first.
  pause
  exit /b 1
)
"..\.venv\Scripts\python.exe" -X utf8 serve.py --trial --showcase
if errorlevel 1 pause
