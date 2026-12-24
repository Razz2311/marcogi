const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('macro', {
    start: config => ipcRenderer.invoke('macro-start', config),
    stop: () => ipcRenderer.invoke('macro-stop'),
    onStop: fn => ipcRenderer.on('macro-ended', (_, message) => fn(message))
})
