'use strict';
// tells the system it runs inside the computer app: the download marks and the work-app tiles step aside (they are tabs here)
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('LL360_SHELL', true);
