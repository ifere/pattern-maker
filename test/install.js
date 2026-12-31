// Mac only, run by the build: updates an installed copy the way "Quit and relaunch" does, and checks the new one opens.
// node test/install.js <installed .app> <folder with the zip and SHA256SUMS.txt> <version>
const fs = require('fs'), path = require('path'), http = require('http'), { spawn, execFileSync } = require('child_process'), up = require('../update');
const [app, dist, version] = process.argv.slice(2), name = path.basename(app, '.app'), exe = path.join(app, 'Contents/MacOS', name), wait = ms => new Promise(r => setTimeout(r, ms));
const running = () => { try { return execFileSync('/usr/bin/pgrep', ['-f', exe]).toString().trim().split('\n'); } catch { return []; } };
(async () => {
  const marker = path.join(app, 'Contents/Resources/old-copy'); fs.writeFileSync(marker, 'x');
  const srv = http.createServer((q, s) => fs.createReadStream(path.join(dist, path.basename(q.url))).pipe(s)); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/`, id = require('../package.json').build.appId;
  const j = await up.install({ version, zip: `${base}Pattern-Maker-${version}.zip`, sums: `${base}SHA256SUMS.txt` }, exe, id);
  srv.close(); srv.closeAllConnections();
  const old = spawn('/bin/sleep', ['3']); up.swap(old.pid, j.next, j.cur, j.old);
  for (let i = 0; i < 60 && (fs.existsSync(marker) || !fs.existsSync(app) || !running().length); i++) await wait(1000);
  await wait(5000);
  if (fs.existsSync(marker)) throw new Error('The old copy is still there');
  execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
  const p = running(); if (!p.length) throw new Error('The new copy did not open');
  p.forEach(n => { try { process.kill(+n); } catch {} }); console.log('update installed and reopened: ok');
})().catch(e => { console.error(e); process.exit(1); });
