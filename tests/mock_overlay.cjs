const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert')
const {EventEmitter} = require('node:events')
const owner = new EventEmitter(), input = new EventEmitter()
const hud = {webContents:new EventEmitter(),isDestroyed:()=>false,
  setAlwaysOnTop(){},setIgnoreMouseEvents(x){this.pass=x},loadFile(){},
  getPosition:()=>[0,0],setPosition(x,y){this.pos=[x,y]},isVisible(){return this.visible},
  showInactive(){this.visible=true},hide(){this.visible=false},destroy(){this.destroyed=true}}
hud.webContents.send=(channel,value)=>{assert.equal(channel,"fps");assert.equal(value,"60")}
const child = Object.assign(new EventEmitter(),{stderr:new EventEmitter(),stdin:new EventEmitter()})
child.stdin.end=()=>{child.ended=true}
const mocks={'electron':{BrowserWindow:class {constructor(opts){assert(!opts.focusable);return hud}},
    app:{isPackaged:false},screen:{screenToDipPoint:pos=>pos}},
    'node:child_process':{spawn:()=>child},'node:readline':{createInterface:()=>input}}
const context={module:{},__dirname:'.',require:k=>mocks[k]||require(k),setInterval:()=>0,clearInterval:()=>{}}
vm.runInNewContext(fs.readFileSync('src/UI/classic/overlay.js','utf8'),context)
context.module.exports(owner,console.log)
hud.webContents.emit('did-finish-load')
input.emit('line','[-1920,1079,"60"]')
assert(hud.visible&&hud.pass);assert.deepEqual(hud.pos,[-1904,1028])
input.emit('line','null');assert(!hud.visible)
owner.emit('closed');assert(hud.destroyed&&child.ended)
console.log('Overlay mock OK')
