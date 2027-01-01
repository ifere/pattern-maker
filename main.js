const { app, BrowserWindow, ipcMain, protocol, dialog, shell, Menu, session } = require('electron');
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), pkg = require('./package.json'), up = require('./update.js'), claude = require('./claude.js');
const APP_ID = 'app.patternmaker.desktop', HOST = 'app://pattern', WEB = path.join(__dirname, 'app'), SMOKE = process.env.PATTERN_SMOKE;
app.commandLine.appendSwitch('use-mock-keychain'); // nothing here is kept in the Keychain, so don't ask for its password
if (SMOKE) app.setPath('userData', SMOKE);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const dir = n => path.join(app.getPath('userData'), n), okId = s => typeof s === 'string' && /^[\w-]{1,64}$/.test(s), SETS = { patterns: 'patterns', ideas: 'ideas', models: 'models' };
const write = async (f, data, mode) => { await fsp.mkdir(path.dirname(f), { recursive: true }); const t = f + '.' + process.pid + '.tmp'; await fsp.writeFile(t, data, mode ? { mode } : undefined); await fsp.rename(t, f); };
const readJson = async (f, or) => { try { return JSON.parse(await fsp.readFile(f, 'utf8')); } catch (e) { return or; } };
const settings = () => readJson(dir('settings.json'), {}), saveSettings = async x => write(dir('settings.json'), JSON.stringify({ ...await settings(), ...x }), 0o600);
let win = null, ready = null, busy = false; const tell = x => win && !win.isDestroyed() && win.webContents.send('tell', x);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.webp': 'image/webp', '.json': 'application/json', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' blob:; worker-src 'self'; base-uri 'none'; form-action 'none'";

function serve() {
  protocol.handle('app', async q => {
    const p = decodeURIComponent(new URL(q.url).pathname), no = new Response('', { status: 404 });
    if (p.startsWith('/_blob/')) { const id = p.slice(7); if (!okId(id)) return no; try { return new Response(await fsp.readFile(path.join(dir('pictures'), id + '.jpg')), { headers: { 'content-type': 'image/jpeg' } }); } catch (e) { return no; } }
    const f = path.join(WEB, path.normalize(p === '/' ? '/index.html' : p)); if (!f.startsWith(WEB + path.sep)) return no;
    try { return new Response(await fsp.readFile(f), { headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP } }); } catch (e) { return no; }
  });
}
// Only the app's own page may use these.
const on = (n, f) => ipcMain.handle(n, async (e, ...a) => { if (!e.senderFrame || !e.senderFrame.url.startsWith(HOST + '/')) throw new Error('Not allowed'); try { return { ok: await f(...a) }; } catch (x) { console.error(n, x.code || '', x.message); return { error: { code: x.code || 'failed', message: x.message } }; } });
on('list', async s => { if (!SETS[s]) return []; const d = dir(SETS[s]), out = []; for (const f of await fsp.readdir(d).catch(() => [])) if (f.endsWith('.json')) { const data = await readJson(path.join(d, f), null); if (data) out.push({ id: f.slice(0, -5), data }); } return out; });
on('put', async (s, id, data) => { if (!SETS[s] || !okId(id)) throw new Error('Bad name'); await write(path.join(dir(SETS[s]), id + '.json'), JSON.stringify(data)); });
on('del', async (s, id) => { if (!SETS[s] || !okId(id)) throw new Error('Bad name'); await fsp.rm(path.join(dir(SETS[s]), id + '.json'), { force: true }); });
on('addPic', async bytes => { const b = Buffer.from(bytes); if (b.length > 32e6 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Not a picture'); const id = crypto.randomUUID(); await write(path.join(dir('pictures'), id + '.jpg'), b); return id; });
on('delPic', async id => { if (okId(id)) await fsp.rm(path.join(dir('pictures'), id + '.jpg'), { force: true }); });
on('saveFile', async (name, bytes) => { const clean = String(name).replace(/[\/\\:]/g, '-').slice(0, 150); let f = SMOKE && path.join(SMOKE, clean); if (!f) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), clean) }); if (r.canceled) return false; f = r.filePath; } await fsp.writeFile(f, Buffer.from(bytes)); if (!SMOKE) shell.showItemInFolder(f); return true; });
on('settings', async () => { const s = await settings(); return { hasKey: !!s.key, end: s.key ? s.key.slice(-4) : '', model: s.model || 'sonnet', version: app.getVersion(), updates: !!pkg.updates }; });
on('setKey', async k => { k = String(k || '').trim(); if (k && !/^sk-ant-[\w-]{20,}$/.test(k)) throw Object.assign(new Error('That does not look like an Anthropic key'), { code: 'shape' }); await saveSettings({ key: k }); });
on('setModel', async m => { if (claude.MODELS[m]) await saveSettings({ model: m }); });
on('ask', async (prompt, images, web) => { const s = await settings(); return claude.ask({ key: s.key, model: s.model, prompt, images, web: web === true }); });
on('folder', async () => { await fsp.mkdir(dir('patterns'), { recursive: true }); shell.openPath(app.getPath('userData')); });
on('check', () => look(true)); on('install', doInstall);

async function look(loud) { try { const r = await up.check(pkg.updates, app.getVersion()); ready = r.state === 'ready' ? r : null; if (ready) tell({ type: 'update', version: r.version, notes: r.notes }); return { state: r.state, version: r.version, notes: r.notes }; } catch (e) { console.error('update check', e.message); if (loud) throw e; } }
async function doInstall() {
  if (!ready || busy) return; if (process.platform !== 'darwin') throw new Error('Updates install on a Mac only'); busy = true;
  try { let last = 0; const x = await up.install(ready, process.execPath, APP_ID, p => { if (p - last > .01) { last = p; tell({ type: 'progress', p }); } }); tell({ type: 'progress', p: 1 }); up.swap(process.pid, x.next, x.cur, x.old); setTimeout(() => app.quit(), 400); } finally { busy = false; }
}
function open() {
  win = new BrowserWindow({ width: 1360, height: 880, minWidth: 720, minHeight: 560, show: !SMOKE, backgroundColor: '#50153e', title: 'Pattern Maker', webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(HOST + '/')) e.preventDefault(); }); win.on('closed', () => { win = null; }); return win.loadURL(HOST + '/index.html');
}
const menu = () => Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: app.name, submenu: [{ role: 'about' }, { label: 'Check for updates\u2026', click: () => tell({ type: 'settings', check: true }) }, { type: 'separator' }, { label: 'Settings\u2026', accelerator: 'CmdOrCtrl+,', click: () => tell({ type: 'settings' }) }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] }, { role: 'editMenu' }, { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] }, { role: 'windowMenu' }]));
if (!SMOKE && !app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => { session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(p === 'clipboard-sanitized-write')); serve(); menu(); await open(); if (SMOKE) return require('./test/smoke.js').run(win, app, SMOKE); up.tidy(process.execPath); setTimeout(look, 4000); setInterval(look, 6 * 3600e3); });
  app.on('activate', () => { if (!win && app.isReady()) open(); }); app.on('window-all-closed', () => { if (process.platform !== 'darwin' || SMOKE) app.quit(); });
}
