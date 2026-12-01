'use strict';
/* لايف لافر 360 — تطبيق الكمبيوتر
   نافذة واحدة بأربعة تبويبات: الموقع الرسمي (ومنه منصة الشركة)، العمليات (أودو)، الموارد البشرية (جسر)، البريد.
   كل تبويب يفتح الصفحة الحقيقية، والدخول محفوظ بين التشغيلات. */
const { app, BrowserWindow, WebContentsView, ipcMain, shell, Menu, session } = require('electron');
const path = require('path');

const TABS = [
  { id: 'sys', title: 'لايف لافر', url: 'https://mylifelover.com/', hosts: ['mylifelover.com', 'www.mylifelover.com'] },   // the official website first; «منصة الشركة» opens the system in this same tab
  { id: 'odoo', title: 'العمليات', url: 'https://oud-lover.odoo.com/web', hosts: ['oud-lover.odoo.com'] },
  { id: 'jisr', title: 'الموارد البشرية', url: 'https://oudlover.jisr.net/', hosts: ['oudlover.jisr.net'] },
  { id: 'mail', title: 'البريد', url: 'https://mail.google.com/', hosts: ['mail.google.com'] }
];
// sign-in pages that must stay inside the tab that asked for them
const SIGNIN = /(^|\.)(accounts\.google\.com|accounts\.youtube\.com|google\.com|googleusercontent\.com|gstatic\.com|login\.microsoftonline\.com|login\.live\.com|microsoft\.com|odoo\.com|jisr\.net|supabase\.co)$/;
const BAR = 52;                 // height of the tab bar
const PARTITION = 'persist:ll360';

let win = null, active = 'sys';
const views = {};

function hostOf(u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } }
function tabFor(u) { const hst = hostOf(u); return TABS.find(t => t.hosts.includes(hst)) || null; }

// a normal Chrome identity, so Google and the others treat the app like the browser
function chromeUA() {
  const v = process.versions.chrome;
  const os = process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7' : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
  return `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v} Safari/537.36`;
}

function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize();
  for (const t of TABS) { const v = views[t.id]; if (!v) continue; v.setBounds({ x: 0, y: BAR, width: w, height: Math.max(0, h - BAR) }); v.setVisible(t.id === active); }
}
function sendState() {
  if (!win) return;
  const v = views[active];
  win.webContents.send('state', { active, canBack: !!(v && v.webContents.navigationHistory.canGoBack()), loading: !!(v && v.webContents.isLoading()) });
}
function select(id, url) {
  if (!views[id]) return;
  active = id; layout();
  if (url) views[id].webContents.loadURL(url);
  views[id].webContents.focus();
  sendState();
}

function makeView(t) {
  const v = new WebContentsView({ webPreferences: {
    partition: PARTITION, contextIsolation: true, sandbox: true, nodeIntegration: false,
    preload: t.id === 'sys' ? path.join(__dirname, 'sys-preload.js') : undefined
  } });
  const wc = v.webContents;
  // a link to another tab's site moves to that tab
  wc.on('will-navigate', (e, url) => { const to = tabFor(url); if (to && to.id !== t.id) { e.preventDefault(); select(to.id, url); } });
  wc.setWindowOpenHandler(({ url }) => {
    const to = tabFor(url);
    if (to) { select(to.id, to.id === t.id ? null : url); if (to.id === t.id) wc.loadURL(url); return { action: 'deny' }; }
    if (SIGNIN.test(hostOf(url))) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, parent: win, webPreferences: { partition: PARTITION } } };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page'].forEach(ev => wc.on(ev, () => { if (t.id === active) sendState(); }));
  wc.loadURL(t.url);
  views[t.id] = v;
  win.contentView.addChildView(v);
}

function menu() {
  const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
  const tabsMenu = { label: 'التبويبات', submenu: TABS.map((t, i) => ({ label: t.title, accelerator: `${mod}+${i + 1}`, click: () => select(t.id) })).concat([
    { type: 'separator' },
    { label: 'رجوع', accelerator: `${mod}+[`, click: () => { const v = views[active]; if (v && v.webContents.navigationHistory.canGoBack()) v.webContents.navigationHistory.goBack(); } },
    { label: 'إعادة تحميل', accelerator: `${mod}+R`, click: () => views[active] && views[active].webContents.reload() },
    { label: 'الصفحة الأولى', click: () => { const t = TABS.find(x => x.id === active); views[active].webContents.loadURL(t.url); } },
    { label: 'افتح في المتصفح', click: () => shell.openExternal(views[active].webContents.getURL()) }
  ]) };
  const tpl = (process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ role: 'fileMenu' }]).concat([{ role: 'editMenu' }, tabsMenu, { role: 'windowMenu' }]);
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function create() {
  session.fromPartition(PARTITION).setUserAgent(chromeUA());
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 600, title: 'لايف لافر 360', backgroundColor: '#f6f3ec',
    icon: path.join(__dirname, 'icon.png'),
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: { preload: path.join(__dirname, 'bar-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'bar.html'));
  TABS.forEach(makeView);
  layout();
  win.on('resize', layout);
  win.on('closed', () => { win = null; });
  win.webContents.on('did-finish-load', sendState);
}

// pressing the tab you are already on takes it back to its first page (e.g. from the company platform back to the official website)
ipcMain.on('select', (e, id) => { if (id === active) { const t = TABS.find(x => x.id === id); if (t && views[id] && views[id].webContents.getURL().split('#')[0] !== t.url) views[id].webContents.loadURL(t.url); return; } select(id); });
ipcMain.on('home', () => { const t = TABS.find(x => x.id === active); if (t && views[active]) views[active].webContents.loadURL(t.url); });
ipcMain.on('back', () => { const v = views[active]; if (v && v.webContents.navigationHistory.canGoBack()) v.webContents.navigationHistory.goBack(); });
ipcMain.on('reload', () => views[active] && views[active].webContents.reload());
ipcMain.handle('tabs', () => ({ tabs: TABS.map(t => ({ id: t.id, title: t.title })), mac: process.platform === 'darwin' }));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { menu(); create(); });
  app.on('activate', () => { if (!win) create(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
