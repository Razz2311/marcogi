require('electron').ipcRenderer.on('fps', (_, value) => {
    const numeric = /^\d+$/.test(value) || value === '—'
    document.querySelector('b').textContent = value
    document.querySelector('span').hidden = !numeric
    document.querySelector('b').style.fontSize = numeric ? '21px' : '11px'
})
