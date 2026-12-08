const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('watchPartyDesktop', {
  historyRead: () => ipcRenderer.invoke('watch-party:history-read'),
  historyWrite: (value) => ipcRenderer.invoke('watch-party:history-write', value),
  accountRead: () => ipcRenderer.invoke('watch-party:account-read'),
  accountWrite: (value) => ipcRenderer.invoke('watch-party:account-write', value),
  accountClear: () => ipcRenderer.invoke('watch-party:account-clear'),
  googleSignIn: () => ipcRenderer.invoke('watch-party:google-sign-in'),
  languageRead: () => ipcRenderer.invoke('watch-party:language-read'),
  languageWrite: (value) => ipcRenderer.invoke('watch-party:language-write', value),
  open: (options) => ipcRenderer.invoke('watch-party:open', options),
  bounds: (id, rect) => ipcRenderer.send('watch-party:bounds', { id, rect }),
  close: (id) => ipcRenderer.send('watch-party:close', { id }),
  command: (id, command) => ipcRenderer.invoke('watch-party:command', { id, command }),
  sync: (id, state) => ipcRenderer.send('watch-party:sync', { id, state }),
  onEvent: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on('watch-party:event', listener);
    return () => ipcRenderer.removeListener('watch-party:event', listener);
  },
});
