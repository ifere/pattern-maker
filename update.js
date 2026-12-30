// Update check and one-click install, from the app's own GitHub releases.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), { spawn, execFile } = require('child_process');
const run = (c, a) => new Promise((r, j) => execFile(c, a, (e, out, err) => e ? j(new Error(err || e.message)) : r(out)));
const newer = (a, b) => { const p = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function check(repo, current, get = fetch) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) return { state: 'off' };
  const r = await get(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'pattern-maker' } });
  if (r.status === 404) return { state: 'none' };
  if (!r.ok) throw new Error('GitHub answered ' + r.status);
  const j = await r.json(), version = String(j.tag_name || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, current)) return { state: 'latest' };
  const base = `https://github.com/${repo}/releases/download/`, find = n => (j.assets || []).find(a => a.name === n && a.browser_download_url.startsWith(base));
  const zip = find(`Pattern-Maker-${version}.zip`), sums = find('SHA256SUMS.txt');
  if (!zip || !sums) return { state: 'latest' };
  return { state: 'ready', version, notes: String(j.body || '').slice(0, 1500), zip: zip.browser_download_url, sums: sums.browser_download_url, size: zip.size };
}
async function download(u, dir, progress = () => {}, get = fetch) {
  const s = await get(u.sums); if (!s.ok) throw new Error('The checksum could not be downloaded');
  const name = `Pattern-Maker-${u.version}.zip`, line = (await s.text()).split('\n').map(l => l.trim().split(/\s+\*?/)).find(l => l[1] === name);
  if (!line || !/^[0-9a-f]{64}$/.test(line[0])) throw new Error('The update has no checksum');
  const r = await get(u.zip); if (!r.ok) throw new Error('The update could not be downloaded');
  const file = path.join(dir, name), h = crypto.createHash('sha256'), out = await fsp.open(file, 'w'); let n = 0;
  try { for await (const c of r.body) { h.update(c); await out.write(c); n += c.length; progress(u.size ? n / u.size : 0); } } finally { await out.close(); }
  if (h.digest('hex') !== line[0]) { await fsp.rm(file, { force: true }); throw new Error('The download was damaged'); }
  return file;
}
// Waits for the app to close, swaps the bundle, puts the old one back if anything fails, then reopens it.
const SWAP = `pid="$1"; new="$2"; cur="$3"; old="$4"; opener="$5"
i=0; while kill -0 "$pid" 2>/dev/null; do i=$((i+1)); [ "$i" -gt 150 ] && exit 1; sleep 0.2; done
if mv "$cur" "$old"; then if mv "$new" "$cur"; then rm -rf "$old"; else rm -rf "$cur"; mv "$old" "$cur"; fi; fi
"$opener" "$cur"`;
const swap = (pid, next, cur, old, opener = '/usr/bin/open') => { const p = spawn('/bin/sh', ['-c', SWAP, 'swap', String(pid), next, cur, old, opener], { detached: true, stdio: 'ignore' }); p.unref(); return p; };
const bundle = exe => { const m = exe.match(/^(.*\.app)\/Contents\/MacOS\//); return m ? m[1] : null; };
async function install(u, exe, appId, progress) { // macOS only
  const cur = bundle(exe); if (!cur) throw new Error('This copy cannot update itself');
  if (/\/AppTranslocation\/|^\/Volumes\//.test(cur)) throw new Error('Move Pattern Maker to your Applications folder first, then try again');
  await fsp.access(path.dirname(cur), fs.constants.W_OK).catch(() => { throw new Error('This Mac account cannot change the Applications folder'); });
  const dir = await fsp.mkdtemp(path.join(path.dirname(cur), '.pattern-maker-update-'));
  try {
    const zip = await download(u, dir, progress), out = path.join(dir, 'new'); await run('/usr/bin/ditto', ['-x', '-k', zip, out]); await fsp.rm(zip);
    const next = path.join(out, path.basename((await fsp.readdir(out)).find(f => f.endsWith('.app')) || '')), pl = path.join(next, 'Contents/Info.plist'), read = k => run('/usr/bin/plutil', ['-extract', k, 'raw', '-o', '-', pl]).then(s => s.trim());
    if (await read('CFBundleIdentifier') !== appId || await read('CFBundleShortVersionString') !== u.version) throw new Error('The update is not the right app');
    await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', next]);
    return { next, cur, old: path.join(dir, 'old.app'), dir };
  } catch (e) { await fsp.rm(dir, { recursive: true, force: true }); throw e; }
}
// Left-over folders from finished updates
async function tidy(exe) { const cur = bundle(exe); if (!cur) return; const d = path.dirname(cur); for (const f of await fsp.readdir(d).catch(() => [])) if (f.startsWith('.pattern-maker-update-')) await fsp.rm(path.join(d, f), { recursive: true, force: true }).catch(() => {}); }
module.exports = { newer, check, download, install, swap, bundle, tidy };
