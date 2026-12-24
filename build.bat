@echo off
setlocal
cd /d "%~dp0"
python -m PyInstaller --clean --noconfirm --onedir --console --name Macro --distpath build\dist --workpath build\tmp --specpath build --hidden-import pynput.keyboard._win32 --hidden-import pynput.mouse._win32 src\macro\main.py || exit /b 1
copy /Y src\macro\mavuika.json build\dist\Macro\mavuika.json || exit /b 1
cd src\UI
call pnpm package:win || exit /b 1
echo Build OK: build\app\win-unpacked\Cryss.exe
