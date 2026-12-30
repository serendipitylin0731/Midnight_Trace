'use strict'
const { contextBridge, ipcRenderer } = require('electron')

// Expose only the window actions, never Electron, disk access or tokens.
const invoke = (command) => ipcRenderer.invoke('window:action', command)
window.addEventListener(
  'keydown',
  (event) => {
    if (event.key !== 'F11' && !(event.altKey && event.key === 'Enter')) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat) void invoke('toggle')
  },
  true,
)
contextBridge.exposeInMainWorld('nightline', {
  toggle: () => invoke('toggle'),
  minimize: () => invoke('minimize'),
  quit: () => invoke('quit'),
  watchFullscreen(listener) {
    let active = true
    const update = (_event, value) => {
      if (active) listener(value)
    }
    ipcRenderer.on('window:full', update)
    invoke('state').then((value) => update(null, value))
    return () => {
      active = false
      ipcRenderer.removeListener('window:full', update)
    }
  },
})
