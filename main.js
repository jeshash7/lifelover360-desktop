'use strict';
/* لايف لافر — تطبيق الكمبيوتر
   موقع واحد: النافذة تفتح الموقع الرسمي، ومنه منصة الشركة. العمليات (أودو) والموارد البشرية (جسر) والبريد
   تفتح داخل نفس النافذة، وفوقها شريط صغير للرجوع إلى لايف لافر أو التنقل بينها. الدخول محفوظ بين التشغيلات. */
const { app, BrowserWindow, WebContentsView, ipcMain, shell, Menu, session } = require('electron');
const path = require('path');

const SITE = { id: 'site', title: 'لايف لافر', url: 'https://mylifelover.com/', hosts: ['mylifelover.com', 'www.mylifelover.com'] };
const APPS = [
  { id: 'odoo', title: 'العمليات', url: 'https://oud-lover.odoo.com/web', hosts: ['oud-lover.odoo.com'] },
  { id: 'jisr', title: 'الموارد البشرية', url: 'https://oudlover.jisr.net/', hosts: ['oudlover.jisr.net'] },
  { id: 'mail', title: 'البريد', url: 'https://mail.google.com/', hosts: ['mail.google.com'] }
];
// sign-in pages stay with the page that asked for them
const SIGNIN = /(^|\.)(accounts\.google\.com|google\.com|googleusercontent\.com|gstatic\.com|login\.microsoftonline\.com|login\.live\.com|microsoft\.com|odoo\.com|jisr\.net|supabase\.co)$/;
const BAR = 48;
const PARTITION = 'persist:ll360';

let win = null, bar = null, site = null, current = null;   // current: id of the open work app, or null for the site
const views = {};

function hostOf(u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } }
function appFor(u) { const hst = hostOf(u); return APPS.find(a => a.hosts.includes(hst)) || null; }
function isSite(u) { return SITE.hosts.includes(hostOf(u)); }

function chromeUA() {
  const v = process.versions.chrome;
  const os = process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7' : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
  return `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v} Safari/537.36`;
}

function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize();
  const top = process.platform === 'darwin' && !current ? 28 : 0;      // room for the Mac window buttons over the site
  site.setBounds({ x: 0, y: top, width: w, height: Math.max(0, h - top) });
  site.setVisible(!current);
  bar.setBounds({ x: 0, y: 0, width: w, height: current ? BAR : top });
  for (const a of APPS) { const v = views[a.id]; if (!v) continue; v.setBounds({ x: 0, y: BAR, width: w, height: Math.max(0, h - BAR) }); v.setVisible(current === a.id); }
}
function state() {
  if (!bar) return;
  const v = current ? views[current] : site;
  bar.webContents.send('state', { current, canBack: !!(v && v.webContents.navigationHistory.canGoBack()), loading: !!(v && v.webContents.isLoading()) });
}

function guard(wc, own) {
  wc.on('will-navigate', (e, url) => {
    const to = appFor(url);
    if (to && to.id !== own) { e.preventDefault(); openApp(to.id, url); return; }
    if (own !== 'site' && isSite(url)) { e.preventDefault(); showSite(url); }
  });
  wc.setWindowOpenHandler(({ url }) => {
    const to = appFor(url);
    if (to) { openApp(to.id, url); return { action: 'deny' }; }
    if (isSite(url)) { showSite(url); return { action: 'deny' }; }
    if (SIGNIN.test(hostOf(url))) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, parent: win, webPreferences: { partition: PARTITION } } };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page'].forEach(ev => wc.on(ev, state));
}

function openApp(id, url) {
  const a = APPS.find(x => x.id === id); if (!a) return;
  if (!views[id]) {
    const v = new WebContentsView({ webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, nodeIntegration: false } });
    guard(v.webContents, id);
    v.webContents.loadURL(url || a.url);
    views[id] = v; win.contentView.addChildView(v);
  } else if (url) views[id].webContents.loadURL(url);
  current = id; layout(); views[id].webContents.focus(); state();
}
function showSite(url) {
  current = null; layout();
  if (url) site.webContents.loadURL(url);
  site.webContents.focus(); state();
}
function goBack() { const v = current ? views[current] : site; if (v && v.webContents.navigationHistory.canGoBack()) v.webContents.navigationHistory.goBack(); }

function menu() {
  const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
  const go = { label: 'انتقال', submenu: [{ label: 'لايف لافر', accelerator: `${mod}+1`, click: () => showSite() }]
    .concat(APPS.map((a, i) => ({ label: a.title, accelerator: `${mod}+${i + 2}`, click: () => openApp(a.id) })))
    .concat([{ type: 'separator' },
      { label: 'رجوع', accelerator: `${mod}+[`, click: goBack },
      { label: 'إعادة تحميل', accelerator: `${mod}+R`, click: () => (current ? views[current] : site).webContents.reload() },
      { label: 'الصفحة الرئيسية للموقع', click: () => showSite(SITE.url) }]) };
  const tpl = (process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ role: 'fileMenu' }]).concat([{ role: 'editMenu' }, go, { role: 'windowMenu' }]);
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function create() {
  session.fromPartition(PARTITION).setUserAgent(chromeUA());
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 900, minHeight: 600, title: 'LIFE LOVER | لايف لافر', backgroundColor: '#f6f3ec',
    icon: path.join(__dirname, 'icon.png'), titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default' });
  bar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'bar-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  bar.webContents.loadFile(path.join(__dirname, 'bar.html'));
  bar.webContents.on('did-finish-load', state);
  site = new WebContentsView({ webPreferences: { partition: PARTITION, preload: path.join(__dirname, 'sys-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  guard(site.webContents, 'site');
  site.webContents.loadURL(SITE.url);
  win.contentView.addChildView(site);
  win.contentView.addChildView(bar);
  layout();
  win.on('resize', layout);
  win.on('closed', () => { win = null; bar = null; });
}

ipcMain.on('open', (e, url) => { url = String(url || ''); const to = appFor(url); if (to) openApp(to.id, url); else if (isSite(url)) showSite(url); else if (/^https:/.test(url)) shell.openExternal(url); });
ipcMain.on('app', (e, id) => openApp(id));
ipcMain.on('site', () => showSite());
ipcMain.on('back', goBack);
ipcMain.on('reload', () => (current ? views[current] : site).webContents.reload());
ipcMain.handle('apps', () => ({ apps: APPS.map(a => ({ id: a.id, title: a.title })), mac: process.platform === 'darwin' }));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { menu(); create(); });
  app.on('activate', () => { if (!win) create(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
