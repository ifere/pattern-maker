/* Sheet layout and true-scale PDF export. Works in millimetres; 1 mm = 72/25.4 PDF points. */
(function (root) {
const En = root.Engine, PAPERS = { A4: [210, 297], Letter: [215.9, 279.4], A0: [841, 1189] }, MARGIN = 10;
/* long straight strips can be turned on their side to fit the sheet */
function turn(p) { const t = q => [q[1], q[0]], o = { ...p, L: 0, turned: true }; o.edges = p.edges.map(e => ({ ...e, pts: e.pts.map(t) })); ['line', 'outer', 'grain'].forEach(k => { if (p[k]) o[k] = p[k].map(t); }); o.inner = p.inner.map(l => l.map(t)); o.label = [p.label[1] + .4, p.label[0]]; o.box = [p.box[1], p.box[0], p.box[3], p.box[2]]; o.w = p.h; o.h = p.w; return o; }
function place(pieces, W, gap, pageH) {
  const done = []; let H = 0;
  pieces.slice().sort((a, b) => b.h - a.h || b.w - a.w).forEach(p => {
    const xs = [0], ys = pageH ? [0, pageH, 2 * pageH, 3 * pageH, 4 * pageH] : [0]; done.forEach(d => { xs.push(d.x + d.p.w + gap); ys.push(d.y + d.p.h + gap); }); xs.sort((a, b) => a - b); ys.sort((a, b) => a - b); let best = null;
    for (const y of ys) { for (const x of xs) if (x + p.w <= W + .001 && (!pageH || p.h > pageH - 1 || y % pageH + p.h <= pageH - .9) && !done.some(d => x < d.x + d.p.w + gap - .001 && d.x < x + p.w + gap - .001 && y < d.y + d.p.h + gap - .001 && d.y < y + p.h + gap - .001)) { best = { p, x, y }; break; } if (best) break; }
    if (!best) best = { p, x: 0, y: H + gap }; done.push(best); H = Math.max(H, best.y + p.h);
  }); return { items: done, W, H };
}
function used(lay, tw, th) { /* which pages have pattern on them */
  const cols = Math.ceil((lay.W) / tw - 1e-6), rows = Math.ceil(lay.H / th - 1e-6), on = new Set();
  lay.items.forEach(({ p, x, y }) => { const o = p.outer.map(v => [v[0] - p.box[0] + x, v[1] - p.box[1] + y]);
    o.forEach((a, i) => { const b = o[(i + 1) % o.length], n = Math.ceil(En.dist(a, b)) || 1; for (let k = 0; k <= n; k++) { const q = En.lerp(a, b, k / n); on.add(Math.min(rows - 1, Math.floor(q[1] / th)) + ',' + Math.min(cols - 1, Math.floor(q[0] / tw))); } });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const q = [(c + .5) * tw, (r + .5) * th]; let ins = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > q[1]) !== (o[j][1] > q[1]) && q[0] < (o[j][0] - o[i][0]) * (q[1] - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) ins = !ins; if (ins) on.add(r + ',' + c); } });
  return { cols, rows, on };
}
function layout(pieces, paper = 'A4') {
  const [pw, ph] = PAPERS[paper], tw = (pw - 2 * MARGIN) / 10, th = (ph - 2 * MARGIN) / 10, big = paper === 'A0'; if (big) pieces = pieces.map(p => p.L && p.w > tw * .6 ? turn(p) : p); const need = Math.max(...pieces.map(p => p.w)) + 1; let best = null;
  const min = Math.max(1, Math.ceil(need / tw)); for (let c = min; c <= Math.max(min, paper === 'A0' ? 1 : 9); c++) { const l = place(pieces, c * tw - 1, .8, big ? th : 0); l.items.forEach(i => { i.x += .5; i.y += .5; }); l.W = Math.max(...l.items.map(i => i.x + i.p.w)) + .4; l.H += .9; const u = used(l, tw, th); if (!best || u.on.size < best.on.size) best = { ...l, ...u, tw, th, paper }; }
  const list = []; for (let r = 0; r < best.rows; r++) for (let c = 0; c < best.cols; c++) if (best.on.has(r + ',' + c)) list.push([r, c]); best.pages = list; return best;
}
/* Helvetica widths, for wrapping */
const WD = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const clean = t => String(t).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u00d7/g, 'x').replace(/[^\x20-\x7e]/g, '?');
const tw = (t, s, b) => [...clean(t)].reduce((a, c) => a + (WD[c.charCodeAt(0) - 32] || 556), 0) / 1000 * s * (b ? 1.06 : 1);
const esc = t => clean(t).replace(/([\\()])/g, '\\$1'), K = 72 / 25.4, f = v => (Math.round(v * 1000) / 1000).toString();
function wrap(t, s, w, b) { const o = []; let l = ''; clean(t).split(/\s+/).forEach(x => { if (l && tw(l + ' ' + x, s, b) > w) { o.push(l); l = x; } else l = l ? l + ' ' + x : x; }); if (l) o.push(l); return o; }
const cutText = p => p.fold ? 'Cut ' + p.cut + ' on the fold' : 'Cut ' + p.cut + (p.cut === 2 ? ' (a mirrored pair)' : p.cut === 4 ? ' (2 mirrored pairs)' : '');
/* All pattern drawing, once, in mm with y up from the sheet's top left. */
function sheetOps(lay, meta) {
  let o = '1 j 1 J\n'; const P = (pts, x, y, close) => pts.map((q, i) => f((q[0] + x) * 10) + ' ' + f(-(q[1] + y) * 10) + (i ? ' l' : ' m')).join('\n') + (close ? '\nh' : '') + ' S\n';
  const T = (t, x, y, s, b) => `BT /${b ? 'B' : 'R'} ${f(s)} Tf ${f(x)} ${f(y)} Td (${esc(t)}) Tj ET\n`;
  lay.items.forEach(({ p, x: X, y: Y }) => { const x = X - p.box[0], y = Y - p.box[1];
    o += '0 G 0.5 w [] 0 d\n' + P(p.outer, x, y, true); if (meta.sa) o += '0.3 w [3 2] 0 d\n' + P(p.line, x, y, true);
    o += '0.3 w [] 0 d\n'; p.darts.forEach(d => { o += P([d.a, d.tip, d.b], x, y); if (d.legs) o += ''; }); o += '[2 1.5] 0 d\n'; p.inner.forEach(d => o += P(d, x, y, d.length > 2)); o += '[] 0 d\n';
    p.notches.forEach(n => { const N = notchLines(p, n, meta.sa); o += '0.6 w\n'; N.forEach(l => o += P(l, x, y)); if (n.tag) o += T(n.tag === 'zip' ? 'Zip ends here' : 'Slit opens here', (n.p[0] + x) * 10 - 32, -(n.p[1] + y) * 10 + 1, 3.2); });
    if (p.grain) { const [a, b] = p.grain, u = En.unit(En.sub(b, a)), n = [-u[1], u[0]]; o += '0.35 w\n' + P([a, b], x, y); [[a, 1], [b, -1]].forEach(([q, s]) => { o += P([En.add(q, En.add(En.mul(u, s), En.mul(n, .4))), q, En.add(q, En.add(En.mul(u, s), En.mul(n, -.4)))], x, y); }); }
    const sm = p.small, s = sm ? 3.2 : 5, lx = (p.label[0] + x) * 10 - (sm ? 6 : 14), ly = -(p.label[1] + y) * 10, L = [[p.name, 1], [cutText(p), 0], ...(p.trim ? [['SECOND FABRIC', 1]] : []), ...(p.interface ? [['+ interfacing', 0]] : []), ...(sm && p.h < 6 ? [] : [[meta.size, 0], [meta.saText, 0]])];
    if (p.L) o += T(p.name + ' - ' + cutText(p) + (p.trim ? ' from the SECOND FABRIC' : '') + (p.interface ? ' + interfacing' : '') + ' - ' + meta.size, lx, ly, 3, 1); else L.slice(0, sm ? 3 + (p.trim ? 1 : 0) : 6).forEach(([t, b], i) => o += T(t, lx, ly - i * s * 1.35, b ? s : s * .8, b));
    p.edges.filter(e => e.kind === 'fold').forEach(e => { const a = e.pts[0], b = e.pts[e.pts.length - 1], h = (a[1] + b[1]) / 2, right = p.line.some(q => q[0] < a[0] - 1), d = right ? -.8 : .8; if (Math.abs(a[0] - b[0]) < .1 && Math.abs(b[1] - a[1]) > 4) { const y0 = Math.min(a[1], b[1]) + (sm ? 1 : 4), y1 = Math.max(a[1], b[1]) - (sm ? 1 : 4); o += '0.35 w\n' + P([[a[0], y0], [a[0] + d, y0], [a[0] + d, y1], [a[0], y1]], x, y); if (!sm) o += `q 0 1 -1 0 ${f((a[0] + d + (right ? -.2 : .5) + x) * 10)} ${f(-(h + 4 + y) * 10)} cm BT /B 3.4 Tf (PLACE ON FOLD) Tj ET Q\n`; } });
  }); return o;
}
/* A notch runs from the seam line out through the seam allowance. */
function notchLines(p, n, sa) { let m = [-n.t[1], n.t[0]]; const q = En.add(n.p, En.mul(m, .05)); if (inside(p.line, q)) m = En.mul(m, -1); const L = Math.max(sa, .5), u = En.unit(n.t), out = []; (n.dbl ? [-.3, .3] : [0]).forEach(k => { const b = En.add(n.p, En.mul(u, k)); out.push(sa ? [b, En.add(b, En.mul(m, L))] : [En.add(b, En.mul(m, -.5)), b]); }); return out; }
function inside(o, q) { let r = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > q[1]) !== (o[j][1] > q[1]) && q[0] < (o[j][0] - o[i][0]) * (q[1] - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) r = !r; return r; }
const col = c => { let s = ''; c++; while (c > 0) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } return s; };
function pdf(lay, meta, guide) {
  const [pw, ph] = PAPERS[lay.paper], [cw, ch] = lay.paper === 'A0' ? PAPERS.A4 : [pw, ph], objs = [], pg = [], A = s => (objs.push(s), objs.length), stream = (d, x = '') => A(`<< ${x} /Length ${d.length} >>\nstream\n${d}\nendstream`);
  const cat = A(''), tree = A(''), fR = A('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), fB = A('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'), font = `/Font << /R ${fR} 0 R /B ${fB} 0 R >>`;
  const sheet = stream(sheetOps(lay, meta), `/Type /XObject /Subtype /Form /BBox [-20 ${-Math.ceil(lay.H * 10) - 20} ${Math.ceil(lay.W * 10) + 20} 20] /Resources << ${font} >>`);
  const page = (ops, w, h) => { const c = stream(`${f(K)} 0 0 ${f(K)} 0 0 cm\n` + ops); pg.push(A(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${f(w * K)} ${f(h * K)}] /Resources << ${font} /XObject << /S ${sheet} 0 R >> >> /Contents ${c} 0 R >>`)); };
  const T = (t, x, y, s, b) => `BT /${b ? 'B' : 'R'} ${f(s)} Tf ${f(x)} ${f(y)} Td (${esc(t)}) Tj ET\n`, box = (x, y, w, h) => `${f(x)} ${f(y)} ${f(w)} ${f(h)} re S\n`;
  /* cover */
  let y = ch - 22, o = '0 G 0 g 0.3 w\n' + T(meta.name, 15, y, 9, 1); y -= 8; meta.lines.forEach(l => wrap(l, 3.9, cw - 30).forEach(t => { o += T(t, 15, y, 3.9); y -= 5.4; })); y -= 3;
  o += '0.5 w\n' + box(15, y - 50, 50, 50) + T('Test square: 5 cm x 5 cm', 18, y - 24, 3.4, 1) + T('Print at 100%, "Actual size".', 18, y - 29, 3) + T('Measure before you cut.', 18, y - 33.5, 3) + box(75, y - 25.4, 25.4, 25.4) + T('1 inch', 83, y - 14, 3);
  const tiles = lay.paper !== 'A0', how = tiles ? ['Print every page at 100%. Turn off "Fit to page".', 'Trim the right and bottom edges of each page along the thin frame.', 'Lay each page over the next so the frames and diamonds meet, then tape.', 'Join each row first (A1, A2, A3...), then join the rows.'] : ['Page 2 onwards is full size: send the file to a copy shop and ask for', 'A0 at 100% scale, black and white.', 'Check the 5 cm square on this page is right before paying for a full print.'];
  how.forEach((t, i) => o += T((tiles ? (i + 1) + '. ' : '') + t, 75, y - 32 - i * 5, 3)); y -= 60;
  const sc = Math.min((cw - 30) / (lay.cols * lay.tw), (y - 62) / (lay.rows * lay.th), 1.6), top = y; o += T('Layout: ' + lay.pages.length + (tiles ? ' pattern pages' : ' large sheet' + (lay.pages.length > 1 ? 's' : '')), 15, top, 4, 1);
  const oy = top - 4, cellW = lay.tw * sc, cellH = lay.th * sc; o += `q ${f(sc / 10)} 0 0 ${f(sc / 10)} 15 ${f(oy)} cm /S Do Q\n0.2 w 0.6 G\n`; lay.pages.forEach(([r, c]) => o += box(15 + c * cellW, oy - (r + 1) * cellH, cellW, cellH) + (tiles ? '0.45 g ' + T(col(r) + (c + 1), 16 + c * cellW, oy - r * cellH - 4, Math.min(3.4, cellW * .3), 1) + '0 g ' : ''));
  y = oy - lay.rows * cellH - 8; o += '0 G ' + T('Pieces', 15, y, 4, 1); y -= 5; const ps = lay.items.map(i => i.p), half = Math.ceil(ps.length / 2); ps.forEach((p, i) => o += T(p.name + ': ' + cutText(p).toLowerCase() + (p.interface ? ', plus interfacing' : ''), i < half ? 15 : cw / 2, y - (i % half) * 4.6, 3.1)); page(o, cw, ch);
  /* pattern pages */
  const M = MARGIN, uw = lay.tw * 10, uh = lay.th * 10; lay.pages.forEach(([r, c], i) => {
    let q = `q ${f(M)} ${f(ph - M - uh)} ${f(uw)} ${f(uh)} re W n 1 0 0 1 ${f(M - c * uw)} ${f(ph - M + r * uh)} cm /S Do Q\n0.15 w 0.55 G ${box(M, ph - M - uh, uw, uh)}0.35 w 0 G 0 g\n`;
    const X = [M, M + uw], Yy = [ph - M, ph - M - uh], mx = M + uw / 2, my = ph - M - uh / 2, d = 4;
    if (tiles || lay.pages.length > 1) { q += `${f(X[0])} ${f(my + d)} m ${f(X[0] + d)} ${f(my)} l ${f(X[0])} ${f(my - d)} l S\n${f(X[1])} ${f(my + d)} m ${f(X[1] - d)} ${f(my)} l ${f(X[1])} ${f(my - d)} l S\n${f(mx - d)} ${f(Yy[0])} m ${f(mx)} ${f(Yy[0] - d)} l ${f(mx + d)} ${f(Yy[0])} l S\n${f(mx - d)} ${f(Yy[1])} m ${f(mx)} ${f(Yy[1] + d)} l ${f(mx + d)} ${f(Yy[1])} l S\n`; }
    q += '0.5 g ' + T(col(r) + (c + 1), M + 3, ph - M - 8, 6, 1) + T(`${meta.name} - ${meta.size} - page ${i + 1} of ${lay.pages.length}`, M, 5, 2.8) + '0 g\n'; page(q, pw, ph); });
  /* sewing guide */
  if (guide) { let g = '0 g 0 G\n', Y = ch - 20; const nl = h => { if (Y - h < 16) { page(g, cw, ch); g = '0 g 0 G\n'; Y = ch - 20; } }; g += T('Sewing guide', 15, Y, 8, 1); Y -= 11; guide.forEach(s => { nl(18); g += T(s.title, 15, Y, 5, 1); Y -= 6.5; s.items.forEach((t, i) => { const L = wrap((s.numbered ? (i + 1) + '. ' : '') + t, 3.7, cw - 32); nl(L.length * 5 + 1); L.forEach(l => { g += T(l, 16, Y, 3.7); Y -= 5; }); Y -= 1.2; }); Y -= 4; }); page(g, cw, ch); }
  objs[cat - 1] = `<< /Type /Catalog /Pages ${tree} 0 R /ViewerPreferences << /PrintScaling /None >> >>`; objs[tree - 1] = `<< /Type /Pages /Count ${pg.length} /Kids [${pg.map(n => n + ' 0 R').join(' ')}] >>`;
  let out = '%PDF-1.6\n'; const off = []; objs.forEach((s, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${s}\nendobj\n`; }); const xr = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xr}\n%%EOF`; return out;
}
root.Print = { PAPERS, layout, pdf, cutText, notchLines, place, tileName: (r, c) => col(r) + (c + 1) };
})(typeof window !== 'undefined' ? window : globalThis);
