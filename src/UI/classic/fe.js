const chooseCombo = [
    // "Combo gảy chan",
    // "C0:22q223 223 22cd23 25",
    // "C0:222q 223 223 22c3 223 3",
    // "C0:qe 2cd23 223 223 2cd23 222",
    // "C0:222q 2325 22c 225 22",
    "C0:  Combo Skirk C0 EQA 120fps",
    "C0:  Combo Skirk C0 EA 120fps",
    "C0:  Combo Skirk C0 EQA 60fps",
    "C0:  Combo Mavuika CDCDCF (Full Combo)",
    "C0:  Combo Arlecchino Overload N2W (GI)",
]

const STORAGE_KEY = "selectedCombo"

document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('chooseTb')
    const fps = document.getElementById('FPS')
    const bind = document.getElementById('bindKeyBtn')
    const edit = document.getElementById('changeKey')
    const run = document.getElementById('runBtn')
    const status = document.getElementById('comboStatus')
    const reserved = new Set(['left','right','shift','shift_l','shift_r','w','q','e','a','d','1','f12'])
    const custom = new Map()
    const labels = new Map()
    function load(name, fallback) {
        try { return JSON.parse(localStorage.getItem(name)) ?? fallback }
        catch { return fallback }
    }
    function option(id, label) {
        const item = document.createElement('option')
        item.value = id
        item.textContent = label
        select.appendChild(item)
        labels.set(id,label)
    }
    for (const name of chooseCombo) option(name, name.replace(/^C0:  Combo /,''))
    const saved = load('customCombos', [])
    for (const combo of Array.isArray(saved) ? saved : []) {
        if (!combo?.id || !combo.pythonSequence?.length) continue
        const id = 'custom:' + combo.id
        custom.set(id, combo)
        option(id, 'Tự tạo · ' + combo.name)
    }
    const last = localStorage.getItem(STORAGE_KEY)
    select.value = labels.has(last) ? last : chooseCombo[0]
    fps.value = localStorage.getItem('FPS') || '120'

    // Migrate once. Old per-combo assignments never enter a running session.
    const old = load('comboSignKeys', {})
    const candidates = [localStorage.getItem('sharedTrigger'), old[select.value],
        ...Object.values(old), ...Array.from(custom.values(), c => c.hotkey), 'f6']
    let key = candidates.find(k => typeof k === 'string' && k && !reserved.has(k))
    let active = false, busy = false, listening = false, leaving = false
    let version = 0
    window.addEventListener('pagehide', () => { leaving = true })

    const displayKey = () => ({
        mouse_3: 'Mouse 4 (X1)', mouse_4: 'Mouse 5 (X2)',
        x1:'Mouse 4 (X1)', x2:'Mouse 5 (X2)', middle:'Chuột giữa'
    })[key] || key.toUpperCase()

    function render(message='', error=false) {
        bind.textContent = listening ? 'Nhấn phím mới · Esc hủy' : displayKey()
        bind.classList.toggle('bind-key-listening',listening)
        bind.classList.toggle('bind-key-captured',!listening)
        run.classList.toggle('run-active',active)
        run.textContent = busy ? 'Đang áp dụng…' : active ? '⏹ STOP' : '▶ RUN'
        for (const el of [select,bind,edit,run,fps]) el.disabled = busy
        status.textContent = message || ((active ? 'Đang chờ · ' : 'Chưa bật · ') + displayKey() + ' → ' + labels.get(select.value))
        status.classList.toggle('error',error)
    }
    function persist() {
        localStorage.setItem('sharedTrigger',key)
        localStorage.setItem(STORAGE_KEY,select.value)
        localStorage.setItem('FPS',fps.value)
    }
    function config() {
        const combo = custom.get(select.value)
        return {
            FPS:Number(fps.value),
            comboSignKeys:combo ? {} : {[select.value]:key},
            customCombos:combo ? [{...combo, hotkey:key}] : []
        }
    }
    // The Python worker takes one configuration on launch. Close the old
    // session fully before replacing it, keeping the independent FPS HUD alive.
    async function apply(wantRun) {
        if (busy || leaving) return
        busy = true
        let failure = ''
        render(wantRun ? 'Đang khởi động macro…' : 'Đang dừng…')
        try {
            if (active) {
                await window.macro.stop()
                active = false
            }
            if (!wantRun || leaving) return
            const startedAt = version
            await window.macro.start(config())
            active = version === startedAt
        } catch (err) {
            active = false
            failure = 'Lỗi macro · ' + (err.message || String(err))
        } finally {
            busy = false
            render(failure,Boolean(failure))
            if (failure && window.alert) window.alert(failure)
        }
    }
    window.macro?.onStatus?.(message => {
        if (!listening && !busy && active) status.textContent = displayKey() + ' · ' + message
    })
    window.macro?.onStop(error => {
        version++
        active = false
        if (!busy || error) render(error || 'Đã dừng macro', Boolean(error))
    })
    function update() {
        persist()
        render()
        if (active) return apply(true)
    }
    select.addEventListener('change',update)
    fps.addEventListener('change', () => {
        if (!fps.value || !fps.reportValidity()) {
            fps.value = localStorage.getItem('FPS') || '120'
            return render('FPS phải là số nguyên từ 1 đến 1000.',true)
        }
        return update()
    })
    run.onclick = () => {
        if (listening) cancelCapture()
        return apply(!active)
    }

    function resolveKeyName(e) {
        // ── Mouse ────────────────────────────────────────────────────────────
        if (e.type === "mousedown") {
            const mouseMap = { 0: "left", 1: "middle", 2: "right" }
            return mouseMap[e.button] ?? `mouse_${e.button}`
        }

        // ── Keyboard: map browser e.code → pynput Key enum name ─────────────
        const codeMap = {
            // Modifier keys
            "ShiftLeft": "shift",
            "ShiftRight": "shift_r",
            "ControlLeft": "ctrl",
            "ControlRight": "ctrl_r",
            "AltLeft": "alt",
            "AltRight": "alt_gr",
            "MetaLeft": "cmd",
            "MetaRight": "cmd_r",

            // Toggle keys
            "CapsLock": "caps_lock",
            "NumLock": "num_lock",
            "ScrollLock": "scroll_lock",

            // Whitespace / editing
            "Space": "space",
            "Enter": "enter",
            "Backspace": "backspace",
            "Tab": "tab",
            "Escape": "esc",
            "Delete": "delete",
            "Insert": "insert",

            // Navigation
            "Home": "home",
            "End": "end",
            "PageUp": "page_up",
            "PageDown": "page_down",
            "ArrowUp": "up",
            "ArrowDown": "down",
            "ArrowLeft": "arrow_left",
            "ArrowRight": "arrow_right",

            // System
            "PrintScreen": "print_screen",
            "Pause": "pause",

            // Function keys F1–F20
            "F1": "f1", "F2": "f2", "F3": "f3", "F4": "f4", "F5": "f5",
            "F6": "f6", "F7": "f7", "F8": "f8", "F9": "f9", "F10": "f10",
            "F11": "f11", "F12": "f12", "F13": "f13", "F14": "f14", "F15": "f15",
            "F16": "f16", "F17": "f17", "F18": "f18", "F19": "f19", "F20": "f20",

            // Mouse side buttons
            "MouseBack": "x1",
            "MouseForward": "x2",
        };

        if (codeMap[e.code]) return codeMap[e.code]

        // ── Regular character keys: KeyA→"a", Digit1→"1" ────────────────────
        if (/^Key[A-Z]$/.test(e.code)) return e.code[3].toLowerCase()  // "KeyA" → "a"
        if (/^Digit[0-9]$/.test(e.code)) return e.code[5]                // "Digit3" → "3"

        // ── Numpad ───────────────────────────────────────────────────────────
        if (/^Numpad\d$/.test(e.code)) return e.code[6]                // "Numpad5" → "5"

        // ── Fallback: dùng e.key nếu là ký tự đơn ───────────────────────────
        if (e.key && e.key.length === 1) return e.key.toLowerCase()

        return null
    }


    function cancelCapture() {
        listening = false
        window.removeEventListener('keydown',capture,true)
        window.removeEventListener('mousedown',capture,true)
        window.removeEventListener('blur',cancelCapture)
        render()
    }
    function capture(event) {
        if (event.type === 'mousedown' && event.button === 0 && event.target === run) {
            cancelCapture()
            return
        }
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) return
        cancelCapture()
        if (event.code === 'Escape') return
        if (event.type === 'mousedown') {
            const suppress = e => {
                if (e.button !== event.button) return
                e.preventDefault()
                e.stopPropagation()
            }
            for (const type of ['click','auxclick','contextmenu','mouseup']) {
                window.addEventListener(type,suppress,true)
                setTimeout(() => window.removeEventListener(type,suppress,true),350)
            }
        }
        const next = resolveKeyName(event)
        if (!next || reserved.has(next)) return render('Phím này đã dành cho game hoặc dừng macro. Hãy chọn phím khác.',true)
        if (next === key) return render('Đã nhận ' + displayKey())
        key = next
        return update()
    }
    function begin() {
        if (busy || listening) return
        listening = true
        render()
        window.addEventListener('keydown',capture,true)
        window.addEventListener('mousedown',capture,true)
        window.addEventListener('blur',cancelCapture)
    }
    bind.addEventListener('click',begin)
    edit.addEventListener('click',begin)
    persist()
    render()
})
