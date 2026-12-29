# Personagens: junta as pecas de cada fonte em paginas pequenas, no tamanho que a tela mostra. Uso: personagens.py <consoles...>  (sem argumentos: so as animacoes)
import numpy as np, json, os, sys, zlib, struct, base64, io, time
from PIL import Image
from consoles import CONSOLES
import texturas
from cenario import Paginas, reduz, SAI, AQUI
P0 = AQUI+'/../../mugiwara_no_shanks/estudo/personagens/'; EL = json.load(open(AQUI+'/elenco.json')); Z = .8
def hash_(s):
    h = 0
    for c in s.lower(): h = (ord(c)+(h << 6)+(h << 16)-h) & 0xffffffff
    return h
def le(p, a): s = open(p, encoding='utf8').read(); return json.JSONDecoder().raw_decode(s[s.index(a):])[0]
def nomes(q): return sorted({x for v in EL.values() for x in v[q]})
def anims():
    A = {}
    for n in sorted(set(nomes('a')+nomes('p'))):
        f = P0+'anims/'+n+'.js'
        if not os.path.exists(f): continue
        L = []
        for a in le(f, '['):
            b = base64.b64decode(a['b']); t = sum(a['c']); L.append(dict(n=a['n'], fps=a['fps'], c=a['c'], s=a['s'], M=np.frombuffer(b, '<f4', t*6).reshape(-1, 6), f=np.frombuffer(b, '<u2', t, t*24), y=np.frombuffer(b, '<u2', t, t*26), k=a.get('k') or {}))
        A[n] = L
    return A
def escalas(A):
    """maior tamanho (percentil 98) com que cada peca aparece nas animacoes"""
    E = {}; aninhada = {}
    for n, L in A.items():
        for a in L:
            if not len(a['M']): continue
            sx = np.hypot(a['M'][:, 0], a['M'][:, 3]); sy = np.hypot(a['M'][:, 1], a['M'][:, 4]); hn = hash_(a['n'])
            for i in np.unique(a['y']):
                m = a['y'] == i; h = a['s'][i]; v = (float(np.percentile(sx[m], 98)), float(np.percentile(sy[m], 98))); o = E.get(h, (0, 0)); E[h] = (max(o[0], v[0]), max(o[1], v[1])); aninhada.setdefault(hn, set()).add(h)
    F = dict(E)
    for hn, dentro in aninhada.items():
        if hn in E:
            for h in dentro: F[h] = tuple(max(F[h][j], E[h][j]*E[hn][j]) for j in (0, 1))
    return F
def grava_anims(A):
    """animacoes num ficheiro binario: 16 bytes por peca, quadros iguais guardados uma vez"""
    info = {}
    for E, nome in (('<', 'anims_le.pak'), ('>', 'anims_be.pak')):
        corpo = []; idx = []; pos = 0
        for n, L in A.items():
            cab = []; qs = []; no = 0
            for a in L:
                M = a['M']; q = np.zeros(len(M), dtype=[('m', E+'i2', 4), ('t', E+'i2', 2), ('s', E+'u2'), ('f', E+'u2')])
                if len(M): fora = (np.abs(M) > 2000).any(1); X = np.where(fora[:, None], 0, M); q['m'] = np.rint(np.clip(X[:, [0, 1, 3, 4]]*3500, -32767, 32767)); q['t'] = np.rint(np.clip(X[:, [2, 5]]*16, -32767, 32767)); q['s'] = a['y']; q['f'] = np.where(fora, 65535, a['f'])
                o = 0; vis = {}; off = []
                for c in a['c']:
                    b = q[o:o+c].tobytes(); k = {i-o: a['k'][str(i)] for i in range(o, o+c) if str(i) in a['k']} if a['k'] else {}; o += c; ch = (b, str(k))
                    if ch not in vis: vis[ch] = no; qs.append(b); no += c
                    off.append((vis[ch], c))
                nb = a['n'].encode()[:63]; cor = [(int(i), bytes.fromhex(v)) for i, v in a['k'].items()]
                cab.append(struct.pack(E+'I64sfHHI', hash_(a['n']), nb, a['fps'], len(a['c']), len(a['s']), len(cor))+struct.pack(E+f"{len(a['s'])}I", *a['s'])+b''.join(struct.pack(E+'IHH', i, c, 0) for i, c in off)+b''.join(struct.pack(E+'I8s', i, v) for i, v in cor))
            r = struct.pack(E+'III', len(L), sum(map(len, cab)), no)+b''.join(cab)+b''.join(qs); z = zlib.compress(r, 9); z += b'\0'*(-len(z) % 32); idx.append(struct.pack(E+'64sIII', n.encode(), pos, len(z), len(r))); corpo.append(z); pos += len(z); info[n] = len(r)
        cab = struct.pack(E+'4sI', b'SHA1', len(idx))+b''.join(idx); cab += b'\0'*(-len(cab) % 32); os.makedirs(SAI+'comum', exist_ok=True); open(SAI+'comum/'+nome, 'wb').write(cab+b''.join(corpo))
    return info
def pecas(cons, S, so=None):
    P = CONSOLES[cons]; E = '>' if cons in ('wii', 'wiiu') else '<'; dx, dy = P['dev']; todos = []; vram = {}; corpo = []; pos = 0; vistas = {}
    for n in so or nomes('p'):
        d = le(P0+'pecas/'+n+'.js', '{'); ims = [np.asarray(Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1]))).convert('RGBA')).astype(np.float32) for u in d['im']]; usa = {}
        for nome, h, q in d['sim']:
            ex, ey = S.get(h, (1, 1))
            for r in q:
                if not r or not r[0]: continue
                t = tuple(r[0]); kx, ky = np.hypot(r[1], r[4])/t[3]*ex*Z*dx, np.hypot(r[2], r[5])/t[4]*ey*Z*dy; o = usa.get(t, (0, 0)); usa[t] = (max(o[0], kx), max(o[1], ky))
        rec = {}; itens = []
        for t, (kx, ky) in usa.items():
            i, x, y, w, h = map(int, t); a = ims[i][y:y+h, x:x+w].copy(); m = a[:, :, 3] > 4
            if not m.any(): rec[t] = None; continue
            ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); y0, y1, x0, x1 = ys[0], ys[-1]+1, xs[0], xs[-1]+1; a = a[y0:y1, x0:x1]; a[:, :, :3] *= a[:, :, 3:]/255; a = np.rint(a).astype(np.uint8); w2, h2 = min(x1-x0, max(2, int(np.ceil((x1-x0)*min(1, kx))))), min(y1-y0, max(2, int(np.ceil((y1-y0)*min(1, ky)))))
            if (w2, h2) != (x1-x0, y1-y0): a = reduz(np.ascontiguousarray(a), w2, h2, (0, 0, x1-x0, y1-y0))
            itens.append((a, t, x0, y0, (x1-x0)/w2, (y1-y0)/h2))
        itens.sort(key=lambda q: (-q[0].shape[0], -q[0].shape[1])); al = lambda v: (v+2+3)//4*4; area = sum(al(a.shape[0])*al(a.shape[1]) for a, *_ in itens); L = 32
        while (L*L < area*1.02 or itens and max(max(al(a.shape[0]), al(a.shape[1])) for a, *_ in itens) > L) and L < P['pagina']: L *= 2
        while True:   # a menor pagina onde cabe tudo; se passar do limite, varias
            pk = Paginas(L); lug = [pk.poe(al(a.shape[1]), al(a.shape[0])) for a, *_ in itens]
            if len(pk.p) <= 1 or L == P['pagina']: break
            L *= 2
        pg = [np.zeros((L, L, 4), np.uint8) for _ in pk.p]; alt = [max(s[1] for s in q) for q in pk.p]
        for k, ((a, t, x0, y0, kx, ky), (p, x, y)) in enumerate(zip(itens, lug)): h, w = a.shape[:2]; pg[p][y+1:y+1+h, x+1:x+1+w] = a; rec[t] = (k, p, x+1, y+1, w, h, x0, y0, kx, ky)
        T = b''; cp = b''; vistas[n] = []
        for q, h in zip(pg, alt):
            H = max(16, L if h > L/2 else L//2 if h > L/4 else L//4); r, v = texturas.codifica(q[:H], P['fmt'], True); z = zlib.compress(r, 9); T += struct.pack(E+'HHII', L, H, len(z), len(r)); cp += z; vram[n] = vram.get(n, 0)+len(r); vistas[n].append(v)
        sim = []; R = b''; quad = 0
        for nome, h, q in d['sim']:
            for r in q:
                c = rec.get(tuple(r[0])) if r and r[0] else None
                if not c: R += struct.pack(E+'HHHHHH6f', 65535, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); continue
                _, p, u, v, w, hh, x0, y0, kx, ky = c; tw, th = r[0][3], r[0][4]; a, b, tx, c2, e, ty = r[1:]; m = (a/tw, -b/th, -a*.5+b*.5+tx, c2/tw, -e/th, -c2*.5+e*.5+ty); m = (m[0]*kx, m[1]*ky, m[0]*x0+m[1]*y0+m[2], m[3]*kx, m[4]*ky, m[3]*x0+m[4]*y0+m[5]); R += struct.pack(E+'HHHHHH6f', p, u, v, w, hh, 0, *m)
            sim.append(struct.pack(E+'IIHH', h, quad, len(q), 0)); quad += len(q)
        meta = struct.pack(E+'HHI', len(sim), len(pg), quad)+b''.join(sim)+T+R; zm = zlib.compress(meta, 9); b = struct.pack(E+'II', len(zm), len(meta))+zm+cp; b += b'\0'*(-len(b) % 32); todos.append(struct.pack(E+'64sII', n.encode(), pos, len(b))); corpo.append(b); pos += len(b); vram[n] += len(meta)
    if so: return vram, vistas
    cab = struct.pack(E+'4sI', b'SHP1', len(todos))+b''.join(todos); cab += b'\0'*(-len(cab) % 32); os.makedirs(f'{SAI}{cons}/dados', exist_ok=True); open(f'{SAI}{cons}/dados/personagens.pak', 'wb').write(cab+b''.join(corpo)); return vram, vistas
def fase(f, q): L = set(EL[f][q]) | set(EL['fixo'][q]) | (set(EL['dupla'][q]) if f[0] == 'c' else set()); return L | (set(EL[f]['p']) | set(EL['fixo']['p']) if q == 'a' else set())
if __name__ == '__main__':
    t = time.time(); A = anims(); os.makedirs(AQUI+'/relatorio', exist_ok=True)
    if len(sys.argv) == 1:
        i = grava_anims(A); print('animacoes', round(sum(i.values())/1e6, 1), 'MB abertas;', round(os.path.getsize(SAI+'comum/anims_le.pak')/1e6, 1), 'MB em disco', round(time.time()-t), 's'); r = {f: round(sum(i.get(x, 0) for x in fase(f, 'a'))/1e6, 1) for f in EL if f not in ('fixo', 'dupla')}; print('por fase', r); json.dump(r, open(AQUI+'/relatorio/anims.json', 'w'))
    else:
        S = escalas(A)
        for c in sys.argv[1:]:
            v, _ = pecas(c, S); r = {f: round(sum(v.get(x, 0) for x in fase(f, 'p'))/1e6, 1) for f in EL if f not in ('fixo', 'dupla')}; print(c, 'todos', round(sum(v.values())/1e6, 1), 'MB; disco', round(os.path.getsize(f'{SAI}{c}/dados/personagens.pak')/1e6, 1), 'por fase', r, 'maiores', sorted(((round(b/1e6, 2), a) for a, b in v.items()), reverse=True)[:4], round(time.time()-t), 's', flush=True); json.dump(r, open(f'{AQUI}/relatorio/pers_{c}.json', 'w'))
