const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert')
const {EventEmitter} = require('node:events')
const handlers = new Map()
const ipcMain = {
    handle(name, fn) { assert(!handlers.has(name)); handlers.set(name,fn) },
    removeHandler(name) { handlers.delete(name) }
}
let settings, hud, child, owner, count=0, live=0, peak=0
const disk = {
    readFileSync() { if (!settings) throw Object.assign(Error(),{code:'ENOENT'}); return settings },
    writeFileSync(_, value) { settings=value }
}
class BrowserWindow {
    constructor(opts) {
        hud=this
        assert(!opts.focusable)
        this.webContents=new EventEmitter()
        this.webContents.send=(channel,value)=>{assert.equal(channel,'fps');assert.equal(value,'60')}
    }
    setAlwaysOnTop() {}
    setIgnoreMouseEvents(pass) { this.pass=pass }
    loadFile() { this.webContents.emit('did-finish-load') }
    getPosition() { return [0,0] }
    setBounds({x,y,width,height}) {
        if (this.fail) throw Error('simulated display change')
        assert([x,y,width,height].every(Number.isInteger))
        this.pos=[x,y]
    }
    isVisible() { return this.visible }
    showInactive() { this.visible=true }
    hide() { this.visible=false }
    destroy() { this.destroyed=true; this.visible=false }
    isDestroyed() { return this.destroyed }
}
function spawn(_, args) {
    assert(args.includes('--fps'))
    count++
    peak=Math.max(peak,++live)
    const proc=child=Object.assign(new EventEmitter(),{
        stderr:new EventEmitter(),stdin:new EventEmitter(),stdout:new EventEmitter()
    })
    proc.once('close',()=>live--)
    proc.stdin.end=()=>{proc.ended=true;setImmediate(()=>proc.emit('close',0))}
    return proc
}
const mocks={'electron':{BrowserWindow,ipcMain,app:{isPackaged:false,getPath:()=>'.'},
    screen:{screenToDipPoint:pos=>pos}},'node:fs':disk,
    'node:child_process':{spawn},'node:readline':{createInterface:({input})=>input}}
const context={module:{},__dirname:'.',require:k=>mocks[k]||require(k),setInterval:()=>0,clearInterval:()=>{}}
vm.runInNewContext(fs.readFileSync('src/UI/classic/overlay.js','utf8'),context)
function launch() {
    owner=new EventEmitter()
    owner.isDestroyed=()=>false
    owner.webContents={send:(_,s)=>{owner.message=s}}
    context.module.exports(owner,()=>{})
}
const get=()=>handlers.get('fps-get')({sender:owner.webContents})
const set=value=>handlers.get('fps-set')({sender:owner.webContents},value)
async function test() {
    launch()
    assert((await get()).enabled)
    child.stdout.emit('line','[-1920,1079,"60"]')
    assert(hud.visible&&hud.pass);assert.deepEqual(hud.pos,[-1904,1028])
    const screen=mocks.electron.screen
    screen.screenToDipPoint=({x,y})=>({x:x/1.25,y:y/1.25})
    child.stdout.emit('line','[-1919,1079,"60"]')
    assert.deepEqual(hud.pos,[-1519,812])
    child.stdout.emit('line','[null,1079,"60"]')
    assert(!hud.visible)
    screen.screenToDipPoint=()=>({x:0,y:NaN})
    child.stdout.emit('line','[0,1079,"60"]')
    assert(!hud.visible)
    screen.screenToDipPoint=p=>p
    hud.fail=true
    child.stdout.emit('line','[0,1079,"60"]')
    assert(!hud.visible)
    hud.fail=false
    child.stdout.emit('line','[0,1079,"60"]')
    assert(hud.visible)
    child.stdout.emit('line','null');assert(!hud.visible)
    child.stdout.emit('line','[0,1079,"60"]')
    assert(!(await set(false)).enabled)
    assert(child.ended&&hud.destroyed&&!hud.visible)
    child.stdout.emit('line','[0,1079,"60"]')
    assert(!hud.visible)
    owner.emit('closed')
    launch()
    assert(!(await get()).enabled);assert.equal(count,1)
    assert((await set(true)).enabled)
    await set(true);assert.equal(count,2)
    await Promise.all([set(false),set(true)])
    assert.equal(peak,1);assert.equal(live,1)
    assert.throws(()=>set('false'))
    assert.throws(()=>handlers.get('fps-set')({sender:{}},false))
    child.emit('close',1);assert(!owner.message.enabled&&owner.message.error)
    await set(true)
    owner.emit('closed');assert(child.ended&&hud.destroyed)
    await new Promise(setImmediate)
    launch();assert((await get()).enabled)
    owner.emit('closed')
    assert.equal(handlers.size,0)
    console.log('FPS overlay, toggle, persistence, rapid restart and cleanup OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
