'use strict';
// inside the computer app: the system hides its download marks, and its work-app tiles open Odoo, Jisr and mail in this same window
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('LL360_SHELL', { open: url => ipcRenderer.send('open', String(url || '')) });
