const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('macro', {
    start: config => ipcRenderer.invoke('macro-start', config),
    stop: () => ipcRenderer.invoke('macro-stop'),
    onStatus: fn => ipcRenderer.on('macro-status', (_, message) => fn(message)),
    onStop: fn => ipcRenderer.on('macro-ended', (_, message) => fn(message))
})

contextBridge.exposeInMainWorld('fpsOverlay', {
    get: () => ipcRenderer.invoke('fps-get'),
    set: enabled => ipcRenderer.invoke('fps-set', enabled),
    onChange: fn => ipcRenderer.on('fps-state', (_, state) => fn(state))
})
