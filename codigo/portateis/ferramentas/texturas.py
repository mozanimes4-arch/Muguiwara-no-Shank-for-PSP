# Codificadores de textura em numpy. Entrada: RGBA uint8 com a cor ja multiplicada pela transparencia.
import numpy as np, subprocess, os, tempfile
from PIL import Image
TEX3DS = 'tex3ds'

def _blocos(im):
    h, w, c = im.shape
    return im.reshape(h//4, 4, w//4, 4, c).transpose(0, 2, 1, 3, 4).reshape(-1, 16, c)
def _junta(b, h, w):
    return b.reshape(h//4, w//4, 4, 4, -1).transpose(0, 2, 1, 3, 4).reshape(h, w, -1)

def _q565(c): return (np.clip(np.rint(c[:, 0]*31/255), 0, 31).astype(np.uint32) << 11) | (np.clip(np.rint(c[:, 1]*63/255), 0, 63).astype(np.uint32) << 5) | np.clip(np.rint(c[:, 2]*31/255), 0, 31).astype(np.uint32)
def _d565(v): r, g, b = v >> 11 & 31, v >> 5 & 63, v & 31; return np.stack([(r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2)], 1).astype(np.float32)
def _paleta(c0, c1): a, b = _d565(c0), _d565(c1); return np.stack([a, b, (2*a+b)/3, (a+2*b)/3], 1)
def _escolhe(X, c0, c1):
    P = _paleta(c0, c1); d = ((X[:, :, None, :]-P[:, None, :, :])**2).sum(3); i = d.argmin(2); return i, np.take_along_axis(d, i[:, :, None], 2)[:, :, 0].sum(1)
def bc1(rgb):
    """rgb HxWx3 -> (c0, c1, indices Nx16), sempre no modo de 4 cores."""
    T = _blocos(rgb).astype(np.float32); C0, C1, I = [], [], []
    for k in range(0, len(T), 16384):
        X = T[k:k+16384]; m = X.mean(1, keepdims=True); Y = X-m; cov = np.einsum('nij,nik->njk', Y, Y); v = np.ones((len(X), 3), np.float32)+np.float32([.02, .05, 0])
        for _ in range(6): v = np.einsum('njk,nk->nj', cov, v); v /= np.maximum(np.abs(v).max(1, keepdims=True), 1e-6)
        n = v/np.maximum(np.sqrt((v*v).sum(1, keepdims=True)), 1e-6); t = np.einsum('nij,nj->ni', Y, n); hi, lo = t.max(1, keepdims=True), t.min(1, keepdims=True)
        a, b = _q565(m[:, 0]+n*hi), _q565(m[:, 0]+n*lo); i, e = _escolhe(X, a, b)
        for _ in range(2):   # minimos quadrados: melhora as duas cores da ponta para os indices escolhidos
            w = np.float32([1, 0, 2/3, 1/3])[i]; u = 1-w; aa, bb, ab = (w*w).sum(1), (u*u).sum(1), (w*u).sum(1); det = aa*bb-ab*ab; ok = np.abs(det) > 1e-3; det = np.where(ok, det, 1)[:, None]
            xa, xb = np.einsum('ni,nij->nj', w, X), np.einsum('ni,nij->nj', u, X); na, nb = _q565((xa*bb[:, None]-xb*ab[:, None])/det), _q565((xb*aa[:, None]-xa*ab[:, None])/det)
            ni, ne = _escolhe(X, na, nb); g = ok & (ne < e); a, b, i, e = np.where(g, na, a), np.where(g, nb, b), np.where(g[:, None], ni, i), np.where(g, ne, e)
        s = a < b; a, b = np.where(s, b, a), np.where(s, a, b); i = np.where(s[:, None], np.array([1, 0, 3, 2])[i], i); i = np.where((a == b)[:, None], 0, i)
        C0.append(a); C1.append(b); I.append(i)
    return np.concatenate(C0).astype(np.uint16), np.concatenate(C1).astype(np.uint16), np.concatenate(I).astype(np.uint32)
def bc1_dec(c, h, w): return _junta(np.take_along_axis(_paleta(c[0].astype(np.uint32), c[1].astype(np.uint32)), c[2][:, :, None].astype(np.int64), 1), h, w)
def bc1_bytes(c):
    o = np.zeros(len(c[0]), dtype=[('a', '<u2'), ('b', '<u2'), ('i', '<u4')]); o['a'], o['b'] = c[0], c[1]; o['i'] = (c[2] << (2*np.arange(16, dtype=np.uint32))).sum(1).astype(np.uint32); return o
def cmpr_bytes(c, h, w):   # Wii: mesmos blocos, em grupos de 2x2, com os bytes ao contrario
    o = np.zeros(len(c[0]), dtype=[('a', '>u2'), ('b', '>u2'), ('i', '>u4')]); o['a'], o['b'] = c[0], c[1]; o['i'] = (c[2] << (30-2*np.arange(16, dtype=np.uint32))).sum(1).astype(np.uint32)
    return o.reshape(h//8, 2, w//8, 2).transpose(0, 2, 1, 3).reshape(-1)
def bc4(a):   # transparencia do BC3
    X = _blocos(a[:, :, None])[:, :, 0].astype(np.float32); hi, lo = X.max(1), X.min(1); P = np.stack([hi, lo]+[((7-k)*hi+k*lo)/7 for k in range(1, 7)], 1); i = np.abs(X[:, :, None]-P[:, None, :]).argmin(2); i = np.where((hi == lo)[:, None], 0, i); return hi.astype(np.uint8), lo.astype(np.uint8), i.astype(np.uint64), P
def bc4_bytes(c): v = c[0].astype(np.uint64) | (c[1].astype(np.uint64) << np.uint64(8)); return (v | (c[2] << (np.uint64(16)+np.uint64(3)*np.arange(16, dtype=np.uint64))).sum(1)).astype('<u8')

def t8(im):
    """256 cores RGBA por pagina."""
    px = im.reshape(-1, 4); ch = px.astype(np.uint32); k = (ch[:, 0] >> 3 << 15) | (ch[:, 1] >> 2 << 9) | (ch[:, 2] >> 3 << 4) | (ch[:, 3] >> 4); u, inv, n = np.unique(k, return_inverse=True, return_counts=True)
    C = np.stack([np.bincount(inv, px[:, j].astype(np.float64)) for j in range(4)], 1)/n[:, None]; W = np.sqrt(n.astype(np.float64)); caixas = [np.arange(len(C))]
    def peso(ix): 
        if len(ix) < 2: return -1, 0
        X = C[ix]; w = W[ix]; m = (X*w[:, None]).sum(0)/w.sum(); v = ((X-m)**2*w[:, None]).sum(0); return v.max(), int(v.argmax())
    P = [peso(caixas[0])]
    while len(caixas) < 255:   # corte mediano pela maior variancia
        j = max(range(len(P)), key=lambda q: P[q][0])
        if P[j][0] <= 0: break
        ix = caixas[j]; e = P[j][1]; X = C[ix, e]; m = (X*W[ix]).sum()/W[ix].sum(); a, b = ix[X <= m], ix[X > m]
        if not len(a) or not len(b): P[j] = (-1, 0); continue
        caixas[j] = a; P[j] = peso(a); caixas.append(b); P.append(peso(b))
    pal = np.array([(C[i]*W[i][:, None]).sum(0)/W[i].sum() for i in caixas], np.float32); CF = C.astype(np.float32)
    def perto(X): return np.concatenate([((X[q:q+4096]**2).sum(1)[:, None]-2*X[q:q+4096]@pal.T+(pal**2).sum(1)).argmin(1) for q in range(0, len(X), 4096)])
    for _ in range(4):
        i = perto(CF); s = np.bincount(i, W, len(pal)); ok = s > 0
        for j in range(4): pal[ok, j] = (np.bincount(i, W*C[:, j], len(pal))[ok]/s[ok])
    pal = np.concatenate([[[0, 0, 0, 0]], np.rint(pal)]).astype(np.float32); return perto(CF)[inv].astype(np.uint8).reshape(im.shape[:2]), np.clip(pal, 0, 255).astype(np.uint8)
def swizzle(ix): h, w = ix.shape; return ix.reshape(h//8, 8, w//16, 16).transpose(0, 2, 1, 3).tobytes()   # ordem que a PSP le mais depressa

def tex3ds(im, alfa):
    d = tempfile.mkdtemp(prefix='shk'); a, b, c = d+'/a.png', d+'/a.bin', d+'/p.png'; Image.fromarray(im).save(a, compress_level=1)
    subprocess.run([TEX3DS, '-r', '-z', 'none', '-f', 'etc1a4' if alfa else 'etc1', '-q', 'medium', '-o', b, '-p', c, a], check=True, capture_output=True); r = open(b, 'rb').read()[4:]; p = np.asarray(Image.open(c).convert('RGBA')).copy()
    for f in (a, b, c): os.remove(f)
    os.rmdir(d); return r, p
MOD = np.array([[2, 8], [5, 17], [9, 29], [13, 42], [18, 60], [24, 80], [33, 106], [47, 183]])
EAC = np.array([[-3,-6,-9,-15,2,5,8,14],[-3,-7,-10,-13,2,6,9,12],[-2,-5,-8,-13,1,4,7,12],[-2,-4,-6,-13,1,3,5,12],[-3,-6,-8,-12,2,5,7,11],[-3,-7,-9,-11,2,6,8,10],[-4,-7,-8,-11,3,6,7,10],[-3,-5,-8,-11,2,4,7,10],[-2,-6,-8,-10,1,5,7,9],[-2,-5,-8,-10,1,4,7,9],[-2,-4,-8,-10,1,3,7,9],[-2,-5,-7,-10,1,4,6,9],[-3,-4,-7,-10,2,3,6,9],[-1,-2,-3,-10,0,1,2,9],[-4,-6,-8,-9,3,5,7,8],[-3,-5,-7,-9,2,4,6,8]], np.float32)
def eac(a):   # transparencia do ETC2
    X = _blocos(a[:, :, None])[:, :, 0].astype(np.float32).reshape(-1, 4, 4).transpose(0, 2, 1).reshape(-1, 16); hi, lo = X.max(1), X.min(1); N = len(X); melhor = np.full(N, 1e18, np.float32); B = np.zeros(N, np.uint64); M = np.ones(N, np.uint64); T = np.zeros(N, np.uint64); I = np.zeros((N, 16), np.uint64)
    for t in range(16):
        amp = EAC[t, 7]-EAC[t, 3]
        for dm in (0, 1):
            m = np.clip(np.floor((hi-lo)/amp)+dm, 1, 15); b = np.clip(np.rint(hi-EAC[t, 7]*m), 0, 255); V = np.clip(b[:, None]+EAC[t][None]*m[:, None], 0, 255); d = (X[:, :, None]-V[:, None, :])**2; i = d.argmin(2); e = np.take_along_axis(d, i[:, :, None], 2)[:, :, 0].sum(1); g = e < melhor
            melhor[g] = e[g]; B[g] = b[g].astype(np.uint64); M[g] = m[g].astype(np.uint64); T[g] = t; I[g] = i[g]
    v = B << np.uint64(56) | M << np.uint64(52) | T << np.uint64(48); return (v | (I << (np.uint64(45)-np.uint64(3)*np.arange(16, dtype=np.uint64))).sum(1)).astype('>u8'), float(melhor.mean()/16)
def etc2(im, alfa):   # cor em ETC1 (valida em ETC2) feita pelo tex3ds e reposta na ordem normal
    h, w = im.shape[:2]; r, p = tex3ds(np.dstack([im[:, :, :3], np.full((h, w), 255, np.uint8)]), False); q = np.frombuffer(r, '<u8').reshape(h//8, w//8, 2, 2).transpose(0, 2, 1, 3).reshape(-1).astype('>u8')
    if not alfa: return q.tobytes(), p
    a, _ = eac(im[:, :, 3]); p[:, :, 3] = im[:, :, 3]; return np.stack([a, q], 1).astype('>u8').tobytes(), p

def codifica(im, fmt, alfa):
    """devolve (bytes para a placa de video, imagem como vai aparecer)"""
    h, w = im.shape[:2]
    if fmt == 't8': ix, pal = t8(im); P = np.zeros((256, 4), np.uint8); P[:len(pal)] = pal; return P.tobytes()+swizzle(ix), P[ix]
    if fmt == 'etc1': return tex3ds(im, alfa)
    if fmt == 'etc2': return etc2(im, alfa)
    c = bc1(im[:, :, :3]); dec = np.dstack([bc1_dec(c, h, w), np.full((h, w), 255.)])
    if fmt == 'cmpr':   # Wii: transparencia numa segunda textura CMPR, somada no TEV
        r = cmpr_bytes(c, h, w).tobytes()
        if alfa: q = bc1(np.repeat(im[:, :, 3:], 3, 2)); r += cmpr_bytes(q, h, w).tobytes(); dec[:, :, 3] = bc1_dec(q, h, w)[:, :, 1]
        return r, np.clip(np.rint(dec), 0, 255).astype(np.uint8)
    b = bc1_bytes(c)
    if not alfa: return b.tobytes(), np.clip(np.rint(dec), 0, 255).astype(np.uint8)
    q = bc4(im[:, :, 3]); o = np.zeros(len(b), dtype=[('a', '<u8'), ('c', b.dtype)]); o['a'] = bc4_bytes(q); o['c'] = b; dec[:, :, 3] = _junta(np.take_along_axis(q[3], q[2].astype(np.int64), 1)[:, :, None], h, w)[:, :, 0]; return o.tobytes(), np.clip(np.rint(dec), 0, 255).astype(np.uint8)
