"""Verify the delivered Windows backend without sending keyboard or mouse events."""
import json
from pathlib import Path
import subprocess
import sys


def verify(root):
    app = root / 'build/app/win-unpacked'
    original = root / 'build/dist/Macro'
    target = app / 'resources/macro'
    exe = target / 'Macro.exe'
    for file in (app / 'Cryss.exe', app / 'resources/app.asar', exe, target / 'mavuika.json'):
        if not file.is_file():
            raise FileNotFoundError(str(file))
    if (original / 'Macro.exe').read_bytes() != exe.read_bytes():
        raise RuntimeError('Packaged Macro.exe differs from the new build')
    for button, vk in [('mouse_3', 5), ('mouse_4', 6)]:
        config = dict(FPS=60, customCombos=[],
                      comboSignKeys={'C0:  Combo Skirk C0 EQA 60fps': button})
        result = subprocess.run([str(exe), '--check-package'], cwd=target,
                                input=json.dumps(config).encode() + b'\n',
                                capture_output=True, timeout=30)
        expected = f'CHECK OK {vk}'.encode()
        if result.returncode or expected not in result.stdout.splitlines():
            details = (result.stdout + result.stderr).decode('utf-8', 'replace')
            raise RuntimeError(f'{button} exited {result.returncode}: {details[-1800:]}')
        print(f'Macro.exe OK - Mouse {vk-1}')


if __name__ == '__main__':
    try:
        verify(Path(__file__).resolve().parent)
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exc:
        sys.exit(f'PACKAGE CHECK FAILED: {exc}')
