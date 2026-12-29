# Imagens, HUD e letras num ficheiro para a PSP (256 cores, com pontilhado nas fotos). imagens.py <pasta de assa.js> <saida>
import json, sys, struct, zlib, numpy as np
from PIL import Image
from texturas import swizzle
D = sys.argv[1]; R = json.load(open(D+'/lista.json', encoding='utf8')); reg = []; dados = []; pos = 0
def pot(x, m=16):
    p = m
    while p < x: p *= 2
    return p
def t8(im, foto):   # im RGBA -> 1024 bytes de paleta + pontos em blocos
    a = np.asarray(im).astype(np.float32); al = a[..., 3:]/255; pm = np.rint(np.concatenate([a[..., :3]*al, a[..., 3:]], 2)).astype(np.uint8); u = np.unique(pm.reshape(-1, 4), axis=0)
    if len(u) <= 256: pal = np.zeros((256, 4), np.uint8); pal[:len(u)] = u; k = {tuple(c): i for i, c in enumerate(u.tolist())}; ix = np.array([k[tuple(c)] for c in pm.reshape(-1, 4).tolist()], np.uint8).reshape(pm.shape[:2])
    elif (pm[..., 3] == 255).all(): q = Image.fromarray(pm[..., :3]).quantize(256, method=Image.MEDIANCUT, dither=Image.NONE); q = Image.fromarray(pm[..., :3]).quantize(palette=q, dither=Image.FLOYDSTEINBERG if foto else Image.NONE); p = np.array(q.getpalette()+[0]*768, np.uint8)[:768].reshape(256, 3); pal = np.concatenate([p, np.full((256, 1), 255, np.uint8)], 1); ix = np.asarray(q)
    else:
        X = pm.reshape(-1, 4).astype(np.float32); cor, n = np.unique(pm.reshape(-1, 4), axis=0, return_counts=True); cor = cor.astype(np.float32); r0 = np.random.default_rng(2)
        if len(cor) > 5000: e = r0.choice(len(cor), 5000, replace=False, p=n/n.sum()); cor, n = cor[e], n[e]
        P = np.array([1, 1, 1, 1.4], np.float32); w = np.sqrt(n.astype(np.float32)); r = np.random.default_rng(1); c = cor[r.choice(len(cor), 255, replace=False, p=w/w.sum())]
        cP = lambda c: c*P
        def perto(v, c): a = c*P; aa = (a*a).sum(1)/2; return np.concatenate([(v[k:k+16384]*P@a.T-aa).argmax(1) for k in range(0, len(v), 16384)])
        for _ in range(14): g = perto(cor, c); s = np.stack([np.bincount(g, w*cor[:, k], len(c)) for k in range(4)], 1); t = np.bincount(g, w, len(c)); m = t > 0; c[m] = s[m]/t[m, None]
        c = np.concatenate([np.zeros((1, 4), np.float32), c]); H, W = pm.shape[:2]; B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])/16-.47; d = np.tile(B, (H//4+1, W//4+1))[:H, :W, None]*(3.5 if n.shape[0] > 1500 else 0)*(pm[..., 3:] > 0); ix = perto(np.clip(pm+d, 0, 255).reshape(-1, 4).astype(np.float32), c).astype(np.uint8).reshape(H, W); p = np.rint(c).astype(np.uint8); p[:, :3] = np.minimum(p[:, :3], p[:, 3:]); pal = p
    return pal.tobytes()+swizzle(ix)
for n, m in sorted(R.items()):
    im = Image.open(D+'/'+m['a']).convert('RGBA'); w, h = im.size
    if m.get('fonte'): h = min(512, max(8, m['uso'])); im = im.crop((0, 0, 512, h)); v = np.asarray(im).copy(); v[..., :3] = 255; im = Image.fromarray(v)
    tw, th = pot(w), pot(h, 8); f = Image.new('RGBA', (tw, th)); f.paste(im, (0, 0))
    if w < tw: f.paste(im.crop((w-1, 0, w, h)), (w, 0))   # repete a borda: a suavizacao nao puxa o vazio
    if h < th: f.paste(f.crop((0, h-1, tw, h)), (0, h))
    b = t8(f, n.endswith('.jpg')); ex = 0
    if m.get('fonte'):
        ex = len(b); T = [(0, 0, 0, 0, 0, 0, 0.)]*256
        for c, x, y, a, e, ox, oy, av in m['L']: T[c] = (x, y, a, e, ox, oy, av)
        for c in range(160, 256):
            if T[c][6] == 0: T[c] = T[63]
        b += struct.pack('<4f', m['px'], m['sobe'], m['desce'], 0)+b''.join(struct.pack('<HHBBbbf', *t) for t in T); m['larg'], m['alt'] = w, h
    z = zlib.compress(b, 9); z += b'\0'*(-len(z) % 16); assert len(n) < 48, n
    reg.append(struct.pack('<48sHHHHffffIIII', n.encode(), tw, th, w, h, m['larg'], m['alt'], m.get('ox', 0), m.get('oy', 0), pos, len(z), len(b), ex)); dados.append(z); pos += len(z)
ini = 16+88*len(reg); open(sys.argv[2], 'wb').write(struct.pack('<4sIII', b'IMG1', len(reg), ini, 0)+b''.join(reg)+b''.join(dados)); print('imagens', len(reg), 'MB', round((ini+pos)/1e6, 2))
