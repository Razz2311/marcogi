"""Install the incremental Classic overlay and the official PresentMon console."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.request

base = Path(__file__).resolve().parent
patch = str(base / 'cryss-fps.patch')
game = Path.cwd()
if not (game / 'src/UI/classic/index.html').is_file():
    sys.exit('Open PowerShell in the CUTTOOL Classic project before installing.')
def git(*args, **kw):
    return subprocess.run(['git','apply', *args, patch], **kw)

applied = git('--check', '--reverse', stderr=subprocess.DEVNULL).returncode == 0
if not applied and git('--check').returncode:
    sys.exit('Patch does not match. No source files changed.')
name = 'PresentMon-2.3.1-x64.exe'
folder = Path(os.environ['LOCALAPPDATA']) / 'CryssFPS'
folder.mkdir(exist_ok=True)
url = 'https://github.com/GameTechDev/PresentMon/releases/download/v2.3.1/' + name
print('Downloading', url)
with urllib.request.urlopen(url,timeout=60) as response:
    data = response.read(64*1024*1024)
if data[:2]!=b'MZ' or len(data)<100000 or len(data)>=64*1024*1024:
    sys.exit('Invalid PresentMon download.')
sha = hashlib.sha256(data).hexdigest()
try:
    api = 'https://api.github.com/repos/GameTechDev/PresentMon/releases/tags/v2.3.1'
    with urllib.request.urlopen(api, timeout=12) as response:
        assets = json.load(response)['assets']
    digest = next((item.get('digest') for item in assets if item['name']==name), None)
except (OSError, ValueError, KeyError):
    digest = None
if digest and digest.lower() != 'sha256:'+sha:
    sys.exit('PresentMon checksum mismatch.')
if not digest:
    print('No release checksum available. HTTPS download, SHA256:', sha)
tmp = folder / (name + '.tmp')
tmp.write_bytes(data)
tmp.replace(folder / name)
if not applied:
    git(check=True)
print('OK - FPS overlay installed. Start Cryss with pnpm.cmd --dir src/UI start')
