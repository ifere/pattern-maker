// Opens the finished app, saves a pattern and a PDF, and checks both reached the disk. Used by the build, never by a person.
const fs = require('fs'), path = require('path');
exports.run = async (win, app, dir) => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), js = s => win.webContents.executeJavaScript(s, true); let bad = null; const errs = []; win.webContents.on('console-message', e => { if (e.level === 'error') errs.push(e.message); });
  try {
    await wait(2000); const t = await js(`(async()=>{const c=q=>{const e=document.querySelector(q);if(!e)throw Error('missing '+q);e.click()};const first=!!document.querySelector('#kg');c('[data-step="photo"]');c('[data-look="0"]');const figs=document.querySelectorAll('.figs svg').length+(document.querySelector('#host3 canvas')?1:0);await new Promise(r=>setTimeout(r,2600));c('#get');await new Promise(r=>setTimeout(r,1200));c('#gear');await new Promise(r=>setTimeout(r,300));const open=document.querySelector('#set').open;const cv=document.createElement('canvas');cv.width=cv.height=8;cv.getContext('2d');const b=await new Promise(r=>cv.toBlob(r,'image/jpeg'));const a=await (await window.claude.use('assets')).upload(b);const pic=(await fetch('/_blob/'+a.id)).status;const bad=(await fetch('/_blob/..%2f..%2fsettings')).status;return {first,three:!!window.Model3D,figs,open,pic,bad,font:document.fonts.check('16px Figtree'),state:document.querySelector('#state').textContent}})()`);
    console.log(JSON.stringify(t)); const pats = fs.readdirSync(path.join(dir, 'patterns')), pdf = fs.readdirSync(dir).find(f => f.endsWith('.pdf'));
    if (!t.first || !t.figs || !t.open || t.pic !== 200 || t.bad !== 404 || pats.length !== 1 || !pdf || !fs.readFileSync(path.join(dir, pdf)).slice(0, 5).equals(Buffer.from('%PDF-'))) bad = 'something is missing: ' + pats + ' ' + pdf; if (errs.length) bad = errs.join(' | ');
    if (process.env.PATTERN_SHOT) fs.writeFileSync(process.env.PATTERN_SHOT, (await win.webContents.capturePage()).toPNG());
  } catch (e) { bad = e.stack; }
  console.log(bad ? 'SMOKE FAILED ' + bad : 'SMOKE OK'); app.exit(bad ? 1 : 0);
};
