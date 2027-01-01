@echo off
setlocal
cd /d "%~dp0"
if not exist "..\.venv\Scripts\python.exe" python -m venv ..\.venv
if errorlevel 1 goto end
if exist "..\build_site.py" "..\.venv\Scripts\python.exe" -X utf8 "..\build_site.py"
if errorlevel 1 goto end
"..\.venv\Scripts\python.exe" -X utf8 -m pip install -r requirements.txt
if errorlevel 1 goto end
"..\.venv\Scripts\python.exe" -X utf8 install_cutout.py
if errorlevel 1 goto end
"..\.venv\Scripts\python.exe" -X utf8 manage.py check
:end
pause
