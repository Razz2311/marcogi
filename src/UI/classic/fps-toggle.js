(() => {
    const toggle = document.getElementById('fpsVisible')
    const message = document.getElementById('fpsMessage')
    const api = window.fpsOverlay
    let current = false

    function render({enabled, error}) {
        current = enabled
        toggle.checked = enabled
        message.textContent = error || (enabled ? 'Bật · Góc dưới trái khi ở trong game' : 'Tắt · Đã dừng đo FPS')
    }

    async function sync(request) {
        toggle.disabled = true
        message.textContent = 'Đang cập nhật…'
        try {
            render(await request())
            toggle.disabled = false
        } catch {
            toggle.checked = current
            message.textContent = 'Hãy mở lại Cryss trên Windows.'
        }
    }

    if (!api) {
        message.textContent = 'Cần mở bằng Cryss trên Windows.'
        return
    }
    api.onChange(render)
    toggle.addEventListener('change', () => sync(() => api.set(toggle.checked)))
    sync(() => api.get())
})()
