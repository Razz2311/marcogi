@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PY=python"
if not defined VIRTUAL_ENV if exist ".venv\Scripts\python.exe" set "PY=%CD%\.venv\Scripts\python.exe"
"%PY%" -c "import sys, PyInstaller, pynput; print('Building with',sys.executable)" || exit /b 1
"%PY%" -m PyInstaller --clean --noconfirm --onedir --console --name Macro --distpath build\dist --workpath build\tmp --specpath build --hidden-import pynput.keyboard._win32 --hidden-import pynput.mouse._win32 --hidden-import pynput._util.win32 --hidden-import fps_monitor src\macro\main.py || exit /b 1
copy /Y src\macro\mavuika.json build\dist\Macro\mavuika.json || exit /b 1
call pnpm.cmd --dir src\UI package:win || exit /b 1
"%PY%" verify_package.py || exit /b 1
echo Build OK: "%CD%\build\app\win-unpacked\Cryss.exe"
