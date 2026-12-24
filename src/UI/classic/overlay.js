const {BrowserWindow, app, screen} = require('electron')
const path = require('node:path')
const {spawn} = require('node:child_process')
const {createInterface} = require('node:readline')

module.exports = function attach(owner, log) {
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
    child.on('close', () => {clearInterval(timeout); hide()})
    createInterface({input:child.stdout}).on('line', line => {
        if (!ready || hud.isDestroyed()) return
        let data
        try {data=JSON.parse(line)} catch {return}
        if (!Array.isArray(data)) return hide()
        const [x,y,value]=data
        const pos=screen.screenToDipPoint({x,y})
        const left=pos.x+16, top=pos.y-51
        const [oldX,oldY]=hud.getPosition()
        if (oldX!==left || oldY!==top) hud.setPosition(left,top,false)
        if (previous!==value) hud.webContents.send('fps',value)
        previous=value
        updated=Date.now()
        if (!hud.isVisible()) hud.showInactive()
    })
    owner.once('closed', () => {
        clearInterval(timeout)
        child.stdin.end()
        if (!hud.isDestroyed()) hud.destroy()
    })
}
