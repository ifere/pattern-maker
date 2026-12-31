"""Builds app/model/ from public-domain (CC0) MakeHuman data. Run by hand, only when the body data changes.
python3 tools/bake-body.py <mpfb2 data folder> <ara3d-data assets folder>"""
import sys, os, gzip, json, struct, glob, numpy as np
from PIL import Image, ImageFilter, ImageDraw
MP, AR = sys.argv[1:3]; OUT = os.path.join(os.path.dirname(__file__), '../app/model')
V, VT, F, g = [], [], [], ''
for l in open(MP + '/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] in 'go': g = p[1]
    elif p[0] == 'f' and g == 'body': F.append([[int(y) - 1 for y in x.split('/')[:2]] for x in p[1:]])
V = np.array(V, np.float32); VT = np.array(VT, np.float32); NB = 13380; N = len(V)
def target(n):
    d = np.zeros((N, 3), np.float32)
    for l in gzip.open(f'{MP}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
    return d
# proxies (hair, eyes, brows, lashes)
def pack(n):
    b = gzip.decompress(open(f'{AR}/proxies/{n}.pack', 'rb').read()); s = b[8:].decode('latin1'); d, e = json.JSONDecoder().raw_decode(s); n0 = struct.unpack('<I', b[4:8])[0]; base = 8 + n0; base += -base % 4
    T = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2'}
    return d['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], base + a['offset']) for a in d['arrays']}
HAIR = [('afro01', 'Afro'), ('short03', 'Cropped'), ('short04', 'Short'), ('short01', 'Short, textured'), ('short02', 'Short, swept'), ('bob01', 'Bob'), ('bob02', 'Bob, layered'), ('toigo_blunt_bob_with_bangs', 'Bob with fringe'), ('long01', 'Long'), ('culturalibre_hair_01', 'Long, side'), ('culturalibre_hair_02', 'Long, loose'), ('ponytail01', 'Ponytail'), ('braid01', 'Braid'), ('elvs_double_mh_braid', 'Two braids'), ('elvs_french_braid_variation', 'French braid'), ('elvs_reverse_french_braid_bun', 'Braided bun'), ('rehmanpolanski_hair_bun_brown', 'Bun')]
PROX = [('eyes', 'eyes_high-poly')] + [('brows%d' % i, 'eyebrows_eyebrow%03d' % n) for i, n in enumerate([1, 4, 9, 12])] + [('lashes', 'eyelashes_eyelashes02')] + [('hair_' + h, 'hair_' + h) for h, _ in HAIR]
P = {k: pack(f) for k, f in PROX}; need = np.zeros(N, bool); need[:NB] = True
for m, a in P.values():
    need[a['refs']] = True
    for x in m['scale']: need[x[:2]] = True
G = json.load(open(MP + '/mesh_metadata/basemesh_vertex_groups.json')); J = {}
for j in ['l-shoulder', 'r-shoulder', 'l-elbow', 'r-elbow', 'l-hand', 'r-hand', 'l-upper-leg', 'r-upper-leg', 'l-knee', 'r-knee', 'l-ankle', 'r-ankle', 'neck', 'head', 'pelvis']:
    a, b = G['joint-' + j][0]; J[j] = [a, b]; need[a:b + 1] = True
keep = np.nonzero(need)[0]; re = np.full(N, -1); re[keep] = np.arange(len(keep)); print('verts kept', len(keep))
blob = bytearray(); meta = {'n': int(len(keep)), 'nb': NB, 'arrays': {}, 'targets': {}, 'prox': {}, 'joints': {k: [int(re[a]), int(re[b])] for k, (a, b) in J.items()}, 'hair': HAIR}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
A = meta['arrays']; A['pos'] = put(V[keep].astype('<f4'))
# render vertices: one per (vertex, uv) pair
seen, rv, ru, tri = {}, [], [], []
for f in F:
    ids = []
    for v, t in f:
        k = (v, t)
        if k not in seen: seen[k] = len(rv); rv.append(v); ru.append(VT[t])
        ids.append(seen[k])
    for i in range(1, len(ids) - 1): tri.append([ids[0], ids[i], ids[i + 1]])
rv = np.array(rv); ru = np.array(ru, np.float32); ru[:, 1] = 1 - ru[:, 1]; tri = np.array(tri); print('render verts', len(rv), 'tris', len(tri))
A['rv'] = put(rv.astype('<u2')); A['ru'] = put(ru.astype('<f4')); A['tri'] = put(tri.astype('<u2'))
# arm weights for posing, and which vertices are torso
W = json.load(open(MP + '/rigs/standard/weights.default.json'))['weights']; print(sorted(W)[:200])
def ws(pred):
    w = np.zeros(N, np.float32)
    for b, l in W.items():
        if pred(b):
            for i, x in l: w[i] += x
    return w
arm = lambda s: ws(lambda b: b.endswith(s) and any(k in b for k in ['upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal']))
AL, AR_ = arm('.L'), arm('.R'); A['armL'] = put((AL[keep].clip(0, 1) * 255).round().astype('u1')); A['armR'] = put((AR_[keep].clip(0, 1) * 255).round().astype('u1'))
leg = ws(lambda b: any(k in b for k in ['upperleg', 'lowerleg', 'foot', 'toe'])); head = ws(lambda b: any(k in b for k in ['head', 'jaw', 'neck', 'eye', 'levator', 'temporalis', 'oris', 'risorius', 'tongue', 'special', 'orbicularis', 'oculi']))
A['leg'] = put((leg[keep].clip(0, 1) * 255).round().astype('u1')); A['head'] = put((head[keep].clip(0, 1) * 255).round().astype('u1'))
used = set()
def add(key, d):
    ix = np.nonzero(np.abs(d[keep]).max(1) > 1e-4)[0]
    if not len(ix): return
    x = d[keep][ix]; sc = float(np.abs(x).max()) / 32767; meta['targets'][key] = [put(ix.astype('<u2')), put((x / sc).round().astype('<i2')), sc]
for s in ['female', 'male']:
    for a in ['child', 'young', 'old']:
        for m in ['min', 'average', 'max']:
            for w in ['min', 'average', 'max']: add(f'u-{s}-{a}-{m}-{w}', target(f'macrodetails/universal-{s}-{a}-{m}muscle-{w}weight'))
        for r in ['african', 'asian', 'caucasian']: add(f'r-{r}-{s}-{a}', target(f'macrodetails/{r}-{s}-{a}'))
for w in ['average', 'max']:
    for c in ['min', 'max']: add(f'cup-{c}-{w}', target(f'breast/female-young-averagemuscle-{w}weight-{c}cup-averagefirmness'))
for d, L in {'torso': ['bust-circ', 'waist-circ', 'hips-circ', 'shoulder-dist', 'napetowaist-dist', 'waisttohip-dist', 'underbust-circ'], 'neck': ['neck-circ', 'neck-height'], 'arms': ['upperarm-circ', 'upperarm-length', 'lowerarm-length'], 'legs': ['thigh-circ', 'calf-circ', 'knee-circ', 'upperleg-height', 'lowerleg-height'], 'hands': ['wrist-circ'], 'feet': ['ankle-circ']}.items():
    for n in L:
        for s in ['decr', 'incr']:
            f = f'{d}/measure-{n}-{s}'
            if not os.path.exists(f'{MP}/targets/{f}.target.gz'): f = glob.glob(f'{MP}/targets/*/measure-{n}-{s}.target.gz')[0][len(MP) + 9:-10]
            add(f'm-{n}-{s}', target(f))
two = lambda f: target(f.replace('#', 'l')) + target(f.replace('#', 'r'))
FACE = {'round': ('head/head-oval', 'head/head-round'), 'square': ('head/head-triangular', 'head/head-square'), 'facelen': ('head/head-scale-vert-decr', 'head/head-scale-vert-incr'), 'facewide': ('head/head-scale-horiz-decr', 'head/head-scale-horiz-incr'), 'full': ('head/head-fat-decr', 'head/head-fat-incr'), 'forehead': ('forehead/forehead-scale-vert-decr', 'forehead/forehead-scale-vert-incr'),
 'cheekbones': ('cheek/#-cheek-bones-decr', 'cheek/#-cheek-bones-incr'), 'cheeks': ('cheek/#-cheek-volume-decr', 'cheek/#-cheek-volume-incr'), 'jaw': ('chin/chin-bones-decr', 'chin/chin-bones-incr'), 'chin': ('chin/chin-height-decr', 'chin/chin-height-incr'), 'chinwide': ('chin/chin-width-decr', 'chin/chin-width-incr'),
 'nosewide': ('nose/nose-scale-horiz-decr', 'nose/nose-scale-horiz-incr'), 'noselen': ('nose/nose-scale-vert-decr', 'nose/nose-scale-vert-incr'), 'nosetip': ('nose/nose-point-width-decr', 'nose/nose-point-width-incr'), 'nostrils': ('nose/nose-nostrils-width-decr', 'nose/nose-nostrils-width-incr'), 'bridge': ('nose/nose-greek-decr', 'nose/nose-greek-incr'),
 'lipup': ('mouth/mouth-upperlip-volume-decr', 'mouth/mouth-upperlip-volume-incr'), 'liplow': ('mouth/mouth-lowerlip-volume-decr', 'mouth/mouth-lowerlip-volume-incr'), 'mouthwide': ('mouth/mouth-scale-horiz-decr', 'mouth/mouth-scale-horiz-incr'), 'smile': ('mouth/mouth-angles-down', 'mouth/mouth-angles-up'),
 'eyesize': ('eyes/#-eye-scale-decr', 'eyes/#-eye-scale-incr'), 'eyeopen': ('eyes/#-eye-height2-decr', 'eyes/#-eye-height2-incr'), 'eyeapart': ('eyes/#-eye-trans-in', 'eyes/#-eye-trans-out'), 'eyeslant': ('eyes/#-eye-corner2-down', 'eyes/#-eye-corner2-up'), 'browup': ('eyebrows/eyebrows-trans-down', 'eyebrows/eyebrows-trans-up'), 'ears': ('ears/#-ear-scale-decr', 'ears/#-ear-scale-incr')}
SHAPE = {'bottom': ('buttocks/buttocks-volume-decr', 'buttocks/buttocks-volume-incr'), 'tummy': ('stomach/stomach-pregnant-decr', 'stomach/stomach-pregnant-incr'), 'nip': ('breast/nipple-point-decr', 'breast/nipple-point-incr')}
for pre, D in (('f', FACE), ('s', SHAPE)):
    for k, (a, b) in D.items():
        for s, f in (('decr', a), ('incr', b)): add(f'{pre}-{k}-{s}', two(f) if '#' in f else target(f))
for k, (m, a) in P.items():
    fs, fv, fu = a['faceSizes'], a['faceVerts'], a['faceUVs']; uv = a['uvs'].reshape(-1, 2); sn, v2, u2, t2 = {}, [], [], []; o = 0
    if len(fs) * 4 == len(fv): step = lambda s: 4
    else: step = lambda s: s
    for s in map(int, fs):
        ids = []
        for i in range(o, o + s):
            q = (fv[i], fu[i])
            if q not in sn: sn[q] = len(v2); v2.append(fv[i]); u2.append([uv[fu[i]][0], 1 - uv[fu[i]][1]])
            ids.append(sn[q])
        for i in range(1, s - 1): t2.append([ids[0], ids[i], ids[i + 1]])
        o += step(s)
    meta['prox'][k] = {'refs': put(re[a['refs']].astype('<u2')), 'w': put(a['weights'].astype('<f4')), 'off': put(a['offsets'].astype('<f4')), 'v': put(np.array(v2).astype('<u2')), 'uv': put(np.array(u2, '<f4')), 't': put(np.array(t2).astype('<u2')), 'scale': [[int(re[x[0]]), int(re[x[1]]), x[2]] for x in m['scale']]}
open(OUT + '/body.bin', 'wb').write(blob); json.dump(meta, open(OUT + '/body.json', 'w'), separators=(',', ':')); print('body.bin', len(blob) // 1024, 'KB')
# textures. The chest and hip areas are smoothed flat, because the model always wears a plain underlayer.
avg = {}
for s in ['female', 'male']:
    for r in ['african', 'asian', 'caucasian']:
        for a in ['young', 'old']:
            im = Image.open(f'{AR}/textures/skin_{a}_{r}_{s}_bare.jpg').convert('RGB').resize((1536, 1536), Image.LANCZOS); bl = im.filter(ImageFilter.GaussianBlur(60)); mk = Image.new('L', im.size, 0); d = ImageDraw.Draw(mk)
            d.rectangle([430, 380, 730, 560], fill=255); d.rectangle([450, 700, 720, 960], fill=255); im.paste(bl, (0, 0), mk.filter(ImageFilter.GaussianBlur(20)))
            im.save(f'{OUT}/tex/skin_{r}_{s}_{a}.webp', quality=82); c = np.asarray(im)[560:700, 460:700].reshape(-1, 3).mean(0); avg[f'{r}_{s}_{a}'] = [int(x) for x in c]
for h, _ in HAIR:
    f = f'{AR}/textures/hair_{h}_dye.png'; f = f if os.path.exists(f) else f'{AR}/textures/hair_{h}.png'; im = Image.open(f).convert('RGBA').resize((1024, 1024)); im.save(f'{OUT}/tex/hair_{h}.webp', quality=80); a = np.asarray(im).astype(float); w = a[..., 3] > 128; avg['hair_' + h] = float(a[w][:, :3].mean() / 255)
for i, n in enumerate([1, 4, 9, 12]): Image.open(f'{AR}/textures/eyebrows_eyebrow{n:03d}.png').convert('RGBA').save(f'{OUT}/tex/brows{i}.webp', quality=85)
Image.open(f'{AR}/textures/eyelashes_eyelashes02.png').convert('RGBA').save(OUT + '/tex/lashes.webp', quality=85)
for e in ['blackbrown', 'darkbrown', 'brown', 'brownlight', 'green', 'grey', 'blue', 'bluegreen']: Image.open(f'{AR}/textures/eyes_{e}.png').convert('RGBA').resize((512, 512)).save(f'{OUT}/tex/eyes_{e}.webp', quality=88)
json.dump(avg, open(OUT + '/avg.json', 'w')); print(avg)
open(OUT + '/LICENSE.txt', 'w').write('Body, skins, eyes and hair: MakeHuman / MPFB2 and its community asset packs, CC0 1.0 (public domain).\nHair by Margaret Toigo, Elvaerwyn, culturalibre and RehmanPolanski; system assets by Data Collection AB, Joel Palmius and Jonas Hauquier.\nhttps://creativecommons.org/publicdomain/zero/1.0/\nThree.js: MIT, see three-LICENSE.txt.\n')
