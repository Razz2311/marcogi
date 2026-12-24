// Exercise renderer handlers without Electron or native inputs.
const vm = require('node:vm'), fs = require('node:fs'), assert = require('node:assert')
const storage = new Map()
const localStorage = {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
const noop = () => {}
function element() {
    return {style:{},dataset:{},children:[],events:{},focus:noop,setAttribute:noop,remove:noop,
        addEventListener(k,f){this.events[k]=f}, removeEventListener:noop,
        classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
        querySelector:element,appendChild(e){this.children.push(e)},prepend:noop,
        replaceChildren(){this.children=[]},reportValidity:()=>true}
}
async function page(file) {
    const ids = {}, document = {...element(),createElement:element,body:element(),
        querySelector:()=>null,getElementById:k=>ids[k]??=element()}
    let config, onStop
    const window = {...element(),location:{search:''},macro:{
        start:async c=>{assert(!config);config=c},
        stop:async()=>{config=null;onStop('')},onStatus:fn=>{window.statusEvent=fn},onStop:fn=>{onStop=fn}}}
    const ctx = vm.createContext({window,document,localStorage,URLSearchParams,setTimeout:noop})
    vm.runInContext(fs.readFileSync('src/UI/classic/'+file+'.js','utf8'),ctx)
    await document.events.DOMContentLoaded()
    return {ids,ctx,window,config:()=>config}
}
async function test(){
    const editor=await page('cuscombo'), el=editor.ids
    el.comboName.value='Demo'
    el.comboPalette.children[14].events.click()
    el.comboPalette.children[15].events.click()
    await editor.ctx.saveCombo()
    const id=JSON.parse(storage.get('customCombos'))[0].id
    editor.ctx.createNewCombo()
    await editor.ctx.loadComboForEdit(id)
    assert.equal(el.comboName.value,'Demo')
    el.comboName.value='Edited'
    await editor.ctx.saveCombo()
    const first='C0:  Combo Skirk C0 EQA 120fps'
    const second='C0:  Combo Skirk C0 EA 120fps'
    storage.set('selectedCombo',second)
    storage.set('comboSignKeys',JSON.stringify({[first]:'f6',[second]:'mouse_4'}))
    const custom=JSON.parse(storage.get('customCombos'))
    custom[0].hotkey='f8'
    storage.set('customCombos',JSON.stringify(custom))
    const home=await page('fe'), ui=home.ids
    assert.equal(ui.chooseTb.children.length,6)
    assert.equal(ui.bindKeyBtn.textContent,'Mouse 5 (X2)')
    await ui.runBtn.onclick()
    assert(ui.runBtn.textContent.includes('STOP'))
    home.window.statusEvent('Đã nhận phím 1 lần')
    assert(ui.comboStatus.textContent.includes('Đã nhận phím 1 lần'))
    assert.deepEqual(home.config().comboSignKeys,{[second]:'mouse_4'})
    assert.equal(home.config().customCombos.length,0)
    ui.chooseTb.value=first
    await ui.chooseTb.events.change()
    assert.deepEqual(home.config().comboSignKeys,{[first]:'mouse_4'})
    async function press(code) {
        ui.changeKey.events.click()
        await home.window.events.keydown({type:'keydown',code,preventDefault:noop,stopPropagation:noop})
    }
    await press('F7')
    assert.equal(ui.chooseTb.value,first)
    assert.deepEqual(home.config().comboSignKeys,{[first]:'f7'})
    await press('Escape')
    await press('KeyW')
    assert.equal(storage.get('sharedTrigger'),'f7')
    ui.chooseTb.value='custom:'+id
    await ui.chooseTb.events.change()
    assert.equal(Object.keys(home.config().comboSignKeys).length,0)
    assert.equal(home.config().customCombos.length,1)
    assert.equal(home.config().customCombos[0].name,'Edited')
    assert.equal(home.config().customCombos[0].hotkey,'f7')
    ui.bindKeyBtn.events.click()
    await home.window.events.mousedown({type:'mousedown',button:3,preventDefault:noop,stopPropagation:noop})
    let blocked = false
    home.window.events.click({button:0,preventDefault(){blocked=true},stopPropagation:noop})
    assert(!blocked)
    assert.equal(home.config().customCombos[0].hotkey,'mouse_3')
    assert.equal(JSON.parse(storage.get('customCombos'))[0].hotkey,'f8')
    await ui.runBtn.onclick()
    assert.equal(home.config(),null)
    const again=await page('fe')
    assert.equal(again.ids.chooseTb.value,'custom:'+id)
    assert.equal(again.ids.bindKeyBtn.textContent,'Mouse 4 (X1)')
    assert(!again.config())
    again.window.macro.start = async () => {throw Error('backend failed')}
    await again.ids.runBtn.onclick()
    assert(again.ids.runBtn.textContent.includes('RUN'))
    assert(again.ids.comboStatus.textContent.includes('backend failed'))
    const manage=await page('manage')
    manage.ctx.openDeleteModal(id,'Edited')
    await manage.ctx.confirmDeleteCombo()
    assert.equal(storage.get('customCombos'),'[]')
    const afterDelete=await page('fe')
    assert.equal(afterDelete.ids.chooseTb.value,first)
    assert.equal(afterDelete.ids.bindKeyBtn.textContent,'Mouse 4 (X1)')
    storage.clear()
    assert.equal((await page('fe')).ids.bindKeyBtn.textContent,'F6')
    console.log('Shared key, live switch, migration, custom CRUD and reload OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
