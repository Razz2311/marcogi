const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert')
let enabled=true, notify
const field={addEventListener(name,fn){assert.equal(name,'change');this.change=fn}}
const message={}
const api={get:async()=>({enabled}), set:async value=>({enabled:enabled=value}),onChange(fn){notify=fn}}
vm.runInNewContext(fs.readFileSync('src/UI/classic/fps-toggle.js','utf8'),{
    document:{getElementById:id=>id==='fpsVisible'?field:message},
    window:{fpsOverlay:api}
})
async function test(){
    await new Promise(setImmediate)
    assert(field.checked&&!field.disabled)
    field.checked=false
    await field.change()
    assert(!enabled&&!field.disabled&&message.textContent.startsWith('Tắt'))
    field.checked=true
    await field.change()
    assert(enabled&&message.textContent.startsWith('Bật'))
    notify({enabled:false,error:'Lỗi'})
    assert(!field.checked&&message.textContent==='Lỗi')
    console.log('Renderer FPS switch OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
