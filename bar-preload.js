'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ll', {
  tabs: () => ipcRenderer.invoke('tabs'),
  select: id => ipcRenderer.send('select', id),
  back: () => ipcRenderer.send('back'),
  reload: () => ipcRenderer.send('reload'),
  home: () => ipcRenderer.send('home'),
  onState: cb => ipcRenderer.on('state', (e, s) => cb(s))
});
