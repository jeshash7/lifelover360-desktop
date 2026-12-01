'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ll', {
  apps: () => ipcRenderer.invoke('apps'),
  app: id => ipcRenderer.send('app', id),
  site: () => ipcRenderer.send('site'),
  back: () => ipcRenderer.send('back'),
  reload: () => ipcRenderer.send('reload'),
  onState: cb => ipcRenderer.on('state', (e, s) => cb(s))
});
