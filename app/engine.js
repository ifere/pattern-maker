/* Pattern drafting engine. All lengths in centimetres; y points down the body.
   Bodice: classic flat-pattern close-fitting block (nape origin, armscye depth, bust dart at the neck point, then moved).
   Trousers: classic tailored block (hip/12 crease, hip/16 fork). Skirts: hip-based straight block, circle geometry.
   Every piece is a closed loop of named edges, so seams can be measured against each other. */
(function (root) {
const V = (x, y) => [x, y], add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul = (a, k) => [a[0] * k, a[1] * k], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  unit = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; },
  lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  rot = (p, c, an) => { const s = Math.sin(an), k = Math.cos(an), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; },
  len = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]); return l; };
function bez(a, b, c, d, n = 28) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); } return o; }
const join = (...ls) => { const o = []; ls.forEach(l => l.forEach(p => { if (!o.length || dist(o[o.length - 1], p) > 1e-6) o.push(p); })); return o; };
const rev = l => l.slice().reverse();
function meet(p, d, q, e) { const k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-9) return null; const w = sub(q, p); return add(p, mul(d, (w[0] * e[1] - w[1] * e[0]) / k)); }
function along(pts, d) { for (let i = 1; i < pts.length; i++) { const l = dist(pts[i - 1], pts[i]); if (d <= l) { const t = unit(sub(pts[i], pts[i - 1])); return { p: lerp(pts[i - 1], pts[i], l ? d / l : 0), t }; } d -= l; } const n = pts.length; return { p: pts[n - 1], t: unit(sub(pts[n - 1], pts[n - 2])) }; }
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const bisect = (f, a, b, n = 40) => { let fa = f(a); for (let i = 0; i < n; i++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };

/* ---------- sizes and measurements ---------- */
const SIZES = { 4: [74, 57.5, 82], 6: [78, 61, 86], 8: [82, 65, 90], 10: [87, 70, 95], 12: [92, 75, 100], 14: [97, 81, 105], 16: [102, 86, 110], 18: [108, 92, 116], 20: [114, 98, 122], 22: [120, 104, 128], 24: [126, 110, 134], 26: [132, 116, 140], 28: [138, 122, 146], 30: [144, 128, 152] };
const r1 = v => Math.round(v * 10) / 10;
/* The secondary measurements, estimated from bust, hip and height when they are not given. */
function estimate(bust, waist, hip, height) {
  const d = bust - 88, h = height - 166;
  return { neck: r1(37 + .2 * d), shoulder: r1(12.25 + .045 * d), back: r1(34.4 + .24 * d), chest: r1(32.4 + .28 * d), armscye: r1(21 + .11 * d + .06 * h),
    nape: r1(41 + .05 * d + .24 * h), waistHip: r1(20.6 + .04 * d + .08 * h), topArm: r1(28.4 + .3 * d), wrist: r1(16 + .09 * d), arm: r1(58.5 + .03 * d + .35 * h),
    rise: r1(28 + .13 * (hip - 94) + .1 * h), knee: r1(58.5 + .36 * h), floor: r1(104 + .62 * h) };
}
/* Men: chest-based proportions. Children: by height, sizes are ages. */
const MEN = { S: [92, 78, 94, 172], M: [100, 86, 101, 176], L: [108, 94, 108, 180], XL: [116, 103, 115, 182], XXL: [124, 112, 122, 184], '3XL': [132, 121, 129, 185] };
const KIDS = { 2: [53, 52, 56, 92], 3: [55, 53, 58, 98], 4: [57, 54, 60, 104], 5: [59, 55, 62.5, 110], 6: [61, 56.5, 65, 116], 7: [64, 58, 68, 122], 8: [67, 60, 71, 128], 9: [70, 61.5, 74, 134], 10: [73, 63, 77, 140], 12: [79, 66, 83, 152] };
const TABLE = { w: SIZES, m: MEN, k: KIDS };
function estimateMan(c, w, hip, ht) { const d = c - 100, h = ht - 176; return { neck: r1(40 + .22 * d), shoulder: r1(15.2 + .06 * d), back: r1(40 + .24 * d), chest: r1(39 + .26 * d), armscye: r1(24.4 + .13 * d + .06 * h), nape: r1(44.2 + .03 * d + .24 * h), waistHip: r1(20 + .03 * d + .07 * h), topArm: r1(32 + .27 * d), wrist: r1(17.8 + .07 * d), arm: r1(64 + .02 * d + .35 * h), rise: r1(27.4 + .1 * (hip - 101) + .1 * h), knee: r1(61 + .36 * h), floor: r1(108 + .62 * h) }; }
function estimateChild(c, w, hip, ht) { const h = ht - 104, d = c - 57; return { neck: r1(26.5 + .25 * d), shoulder: r1(7.8 + .08 * h), back: r1(23.4 + .35 * d), chest: r1(22.4 + .36 * d), armscye: r1(14 + .1 * h), nape: r1(25 + .25 * h), waistHip: r1(12.4 + .1 * h), topArm: r1(18 + .28 * d), wrist: r1(12 + .1 * d), arm: r1(38.5 + .37 * h), rise: r1(18 + .12 * h), knee: r1(36 + .4 * h), floor: r1(62.5 + .68 * h) }; }
function measures(m) { const who = m.who || 'w', e = (who === 'm' ? estimateMan : who === 'k' ? estimateChild : estimate)(who === 'w' && m.over > 0 ? m.over + 5 : m.bust, m.waist, m.hip, m.height || 166), o = { who, bust: m.bust, waist: m.waist, hip: m.hip, height: m.height || 166, cup: who === 'w' ? m.cup || 'B' : 'B' }; for (const k in e) o[k] = m[k] > 0 ? m[k] : e[k]; for (const k of EXTRA) o[k] = m[k] > 0 ? m[k] : 0; if (o.riseF && o.riseB) o.crotch = 0; if (o.inseam && !(m.rise > 0)) o.rise = clamp(o.floor - o.inseam + 1, e.rise * .75, e.rise * 1.35);
  /* two arms of different lengths: the sleeve is drafted for the longer one and marked for the other */
  if (o.armR) { const a = m.arm > 0 ? m.arm : o.armR; o.arm = Math.max(a, o.armR); o.armShort = Math.min(a, o.armR); o.armShortSide = a < o.armR ? 'left' : 'right'; } o.full = who === 'w' ? fullness(o) : 0; return o; }
/* Measurements the draft uses only when somebody has really taken them. Nothing is guessed for these. */
const EXTRA = ['over', 'under', 'tummy', 'frontLen', 'bpDepth', 'bpSpan', 'elbow', 'thigh', 'kneeR', 'calf', 'ankle', 'crotch', 'riseF', 'riseB', 'inseam', 'forearm', 'armE', 'shoulderW', 'armR'];
/* How full the bust is. Bust minus above-bust says it best, because bra sizes differ from shop to shop. Otherwise it is the cup. */
const fullness = m => m.over ? clamp((m.bust - m.over - 5) / 2.54 * 1.1, -2, 9.5) : CUPS[m.cup];
/* What those measurements usually are, to show beside an empty box and to notice a slip of the tape */
function usual(m) { const k = m.who === 'k', d = m.who === 'w'; return { over: m.bust - 5 - 2.3 * CUPS[m.cup] * .9, under: m.bust - (d ? 13 + 2.3 * CUPS[m.cup] : 6), tummy: m.waist + (m.hip - m.waist) * .6, frontLen: m.nape + (k ? 1 : 2.5) + (d ? .08 * (m.bust - 88) + .45 * CUPS[m.cup] : 0), bpDepth: 26 + .2 * (m.bust - 90) + .5 * CUPS[m.cup], bpSpan: 19 + .13 * (m.bust - 90), elbow: m.topArm * .88, thigh: m.hip * .59, kneeR: m.hip * .385, calf: m.hip * .37, ankle: m.hip * .215, crotch: m.rise * 1.3 + m.hip * .33, riseF: (m.rise * 1.3 + m.hip * .33) * .455, riseB: (m.rise * 1.3 + m.hip * .33) * .545, inseam: m.floor - m.rise + 1, forearm: m.topArm * .86, armE: m.arm * .58, shoulderW: 2 * (m.neck / 5 - .2 + Math.sqrt(Math.max(1, (m.shoulder + .5) ** 2 - (m.armscye / 5 + .8) ** 2))), armR: m.arm }; }
const CUPS = { AA: -2, A: -1.4, B: 0, C: 1.1, D: 2.2, DD: 3.3, E: 4.4, F: 5.5, FF: 6.2, G: 6.9, GG: 7.5, H: 8 };
const FITS = { skin: { e: -4, w: -3, h: -3, arm: 0, cap: .4, drop: 0 }, close: { e: 6, w: 3, h: 4, arm: 4, cap: 2.2, drop: 0 }, regular: { e: 10, w: 5, h: 6, arm: 5.5, cap: 2.2, drop: 0 }, relaxed: { e: 16, w: 12, h: 12, arm: 9, cap: 1, drop: 1.2 }, oversized: { e: 26, w: 24, h: 22, arm: 14, cap: .4, drop: 3.5 } };

/* ---------- piece helpers ---------- */
const E = (name, pts, kind = 'seam') => ({ name, pts, kind });
/* Point added between dart legs A and B so the folded dart meets the seam. seamPt lies on the seam beyond A, on the side the dart is pressed to. */
function dartCap(A, tip, B, seamPt) {
  const ax = unit(sub(A, tip)), d = unit(sub(seamPt, A)), k = d[0] * ax[0] + d[1] * ax[1], r = [2 * k * ax[0] - d[0], 2 * k * ax[1] - d[1]];
  const mid = lerp(A, B, .5), c = meet(A, r, tip, sub(mid, tip));
  return c && dist(c, mid) < dist(A, B) * .9 ? c : mid;
}
const notch = (edge, d, dbl) => { const q = along(edge, clamp(d, 0, len(edge))); return { p: q.p, t: q.t, dbl: !!dbl }; };
function hemCurve(c, s, dir) { /* centre point, side point, direction of the side seam at the hem */
  const w = Math.abs(s[0] - c[0]), sg = Math.sign(s[0] - c[0]), n = [-dir[1], dir[0]], nn = Math.sign(n[0]) === sg ? mul(n, -1) : n;
  return bez(c, V(c[0] + sg * w * .4, c[1]), add(s, mul(nn, w * .2)), s, 24);
}
const interpX = (pts, x) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return lerp(a, b, (x - a[0]) / (b[0] - a[0])); } return pts[pts.length - 1]; };
const cutX = (pts, x0, x1) => { const a = interpX(pts, x0), b = interpX(pts, x1), s = Math.sign(x1 - x0); return join([a], pts.filter(p => (p[0] - x0) * s > 1e-6 && (x1 - p[0]) * s > 1e-6), [b]); };
/* Splits a horizontal-ish edge around darts [{x,w,tip}] listed in travel order. */
function dartEdge(name, pts, darts, kind, capped) {
  const s = Math.sign(pts[pts.length - 1][0] - pts[0][0]), out = [], marks = []; let from = pts[0][0];
  darts.forEach(d => {
    const a = interpX(pts, d.x - s * d.w / 2), b = interpX(pts, d.x + s * d.w / 2), L = (dist(a, d.tip) + dist(b, d.tip)) / 2;
    const A = add(d.tip, mul(unit(sub(a, d.tip)), L)), B = add(d.tip, mul(unit(sub(b, d.tip)), L));
    const seg = cutX(pts, from, d.x - s * d.w / 2); seg[seg.length - 1] = A; if (marks.length) seg[0] = marks[marks.length - 1].b;
    out.push(E(name, seg, kind));
    const cap = capped ? dartCap(A, d.tip, B, seg[Math.max(0, seg.length - 4)]) : lerp(A, B, .5);
    out.push(E('dart', [A, cap, B], kind)); marks.push({ a: A, tip: d.tip, b: B, legs: d.legs }); from = d.x + s * d.w / 2;
  });
  const last = cutX(pts, from, pts[pts.length - 1][0]); if (marks.length) last[0] = marks[marks.length - 1].b;
  out.push(E(name, last, kind)); return { edges: out, darts: marks };
}

const BACK = ['cb', 'lace', 'loops', 'hooks'], opensBack = c => BACK.includes(c);
/* The strip of a piece that lies within w of a line on it, as its own piece. Edges it shares with the piece keep their names. */
function shaped(src, line, w, o) {
  const C = root.ClipperLib, P = q => q.map(v => ({ X: Math.round(v[0] * SC), Y: Math.round(v[1] * SC) })), co = new C.ClipperOffset(3, .002 * SC), buf = new C.Paths(), res = new C.Paths(), cl = new C.Clipper(); co.AddPath(P(line), C.JoinType.jtRound, C.EndType.etOpenRound); co.Execute(buf, w * SC);
  cl.AddPath(P(outline(src)), C.PolyType.ptSubject, true); cl.AddPaths(buf, C.PolyType.ptClip, true); cl.Execute(C.ClipType.ctIntersection, res, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  let ring = res.slice().sort((a, b) => Math.abs(C.Clipper.Area(b)) - Math.abs(C.Clipper.Area(a)))[0].map(q => V(q.X / SC, q.Y / SC)); ring = ring.filter((q, i) => dist(q, ring[(i + 1) % ring.length]) > .01);
  const near = (q, e) => { let b = 9; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], d = sub(e.pts[i], a), l = d[0] * d[0] + d[1] * d[1] || 1, t = clamp(((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / l, 0, 1); b = Math.min(b, dist(q, add(a, mul(d, t)))); } return b; };
  const kind = (a, b) => { let best = null, bd = .03; for (const e of src.edges) { const d = Math.max(near(a, e), near(b, e), near(lerp(a, b, .5), e)); if (d < bd) { bd = d; best = e; } } return best; }, n = ring.length, K = ring.map((q, i) => kind(q, ring[(i + 1) % n])), id = i => K[(i + n) % n] ? K[(i + n) % n].name : 'lower'; let st = 0; for (let i = 0; i < n; i++) if (id(i) !== id(i - 1)) { st = i; break; }
  const ed = []; for (let k = 0; k < n; k++) { const i = (st + k) % n, a = ring[i], b = ring[(i + 1) % n], nm = id(i), l = ed[ed.length - 1]; if (l && l.name === nm) l.pts.push(b); else ed.push(E(nm, [a, b], K[i] ? K[i].kind : 'seam')); }
  /* front and back bands meet at the shoulder and side seams, so each is exactly w deep there */
  const le = ed.findIndex(e => e.name === 'lower'), tips = [line[0], line[line.length - 1]]; if (le >= 0) for (const s of [-1, 1]) { const e = ed[(le + s + ed.length) % ed.length], lo = ed[le]; if (!['side', 'shoulder'].includes(e.name)) continue; let path = null, bd = .2; for (const q of src.edges) if (q.name === e.name) for (const P2 of [q.pts, rev(q.pts)]) for (const t of tips) if (dist(P2[0], t) < bd) { bd = dist(P2[0], t); path = P2; } if (!path || len(path) < w) continue;
    const P = along(path, w).p, old = s < 0 ? lo.pts[0] : lo.pts[lo.pts.length - 1], mv = sub(P, old), sub2 = [path[0]]; let l = 0; for (let i = 1; i < path.length; i++) { l += dist(path[i - 1], path[i]); if (l >= w - .01) break; sub2.push(path[i]); } sub2.push(P); e.pts = s < 0 ? sub2 : rev(sub2); const reach = Math.max(w * .8, 4 * dist(P, old)); lo.pts = lo.pts.map(q => { const k = clamp(1 - dist(q, old) / reach, 0, 1); return add(q, mul(mv, k * k * (3 - 2 * k))); }); if (s < 0) lo.pts[0] = P; else lo.pts[lo.pts.length - 1] = P; }
  const nk = ed.filter(e => e.name === 'neck').sort((a, b) => len(b.pts) - len(a.pts))[0], q = along(nk.pts, len(nk.pts) * .5), m0 = V(-q.t[1], q.t[0]), c = add(q.p, mul(m0, w * .5)), c2 = add(q.p, mul(m0, -w * .5)), ins = (pt, o2) => { let r = false; for (let i = 0, j = o2.length - 1; i < o2.length; j = i++) if ((o2[i][1] > pt[1]) !== (o2[j][1] > pt[1]) && pt[0] < (o2[j][0] - o2[i][0]) * (pt[1] - o2[i][1]) / (o2[j][1] - o2[i][1]) + o2[i][0]) r = !r; return r; }, lb = ins(c, ring) ? c : c2;
  return { darts: [], inner: [], notches: [], cut: src.cut, fold: src.fold, grain: [add(lb, V(0, -Math.min(3, w * .25))), add(lb, V(0, Math.min(3, w * .25)))], label: add(lb, V(-2.5, -w * .22)), small: true, edges: ed, ...o };
}
/* Takes the lowest d cm off a piece as a separate band that joins back on exactly. */
function splitHem(p, d, id, name) {
  const i0 = p.edges.findIndex(e => e.name === 'hem'), run = []; for (let i = i0; i < p.edges.length && ['hem', 'dart'].includes(p.edges[i].name) && p.edges[i].kind === p.edges[i0].kind; i++) run.push(p.edges[i]); if (i0 < 1 || run.length !== 1) return null;
  const pv = p.edges[i0 - 1], nx = p.edges[i0 + 1], hem = run[0].pts, cutFrom = (pts, at) => { const q = [pts[0]]; let l = 0; for (let i = 1; i < pts.length; i++) { const g = dist(pts[i - 1], pts[i]); if (l + g >= at - 1e-9) { const c = lerp(pts[i - 1], pts[i], g ? (at - l) / g : 0); return [join(q, [c]), join([c], pts.slice(i))]; } l += g; q.push(pts[i]); } return [q, [pts[pts.length - 1]]]; };
  const lp = len(pv.pts), ln = len(nx.pts); if (d > Math.min(lp, ln) - 4) return null; const [pa, pb] = cutFrom(pv.pts, lp - d), [na, nb] = cutFrom(nx.pts, d), A = pb[0], B = nb[0], h0 = hem[0], h1 = hem[hem.length - 1], LH = len(hem); let l = 0; const arc = p.arc;
  const line = arc ? hem.map(q => mul(q, (arc - d) / arc)) : hem.map((q, i) => { if (i) l += dist(hem[i - 1], q); const t = l / LH; return add(q, lerp(sub(A, h0), sub(B, h1), t)); }); line[0] = A; line[line.length - 1] = B; p.full = p.full || p.edges; p.fullNotches = p.notches;
  const keep = p.notches.filter(n => { const m = lerp(A, B, .5); return n.p[1] < Math.max(A[1], B[1]) - .3 || arc; });
  p.edges = [...p.edges.slice(0, i0 - 1), { ...pv, pts: pa }, E('hem', line, 'seam'), { ...nx, pts: nb }, ...p.edges.slice(i0 + 2)]; p.notches = keep; if (p.grain && !arc) p.grain = [p.grain[0], V(p.grain[1][0], Math.min(p.grain[1][1], line[0][1] - 3))]; const c = lerp(lerp(h0, h1, .5), lerp(A, B, .5), .5);
  return { id, name, edges: [{ ...pv, pts: pb }, E('hem', hem, 'hem'), { ...nx, pts: na }, E('join', rev(line))], darts: [], inner: [], notches: [], cut: p.cut, fold: p.fold, grain: d > 5 ? [add(c, V(Math.sign(h1[0] - h0[0]) * 5, -Math.min(5, d * .32))), add(c, V(Math.sign(h1[0] - h0[0]) * 5, Math.min(5, d * .32)))] : null, label: add(lerp(A, h0, .45), V(Math.sign(h1[0] - h0[0]) > 0 ? 2.2 : -7, 0)), small: true, part: p.part };
}
/* One covered shoulder: a full-width front and back with the top edge running from that shoulder to under the other arm. */
function oneShoulder(m, s, joined) {
  const close = s.close === 'buttons' ? 'cb' : s.close, A = bodice(m, { ...s, support: 'shoulders', snug: true, front: 'plain', panels: 'none', collar: 'none', finish: 'bias', neckRuffle: false, neck: 'round', neckDepth: 4, backDepth: 0, neckBand: 0, close, bandRoom: s.neckBand || 0 }, joined), left = s.oneSide !== 'right', [fr, B] = A.pieces, sag = clamp(((s.neckDepth ?? 8) - 8) * .35, -2.5, 4);
  const half = (p, cx, back) => {
    const n0 = p.edges[0].name, ix = p.edges.findIndex(e => e.name === 'armhole'), core = p.edges.slice(1, ix), arm = p.edges[ix], sho = p.edges[ix + 1], N = p.edges[p.edges.length - 1].pts[0], last = core[core.length - 1].pts, U = last[last.length - 1], H = core[0].pts[0], mx = q => V(2 * cx - q[0], q[1]), Ub = mx(U), dx = Ub[0] - N[0], dy = Ub[1] - N[1]; let D;
    for (let g = sag; g > -9; g -= .5) { D = bez(N, V(N[0] + dx * .2, N[1] + dy * .36 + g), V(N[0] + dx * .6, N[1] + dy * .8 + g), Ub, 60); if (back || interpX(D, 2 * cx - p.bust[0])[1] < p.bust[1] - 6.5) break; }
    const C = interpX(D, cx), Dc = cutX(D, N[0], cx), Db = cutX(D, cx, Ub[0]).map(mx); Dc[0] = N; Dc[Dc.length - 1] = Db[0] = C; Db[Db.length - 1] = U;
    const mir = e => ({ ...e, pts: rev(e.pts).map(mx) }), cov = [E(n0, [C, H], 'seam'), ...core, arm, sho, E('neck', Dc)], bare = [E(n0, [C, H], 'seam'), ...core, E('neck', rev(Db))], full = [...core, arm, sho, E('neck', D), ...core.map(mir).reverse()];
    const md = d => ({ ...d, a: mx(d.a), tip: mx(d.tip), b: mx(d.b), legs: d.legs && d.legs.map(mx) }), f = q => left ? V(-q[0], q[1]) : q, flip = P => ({ ...P, edges: P.edges.map(e => ({ ...e, pts: e.pts.map(f) })), darts: P.darts.map(d => ({ ...d, a: f(d.a), tip: f(d.tip), b: f(d.b), legs: d.legs && d.legs.map(f) })), inner: P.inner.map(l => l.map(f)), notches: P.notches.map(n => ({ ...n, p: f(n.p), t: f(n.t) })), grain: P.grain.map(f), label: f(P.label) });
    const nc = p.notches, nb = p.notches.slice(1).map(n => ({ ...n, p: mx(n.p), t: V(-n.t[0], n.t[1]) })), y0 = p.grain[0][1], y1 = p.grain[1][1], note = 'Not the same on both sides. Lay it with the printed side up on the right side of the fabric.', base = { id: back ? 'back' : 'front', cut: 1, fold: false, note, halves: { c: { edges: cov, darts: p.darts, inner: p.inner }, b: { edges: bare, darts: p.darts, inner: p.inner } } }, lx = (x, w) => f(V(x, 0))[0] - (left ? w : 0);
    const mk = o => { const q = flip({ darts: [], inner: [], ...base, ...o }); q.label = V(q.label[0] - 3, q.label[1]); return q; };
    if (back && opensBack(close)) return { D, out: [mk({ name: left ? 'Left back' : 'Right back', edges: cov, darts: p.darts, inner: p.inner, notches: nc, grain: [V(cx + 2.5, y0), V(cx + 2.5, y1)], label: V(cx + 9, y1 - 6) }), mk({ id: 'back2', name: left ? 'Right back' : 'Left back', edges: [...bare].map(e => ({ ...e, pts: e.pts.map(mx) })), darts: p.darts.map(md), inner: p.inner.map(l => l.map(mx)), notches: nb, grain: [V(cx - 2.5, y0 + 3), V(cx - 2.5, y1)], label: V(cx - 9, y1 - 6), halves: null })] };
    return { D, out: [mk({ name: back ? 'Bodice back, whole' : 'Bodice front, whole', edges: full, darts: [...p.darts, ...p.darts.map(md)], inner: [...p.inner, ...p.inner.map(l => l.map(mx))], notches: [...nc, ...nb, { p: H, t: V(1, 0) }], grain: [V(cx, y0 + 3), V(cx, y1)], label: V(cx + (left ? -1 : 1) * 3.5, y1 - 7) })] };
  };
  const F = half(fr, A.info.Wd, false), K = half(B, 0, true), rest = A.pieces.slice(2).map(p => /^(sleeve|cuff|rslv)$/.test(p.id) ? { ...p, cut: Math.max(1, p.cut / 2), ...(p.id === 'sleeve' && left ? { edges: p.edges.map(e => ({ ...e, pts: e.pts.map(q => V(-q[0], q[1])) })), notches: p.notches.map(n => ({ ...n, p: V(-n.p[0], n.p[1]), t: V(-n.t[0], n.t[1]) })), grain: p.grain.map(q => V(-q[0], q[1])), label: V(-p.label[0] - 6, p.label[1]) } : {}) } : p);
  const out = { pieces: [...F.out, ...K.out, ...rest], info: { ...A.info, neckF: len(F.D) / 2, neckB: len(K.D) / 2, one: left ? 'left' : 'right' } }, trim = (w, t, nm) => [...F.out, ...K.out].forEach(p => out.pieces.push(shaped(p, p.edges.find(e => e.name === 'neck').pts, w, { id: t + p.id, name: nm + ' ' + (p.id === 'front' ? 'front' : p.name.startsWith('Bodice') ? 'back' : p.name.toLowerCase()), trim: t === 'nb', interface: t === 'face', note: p.note, cut: 1, fold: false })));
  const sd = fr.edges.slice(0, fr.edges.findIndex(e => e.name === 'armhole')), room = sd.some(e => e.name === 'dart' && e.kind === 'seam') ? len(sd[sd.length - 1].pts) - .3 : 99;
  if (s.neckBand) trim(Math.min(s.neckBand, room), 'nb', 'Neckline band'); else if (s.finish === 'facing') trim(5, 'face', 'Facing,'); if (s.neckRuffle) out.pieces.push(...ruffle('rneck', 'Neckline ruffle', len(F.D) + len(K.D), Math.min(s.ruffleD || 6, 9), 1.8)); return out;
}

/* ---------- bodice and sleeve ---------- */
function bodice(m, s, joined) {
  if (s.support === 'one') return oneShoulder(m, s, joined);
  const F = FITS[s.fit], body = s.support || 'shoulders', bare = body !== 'shoulders', sleeve = !bare && s.sleeve !== 'none';
  const e = bare ? Math.min(F.e, s.support === 'strapless' ? .5 : 2.5) : s.snug ? Math.min(F.e, 2.5) : F.e, adj = (e - 10) / 2, dartless = s.dart === 'none' || s.fit === 'skin' && s.dart !== 'side';
  const ds = dartless ? 0 : Math.max(3, 7 + .6 * (m.bust - 88) / 4 + m.full);
  const lift = dartless ? 0 : Math.max(0, (m.bust - 92) / 8) + Math.max(-.6, m.full * .45);
  const Wd = m.bust / 2 + 5 + adj, yB = 1.5 + m.armscye + .5 + Math.max(0, e - 10) * .16, yW = 1.5 + m.nape;
  const xL = m.back / 2 + .5 + adj * .25, xT = Wd - (m.chest / 2 + ds / 2 + adj * .25 + (dartless ? 1.6 : 0)), xZ = (xL + xT) / 2;
  const cut = sleeve ? -F.drop : bare ? 0 : 1.2, yU = sleeve ? yB : yB - 1, sh = m.shoulder;
  /* how far the shoulder slopes. Shoulder width across the back shows it, when it was measured */
  const Hy0 = 1.5 + m.armscye / 5 - .7, Hy = m.shoulderW ? clamp(Math.sqrt(Math.max(0, (sh + .5) ** 2 - (m.shoulderW / 2 - m.neck / 5 + .2) ** 2)), Hy0 - 1.5, Hy0 + 1.5) : Hy0;
  /* back shoulder */
  const G = V(m.neck / 5 - .2, 0), I0 = V(G[0] + Math.sqrt(Math.max(1, (sh + .5) ** 2 - Hy * Hy)), Hy), ub = unit(sub(I0, G)), I = add(G, mul(ub, sh + .5 - cut));
  /* front, before the dart is moved */
  const bx = m.bpSpan && !dartless ? clamp(Wd - m.bpSpan / 2, xT + .8, Wd - 5) : (Wd + xT) / 2, Rx = Wd - (m.neck / 5 - .7), drop = dartless ? 0 : clamp(.5 + (m.bust - 80) / 30, .5, 1.6); let yD = -lift, by = yB + 2.5;
  /* measured front length and bust point: the front is made exactly as long as the tape went, over the bust to the waist */
  if (!dartless) { const dx = bx - Rx, far = b => Math.sqrt(Math.max(1, b * b - dx * dx)); if (m.bpDepth && m.frontLen) { by = clamp(m.bpDepth + yW + drop - m.frontLen - .3, yB - 2.5, Math.min(yB + 9, yW - 6)); yD = clamp(by - far(Math.max(8, m.frontLen + .3 - (yW + drop - by))), -12, 5.5); } else if (m.bpDepth) by = clamp(yD + far(m.bpDepth), yB - 2.5, Math.min(yB + 9, yW - 6)); else if (m.frontLen) yD = clamp(by - far(Math.max(8, m.frontLen + .3 - (yW + drop - by))), -12, 5.5); }
  const R = V(Rx, yD), BP = V(bx, by);
  const th = ds ? 2 * Math.asin(ds / 2 / dist(R, BP)) : 0, W0 = rot(R, BP, -th);
  const dy = dartless ? sh * .36 : clamp(Hy + 1.5 + yD / 2 - W0[1], 1, sh * .85);
  const X0 = V(W0[0] - Math.sqrt(sh * sh - dy * dy), W0[1] + dy), uf0 = unit(sub(X0, W0)), X = add(W0, mul(uf0, sh - cut));
  const perp = (u, y) => { const n = [-u[1], u[0]]; return n[1] > 0 ? n : mul(n, -1); };
  /* armholes */
  const ahB = () => { const P = V(xL, (Hy + yB) / 2 + 1), U = V(xZ, yU), k = .6, h = P[1] - I[1]; return join(bez(I, add(I, mul(perp(ub), h * .4)), V(P[0], P[1] - h * .35), P), bez(P, V(P[0], P[1] + (yU - P[1]) * k), V(U[0] - (U[0] - P[0]) * k, yU), U)); };
  const ahF = () => { const P = V(xT, yB - m.armscye / 3), U = V(xZ, yU), k = .68, h = P[1] - X[1]; return join(bez(X, add(X, mul(perp(uf0), h * .4)), V(P[0], P[1] - h * .35), P), bez(P, V(P[0], P[1] + (yU - P[1]) * k), V(U[0] + (P[0] - U[0]) * k, yU), U)); };
  /* shaping at the waist and hip */
  const shape = s.shape, wantW = (m.waist + (shape === 'fitted' ? Math.min(F.w, s.support === 'strapless' ? .5 : bare || s.snug ? 2 : 6) : F.w)) / 2, full = Wd - wantW;
  const t = joined || shape === 'fitted' ? full : shape === 'semi' ? Math.max(0, full * .5) : Math.min(0, full);
  let fd = 0, bd = 0, si = t / 2;
  if (t > 0 && !dartless) { fd = clamp(t * .33, 0, 4.6); bd = clamp(t * .27, 0, 4.2); if (fd < .8) fd = 0; if (bd < .8) bd = 0; si = (t - fd - bd) / 2; }
  if (s.fit === 'skin' || dartless) si = Math.min(si, joined ? 99 : 5);
  const below = joined ? 0 : s.below, yE = Math.max(yW + below, yU + 9), yH = yW + m.waistHip;
  const hipOut = Math.max(shape === 'loose' ? 0 : -99, ((seat(m) + F.h) / 2 - Wd) / 2) + (joined ? 0 : (s.flare || 0));
  const wOut = shape === 'loose' && !joined ? Math.max(-si, hipOut * .45) : -si;
  const side = (() => { const a = V(0, yU), w = V(wOut, yW), h = V(hipOut, yH), sl = (hipOut - wOut) / m.waistHip;
    const up = bez(a, V(wOut * .3, yU + (yW - yU) * .35), V(wOut - (shape === 'loose' ? sl : 0) * (yW - yU) * .3, yW - (yW - yU) * .3), w, 40), dn = bez(w, V(wOut + (shape === 'loose' ? sl : 0) * m.waistHip * .35 + Math.max(0, hipOut - wOut) * .55 * tum(m), yW + m.waistHip * .35), V(hipOut, yH - m.waistHip * (s.flare > 2 ? .15 : .4)), h, 40);
    const all = join(up, dn, [V(hipOut + (yE > yH ? (s.flare || 0) / m.waistHip * (yE - yH) : 0), Math.max(yH + .01, yE + 5))]); return all; })();
  const sideTo = y => { const o = []; for (let i = 0; i < side.length; i++) { if (side[i][1] >= y) { const a = side[i - 1], b = side[i]; o.push(lerp(a, b, (y - a[1]) / (b[1] - a[1]))); break; } o.push(side[i]); } return o; };
  const endDir0 = (() => { const q = sideTo(yE), n = q.length; return unit(sub(q[n - 1], q[n - 4])); })();
  const raise = joined ? 0 : clamp(endDir0[0] / endDir0[1] * Wd / 2 * .45, 0, 6), sd = sideTo(yE - raise), sB = sd.map(p => V(xZ + p[0], p[1])), sF = sd.map(p => V(xZ - p[0], p[1]));
  const hemK = joined ? 'seam' : 'hem', hemN = joined ? 'waist' : 'hem';
  const dirB = unit(sub(sB[sB.length - 1], sB[sB.length - 4])), dirF = unit(sub(sF[sF.length - 1], sF[sF.length - 4]));
  /* vertical darts: one-ended at a waist seam, or double-ended when the top continues below it */
  function vdart(x, w, top, low) {
    if (!w) return null; const yl = yW + low;
    const hw = y => y <= yW ? w / 2 * clamp((y - top) / (yW - top), 0, 1) : w / 2 * clamp((yl - y) / low, 0, 1);
    if (yE < yl - .5) { const wE = 2 * hw(yE); return wE > .5 && yE > top + 3 ? { edge: { x, w: wE, tip: V(x, top), legs: yE > yW + .5 ? [V(x - w / 2, yW), V(x + w / 2, yW)] : null } } : null; }
    return { inner: [V(x, top), V(x + w / 2, yW), V(x, yl), V(x - w / 2, yW)] };
  }
  const cbSeam = opensBack(s.close), mkHem = (c, sP, dir) => hemCurve(c, sP, dir);
  const hipLow = Math.min(12, m.waistHip * .6) * (1 - .45 * tum(m));
  /* ---- back piece ---- */
  const backArm = ahB(), nwMax = Math.max(0, sh - Math.max(cut, 0) - 3.5), nw = clamp(s.neckWidth, 0, nwMax);
  const vb = vdart(xL * .52, bd, yB + (bare ? 3 : 1), hipLow + 1), hb = mkHem(V(0, yE), sB[sB.length - 1], dirB), HB = dartEdge(hemN, hb, vb && vb.edge ? [vb.edge] : [], hemK, joined || Math.abs(yE - yW) < .5);
  const B = { id: 'back', name: 'Bodice back', darts: HB.darts, inner: vb && vb.inner ? [vb.inner] : [], notches: [] };
  const lowB = Math.min(yU + 2, yE - 6);
  let neckB, shB = [], armB;
  if (bare) { armB = null; neckB = bez(V(xZ, yU), V(xZ - 5, yU + (lowB - yU) * .7), V(xZ * .5, lowB), V(0, lowB)); }
  else {
    const N = add(G, mul(ub, nw)), bdp = clamp(1.5 + (s.backDepth || 0) + nw * .22, 1.5, yB + 2), c = V(0, bdp);
    neckB = s.backDepth > 6 && s.neck === 'v' ? bez(N, lerp(N, c, .33), lerp(N, c, .7), c) : bez(N, V(N[0] * (bdp > 5 ? .94 : .72), N[1] + (bdp - N[1]) * (bdp > 5 ? .62 : .8)), V(N[0] * .55, bdp), c);
    shB = [N, I]; armB = backArm;
  }
  B.edges = [E('cb', [neckB[neckB.length - 1], V(0, yE)], cbSeam ? 'seam' : 'fold'), ...HB.edges, E('side', rev(sB)), ...(armB ? [E('armhole', rev(armB)), E('shoulder', rev(shB))] : []), E('neck', neckB)];
  B.grain = [V(xZ * .3, yB + 2), V(xZ * .3, Math.min(yE - 2, yB + 22))]; B.label = bare ? V(xL * .52 + 3.6, yB + 7) : V(3.6, yB - 3.5);
  B.cut = cbSeam ? 2 : 1; B.fold = !cbSeam;
  /* ---- front piece ---- */
  const useWaist = s.dart === 'waist' && !dartless && Math.abs(yE - yW) < .5, RT = p => rot(p, BP, th);
  const sIdx = (() => { const bw = s.bandRoom || (bare ? s.neckBand : 0) || 0; let y = Math.min(yU + Math.max(6.5, bw + 1.5), yU + (yE - raise - yU) * (bw ? .72 : .5)), i = sF.findIndex(p => p[1] >= y); return i; })();
  const wrap = s.front === 'wrap' && !bare, over = wrap ? Wd - BP[0] + 2 : 0;
  const armF0 = ahF(), hf0 = mkHem(V(Wd, yE + drop), sF[sF.length - 1], dirF), hf = wrap ? join([V(Wd + over, yE + drop)], hf0) : hf0, tipDrop = 2.5;
  let fr = { id: 'front', name: 'Bodice front', inner: [], notches: [] }, up, sideEdges, HF;
  const vf = vdart(BP[0], fd, BP[1] + tipDrop, hipLow - 1);
  if (useWaist) {
    /* all shaping in one waist dart: everything on the side-seam side turns about the bust point */
    const w = Math.max(fd, .01), a = interpX(hf, BP[0] + w / 2), b = RT(interpX(hf, BP[0] - w / 2)), tip0 = V(BP[0], BP[1]);
    const L = (dist(a, tip0) + dist(b, tip0)) / 2, A = add(tip0, mul(unit(sub(a, tip0)), L)), Bq = add(tip0, mul(unit(sub(b, tip0)), L)), mid = unit(sub(lerp(A, Bq, .5), tip0)), tip = add(tip0, mul(mid, tipDrop));
    const s1 = cutX(hf, Wd + over, BP[0] + w / 2), s2 = cutX(hf, BP[0] - w / 2, sF[sF.length - 1][0]).map(RT); s1[s1.length - 1] = A; s2[0] = Bq;
    HF = { edges: [E(hemN, s1, hemK), E('dart', [A, dartCap(A, tip, Bq, s1[Math.max(0, s1.length - 4)]), Bq], hemK), E(hemN, s2, hemK)], darts: [{ a: A, tip, b: Bq }] };
    sideEdges = [E('side', rev(sF).map(RT))]; up = RT;
  } else {
    HF = dartEdge(hemN, hf, vf && vf.edge ? [vf.edge] : [], hemK, joined || Math.abs(yE - yW) < .5); if (vf && vf.inner) fr.inner.push(vf.inner);
    if (th) {
      const A = sF[sIdx], lowS = sF.slice(sIdx), upS = sF.slice(0, sIdx + 1).map(RT), Bq = upS[upS.length - 1], ax = unit(sub(lerp(A, Bq, .5), BP)), tip = add(BP, mul(ax, 2.5));
      sideEdges = [E('side', rev(lowS)), E('dart', [A, dartCap(A, tip, Bq, lowS[Math.min(4, lowS.length - 1)]), Bq]), E('side', rev(upS))]; HF.darts.push({ a: A, tip, b: Bq }); up = RT;
    } else { sideEdges = [E('side', rev(sF))]; up = p => p; }
  }
  fr.darts = HF.darts;
  const Xr = up(X), uf = unit(sub(up(X0), R)), yS = yD + m.neck / 5 - .2; let armF = armF0.map(up), neckF, shF;
  const U = up(V(xZ, yU)); let strapAt = null;
  if (bare) {
    const top = body === 'cami' ? 9.5 : 8.2, P = V(BP[0], BP[1] - top), cy = clamp(BP[1] - 6 + (s.neckDepth - 8) * .5, P[1] + .3, BP[1] + 3); strapAt = P;
    armF = bez(P, V(P[0] - (P[0] - U[0]) * .35, P[1] + (U[1] - P[1]) * .55), V(U[0] + (P[0] - U[0]) * .35, U[1] - (U[1] - P[1]) * .02), U);
    const C = V(Wd, cy);
    neckF = s.neck === 'v' ? [P, C] : s.neck === 'sweetheart' ? bez(P, V(P[0] + (Wd - P[0]) * .45, P[1] - 1.2), V(Wd - 1.6, cy - 3.2), C) : bez(P, V(P[0] + (Wd - P[0]) * .4, P[1] + (cy - P[1]) * .75), V(Wd - 4, cy), C);
  } else {
    const N = add(R, mul(uf, nw)), cy = clamp(yS + s.neckDepth, yD + 2.5, BP[1] + 3), C = V(Wd, cy), h = cy - N[1], w = Wd - N[0];
    if (s.neck === 'v') neckF = bez(N, add(lerp(N, C, .33), V(-.25, .15)), add(lerp(N, C, .67), V(-.25, .15)), C);
    else if (s.neck === 'square') neckF = [N, V(N[0] + .6, cy), C];
    else if (s.neck === 'sweetheart') { const q = V(N[0] + .5, Math.max(N[1] + 2, cy - 4.5)); neckF = join([N], bez(q, V(q[0] + w * .3, q[1] - 1.6), V(Wd - 1.4, cy - 3.6), C)); }
    else if (s.neck === 'boat') neckF = bez(N, V(N[0] + w * .3, N[1] + h * .7), V(Wd - w * .55, cy), C);
    else neckF = bez(N, V(N[0] + w * .06, N[1] + h * .6), V(Wd - w * .58, cy), C);
    if (wrap) { const yQ = Math.min(yW, yE) + drop - (yE > yW + 1 ? 0 : 0), Q = V(Wd + over, yE > yW + 1 ? yW : yE + drop); neckF = bez(N, add(lerp(N, Q, .33), V(-.5, .5)), add(lerp(N, Q, .67), V(-.5, .5)), Q); }
    shF = [N, Xr];
  }
  const band = s.close === 'buttons' && !wrap, cfx = band ? Wd - 1.5 : Wd;
  if (band) { neckF = cutX(neckF, neckF[0][0], cfx); const h0 = HF.edges[0]; h0.pts = cutX(h0.pts, cfx, h0.pts[h0.pts.length - 1][0]); }
  fr.edges = [...(wrap && yE <= yW + 1 ? [] : [E('cf', [neckF[neckF.length - 1], HF.edges[0].pts[0]], band ? 'seam' : wrap ? 'hem' : 'fold')]), ...HF.edges, ...sideEdges, E(bare ? 'neck' : 'armhole', rev(armF)), ...(shF ? [E('shoulder', rev(shF))] : []), E('neck', neckF)];
  fr.grain = [V(cfx - 1.4, yB + 1), V(cfx - 1.4, Math.min(yE - 2, yB + 21))]; fr.label = V(BP[0] - 5, BP[1] + 6.5); fr.cut = band || wrap ? 2 : 1; fr.fold = !band && !wrap; fr.bust = BP; if (wrap) { fr.note = 'The two fronts cross over. The dashed line is the centre front.'; fr.inner.push([V(Wd, interpX(neckF, Wd)[1]), V(Wd, yE + drop)]); }
  /* notches */
  const aF = bare ? 0 : len(armF), aB = bare ? 0 : len(armB), nF = 7.5, nB = 8.5;
  if (!bare) { fr.notches.push(notch(rev(armF), nF)); B.notches.push(notch(rev(armB), nB, true)); }
  if (yE > yW + 3) { const i = sB.findIndex(p => p[1] >= yW); B.notches.push({ p: sB[i], t: V(0, 1) }); fr.notches.push({ p: useWaist ? RT(sF[i]) : sF[i], t: V(0, 1) }); }
  const out = { pieces: [fr, B], info: { front: dartless ? 0 : dist(R, BP) + yW + drop - BP[1], Wd, yW, yE, yB, aF, aB, strapAt, BP, long: yW - yD, nWide: bare ? 0 : 2 * (Wd - neckF[0][0]), nDeep: bare ? 0 : neckF[neckF.length - 1][1] - neckF[0][1], nF, nB, neckF: len(neckF), neckB: len(neckB), ds, wOut, over, neckW: nw } };
  if (band) out.pieces.push(rect('band', 'Button band', len(fr.edges[0].pts), 6, 2, 'Fold lengthwise. Finished 3 cm wide, centred on the front.', true));
  if (body === 'cami') out.pieces.push(rect('strap', 'Strap', 42, 3.2, 2, 'Fold and stitch to about 1 cm wide. Cut long, then trim at the fitting.'));
  /* a band of other fabric round the top edge */
  if (s.neckBand && !wrap) { const w = bare && th ? Math.min(s.neckBand, sF[sIdx][1] - yU - .6) : s.neckBand, lineF = bare ? join(rev(armF), neckF) : neckF, o = { trim: true }; out.pieces.push(shaped(fr, lineF, w, { ...o, id: 'nbfront', name: 'Neckline band front' }), shaped(B, neckB, w, { ...o, id: 'nbback', name: 'Neckline band back' })); out.info.neckBand = w; }
  /* neck facings */
  if (wrap && !joined) out.pieces.push(rect('tie', 'Tie', 95, 7, 2, 'Fold lengthwise, sew, turn and press.'));
  if (!bare && (s.finish === 'facing' && !wrap && !s.neckBand || s.collar === 'peterpan')) {
    const fw0 = clamp(sh - Math.max(cut, 0) - nw - .8, 2.2, 5.5), C = root.ClipperLib, P = q => q.map(v => ({ X: Math.round(v[0] * SC), Y: Math.round(v[1] * SC) }));
    /* facing = everything on the piece within fw of the neckline */
    const mk = (src, neck, uS, cx, id, nm, fold, fw = fw0, collar) => {
      const co = new C.ClipperOffset(3, .002 * SC), buf = new C.Paths(), res = new C.Paths(), cl = new C.Clipper(); co.AddPath(P(neck), C.JoinType.jtRound, C.EndType.etOpenRound); co.Execute(buf, fw * SC);
      cl.AddPath(P(outline(src)), C.PolyType.ptSubject, true); cl.AddPaths(buf, C.PolyType.ptClip, true); cl.Execute(C.ClipType.ctIntersection, res, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
      let ring = res.slice().sort((a, b) => Math.abs(C.Clipper.Area(b)) - Math.abs(C.Clipper.Area(a)))[0].map(q => V(q.X / SC, q.Y / SC)); const last = neck[neck.length - 1], near = q => ring.reduce((b, v, i) => dist(v, q) < dist(ring[b], q) ? i : b, 0);
      let i0 = near(last), i1 = near(neck[0]); const walk = (a, b, st) => { const o = []; for (let k = a; ; k = (k + st + ring.length) % ring.length) { o.push(ring[k]); if (k === b) break; } return o; };
      const m1 = neck[neck.length >> 1], w1 = walk(i0, i1, 1), w2 = walk(i0, i1, -1), dm = w => Math.min(...w.slice(1, -1).map(q => dist(q, m1)), 99); const path = dm(w1) > dm(w2) ? w1 : w2; for (let k = path.length - 2; k > 0; k--) if (dist(path[k], path[k + 1]) < .12 || dist(path[k], path[k - 1]) < .12) path.splice(k, 1); path[0] = last; path[path.length - 1] = neck[0];
      const S0 = neck[0], kind = (a, b) => Math.abs(a[0] - cx) < .01 && Math.abs(b[0] - cx) < .01 ? 'cf' : Math.abs((a[0] - S0[0]) * uS[1] - (a[1] - S0[1]) * uS[0]) < .02 && Math.abs((b[0] - S0[0]) * uS[1] - (b[1] - S0[1]) * uS[0]) < .02 ? 'shoulder' : 'free';
      const ed = [E('neck', neck)]; for (let k = 1; k < path.length; k++) { const n = kind(path[k - 1], path[k]), l = ed[ed.length - 1]; if (l.name === n) l.pts.push(path[k]); else ed.push(E(n, [path[k - 1], path[k]], n === 'cf' ? (fold ? 'fold' : 'seam') : n === 'free' ? 'free' : 'seam')); }
      if (collar) { /* turn the outer edges into sewn edges, rounding the front corner */
        ed.forEach(e => { if (e.kind === 'free') e.kind = 'seam'; if (e.name === 'cf' && !fold) e.kind = 'seam'; });
        if (id === 'colf') { const a = ed.findIndex(e => e.name === 'cf'), b = a + 1; if (a > 0 && ed[b] && ed[b].name === 'free') { const c = ed[a].pts, o = ed[b].pts, p0 = c[0], D = c[c.length - 1], p1 = lerp(p0, D, .4), d = fw * .6, q = along(o, d); let rest = [], acc = 0; for (let k = 1; k < o.length; k++) { acc += dist(o[k - 1], o[k]); if (acc > d) rest.push(o[k]); } ed.splice(a, 2, E('outer', join([p0, p1], bez(p1, lerp(p1, D, .75), lerp(q.p, D, .75), q.p, 12), rest))); } }
        return { id, name: nm, edges: ed, darts: [], inner: [], notches: [], cut: fold ? 2 : 4, fold, grain: null, label: id === 'colf' ? V(S0[0] + uS[0] * fw * .35, S0[1] + uS[1] * fw * .35 + 3) : V(cx + .8, last[1] + fw * .55), interface: true, small: true };
      }
      return { id, name: nm, edges: ed, darts: [], inner: [], notches: [], cut: fold ? 1 : 2, fold, grain: null, label: id === 'facef' ? V(S0[0] + uS[0] * fw * .5, S0[1] + uS[1] * fw * .5 + 4) : V(cx + .8, last[1] + fw * .55), interface: true, small: true };
    };
    if (s.collar === 'peterpan') { const cw = clamp(sh - Math.max(cut, 0) - nw - .8, 2.5, m.who === 'k' ? 5 : 7); out.pieces.push(mk(fr, neckF, uf, cfx, 'colf', 'Collar front', false, cw, true), mk(B, neckB, ub, 0, 'colb', 'Collar back', !cbSeam, cw, true)); }
    if (s.finish === 'facing' && !wrap && !s.neckBand) out.pieces.push(mk(fr, neckF, uf, cfx, 'facef', 'Front neck facing', !band), mk(B, neckB, ub, 0, 'faceb', 'Back neck facing', !cbSeam));
  }
  if (sleeve && s.sleeve === 'flutter') { const L = (aF + aB) * .62, w = L * 1.5, d = clamp(s.sleeveLen * m.arm * .7, 5, 16); out.pieces.push({ id: 'sleeve', name: 'Flutter sleeve', cut: 2, fold: false, darts: [], inner: [], notches: [{ p: V(w / 2, 0), t: V(1, 0) }], grain: [V(w / 2, 1.5), V(w / 2, d - 1)], label: V(w * .18, d * .45), small: true, note: 'Gather the straight edge to ' + Math.round(L * 10) / 10 + ' cm and centre it on the shoulder seam. Finish the rest of the armhole with bias tape.', edges: [E('cap', [V(0, 0), V(w, 0)]), E('hem', bez(V(w, 0), V(w * .86, d * 1.33), V(w * .14, d * 1.33), V(0, 0), 50), 'hem')] }); out.info.flutter = true; }
  else if (sleeve) out.pieces.push(...sleeves(m, s, aF, aB, nF, nB, out.info, sh));
  const halfNeck = len(neckF) + len(neckB) + (band ? 1.5 : 0);
  if (!bare && !wrap && (s.collar === 'stand' || s.collar === 'shirt')) {
    const front = band, H = halfNeck, st = s.collar === 'stand', hgt = m.who === 'k' ? (st ? 2.6 : 5.5) : st ? 3.8 : 7.5;
    /* half collar; the fold is opposite the opening */
    const low = x => bez(V(0, 0), V(x * .4, 0), V(x * .75, -(st ? .5 : .2)), V(x, -(st ? 1.6 : .9)), 24), x = bisect(x => len(low(x)) - H, H * .6, H * 1.1), lo = low(x), end = lo[24];
    const up = st ? bez(V(end[0] - (front ? .8 : .2), end[1] - hgt + .3), V(x * .75, -hgt - .6), V(x * .4, -hgt), V(0, -hgt), 24) : bez(V(end[0] + 2.2, end[1] - hgt - .6), V(x * .8, -hgt - .7), V(x * .4, -hgt), V(0, -hgt), 24);
    out.pieces.push({ id: 'collar', name: st ? 'Stand collar' : 'Shirt collar', cut: 2, fold: true, darts: [], inner: [], notches: [notch(lo, front ? len(neckB) : len(neckF))], grain: null, label: V(3, -hgt * .5), small: true, interface: true, note: 'One is the outside and one is the inside. The notch meets the shoulder seam.', edges: [E('fold', [V(0, -hgt), V(0, 0)], 'fold'), E('neck', lo), E('end', [end, up[0]]), E('outer', up)] }); out.info.collar = H; out.info.collarLen = len(lo);
  }
  const RD = s.ruffleD || 6;
  if (s.neckRuffle && !wrap) out.pieces.push(...ruffle('rneck', 'Neckline ruffle', 2 * (len(neckF) + len(neckB)) + (bare ? 0 : 0), Math.min(RD, 9), 1.8));
  if (s.hemRuffle && !joined) out.pieces.push(...ruffle('rhem', 'Hem ruffle', 2 * (HF.edges.filter(e => e.name === 'hem').reduce((a, e) => a + len(e.pts), 0) + HB.edges.filter(e => e.name === 'hem').reduce((a, e) => a + len(e.pts), 0) - over), RD, 1.7));
  if (s.sleeveRuffle && sleeve && !['flutter', 'puff', 'bishop'].includes(s.sleeve)) out.pieces.push(...ruffle('rslv', 'Sleeve ruffle', 2 * len(out.pieces.find(p => p.id === 'sleeve').edges[2].pts), Math.min(RD, 12), 1.7));
  /* ---- panels: the bust and waist darts become seams that run through the bust point ---- */
  const pr = s.panels && s.panels !== 'none' && !dartless && !wrap;
  if (pr) {
    const toArm = s.panels === 'arm' && !bare, UR = p => rot(p, BP, -th), hw = (w, y, top, low) => y <= yW ? w / 2 * clamp((y - top) / (yW - top), 0, 1) : w / 2 * clamp((yW + low - y) / low, 0, 1);
    const lower = (x, w, top, low, sg, hem) => { /* seam from the top point to the hem on one side of the shaping */
      const yEnd = interpX(hem, x)[1]; const q = y => V(x + sg * hw(w, y, top, low), y); if (yEnd <= yW + .5) { const e = interpX(hem, x + sg * w / 2); return bez(V(x, top), V(x + sg * w * .1, top + (e[1] - top) * .35), lerp(V(x, top), e, .7), e, 24); }
      const W = q(yW), L = Math.min(yW + low, yEnd), P = q(L); const a = bez(V(x, top), V(x + sg * w * .08, top + (yW - top) * .35), V(W[0], yW - (yW - top) * .3), W, 20), b = bez(W, V(W[0], yW + (L - yW) * .3), V(P[0], L - (L - yW) * .35), P, 20); if (L < yEnd - .01) return join(a, b, [interpX(hem, x)]); const o2 = join(a, b); o2[o2.length - 1] = interpX(hem, P[0]); return o2; };
    /* front */
    const lowF = hipLow - 1, cS = lower(BP[0], fd, BP[1], lowF, 1, hf), sS = lower(BP[0], fd, BP[1], lowF, -1, hf), hemC = cutX(hf, cfx, cS[cS.length - 1][0]), hemS = cutX(hf, sS[sS.length - 1][0], sF[sF.length - 1][0]);
    let Mc, Ms, armUp = null, armLow = armF0; const aL = rev(armF0);
    if (bare) { Mc = strapAt; Ms = UR(Mc); }
    else if (toArm) { const cutAt = len(armF0) * .56, k = (() => { let a = 0; for (let i = 1; i < aL.length; i++) { a += dist(aL[i - 1], aL[i]); if (a >= cutAt) return i; } return aL.length >> 1; })(); Ms = aL[k]; Mc = RT(Ms); armLow = aL.slice(0, k + 1); armUp = aL.slice(k).map(RT); }
    else { const d = (nw + sh - cut) / 2; Ms = add(W0, mul(uf0, d)); Mc = RT(Ms); }
    const dM = dist(Mc, BP), v = unit(sub(Ms, BP)), upC = bez(Mc, lerp(Mc, BP, toArm ? .25 : .4), add(BP, V(toArm ? -dM * .1 : 0, -dM * .35)), BP, 28), t2 = unit(add(v, V(0, -1))), upS = bez(Ms, lerp(Ms, BP, toArm ? .25 : .4), add(BP, mul(t2, dM * .32)), BP, 28);
    const seamC = join(upC, cS), seamS = join(upS, sS), kindH = hemK, N0 = neckF[0];
    const C1 = { ...fr, id: 'front', name: 'Centre front panel', darts: [], inner: [], notches: [{ p: BP, t: V(0, 1) }], label: V(BP[0] + 2.4, BP[1] + 4.5), edges: [E('cf', [neckF[neckF.length - 1], hemC[0]], band ? 'seam' : 'fold'), E(hemN, hemC, kindH), E('panel', rev(seamC)), ...(bare ? [] : toArm ? [E('armhole', armUp), E('shoulder', [Xr, N0])] : [E('shoulder', [Mc, N0])]), E('neck', neckF)] };
    const S1 = { id: 'fside', name: 'Side front panel', darts: [], inner: [], notches: [{ p: BP, t: V(0, 1) }], cut: 2, fold: false, grain: [V((sS[sS.length - 1][0] + xZ) / 2, yB + 4), V((sS[sS.length - 1][0] + xZ) / 2, Math.min(yE - 2, yB + 20))], label: V(xZ + 2, yB + 3.2), edges: [E(hemN, hemS, kindH), E('side', rev(sF)), ...(bare ? [E('neck', rev(armF).map(UR))] : [E('armhole', toArm ? armLow : aL)]), ...(bare || toArm ? [] : [E('shoulder', [X, Ms])]), E('panel', seamS)] };
    if (!bare) S1.notches.push(notch(aL, nF));
    /* back */
    const xb = xL * .52, tb0 = yB + (bare ? 3 : 1), lowBk = hipLow + 1, cB = lower(xb, bd, tb0, lowBk, -1, hb), sBk = lower(xb, bd, tb0, lowBk, 1, hb), hC = cutX(hb, 0, cB[cB.length - 1][0]), hS = cutX(hb, sBk[sBk.length - 1][0], sB[sB.length - 1][0]), aLb = armB ? rev(armB) : null; let Mb, bUp = null, bLow = aLb, nkC = neckB, nkS = null, shC = null, shS = null;
    if (bare) { Mb = interpX(neckB, xb); nkC = cutX(neckB, xb, 0); nkS = cutX(neckB, xZ, xb); }
    else if (toArm) { const cutAt = len(armB) * .52; let a = 0, k = aLb.length >> 1; for (let i = 1; i < aLb.length; i++) { a += dist(aLb[i - 1], aLb[i]); if (a >= cutAt) { k = i; break; } } Mb = aLb[k]; bLow = aLb.slice(0, k + 1); bUp = aLb.slice(k); shC = [I, shB[0]]; }
    else { Mb = add(G, mul(ub, (nw + sh + .5 - cut) / 2)); shC = [Mb, shB[0]]; shS = [I, Mb]; }
    const tp = V(xb, tb0), upB = bez(Mb, lerp(Mb, tp, toArm ? .3 : .4), add(tp, V(0, -(tb0 - Mb[1]) * .35)), tp, 28), sc = join(upB, cB), ss = join(upB, sBk);
    const C2 = { ...B, name: 'Centre back panel', darts: [], inner: [], notches: [{ p: tp, t: V(0, 1) }], label: V(3.2, yB + 6), grain: [V(2.6, yB + 9), V(2.6, Math.min(yE - 2, yB + 24))], edges: [E('cb', [nkC[nkC.length - 1], V(0, yE)], cbSeam ? 'seam' : 'fold'), E(hemN, hC, kindH), E('panel', rev(sc)), ...(bUp ? [E('armhole', bUp)] : []), ...(shC ? [E('shoulder', shC)] : []), E('neck', nkC)] };
    const S2 = { id: 'bside', name: 'Side back panel', darts: [], inner: [], notches: [{ p: tp, t: V(0, 1) }], cut: 2, fold: false, grain: [V(xb + (xZ - xb) * .45, yB + 5), V(xb + (xZ - xb) * .45, Math.min(yE - 2, yB + 20))], label: V(xb + 3, yB + 3.2), edges: [E(hemN, hS, kindH), E('side', rev(sB)), ...(bLow ? [E('armhole', bLow)] : []), ...(nkS ? [E('neck', nkS)] : []), ...(shS ? [E('shoulder', shS)] : []), E('panel', ss)] };
    if (!bare) S2.notches.push(notch(aLb, nB, true));
    if (yE > yW + 3) { const i = sB.findIndex(p => p[1] >= yW); S2.notches.push({ p: sB[i], t: V(0, 1) }); S1.notches.push({ p: sF[i], t: V(0, 1) }); }
    out.info.panel = [len(seamC), len(seamS)]; out.pieces.splice(0, 2, C1, S1, C2, S2);
  }
  return out;
}
/* A gathered strip, cut in as many lengths as fit across the fabric. */
function ruffle(id, name, edge, depth, ratio) { const total = edge * ratio, n = Math.max(1, Math.ceil(total / 135)); return [rect(id, name, total / n, depth, n, (n > 1 ? 'Join the strips end to end. ' : '') + 'Gather the long edge to ' + Math.round(edge * 10) / 10 + ' cm.')]; }
function rect(id, name, L, w, cut, note, inter) { return { id, name, edges: [E('a', [V(0, 0), V(L, 0)]), E('b', [V(L, 0), V(L, w)]), E('c', [V(L, w), V(0, w)]), E('d', [V(0, w), V(0, 0)])], darts: [], inner: w > 5 && note && /old/.test(note) ? [[V(0, w / 2), V(L, w / 2)]] : [], notches: [], cut, fold: false, grain: [V(L * .1, w * .72), V(Math.min(L * .9, L * .1 + 25), w * .72)], label: V(Math.min(L / 2, 18), w * .36), note, interface: inter, small: true, L }; }

function sleeves(m, s, aF, aB, nF, nB, info, sh) {
  const F = FITS[s.fit], type = s.sleeve, AH = aF + aB; let bic = m.topArm + F.arm, h, xa, back, front;
  const ease = F.cap, eB = ease * .55, eF = ease * .45;
  const curve = (w, x, H) => [bez(V(0, 0), V(x * .36, 0), V(x * .52, -H), V(x, -H), 40), bez(V(x, -H), V(x + (w - x) * .45, -H), V(x + (w - x) * .52, 0), V(w, 0), 40)];
  const solve = w => { let X; const f = H => { X = bisect(x => { const c = curve(w, x, H); return (len(c[0]) - aB - eB) - (len(c[1]) - aF - eF); }, w * .3, w * .7, 18); const c = curve(w, X, H); return len(c[0]) + len(c[1]) - AH - ease; }; const H = bisect(f, 1, 30, 20); f(H); return [H, X]; };
  bic = Math.min(bic, (AH + ease) * .93);[h, xa] = solve(bic); const maxH = AH * .345; if (h > maxH) { bic = bisect(w => solve(w)[0] - maxH, bic, (AH + ease) * .97, 10);[h, xa] = solve(bic); }
  [back, front] = curve(bic, xa, h); info.cap = len(back) + len(front); info.capH = h; info.bicep = bic; info.capEase = info.cap - AH; info.biceps = bic;
  const L = clamp(s.sleeveLen, 0, 1), total = Math.max(h + 3, L * m.arm - F.drop), ul = total - h;
  let w = bic, puff = type === 'puff' ? 9 : 0, rise = puff ? 2.5 : 0; const notB = notch(back, nB, true), notF = notch(rev(front), nF);
  const capN = [V(xa, -h)];
  if (puff) { const g = p => V(p[0], p[1] * (h + rise) / h); back = back.map(g); front = front.map(p => add(g(p), V(puff, 0))); notB.p = g(notB.p); notF.p = add(g(notF.p), V(puff, 0)); w += puff; capN[0] = V(xa + puff / 2, -h - rise); }
  const cx = w / 2, wr = m.wrist + (s.fit === 'skin' ? 1 : 5), yE = (m.armE || m.arm * .57) - h, yA = yE + (m.arm - h - yE) * .22, wide = (b, v, y) => v && type === 'straight' && y > 0 && ul > y ? Math.min(b, b + (v + (s.fit === 'skin' ? -1 : 3) - b) * ul / y) : 0, elb = b => Math.max(wide(b, m.elbow, yE), wide(b, m.forearm, yA)), taper = bic - (bic - wr) * clamp(ul / (m.arm - h), 0, 1);
  const cuffed = type === 'bishop' || type === 'puff', hw = type === 'bell' ? taper + s.sleeveFlare : type === 'bishop' ? bic + Math.min(6, s.sleeveFlare * .4) : type === 'puff' ? w : Math.max(taper, wr, elb(bic));
  const cuffH = cuffed ? (type === 'puff' ? 2.5 : 4) : 0, y1 = Math.max(2, ul - cuffH), a = V(cx - hw / 2, y1), b = V(cx + hw / 2, y1), cap = join(back, front), curveY = type === 'bell' ? 1.4 : 0;
  const p = { id: 'sleeve', name: 'Sleeve', cut: 2, fold: false, darts: [], inner: [], notches: [notB, notF, { p: capN[0], t: V(1, 0) }], grain: [V(cx, -h * .45), V(cx, Math.max(1.5, y1 - 2))], label: V(cx - Math.min(7, w * .24), -h * .28),
    edges: [E('cap', cap), E('sideF', [V(w, 0), b]), E('hem', curveY ? bez(b, V(cx + hw * .2, y1 + curveY), V(cx - hw * .2, y1 + curveY), a) : [b, a], cuffed ? 'seam' : 'hem'), E('sideB', [a, V(0, 0)])] };
  if (puff) p.note = 'Gather the cap between the notches to fit the armhole.';
  if (cuffed) p.note = (p.note ? p.note + ' ' : '') + 'Gather the lower edge into the cuff.';
  for (const [k, y] of [['elbow', yE], ['forearm', yA]]) if (m[k] && y > 0 && ul > y) info[k] = bic + (hw - bic) * y / ul; if (m.armShort) { const d = L * (m.arm - m.armShort), c = cm => Math.round(cm * 10) / 10; if (d >= .4 && y1 - d > 2) { const u = (y1 - d) / y1; p.inner.push([V(a[0] * u, y1 - d), V(w + (b[0] - w) * u, y1 - d)]); p.note = (p.note ? p.note + ' ' : '') + 'For your ' + m.armShortSide + ' arm, make the sleeve ' + c(d) + ' cm shorter, at the line near the hem.'; } } info.sleeveSeam = [len(p.edges[1].pts), len(p.edges[3].pts)]; info.puff = puff;
  const out = [p]; if (cuffed) { const cl = type === 'puff' ? taper + 1 : wr + 1; out.push(rect('cuff', 'Cuff', cl, cuffH * 2, 2, 'Fold lengthwise.', true)); }
  return out;
}

/* ---------- skirts ---------- */
/* a tummy rounder than the hips needs the width of the tummy. tum is how far the tummy is past the usual line from waist to hip, 0 to 1 */
const seat = m => Math.max(m.hip, m.tummy || 0), tum = m => m.tummy ? clamp((m.tummy - (m.waist + (m.hip - m.waist) * .6)) / Math.max(4, (m.hip - m.waist) * .34), 0, 1) : 0;
/* finished width of a piece at a level, with the darts sewn up */
function widthAt(p, y) { const x = [], P = p.edges.filter(e => e.name !== 'dart').flatMap(e => e.pts); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (a[1] > y !== b[1] > y) x.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } if (x.length < 2) return 0; let w = Math.max(...x) - Math.min(...x); for (const d of p.darts || []) { const top = (d.a[1] + d.b[1]) / 2; if (d.tip && y > top && y < d.tip[1]) w -= dist(d.a, d.b) * (d.tip[1] - y) / (d.tip[1] - top); } return w; }
/* Lowers a waist edge by n: trims the seams it meets and shortens the darts. */
function lowerWaist(wp, n, left, right, darts) {
  const f = x => interpX(wp, clamp(x, Math.min(wp[0][0], wp[wp.length - 1][0]), Math.max(wp[0][0], wp[wp.length - 1][0])))[1] + n;
  const trim = pl => { if (n <= 0) return pl; for (let i = 1; i < pl.length; i++) if (pl[i][1] > f(pl[i][0])) { const a = pl[i - 1], b = pl[i]; const t = bisect(t => { const p = lerp(a, b, t); return p[1] - f(p[0]); }, 0, 1); return [lerp(a, b, t), ...pl.slice(i)]; } return pl; };
  const l = trim(left), r = trim(right), x0 = l[0][0], x1 = r[0][0], N = 30, w2 = n <= 0 ? wp : Array.from({ length: N + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / N; return V(x, f(x)); }); w2[0] = l[0]; w2[w2.length - 1] = r[0];
  const d2 = darts.map(d => { if (n <= 0) return d; const full = d.tip[1] - interpX(wp, d.x)[1], rest = d.tip[1] - f(d.x); return rest < 3 ? null : { ...d, w: d.w * rest / full }; }).filter(d => d && d.w > .4);
  return { l, r, w: w2, d: d2 };
}
function skirt(m, s, target) {
  const tiered = s.type === 'tiered', type = tiered ? 'gathered' : s.type, F = FITS[s.fit], n = target ? 0 : s.drop || 0, el = !target && s.waist === 'elastic', rf = s.hemRuffle && !tiered ? s.ruffleD || 10 : 0, full = s.length, L = tiered ? full / 3 : full - rf; if (tiered) s = { ...s, fullness: 1.5, slit: 'none' };
  const cb = opensBack(s.close) || s.slit === 'back', out = [], info = { type: s.type };
  const tw = target ? target : [m.waist / 4 + .75, m.waist / 4 + .25];
  const mk = (id, nm, edges, o) => out.push({ id, name: nm, edges, darts: [], inner: [], notches: [], ...o });
  const foldOf = b => b === 1 && cb ? 'seam' : 'fold';
  if (type === 'circle' || type === 'half') {
    const base = el ? [m.hip / 4 + 1.5, m.hip / 4 + 1.5] : tw, all = 2 * (base[0] + base[1]), ang = type === 'circle' ? 2 * Math.PI : Math.PI, r = all / ang; info.radius = r;
    [0, 1].forEach(b => { const a = base[b] / r, arc = (q, k = 48) => Array.from({ length: k + 1 }, (_, i) => V(q * Math.sin(a * i / k), q * Math.cos(a * i / k))), w = arc(r), h = arc(r + L);
      mk(b ? 'sback' : 'sfront', b ? 'Skirt back' : 'Skirt front', [E(b ? 'cb' : 'cf', [w[0], h[0]], foldOf(b)), E('hem', h, 'hem'), E('side', [h[48], w[48]]), E('waist', rev(w))], { arc: r + L, cut: foldOf(b) === 'fold' ? 1 : 2, fold: foldOf(b) === 'fold', grain: [V(3, r + 4), V(3, r + Math.min(L - 3, 26))], label: V((r + L * .5) * Math.sin(a * .45), (r + L * .5) * Math.cos(a * .45)) }); });
  } else if (type === 'gathered') {
    [0, 1].forEach(b => { const w = (el ? m.hip / 4 + 2 : tw[b]) * s.fullness; mk(b ? 'sback' : 'sfront', b ? 'Skirt back' : 'Skirt front', [E(b ? 'cb' : 'cf', [V(0, 0), V(0, L)], foldOf(b)), E('hem', [V(0, L), V(w, L)], 'hem'), E('side', [V(w, L), V(w, 0)]), E('waist', [V(w, 0), V(0, 0)])], { cut: foldOf(b) === 'fold' ? 1 : 2, fold: foldOf(b) === 'fold', grain: [V(w * .3, 6), V(w * .3, Math.min(L - 4, 32))], label: V(w * .6, L * .35), note: 'Gather the top edge to fit the waist.' }); });
    info.gathered = true;
  } else {
    const hq = (seat(m) + F.h) / 4, k = el ? 0 : (tw[0] - tw[1]) / 2 * .6, hw = [hq + k, hq - k], sup = [hw[0] - tw[0], hw[1] - tw[1]], wh = m.waistHip, up = 1.2;
    const skin = s.fit === 'skin', si = el ? 0 : clamp(Math.min(...sup) * (skin ? 1 : .5), Math.min(0, Math.min(...sup)), skin ? 8 : 4.5), flare = type === 'aline' ? s.flare : type === 'pencil' ? -Math.min(2.5, Math.max(0, L - wh) * .07) : 0, dn = Math.max(1, L - wh);
    const sideLen = dn, hx = flare * clamp(dn / 38, .3, 1.6), hyy = Math.sqrt(Math.max(1, sideLen ** 2 - hx ** 2));
    [0, 1].forEach(b => {
      const W = hw[b], sidePts = join(bez(V(W - si, el ? 0 : -up), V(W - si * .35 * (1 - .8 * tum(m)), wh * (.35 - .15 * tum(m))), V(W - hx * .12, wh * .68), V(W, wh), 40), [V(W + hx, wh + hyy)]), c0 = b && !el ? 1 : 0;
      let wp = bez(V(0, c0), V((W - si) * .4, c0), V((W - si) * .72, el ? 0 : -up * .55), V(W - si, el ? 0 : -up), 40), d = [];
      const tot = el ? 0 : len(wp) - tw[b], len0 = b ? 13.5 : 9.5 * (1 - .4 * tum(m));
      if (tot > (skin ? 1.2 : .5)) { const two = tot > 3.4, xs = two ? [.36, .68] : [.48], ln = two ? [len0, len0 - 2] : [len0]; xs.forEach((f, i) => { const x = (W - si) * f; d.push({ x, w: tot / xs.length, tip: V(x, interpX(wp, x)[1] + Math.min(ln[i], wh - 3)) }); }); }
      const q = lowerWaist(wp, n, [V(0, c0), V(0, L + c0 * 0)], sidePts, d), sLow = q.r, D = dartEdge('waist', q.w, q.d, 'seam', true);
      const hem = hemCurve(V(0, L), sLow[sLow.length - 1], unit(sub(sLow[sLow.length - 1], V(W, wh)))), cy = q.l[0];
      const p = { darts: D.darts, cut: foldOf(b) === 'fold' ? 1 : 2, fold: foldOf(b) === 'fold', grain: [V(3.4, 17), V(3.4, Math.min(L - 4, 42))], label: V(W * .55, Math.min(wh + 5, L * .6)), notches: [{ p: V(W, wh), t: V(0, 1) }] };
      /* closed loop: down centre, along hem, up side, back along waist */
      const wEdges = rev(D.edges).map(e => ({ ...e, pts: rev(e.pts) }));
      mk(b ? 'sback' : 'sfront', b ? 'Skirt back' : 'Skirt front', [E(b ? 'cb' : 'cf', [cy, V(0, L)], foldOf(b)), E('hem', hem, 'hem'), E('side', rev(sLow)), ...wEdges], p);
      info['hip' + b] = W;
    });
  }
  if (s.slit !== 'none') { const h = Math.min(s.slitH, L - 22); if (h > 4) { if (s.slit === 'side') out.forEach(p => { const e = p.edges.find(x => x.name === 'side'); p.notches.push({ ...notch(e.pts, h), tag: 'slit' }); }); else { const p = out[1], e = p.edges.find(x => x.name === 'cb'); p.notches.push({ ...notch(rev(e.pts), h), tag: 'slit' }); } info.slit = h; } }
  const he = 2 * out.slice(0, 2).reduce((a, p) => a + sumE(p, 'hem'), 0);
  if (rf) out.push(...ruffle('rsk', 'Skirt ruffle', he, rf, 1.7)); if (tiered) { out.push(...ruffle('tier2', 'Middle tier', he, full / 3, 1.45)); out.push(...ruffle('tier3', 'Bottom tier', he * 1.45, full / 3, 1.45)); }
  if (s.wrap && ['pencil', 'straight', 'aline'].includes(type)) { /* front crosses over: two fronts, each reaching past the centre */
    const p = out[0], hw = Math.abs(sub(p.edges.find(e => e.name === 'side').pts[0], p.edges[0].pts[1])[0]), ov = Math.min(12, hw * .5), c = p.edges[0].pts, top = c[0], bot = c[1], w = p.edges.length - 1, wl = p.edges[w];
    p.edges[0] = E('wrap', [V(-ov, top[1]), V(-ov, bot[1])], 'hem'); p.edges[1] = { ...p.edges[1], pts: join([V(-ov, bot[1])], p.edges[1].pts) }; p.edges.push(E('over', [top, V(-ov, top[1])])); p.cut = 2; p.fold = false; p.inner.push([top, bot]); p.note = 'The two fronts cross over. The dashed line is the centre front.'; info.over = ov;
  }
  if (s.pockets) out.push(pocket());
  if (!target) waistband(out, s, m, info);
  return { pieces: out, info };
}
function pocket() { const a = V(0, 0), c = bez(V(0, 0), V(9, -1.5), V(15, 6), V(15.5, 15)), d = bez(V(15.5, 15), V(16, 24), V(9, 28), V(0, 21)); return { id: 'pocket', name: 'In-seam pocket bag', edges: [E('open', [V(0, 21), V(0, 0)]), E('bag', join(c, d))], darts: [], inner: [], notches: [{ p: V(0, 2.5), t: V(0, 1) }, { p: V(0, 18), t: V(0, 1) }], cut: 4, fold: false, grain: [V(5, 6), V(5, 18)], label: V(9.5, 12), small: true, note: 'Set the opening 5 cm below the waist seam.' }; }
function waistband(out, s, m, info) {
  const top = out.reduce((a, p) => a + p.edges.filter(e => e.name === 'waist').reduce((x, e) => x + len(e.pts), 0) * 2, 0), g = info.over ? top + 2 * info.over : info.gathered && !['elastic', 'paperbag'].includes(s.waist) ? (m.waist + 2) : info.gathered ? m.hip + 6 : top; info.top = top;
  if (s.waist === 'paperbag') out.push(rect('band', 'Paperbag waistband', g, 16, 1, 'Fold in half lengthwise. Stitch a 4 cm channel along the lower half for the elastic. The 4 cm above it stands up as the frill.'));
  else if (s.waist === 'elastic') out.push(rect('band', 'Elastic waistband', g, 7.5, 1, 'Fold in half over 3 cm elastic. Join the ends into a ring.'));
  else out.push(rect('band', 'Waistband', g + 3, 8, 1, 'Fold lengthwise. Includes 3 cm overlap for the fastening.', true)); info.band = g;
}

/* Cuts a shaped yoke off the top of the back. The line runs through the dart tips, so closing the darts puts all the shaping into the yoke seam */
function yokeOf(p, dc, ds) {
  const ci = p.edges.findIndex(e => e.name === 'crotch'), si = p.edges.map(e => e.name).lastIndexOf('side'), cr = p.edges[ci].pts, sd = p.edges[si].pts, W = p.edges.slice(si + 1), cut = (pts, at) => { const q = [pts[0]]; let l = 0; for (let i = 1; i < pts.length; i++) { const g = dist(pts[i - 1], pts[i]); if (l + g >= at - 1e-9) { const c = lerp(pts[i - 1], pts[i], g ? (at - l) / g : 0); return [join(q, [c]), join([c], pts.slice(i))]; } l += g; q.push(pts[i]); } return null; };
  const c = cut(cr, dc), s = cut(sd, len(sd) - ds); if (!c || !s || len(sd) < ds + 10) return null; const C0 = c[1][0], S0 = s[1][0], segs = W.filter(e => e.name === 'waist').map(e => e.pts), tips = p.darts.map(d => d.tip).sort((a, b) => b[0] - a[0]); if (segs.length !== tips.length + 1) return null;
  let T = q => q; const waist = [], low = [S0], joints = []; segs.forEach((g, i) => { if (i) { const t = tips[i - 1], t2 = T(t), u = sub(T(segs[i - 1][segs[i - 1].length - 1]), t2), v = sub(g[0], t), a = Math.atan2(u[1], u[0]) - Math.atan2(v[1], v[0]), cs = Math.cos(a), sn = Math.sin(a); T = q => { const d = sub(q, t); return V(t2[0] + d[0] * cs - d[1] * sn, t2[1] + d[0] * sn + d[1] * cs); }; low.push(t2); joints.push(waist[waist.length - 1]); } waist.push(...(i ? g.slice(1) : g).map(T)); });
  /* ease the corners where the darts closed into curves */
  const soft = (pts, at, r) => { let o = pts; for (const c of at) { const k = o.findIndex(q => dist(q, c) < 1e-6); if (k < 1 || k > o.length - 2) continue; const A = along(rev(o.slice(0, k + 1)), Math.min(r, len(o.slice(0, k + 1)) * .45)), B = along(o.slice(k), Math.min(r, len(o.slice(k)) * .45)), la = Math.min(r, len(o.slice(0, k + 1)) * .45), lb = Math.min(r, len(o.slice(k)) * .45), head = [], tail = []; let l = 0; for (let i = k; i > 0; i--) { l += dist(o[i], o[i - 1]); if (l > la + .05) head.unshift(o[i - 1]); } l = 0; for (let i = k; i < o.length - 1; i++) { l += dist(o[i], o[i + 1]); if (l > lb + .05) tail.push(o[i + 1]); } o = [...head, ...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return lerp(lerp(A.p, c, t), lerp(c, B.p, t), t); }), ...tail]; } return o; };
  const cb = c[0].map(T), C1 = T(C0); low.push(C1); p.full = p.full || p.edges; p.fullDarts = p.darts; const mid = lerp(lerp(waist[0], waist[waist.length - 1], .5), lerp(S0, C1, .5), .5);
  p.edges = [E('crotch', c[1]), ...p.edges.slice(ci + 1, si), { ...p.edges[si], pts: s[0] }, E('yoke', soft([S0, ...tips, C0], tips, 1.8))]; p.darts = [];
  return { id: 'yoke', name: 'Back yoke', edges: [E('waist', soft(waist, joints, 3)), E('cb', cb), E('yoke', rev(soft(low, low.slice(1, -1), 1.8))), E('side', s[1])], darts: [], inner: [], notches: [], cut: 2, fold: false, grain: [V(mid[0] + 5, mid[1] - 2), V(mid[0] + 5, mid[1] + 2)], label: V(mid[0] - 4, mid[1]), small: true, note: 'Sew it to the back before the other seams. Press the seam down and topstitch.' };
}

/* ---------- trousers ---------- */
const THIGH = { skin: -5, close: 2, regular: 4, relaxed: 7, oversized: 11 };
const LEGS = { legging: [.37, .235], skinny: [.385, .27], slim: [.43, .345], tapered: [.46, .35], carrot: [.56, .34], barrel: [.64, .4], balloon: [.76, .5], harem: [.6, .34], straight: [.48, .45], bootcut: [.44, .51], flare: [.43, .66], bell: [.4, .84], wide: [.62, .65], palazzo: [.8, .95] };
/* fix: extra width at the fork, and extra back length, that a measured thigh or crotch asks for */
function trousers(m, s, target, fix) {
  const sit = { skin: -3, close: 0, regular: 1, relaxed: 2.5, oversized: 2.5 }[s.fit] + 1.8 * (s.crotchDrop || 0) * m.height / 166, rises = !target && (m.crotch || m.riseF || m.riseB);
  if (!fix && (m.thigh || rises)) { const f = { fork: 0, up: 0, side: 0, knee: 0, upF: 0 }; let o; for (let i = 0; i < 12; i++) { o = trousers(m, s, target, f); const q = o.info; if (m.thigh) { const d = m.thigh + THIGH[s.fit] - q.thigh, k = clamp(f.fork + d / 3.2, 0, 2.6); if (k > 2.55 || f.side > 0) f.side = clamp(f.side + d * .6, 0, 9); if (f.side > 8.9 || f.knee > 0) f.knee = clamp(f.knee + d, 0, 14); f.fork = k; } if (rises) { if (m.riseF) f.upF = clamp(f.upF + (m.riseF + sit * .35 - q.crF) * .8, -4, 6); if (m.riseB) f.up = clamp(f.up + (m.riseB + sit * .65 - q.crB) * .8, -5, 9); else if (m.crotch) f.up = clamp(f.up + (m.crotch + sit - q.crotch) * .8, -4.5, 8); } } return trousers(m, s, target, f); } fix = fix || { fork: 0, up: 0, side: 0, knee: 0, upF: 0 };
  const F = FITS[s.fit], H = seat(m), eh = F.h, el = !target && ['elastic', 'paperbag'].includes(s.waist), big = m.height / 166, cd = Math.min(m.knee - 11 * big, (s.crotchDrop || 0) * big + m.rise + (target ? 1.5 : 0) + (s.fit === 'skin' ? -.8 : s.fit === 'relaxed' ? 1 : s.fit === 'oversized' ? 2.5 : 0)), yHip = Math.min(m.waistHip, cd - 4), yK = m.knee, yL0 = Math.max(cd + 6, s.length), cuffed = !!s.cuff && !target && yL0 > m.knee + 12, yL = yL0 - (cuffed ? 6 : 0), n = target ? 0 : s.drop || 0;
  const snug = s.fit === 'skin' || s.stretchy, Ex = -(H / 12 + 1.5 + (eh - 6) / 12), fork = H / 16 + .5 + fix.fork, Fh = (H + fix.side) / 4 + (eh - 2) / 4, Bh = (H + fix.side) / 4 + (eh + 2) / 4;
  const shin = m.floor - 3 - yK; let kneeC = s.knee + fix.knee, hemC = s.hem; /* never narrower than the leg that has to go through it */
  if (yL >= yK + 1) { if (m.kneeR) kneeC = Math.max(kneeC, m.kneeR + (snug ? -2 : 3)); if (m.ankle) hemC = Math.max(hemC, m.ankle + (snug ? 0 : 4)); const u = .3, at = kneeC + (hemC - kneeC) * u, need = m.calf ? m.calf + (snug ? -2 : 2) - at : 0; if (need > 0 && yL > yK + shin * u) { hemC += need * .6 / u * .5; kneeC += (need - (need * .6 / u * .5) * u) / (1 - u); } }
  const atHem = y => y >= yK ? kneeC + (hemC - kneeC) * clamp((y - yK) / Math.max(1, shin), 0, 1.05) : null;
  const wq = target || [m.waist / 4 + .75, m.waist / 4 + .25], out = [], info = { yHip, cd };
  /* leg half-widths about the crease; shorts end above the knee and use the hem width directly */
  const short = yL < yK + 1, hemW = hemC;
  const leg = d => { const hk = kneeC / 4 + d, hh = hemW / 4 + d; return { hk, hh }; };
  const barrel = s.leg === 'barrel' && !short, bulge = barrel ? Math.max(0, kneeC - hemC) * .045 : 0; /* a barrel leg curves out more at the side seam than at the inseam */
  const legPts = (from, sg, d, bow) => { const { hh } = leg(d), hk = leg(d).hk + sg * bulge, hp = V(sg * hh - (short && sg < 0 ? Math.sign(d) * fork / 4 : 0), yL), kp = V(sg * hk, yK); if (short) return bez(from, V(from[0] + (hp[0] - from[0]) * .4 - sg * bow, lerp(from, hp, .33)[1]), V(hp[0], lerp(from, hp, .7)[1]), hp);
    const dn = unit(sub(hp, kp)), ln = yK - from[1], tw = unit(add(dn, unit(sub(kp, from)))); return join(bez(from, V(from[0] + (kp[0] - from[0]) * .45 - sg * bow, from[1] + ln * .3), add(kp, mul(tw, -ln * .3)), kp, 40), bez(kp, add(kp, mul(tw, (yL - yK) * (barrel ? .42 : .2))), lerp(kp, hp, barrel ? .74 : .6), hp, 20)); };
  /* front */
  /* pleats add their own width to the front, all the way down to the knee */
  const pl = el || target ? 0 : Math.min(2, s.pleats || 0), PW = pl * 3.4 * Math.min(1, m.hip / 100), supF = Fh - 1 - wq[0], dF = el || supF < 1.6 ? 0 : s.yoke && !target && !pl ? (supF > 6 ? supF - 5.2 : 0) : clamp(supF * .45, .8, 3), si = el ? 0 : supF - dF, J = V(Ex + (el ? 0 : 1), (el ? 0 : .6) - (target ? 0 : fix.upF)), hipF = V(Ex + Fh + PW, yHip), K = V(hipF[0] - si, el ? 0 : -.4);
  const forkF = V(Ex - fork, cd), corner = V(Ex, cd), hipCF = V(Ex, yHip), a = fork, b = cd - yHip;
  const crF = join([J], bez(hipCF, V(Ex, yHip + b * .62), V(Ex - a * .4, cd), forkF, 36));
  const sideOf = (top, hip, d) => { const lp = legPts(hip, 1, d, 0); const t0 = unit(sub(lp[1], lp[0])); return join(bez(top, V(top[0] + (hip[0] - top[0]) * .62, top[1] + (hip[1] - top[1]) * .34), add(hip, mul(t0, -(hip[1] - top[1]) * .34)), hip, 40), lp); };
  const sdF = sideOf(K, hipF, -.5), inF = legPts(forkF, -1, -.5, -.0 + .9);
  const wF = Array.from({ length: 31 }, (_, i) => lerp(J, K, i / 30)), dartsF = pl ? Array.from({ length: pl }, (_, i) => ({ x: i ? K[0] * .5 : 0, w: (PW + dF) / pl, tip: V(i ? K[0] * .5 : 0, 60) })) : dF ? [{ x: 0, w: dF, tip: V(0, 10 * (1 - .4 * tum(m))) }] : [];
  /* back */
  const Qx = Ex + Math.abs(Ex) / 4, tilt = el ? 1.2 : 2, vUp = (s.fit === 'skin' ? 2.4 : 2) + (target ? 0 : fix.up), Vp = V(Qx + tilt, el ? -vUp : -vUp), Tm = V(Qx + 0, cd / 2), hipB = V(Qx + Bh, yHip);
  const forkB = d => V(Ex - fork - fork / 2, cd + d);
  const inLen = len(inF), dY = bisect(d => len(legPts(forkB(d), -1, .5, 1.3)) - (inLen - .3), -3, (fix.fork || fix.up ? 14 : 9.5) * big), FB = forkB(dY), inB = legPts(FB, -1, .5, 1.3);
  const bw = Vp[0] + wq[1], supB = hipB[0] - bw, siB = el ? 0 : Math.min(si, Math.max(0, supB - 1)), dB = el ? 0 : Math.max(0, supB - siB), Wx = hipB[0] - siB;
  const sl = len(sdF), Wy = bisect(y => len(sideOf(V(Wx, y), hipB, .5)) - sl, -8, 6), Wp = V(Wx, Wy), sdB = sideOf(Wp, hipB, .5);
  /* the seat line is longer than its horizontal width, so the dart takes up the difference */
  const wl = dist(Vp, Wp), take = el ? 0 : Math.max(0, wl - wq[1]), two = take > (s.yoke && !target ? 1.4 : 3);
  const tb = unit(sub(Tm, Vp)), K2 = meet(Vp, tb, V(0, FB[1]), V(1, 0)), crB = join([Vp], bez(Tm, lerp(Tm, K2, .72), lerp(FB, K2, .72), FB, 40));
  const wB = Array.from({ length: 31 }, (_, i) => lerp(Vp, Wp, i / 30)), nrm = (() => { const d = unit(sub(Wp, Vp)); return V(-d[1], d[0]); })();
  const cosB = (Wp[0] - Vp[0]) / wl, dartsB = take > .6 ? (two ? [[.36, 12.5], [.68, 10.5]] : [[.5, 12]]).map(([f, l0], i) => { const yk = s.yoke && !target, l = yk ? n + (i ? 5.4 : 6.4) * big : l0, k = yk ? Math.max(.1, l0 - n) / l0 * l / (l - n) : 1, p = lerp(Vp, Wp, f); return { x: p[0], w: k * take / (two ? 2 : 1) * cosB, tip: add(p, mul(nrm, l)) }; }) : [];
  [[crF, sdF, inF, wF, dartsF, 'tfront', 'Trouser front', 'cf'], [crB, sdB, inB, wB, dartsB, 'tback', 'Trouser back', 'cb']].forEach(([cr, sd, ins, wp, d, id, nm], i) => {
    const q = lowerWaist(wp, n, cr, sd, d), D = dartEdge('waist', q.w, q.d, 'seam', true); if (!i && pl) D.darts.forEach(k => { const c = lerp(k.a, k.b, .5); k.pleat = 5.5; k.tip = V(c[0], c[1] + 12); }); const hem = [ins[ins.length - 1], q.r[q.r.length - 1]], W = rev(D.edges).map(e => ({ ...e, pts: rev(e.pts) }));
    const p = { id, name: nm, darts: D.darts, inner: [], notches: [{ p: i ? hipB : hipF, t: V(0, 1) }], cut: 2, fold: false, grain: [V(0, cd + 6), V(0, Math.min(yL - 4, cd + 46))], label: V(i ? -1 : -1, cd - 5), crease: true,
      edges: [E('crotch', q.l), E('inseam', ins), E('hem', hem, cuffed || s.turnup ? 'seam' : 'hem'), E('side', rev(q.r)), ...W] };
    if (!short) { const f = pl => pl.find(v => v[1] >= yK - .01); p.notches.push({ p: f(ins), t: V(0, 1) }, { p: f(q.r), t: V(0, 1) }); }
    p.notches.push({ ...notch(rev(q.l), 8), dbl: !!i }); if (s.slit === 'side' && !cuffed) p.notches.push({ ...notch(rev(q.r), Math.min(s.slitH || 15, yL - cd - 8)), tag: 'slit' }); out.push(p);
    if (i && s.yoke && !el && !target) { const y = yokeOf(p, 6.2 * big, 4.2 * big); if (y) out.push(y); }
  });
  info.hipG = 2 * (Fh + Bh + (() => { const x = Vp[0] + (Tm[0] - Vp[0]) * (yHip - Vp[1]) / (Tm[1] - Vp[1]); return yHip < Tm[1] ? Qx - x : interpX(rev(crB), Qx)[0] - Qx; })()); const yT = Math.max(cd, FB[1]) + 1, xs = (pl, y) => { for (let i = 1; i < pl.length; i++) if ((pl[i - 1][1] - y) * (pl[i][1] - y) <= 0 && pl[i][1] !== pl[i - 1][1]) return lerp(pl[i - 1], pl[i], (y - pl[i - 1][1]) / (pl[i][1] - pl[i - 1][1]))[0]; return NaN; };
  info.hipG = 2 * ((xs(sdF, yHip) - Ex) + (xs(sdB, yHip) - xs(crB, yHip))); info.thigh = (xs(sdF, yT) - xs(inF, yT)) + (xs(sdB, yT) - xs(inB, yT)); info.hem = hemW; info.knee = kneeC; info.short = short; info.calf = kneeC + (hemC - kneeC) * .3; info.calfOn = yL > yK + shin * .3; info.crF = len(crF); info.crB = len(crB); info.crotch = info.crF + info.crB; info.sit = sit;
  if (cuffed) out.push(rect('ankcuff', 'Ankle cuff', Math.round((m.ankle || m.hip * .23) * 10) / 10, 12, 2, 'Cut from stretchy ribbing. Fold lengthwise. Gather the leg end into it.'));
  if (s.pockets) out.push(pocket());
  const kz = clamp(m.hip / 100, .6, 1.12), r5 = v => Math.round(v * kz * 2) / 2;
  if (s.backPockets) { const w = r5(14.5), h = r5(16); out.push({ id: 'bpocket', name: 'Back pocket', edges: [E('top', [V(0, 0), V(w, 0)], 'hem'), E('edge', [V(w, 0), V(w * .96, h * .78), V(w / 2, h), V(w * .04, h * .78), V(0, 0)])], darts: [], inner: [], notches: [], cut: 2, fold: false, grain: [V(w * .2, 2.5), V(w * .2, h * .7)], label: V(w * .36, h * .42), small: true, note: 'Hem the top edge, press the other edges under and topstitch to the back, about 3 cm below the yoke or 9 cm below the waist.' }); }
  if (s.cargo && !short) { const w = r5(18), h = r5(20); out.push(rect('cargo', 'Cargo pocket', w, h, 2, 'Hem the top edge. Sew the side strip round the other three edges, then sew it to the outside of the leg, centred on the side seam and ending above the knee.'), rect('cgusset', 'Cargo pocket side strip', w + 2 * h, r5(3), 2, 'Gives the pocket its depth. Sew it round the pocket, then to the leg.'), rect('cflap', 'Cargo pocket flap', w + 1, r5(7), 4, 'Sew in pairs round three sides, turn and topstitch. Sew it just above the pocket and add a snap.', true)); }
  if (s.turnup && !cuffed) out.push(rect('turnup', 'Turn-up', hemW, s.turnup * 2, 2, 'Join into a ring and fold in half lengthwise. Sew it to the lower edge, fold it up on the outside and catch it at the seams.'));
  if (s.loops && !el && !target) out.push(rect('loopstrip', 'Belt loop strip', 48, 3, 1, 'Fold in three lengthwise and topstitch. Cut into 5 loops of about 9 cm.'));
  if (s.stirrup && !cuffed) out.push(rect('stirrup', 'Stirrup strap', r5(13), r5(7), 2, 'Fold lengthwise, sew and turn. Sew one end to the inside leg and one to the outside leg, to go under the foot.'));
  { /* where the details sit, so the model and the drawings can show them */
    const sb = out.find(p => p.id === 'tback'), top = n + 0; info.deco = { bp: s.backPockets ? [(hipB[0] + Qx) / 2 - .5, top + (s.yoke ? 9 : 9.5) * big, r5(14.5) / 2, r5(16)] : null, cargo: s.cargo && !short ? [Math.max(cd + 3, yK - r5(20) - 5 * big), r5(18) / 2, r5(20), r5(7)] : null, yoke: s.yoke && !el && !target ? sb.edges.find(e => e.name === 'yoke').pts : null, slant: s.pockets ? [top + .5, top + 16 * big, 4.5 * kz] : null, fly: s.close === 'fly' && !target && !el ? [Ex, top, 17 * big, 3.6] : null, turnup: s.turnup && !cuffed ? yL - s.turnup : 0, pleats: pl ? [...dartsF.map(d => d.x - d.w / 2), ...(pl < 2 ? [-999] : []), top, 11 * big] : null }; }
  if (s.close === 'fly' && !target && !el) { /* facing copied from the front crotch edge */
    const e = out[0].edges.find(x => x.name === 'crotch').pts, d = Math.min(17, len(out[0].edges.find(x => x.name === 'crotch').pts) * .52), k = d / 17, a = []; let l = 0; for (let i = 0; i < e.length; i++) { if (i) l += dist(e[i - 1], e[i]); if (l > d) { a.push(along(e, d).p); break; } a.push(e[i]); }
    const t0 = a[0], b0 = a[a.length - 1]; out.push({ id: 'fly', name: 'Fly facing', cut: 2, fold: false, darts: [], inner: [], notches: [], grain: null, small: true, interface: true, label: V(t0[0] + .5, t0[1] + 5), note: 'Use one for the left front and one for the zip shield edge.', edges: [E('cf', a), E('curve', bez(b0, V(b0[0] + 2.4 * k, b0[1] - .2), V(t0[0] + 4.2 * k, b0[1] - 2.5 * k), V(t0[0] + 4.2 * k, b0[1] - 7 * k), 16)), E('free', [V(t0[0] + 4.2 * k, b0[1] - 7 * k), V(t0[0] + 4.2 * k, t0[1])]), E('top', [V(t0[0] + 4.2 * k, t0[1]), t0])] }, rect('shield', 'Fly shield', d + 2, 10 * k, 1, 'Fold lengthwise. Sits behind the zip.', true)); }
  if (!target) waistband(out, s, m, info); return { pieces: out, info };
}

/* ---------- whole outfit ---------- */
function sumE(p, n) { return p ? p.edges.filter(e => e.name === n).reduce((a, e) => a + len(e.pts), 0) : 0; }
function build(meas, sp0) {
  const m = measures(meas), pieces = [], checks = [], warn = [], find = id => pieces.find(p => p.id === id), S2 = (ids, n) => ids.reduce((a, i) => a + sumE(find(i), n), 0), FR = ['front', 'fside'], BK = ['back', 'back2', 'bside']; let T, S, P;
  const sp = { ...sp0, top: { ...sp0.top }, skirt: { ...sp0.skirt }, trousers: { ...sp0.trousers } }, t = sp.top;
  if (m.who !== 'w') { t.dart = 'none'; t.panels = 'none'; }
  if (t.front === 'wrap') { t.panels = 'none'; t.neckRuffle = false; t.collar = 'none'; if (t.dart === 'none' && m.who === 'w' && t.fit !== 'skin') t.dart = 'side'; }
  const ck = (label, a, b, want, tol, why) => checks.push({ label, a, b, diff: a - b, ok: Math.abs(a - b - want) <= tol, why });
  const girth = (label, garment, body, min) => checks.push({ label, a: garment, b: body, diff: garment - body, ok: garment - body >= min, girth: true, why: garment - body >= 0 ? 'room to move' : 'fabric must stretch' });
  const room = (label, garment, body, min) => { if (body && garment) { girth(label, garment, body, min); const c = checks[checks.length - 1]; if (!c.ok) warn.push(label + ': the pattern gives ' + Math.round(garment) + ' cm for your ' + Math.round(body) + ' cm. Choose a looser fit or a stretchier fabric.'); } };
  const jump = sp.kind === 'jumpsuit', dress = sp.kind === 'dress', joined = dress || jump, hasTop = sp.kind !== 'bottom', hasBot = sp.kind !== 'top', skirtOn = dress || !jump && hasBot && sp.bottom === 'skirt', trOn = hasBot && !skirtOn; let target = null;
  if (hasTop) {
    T = bodice(m, t, joined); T.pieces.forEach(p => pieces.push(Object.assign(p, { part: 'top' }))); const st = t.fit === 'skin' ? -5 : 0;
    girth(m.who === 'w' ? 'Bust' : 'Chest', T.info.Wd * 2, m.bust, t.fit === 'skin' ? -5 : t.support === 'strapless' ? .2 : 2); const half = T.info.one ? .5 : 1;
    ck('Side seams, front to back', S2(FR, 'side'), S2(BK, 'side'), 0, .15, 'should be equal');
    if (T.info.panel) ck('Front panel seams', T.info.panel[1], T.info.panel[0], 0, .8, 'side panel is eased over the bust');
    if (['shoulders', 'one'].includes(t.support)) ck('Shoulder, back to front', S2(BK, 'shoulder'), S2(FR, 'shoulder'), .5, .15, 'back is eased in by 0.5 cm');
    if (m.tummy && !joined && T.info.yE > T.info.yW + m.waistHip * .5) { const q = T.info.yW + m.waistHip * .45, ps = T.pieces.filter(p => [...FR, ...BK].includes(p.id)); if (ps.length === 2 && ps.every(p => !p.inner.length)) room('Tummy', 2 * ps.reduce((a, p) => a + widthAt(p, q), 0), m.tummy, t.fit === 'skin' ? -7 : 1); }
    if (m.frontLen && T.info.front) ck('Front length, over the bust', T.info.front, m.frontLen, .3, .6, 'as long as you measured');
    if (T.info.collar) ck('Collar to neckline', T.info.collarLen, T.info.collar, 0, .2, 'half of each');
    const sl = find('sleeve'); if (sl && !T.info.flutter) { ck('Sleeve cap to armhole', T.info.cap, T.info.aF + T.info.aB, FITS[t.fit].cap, .3, T.info.puff ? 'before the puff is added' : 'cap ease'); girth('Upper arm', T.info.bicep, m.topArm, st ? -1 : 2.5); room('Elbow', T.info.elbow, m.elbow, st ? -2 : 1); room('Forearm', T.info.forearm, m.forearm, st ? -2 : 1); ck('Sleeve underarm seams', ...T.info.sleeveSeam, 0, .15, 'should be equal'); if (T.info.capH < (m.who === 'k' ? 4.5 : 8.5) && !['oversized', 'relaxed'].includes(t.fit)) warn.push('The sleeve cap is shallow for these measurements. Check the armhole depth and upper arm.'); }
    const nk = 2 * (T.info.neckF + T.info.neckB), head = m.who === 'k' ? 54 : 60; if (t.close === 'none' && t.fit !== 'skin' && t.front !== 'wrap' && !sp.stretchy) { if (t.support !== 'shoulders' || nk < head) warn.push('This top has no opening and ' + (t.support !== 'shoulders' ? 'may not pull on' : 'the neckline is only ' + Math.round(nk) + ' cm round, so it won\u2019t go over a head') + '. Add a zip or buttons, or make the neckline bigger.'); else if (t.shape === 'fitted' && m.who === 'w' || joined) warn.push('A fitted woven ' + (joined ? 'outfit' : 'top') + ' without a zip or buttons is hard to pull on. Consider a back zip.'); }
    if (t.support === 'strapless') warn.push('Strapless tops need boning or a firm elastic at the top edge to stay up. Make a test version first.');
    if (joined) target = [S2(FR, 'waist') * half - T.info.over + (find('band') ? 1.5 : 0), S2(BK, 'waist') * half];
  }
  const joinCk = (ids, what) => { ck(what + ' waist to bodice waist', 2 * (sumE(find(ids[0]), 'waist') + sumE(find(ids[1]), 'waist')), 2 * (target[0] + target[1]), 0, 2.1, 'ease in any small difference'); };
  if (joined) girth('Waist', 2 * (target[0] + target[1]), m.waist, t.fit === 'skin' ? -5 : t.support === 'strapless' ? .2 : 1);
  if (skirtOn) {
    const ss = dress ? { ...sp.skirt, close: opensBack(t.close) ? 'cb' : 'none', drop: 0, waist: 'band', fit: t.fit === 'skin' ? 'skin' : sp.skirt.fit } : sp.skirt;
    S = skirt(m, { ...ss, fit: ss.fit || 'close' }, target); S.pieces.forEach(p => pieces.push(Object.assign(p, { part: 'bottom' })));
    const f = find('sfront'), b = find('sback'); ck('Skirt side seams', sumE(f, 'side'), sumE(b, 'side'), 0, .2, 'should be equal');
    if (dress) { if (S.info.gathered) checks.push({ label: 'Waist gathers', a: 2 * (sumE(f, 'waist') + sumE(b, 'waist')), b: 2 * (target[0] + target[1]), diff: 2 * (sumE(f, 'waist') + sumE(b, 'waist') - target[0] - target[1]), ok: true, why: 'gathered in' }); else joinCk(['sfront', 'sback'], 'Skirt'); }
    else if (!S.info.gathered && ss.waist !== 'elastic') girth(ss.drop > 1 ? 'Top edge (below the waist)' : 'Waist', S.info.top, m.waist, 0);
    if (S.info.hip0) girth('Hip', 2 * (S.info.hip0 + S.info.hip1), m.hip, ss.fit === 'skin' ? -5 : 2);
    if (S.info.hip0 && m.tummy && ss.waist !== 'elastic') room('Tummy', 2 * (widthAt(f, m.waistHip * .45) + widthAt(b, m.waistHip * .45)), m.tummy, ss.fit === 'skin' ? -7 : .5);
    if (ss.type === 'pencil' && ss.slit === 'none' && !ss.wrap && ss.length > m.knee - 4 && ss.fit !== 'skin') warn.push('A pencil skirt this long needs a slit so you can walk. Add a back or side slit.');
    if (ss.type === 'circle' && S.info.radius + ss.length > 72) warn.push('This circle skirt is wider than half of 150 cm fabric. Cut each quarter separately with seams, or shorten it.');
  }
  if (trOn) {
    P = trousers(m, { ...sp.trousers, stretchy: sp.stretchy }, target); P.pieces.forEach(p => pieces.push(Object.assign(p, { part: 'bottom' }))); const f = find('tfront'), b = find('tback'), st = sp.trousers.fit === 'skin';
    ck('Inside leg, back to front', sumE(b, 'inseam'), sumE(f, 'inseam'), -.3, .25, 'back is stretched slightly'); const yk = find('yoke'); if (yk) ck('Back yoke seam', sumE(yk, 'yoke'), sumE(b, 'yoke'), -.15, .15, 'should be equal'); ck('Outside leg, front to back', sumE(f, 'side'), sumE(b, 'side') + (yk ? sumE(yk, 'side') : 0), 0, .35, 'should be equal');
    if (jump) { joinCk(['tfront', 'tback'], 'Trouser'); warn.push('A jumpsuit must be long enough to sit in. Measure from the back neck bone, through the legs, to the front neck, and test it in cheap fabric first.'); }
    else if (!['elastic', 'paperbag'].includes(sp.trousers.waist)) girth(sp.trousers.drop > 1 ? 'Top edge (below the waist)' : 'Waist', P.info.top, m.waist, 0); girth('Hip', P.info.hipG, m.hip, st ? -6 : 1.5);
    checks.push({ label: 'Crotch seam, front plus back', a: sumE(f, 'crotch') + sumE(b, 'crotch') + (yk ? sumE(yk, 'cb') : 0), info: true, why: 'compare with trousers that fit you' }); if (!jump) for (const [n, k, g, f] of [['Front rise', 'riseF', 'crF', .35], ['Back rise', 'riseB', 'crB', .65], ['Crotch length', 'crotch', 'crotch', 1]]) if (m[k]) { const w = m[k] + P.info.sit * f, d = P.info[g] - w; ck(n, P.info[g], w, 0, 1.5, 'your measurement plus room to sit'); if (Math.abs(d) > 1.5) warn.push(n + ': the seam is ' + Math.round(Math.abs(d)) + ' cm ' + (d > 0 ? 'longer' : 'shorter') + ' than you measured. Measure it and your waist to seat once more.'); }
    if (m.thigh) room('Thigh', P.info.thigh, m.thigh, st ? -8 : 1); else checks.push({ label: 'Thigh', a: P.info.thigh, info: true, why: 'finished, just below the crotch' });
    const sn = st || sp.stretchy; if (!P.info.short) { room('Knee', P.info.knee, m.kneeR, sn ? -4 : 1); if (P.info.calfOn) room('Calf', P.info.calf, m.calf, sn ? -4 : 1); }
    if (sp.trousers.crotchDrop > 3) warn.push('The crotch is lowered on purpose for this style, so there is less room to take a long stride.'); if (st) warn.push('Skin-tight trousers only work in fabric with good stretch.');
  }
  finishing(m, sp, pieces, warn, { T, S, P, joined, hasTop, skirtOn, trOn, dress }); return { m, pieces, checks, warn, spec: sp, info: { top: T && T.info, skirt: S && S.info, trousers: P && P.info } };
}

/* Bands of a second fabric at the hems, what each closure needs, and any separate pieces such as sashes, bows or stoles. */
function finishing(m, sp, pieces, warn, c) {
  const find = id => pieces.find(p => p.id === id), t = sp.top, k = sp.skirt, r = sp.trousers, add1 = (...l) => pieces.push(...l), band = (ids, d, nm) => { for (const [id, what] of ids) { const p = find(id); if (!p) continue; const b = splitHem(p, d, 'hb' + id, nm + (what ? ' ' + what : '')); if (b) add1({ ...b, trim: true }); else warn.push('The ' + nm.toLowerCase() + ' is too deep for this length, so it was left out.'); } };
  if (c.skirtOn && k.hemBand && !k.hemRuffle && k.type !== 'tiered') band([['sfront', 'front'], ['sback', 'back']], k.hemBand, 'Hem band'); if (c.trOn && r.hemBand && !r.cuff) band([['tfront', 'front'], ['tback', 'back']], r.hemBand, 'Leg band'); if (c.hasTop && t.sleeveBand && !['none', 'flutter', 'puff', 'bishop'].includes(t.sleeve) && !t.sleeveRuffle) band([['sleeve', '']], t.sleeveBand, 'Sleeve band');
  if (c.hasTop && !c.joined && t.hemBand && !t.hemRuffle) { const has = find('front').edges.concat(find('back').edges).some(e => e.name === 'dart' && e.kind === 'hem') || find('fside') || t.support === 'one'; if (!has) band([['front', 'front'], ['back', 'back']], t.hemBand, 'Top hem band'); else { const g = ['front', 'fside', 'back', 'back2', 'bside'].reduce((a, id) => a + sumE(find(id), 'hem'), 0) * (t.support === 'one' ? 1 : 2); add1({ ...rect('hbtop', 'Top hem band', g / 2, t.hemBand, 2, 'Join into a ring and sew to the lower edge. It adds its depth to the length.'), trim: true, part: 'top' }); } }
  const open = c.hasTop ? t.close : 'none', bk = c.hasTop && find('back'), cb = bk ? len(bk.edges.find(e => e.name === 'cb')?.pts || [V(0, 0), V(0, 0)]) : 0, drop = c.joined ? 16 : 0;
  if (open === 'lace') add1({ ...rect('loops', 'Lacing loop strip', cb + drop, 4, 2, 'Use bought loop tape, or fold this lengthwise over loops of cord set 2.5 cm apart.', true), part: 'top' }, { ...rect('modesty', 'Panel behind the lacing', cb + drop + 2, 24, 1, 'Fold lengthwise, sew and turn. Stitch one long edge inside the right back.'), part: 'top' });
  if (open === 'loops') add1({ ...rect('loopband', 'Back button underlap', cb + drop + 2, 7, 1, 'Fold lengthwise. Sew it behind the right back edge, under the buttons.', true), part: 'top' });
  const nt = (id, d) => { const p = find(id); if (!p) return; const q = p.edges.filter(e => e.name === 'side'), f = q.flatMap(e => e.pts); p.notches.push({ ...notch(f, d), tag: 'zip' }); };
  if (c.joined && open === 'side' && c.skirtOn) for (const id of ['sfront', 'sback']) { const p = find(id), e = p.edges.filter(x => x.name === 'side').flatMap(x => x.pts); p.notches.push({ ...notch(rev(e), 18), tag: 'zip' }); }
  const wd = (v, a, b, d) => clamp(typeof v === 'number' && isFinite(v) ? v : d, a, b);
  (sp.extras || []).slice(0, 8).forEach((x, i) => { const id = 'x' + i + '-', nm = x.name || X_NAMES[x.kind], tr = { trim: x.fabric === 'trim', part: 'extra', extra: i }, R = (k2, n, L, w, cut, note, it) => add1({ ...rect(id + k2, n, L, w, cut, note, it), ...tr }), W = m.waist;
    const fold = 'Fold lengthwise, sew, turn and press.';
    if (x.kind === 'sash') { const L = wd(x.length, 60, 400, W + 130); R('a', nm, L / 2, wd(x.width, 2, 40, 7) * 2, 2, 'Join the two pieces end to end. ' + fold); }
    else if (x.kind === 'belt') R('a', nm, wd(x.length, 40, 200, W + 18), wd(x.width, 1.5, 15, 4) * 2, 1, fold + ' Add a buckle or hook.', true);
    else if (x.kind === 'bow') { const L = wd(x.length, 6, 80, 24), w = wd(x.width, 3, 40, 12); R('a', nm + ' loop', 2 * L, 2 * w, 1, 'Fold in half lengthwise, sew and turn. Fold the ends to the middle.', w > 8); R('b', nm + ' tail', L * 1.2, 2 * w, 2, 'Fold lengthwise, sew on a slant at one end and turn.'); R('c', nm + ' knot', Math.max(8, w * .9), 7, 1, 'Fold to hide the edges, wrap round the middle and stitch behind.'); }
    else if (x.kind === 'stole') R('a', nm, wd(x.length, 60, 260, 170), wd(x.width, 8, 80, 30), x.lined === false ? 1 : 2, 'Cut one for the outside and one for the lining. Sew round the edge, leave a gap and turn.');
    else if (x.kind === 'strap') R('a', nm, wd(x.length, 8, 160, 42), wd(x.width, .8, 20, 2) * 2, wd(x.count, 1, 8, 2), fold);
    else if (x.kind === 'pocket') { const w = wd(x.width, 6, 30, 14), h = wd(x.length, 6, 34, 16), c2 = Math.min(3, w * .2); add1({ id: id + 'a', name: nm, edges: [E('top', [V(0, 0), V(w, 0)], 'hem'), E('edge', join([V(w, 0), V(w, h - c2)], bez(V(w, h - c2), V(w, h), V(w, h), V(w - c2, h), 8), [V(c2, h)], bez(V(c2, h), V(0, h), V(0, h), V(0, h - c2), 8), [V(0, 0)]))], darts: [], inner: [], notches: [], cut: wd(x.count, 1, 8, 2), fold: false, grain: [V(w * .2, 3), V(w * .2, h - 3)], label: V(w * .4, h * .4), small: true, note: 'Hem the top, press the other edges under and topstitch in place.', ...tr }); }
    else if (x.kind === 'flap') { const w = wd(x.width, 6, 30, 15), h = wd(x.length, 3, 14, 6); R('a', nm, w, h, wd(x.count, 1, 8, 2) * 2, 'Sew in pairs, right sides together, round three sides. Turn and topstitch.', true); }
    else if (x.kind === 'cape' || x.kind === 'overskirt' || x.kind === 'peplum') { const cape = x.kind === 'cape', r0 = (cape ? m.neck + 3 : W + 1) / Math.PI, L = wd(x.length, 10, 120, cape ? 60 : x.kind === 'peplum' ? 20 : 70), a = Math.PI / 2, ar = (q, n = 40) => Array.from({ length: n + 1 }, (_, j) => V(q * Math.sin(a * j / n), q * Math.cos(a * j / n))), w = ar(r0), h = ar(r0 + L); add1({ id: id + 'a', name: nm, edges: [E('cb', [w[0], h[0]], 'fold'), E('hem', h, 'hem'), E('front', [h[40], w[40]], 'hem'), E(cape ? 'neck' : 'waist', rev(w))], darts: [], inner: [], notches: [notch(w, len(w) / 2)], cut: 1, fold: true, grain: [V(3, r0 + 4), V(3, r0 + Math.min(L - 2, 26))], label: V((r0 + L * .5) * .55, (r0 + L * .5) * .75), small: L < 30, note: cape ? 'A half circle. Bind the neck edge and add a hook or tie.' : 'A half circle, open at the front. Sew it into the waist seam, on top of the skirt.', ...tr }); }
    else if (x.kind === 'rosette') R('a', nm, wd(x.length, 20, 200, 90), wd(x.width, 3, 20, 6) * 2, wd(x.count, 1, 12, 1), 'Fold lengthwise, gather the raw edge, roll it up and stitch through the base.');
    else if (x.kind === 'ruffle') { const L = wd(x.length, 10, 400, 80); ruffle(id + 'a', nm, L, wd(x.width, 2, 40, 8), 1.8).forEach(p => add1({ ...p, ...tr })); }
    else R('a', nm, wd(x.length, 3, 260, 30), wd(x.width, 1, 120, 10), wd(x.count, 1, 12, 1), x.note ? String(x.note).slice(0, 140) : 'Hem or line the edges.'); });
}
const X_NAMES = { sash: 'Sash', belt: 'Belt', bow: 'Bow', stole: 'Stole', strap: 'Strap', pocket: 'Patch pocket', flap: 'Pocket flap', cape: 'Cape', overskirt: 'Overskirt', peplum: 'Peplum', rosette: 'Fabric flower', ruffle: 'Ruffle', panel: 'Panel' };

/* ---------- outlines with seam allowance ---------- */
const SC = 1e4;
function outline(p) { const o = []; p.edges.forEach(e => e.pts.forEach(q => { if (!o.length || dist(o[o.length - 1], q) > 1e-4) o.push(q); })); if (dist(o[0], o[o.length - 1]) < 1e-3) o.pop(); return o; }
function cutLine(p, sa, hem) {
  const C = root.ClipperLib, segs = []; p.edges.forEach(e => { const d = e.kind === 'fold' || e.kind === 'free' ? 0 : e.kind === 'hem' ? (sa ? hem : 0) : sa; const n = e.pts.length - 1, q = e.pts.filter((v, i) => i === 0 || i === n || dist(v, e.pts[0]) > .15 && dist(v, e.pts[n]) > .15); for (let i = 1; i < q.length; i++) if (dist(q[i - 1], q[i]) > 1e-4) segs.push({ a: q[i - 1], b: q[i], d }); });
  const sg = area(outline(p)) > 0 ? 1 : -1, L = segs.map(s => { const u = unit(sub(s.b, s.a)), n = [u[1] * sg, -u[0] * sg]; return { a: add(s.a, mul(n, s.d)), b: add(s.b, mul(n, s.d)), u, d: s.d }; }), o = [];
  L.forEach((s, i) => { const t = L[(i + 1) % L.length], cr = s.u[0] * t.u[1] - s.u[1] * t.u[0], mx = (s.d && t.d ? 2.6 : 12) * Math.max(s.d, t.d, .01); const c = Math.abs(cr) > 1e-4 ? meet(s.a, s.u, t.a, t.u) : null, v = segs[i].b; if (c && dist(c, v) <= mx) o.push(c); else { o.push(s.b, t.a); } });
  let q = o.map(v => ({ X: Math.round(v[0] * SC), Y: Math.round(v[1] * SC) })); if (C.Clipper.Area(q) < 0) q.reverse();
  let res = C.Clipper.SimplifyPolygon(q, C.PolyFillType.pftPositive);
  /* nothing may cross a fold line */
  p.edges.filter(e => e.kind === 'fold' && Math.abs(e.pts[0][0] - e.pts[e.pts.length - 1][0]) < .01).forEach(e => { const X = Math.round(e.pts[0][0] * SC), B = 5e6, left = outline(p).some(v => v[0] < e.pts[0][0] - 1), a = left ? X - B : X, b = left ? X : X + B, cl = new C.Clipper(), out = new C.Paths(); cl.AddPaths(res, C.PolyType.ptSubject, true); cl.AddPath([{ X: a, Y: -B }, { X: b, Y: -B }, { X: b, Y: B }, { X: a, Y: B }], C.PolyType.ptClip, true); cl.Execute(C.ClipType.ctIntersection, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); res = out; });
 let best = null, ba = 0; res.forEach(r => { const A = Math.abs(C.Clipper.Area(r)); if (A > ba) { ba = A; best = r; } }); return (best || q).map(v => [v.X / SC, v.Y / SC]);
}
const HEMS = { sleeve: 2.5, front: 2.5, back: 2.5, back2: 2.5, fside: 2.5, bside: 2.5, sfront: 3, sback: 3, tfront: 4, tback: 4 };
function finish(b, sa) { const C = root.ClipperLib.Clipper; b.pieces.forEach(p => { p.line = outline(p);
  const q = p.line.map(v => ({ X: Math.round(v[0] * SC), Y: Math.round(v[1] * SC) })), one = C.SimplifyPolygon(q, 1).reduce((a, x) => a + Math.abs(C.Area(x)), 0); if (Math.abs(one - Math.abs(C.Area(q))) > 3e6) { p.bad = true; b.warn.unshift(p.name + ' crosses over itself with these settings. Make the neckline narrower or higher.'); } p.outer = cutLine(p, sa, p.id === 'sleeve' && b.info.top.flutter ? 1 : HEMS[p.id] ? (b.info.skirt && ['circle', 'half'].includes(b.info.skirt.type) && p.id[0] === 's' && p.id !== 'sleeve' ? 1.5 : HEMS[p.id]) : sa); const xs = p.outer.map(v => v[0]), ys = p.outer.map(v => v[1]); p.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; p.w = p.box[2] - p.box[0]; p.h = p.box[3] - p.box[1]; }); return b; }

/* ready-made trouser styles: name, settings, a good fabric. Lengths are in cm on a height of 166 */
const T0 = { leg: 'straight', fit: 'close', kneeAdj: 0, hemAdj: 0, length: 97, waist: 'band', close: 'side', drop: 0, pockets: false, cuff: false, drawstring: false, hemBand: 0, pleats: 0, crotchDrop: 0, yoke: false, backPockets: false, cargo: false, turnup: 0, slit: 'none', slitH: 15, loops: false, stirrup: false }, JN = { close: 'fly', pockets: true, yoke: true, backPockets: true, loops: true }, PU = { waist: 'elastic' }, TL = { close: 'fly', pockets: true, loops: true };
const TROUSERS = {
  jeans: ['Straight jeans', { ...JN }, 'denim'], skinnyjeans: ['Skinny jeans', { ...JN, leg: 'skinny', length: 93 }, 'stretchdenim'], slimjeans: ['Slim jeans', { ...JN, leg: 'slim', length: 95 }, 'stretchdenim'], momjeans: ['Mom jeans', { ...JN, leg: 'tapered', fit: 'regular', length: 91, kneeAdj: 2 }, 'denim'], boyfriend: ['Boyfriend jeans', { ...JN, fit: 'relaxed', drop: 4, length: 93, turnup: 4 }, 'denim'], baggy: ['Baggy jeans', { ...JN, leg: 'wide', fit: 'oversized', drop: 5, length: 99 }, 'denim'], barrel: ['Barrel jeans', { ...JN, leg: 'barrel', fit: 'regular', length: 92 }, 'denim'], bootcut: ['Bootcut jeans', { ...JN, leg: 'bootcut', drop: 3, length: 100 }, 'stretchdenim'], flares: ['Flares', { ...JN, leg: 'flare', length: 100 }, 'stretchdenim'], bell: ['Bell-bottoms', { ...JN, leg: 'bell', length: 100 }, 'stretchdenim'], kick: ['Kick flares', { leg: 'flare', length: 88, hemAdj: -6 }, 'scubacrepe'],
  tailored: ['Tailored trousers', { ...TL }, 'wool'], pleated: ['Pleated trousers', { ...TL, pleats: 2, fit: 'regular', turnup: 4 }, 'wool'], cigarette: ['Cigarette trousers', { leg: 'slim', length: 89, slit: 'side', slitH: 5 }, 'stretchtwill'], chinos: ['Chinos', { ...TL, leg: 'tapered', fit: 'regular', backPockets: true, length: 95 }, 'twill'], carrot: ['Carrot or peg trousers', { ...TL, leg: 'carrot', pleats: 2, fit: 'regular', length: 91 }, 'crepe'], wide: ['Wide-leg trousers', { ...TL, leg: 'wide', pleats: 1, length: 99 }, 'crepe'], palazzo: ['Palazzo trousers', { leg: 'palazzo', length: 99 }, 'viscose'], split: ['Split-hem trousers', { leg: 'bootcut', slit: 'side', slitH: 20, length: 100 }, 'scubacrepe'], paperbag: ['Paperbag trousers', { leg: 'tapered', fit: 'relaxed', waist: 'paperbag', pockets: true, length: 90 }, 'linenviscose'],
  cargo: ['Cargo trousers', { ...TL, fit: 'relaxed', cargo: true, backPockets: true, length: 98 }, 'twill'], joggers: ['Joggers', { ...PU, leg: 'tapered', fit: 'relaxed', cuff: true, drawstring: true, pockets: true, length: 99 }, 'fleece'], parachute: ['Parachute trousers', { ...PU, leg: 'balloon', fit: 'oversized', cuff: true, drawstring: true, cargo: true, length: 100 }, 'nylon'], balloon: ['Balloon trousers', { ...PU, leg: 'balloon', fit: 'relaxed', cuff: true, length: 99 }, 'viscose'], harem: ['Harem trousers', { ...PU, leg: 'harem', fit: 'oversized', crotchDrop: 14, cuff: true, length: 98 }, 'viscose'], pyjama: ['Pyjama or lounge trousers', { ...PU, fit: 'relaxed', drawstring: true }, 'poplin'], leggings: ['Leggings', { ...PU, leg: 'legging', fit: 'skin', length: 94 }, 'spandex'], stirrup: ['Stirrup leggings', { ...PU, leg: 'legging', fit: 'skin', length: 97, stirrup: true }, 'ponte'], yoga: ['Yoga flares', { ...PU, leg: 'bell', fit: 'skin', hemAdj: -22, length: 100 }, 'spandex'],
  capri: ['Capri trousers', { leg: 'slim', length: 76, slit: 'side', slitH: 5 }, 'stretchtwill'], culottes: ['Culottes', { leg: 'palazzo', length: 72, pleats: 1, pockets: true }, 'crepe'], bermuda: ['Bermuda shorts', { ...TL, fit: 'regular', length: 53, hemAdj: 14 }, 'twill'], jorts: ['Denim shorts', { ...JN, fit: 'regular', length: 40, hemAdj: 17 }, 'denim'], shorts: ['Tailored shorts', { pleats: 1, pockets: true, length: 40, hemAdj: 20 }, 'crepe'], bike: ['Cycling shorts', { ...PU, leg: 'legging', fit: 'skin', length: 48, hemAdj: 22 }, 'spandex']
};
/* the lines a dart or a pleat prints */
const dartLines = d => d.pleat ? [[d.a, V(d.a[0], d.a[1] + d.pleat)], [d.b, V(d.b[0], d.b[1] + d.pleat)], [V(d.a[0], d.a[1] + 1.2), V(d.b[0], d.b[1] + 2.8)], [V(d.a[0], d.a[1] + 3), V(d.b[0], d.b[1] + 4.6)]] : [[d.a, d.tip, d.b]];
root.Engine = { EXTRA, usual, widthAt, dartLines, TROUSERS, T0, X_NAMES, opensBack, SIZES, MEN, KIDS, TABLE, CUPS, FITS, LEGS, HEMS, estimate, measures, build, finish, len, sumE, dist, add, sub, mul, unit, lerp };
})(typeof window !== 'undefined' ? window : globalThis);
