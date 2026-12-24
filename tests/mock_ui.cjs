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
    let config
    const window = {...element(),location:{search:''},macro:{
        start:async c=>{config=c},stop:async()=>{config=null},onStop:noop}}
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
    const home=await page('fe'), ui=home.ids
    assert.equal(ui.chooseTb.children.length,5)
    ui.chooseTb.value=ui.chooseTb.children[0].value
    ui.bindKeyBtn.events.click()
    home.window.events.keydown({type:'keydown',code:'F6',preventDefault:noop,stopPropagation:noop})
    await ui.runBtn.onclick()
    assert.equal(home.config().comboSignKeys[ui.chooseTb.value],'f6')
    assert.equal(home.config().customCombos[0].name,'Edited')
    await ui.runBtn.onclick()
    assert.equal(home.config(),null)
    const manage=await page('manage')
    manage.ctx.openDeleteModal(id,'Edited')
    await manage.ctx.confirmDeleteCombo()
    assert.equal(storage.get('customCombos'),'[]')
    console.log('Renderer flows OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
