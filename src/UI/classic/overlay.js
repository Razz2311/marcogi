const {BrowserWindow, app, screen} = require('electron')
const path = require('node:path')
const {spawn} = require('node:child_process')
const {createInterface} = require('node:readline')

function start(log, onExit) {
    const hud = new BrowserWindow({
        show:false, width:128, height:36, frame:false, transparent:true,
        backgroundColor:'#00000000', focusable:false, skipTaskbar:true,
        resizable:false, hasShadow:false, fullscreenable:false,
        webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false,
            preload:path.join(__dirname,'fps-preload.js')}
    })
    hud.setIgnoreMouseEvents(true)
    hud.setAlwaysOnTop(true, 'screen-saver')
    let ready=false, previous='', updated=0
    hud.webContents.on('did-finish-load', () => {ready=true})
    hud.loadFile(path.join(__dirname,'fps.html'))
    const child = spawn(app.isPackaged ? path.join(process.resourcesPath,'macro','Macro.exe') : 'python',
        app.isPackaged ? ['--fps'] : ['-u',path.join(__dirname,'../../macro/main.py'),'--fps'],
        {windowsHide:true})
    const hide = () => {if (!hud.isDestroyed() && hud.isVisible()) hud.hide()}
    const timeout = setInterval(() => {if (Date.now()-updated > 700) hide()}, 250)
    child.stderr.on('data', data => log('FPS: '+data.toString().slice(-600)))
    child.on('error', e => log(e.message))
    child.stdin.on('error', e => log(e.message))
    const done = new Promise(resolve => child.once('close', () => {
        clearInterval(timeout)
        if (!hud.isDestroyed()) hud.destroy()
        resolve()
        onExit()
    }))
    let lastFailure = -Infinity
    const validPoint = n => Number.isFinite(n) && Math.abs(n) <= 2147483647
    createInterface({input:child.stdout}).on('line', line => {
        if (!ready || hud.isDestroyed()) return
        let data
        try {data=JSON.parse(line)} catch {return}
        if (!Array.isArray(data)) return hide()
        const [x,y,value]=data
        if (![x,y].every(validPoint) || typeof value !== 'string') return hide()
        try {
            // Fractional Windows DPI scales can produce non-integer DIP coordinates.
            const pos = screen.screenToDipPoint({x:Math.round(x),y:Math.round(y)})
            if (!pos || ![pos.x,pos.y].every(validPoint)) return hide()
            const left = Math.round(pos.x + 16)
            const top = Math.round(pos.y - 51)
            if (![left,top].every(validPoint)) return hide()
            const [oldX,oldY] = hud.getPosition()
            if (oldX !== left || oldY !== top) {
                hud.setBounds({x:left, y:top, width:128, height:36})
            }
            if (previous !== value) hud.webContents.send('fps',value)
            previous = value
            updated = Date.now()
            if (!hud.isVisible()) hud.showInactive()
        } catch (error) {
            hide()
            if (Date.now() - lastFailure >= 5000) {
                lastFailure = Date.now()
                log('FPS overlay: ' + error.message)
            }
        }
    })
    return function stop() {
        clearInterval(timeout)
        child.stdin.end()
        if (!hud.isDestroyed()) hud.destroy()
        return done
    }
}

module.exports = function attach(owner, log) {
    const {ipcMain} = require('electron')
    const fs = require('node:fs')
    const settings = path.join(app.getPath('userData'), 'fps-overlay.json')
    let stop = null, closing = false, error = ''
    let work = Promise.resolve()

    function state() { return {enabled: !!stop, error} }
    function enable() {
        stop = start(log, () => {
            if (!stop || closing) return
            stop = null
            error = 'Bộ đo đã dừng. Bật lại để thử.'
            log(error)
            if (!owner.isDestroyed()) owner.webContents.send('fps-state', state())
        })
    }
    function disable() {
        const end = stop
        stop = null
        return end?.()
    }

    let initial = true
    try {
        initial = JSON.parse(fs.readFileSync(settings, 'utf8')).enabled !== false
    } catch (e) {
        if (e.code !== 'ENOENT') log(e.message)
    }
    if (initial) {
        try { enable() } catch (e) { error = 'Không thể bật bộ đo FPS.'; log(e.message) }
    }

    ipcMain.handle('fps-get', async event => {
        if (event.sender !== owner.webContents) throw Error('Invalid window')
        await work
        return state()
    })
    ipcMain.handle('fps-set', (event, enabled) => {
        if (event.sender !== owner.webContents || typeof enabled !== 'boolean')
            throw Error('Invalid FPS request')
        // Wait for PresentMon to release the previous session before restarting.
        work = work.then(async () => {
            if (closing) return state()
            error = ''
            if (enabled && !stop) enable()
            if (!enabled && stop) await disable()
            try {
                fs.writeFileSync(settings, JSON.stringify({enabled}), 'utf8')
            } catch (e) {
                error = 'Không lưu được lựa chọn FPS.'
                log(e.message)
            }
            return state()
        }).catch(e => {
            log(e.message)
            error = 'Không thể đổi trạng thái FPS.'
            return state()
        })
        return work
    })
    owner.once('closed', () => {
        closing = true
        ipcMain.removeHandler('fps-get')
        ipcMain.removeHandler('fps-set')
        disable()
    })
}
