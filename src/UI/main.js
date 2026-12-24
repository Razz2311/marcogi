const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');


let mainWin = null;

// ── Debug log file ────────────────────────────────────────────────────────────
const LOG_DIR  = app.getPath('userData');
const LOG_FILE = path.join(LOG_DIR, 'electron-debug.log');

function ensureLogDir() {
    try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch {}
}

function logE(msg) {
    const ts  = new Date().toISOString();
    const line = `[${ts}] ${msg}\n`;
    console.log(line.trim());
    try { fs.appendFileSync(LOG_FILE, line, 'utf8'); } catch {}
}

// ── Single Instance Lock ──────────────────────────────────────────────────────
const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
    ensureLogDir();
    logE('Đã có phiên bản ứng dụng đang chạy. Tự động chuyển sang cửa sổ đang chạy và thoát phiên bản mới.');
    app.exit(0);
}

function getAppIconPath() {
    const rootIcon = path.join(__dirname, 'icon.png');
    if (fs.existsSync(rootIcon)) return rootIcon;
    const assetsIcon = path.join(__dirname, 'assets', 'icon.png');
    if (fs.existsSync(assetsIcon)) return assetsIcon;
    return rootIcon;
}

function showMainWindow() {
    if (!mainWin || mainWin.isDestroyed()) return;
    if (mainWin.isMinimized()) {
        mainWin.restore();
    }
    if (!mainWin.isVisible()) {
        if (app.isPackaged) mainWin.setTitle('Cryss · EXE 02')
        mainWin.show();
    }
    mainWin.focus();
    if (typeof mainWin.moveTop === 'function') {
        try { mainWin.moveTop(); } catch {}
    }
}

app.on('second-instance', () => {
    showMainWindow();
});

const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
let backend = null

function stopPython() {
    const child = backend
    if (!child) return Promise.resolve()
    child.stdin.end()
    return new Promise(resolve => child.once('close', resolve))
}

ipcMain.handle('macro-stop', stopPython)
ipcMain.handle('macro-start', async (event, config) => {
    if (event.sender !== mainWin.webContents || backend) throw Error('Phiên đang chạy')
    if (process.platform !== 'win32') throw Error('Bản giao diện này cần Windows')
    const command = app.isPackaged ? path.join(process.resourcesPath, 'macro', 'Macro.exe') : 'python'
    const args = app.isPackaged ? [] : ['-u', path.join(__dirname, '../macro/main.py')]
    logE('RUN ' + command)
    if (app.isPackaged && !fs.existsSync(command)) {
        logE('Missing ' + command)
        throw Error('Thiếu ' + command + '. Hãy đóng gói lại toàn bộ ứng dụng.')
    }
    const child = backend = spawn(command, args, {
        windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
        cwd: app.isPackaged ? path.dirname(command) : undefined
    })
    let error = ''
    child.stderr.on('data', data => { error = (error + data.toString()).slice(-800) })
    child.on('error', err => { error = err.message })
    child.stdin.on('error', err => { error = err.message })
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            error = 'Python khởi động quá lâu'
            child.kill()
        }, 30000)
        createInterface({ input: child.stdout }).on('line', line => {
            if (line === 'READY') {
                clearTimeout(timer)
                logE('Macro READY')
                resolve(true)
            } else {
                try {
                    const msg = JSON.parse(line)
                    if (typeof msg.error === 'string') error = msg.error
                    if (typeof msg.status === 'string' && backend === child && mainWin && !mainWin.isDestroyed())
                        mainWin.webContents.send('macro-status', msg.status)
                } catch { logE(line) }
            }
        })
        child.once('close', code => {
            clearTimeout(timer)
            backend = null
            if (code && !error) error = 'Python đã thoát với mã ' + code
            logE('Macro exit ' + code + ' ' + error)
            reject(Error(error || 'Đã dừng'))
            if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('macro-ended', error)
        })
        child.stdin.write(JSON.stringify(config) + '\n')
    })
})
app.on('before-quit', stopPython)

async function createWindow() {
    mainWin = new BrowserWindow({
        width: 960,
        height: 620,
        backgroundColor: '#090d16',
        icon: getAppIconPath(),
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    mainWin.webContents.setWindowOpenHandler(() => ({action: 'deny'}))
    mainWin.webContents.on('did-start-navigation', stopPython)
    mainWin.webContents.on('render-process-gone', stopPython)
    mainWin.on('closed', stopPython)
    if (process.platform === 'win32') require('./classic/overlay')(mainWin, logE)
    mainWin.loadFile('classic/index.html');
    mainWin.removeMenu();

    mainWin.once('ready-to-show', () => {
        if (app.isPackaged) mainWin.setTitle('Cryss · EXE 02')
        mainWin.show();
    });

    mainWin.webContents.on('will-navigate', (event, url) => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            event.preventDefault();
        }
    });

    mainWin.webContents.on('render-process-gone', (event, details) => {
        logE(`Renderer crashed: reason=${details.reason}, exitCode=${details.exitCode}`);
        if (details.reason === 'killed' || details.reason === 'oom') {
            setTimeout(() => { try { mainWin.reload(); } catch {} }, 1000);
        } else {
            dialog.showErrorBox(
                'Renderer Crash',
                `Giao diện bị crash:\nReason: ${details.reason}\nExitCode: ${details.exitCode}`
            );
        }
    });
}

app.whenReady().then(async () => {
    ensureLogDir();
    logE(`Log file: ${LOG_FILE}`);

    await createWindow();

    app.on('activate', () => {
        if (mainWin && !mainWin.isDestroyed()) {
            showMainWindow();
        } else if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    app.quit();
});
