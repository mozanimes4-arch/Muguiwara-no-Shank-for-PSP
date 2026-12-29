"""Extrai pecas e animacoes dos personagens: python personagens.py <processos>  -> estudo/personagens/{pecas,anims}/*.js"""
import os, sys, io, re, glob, json, base64, zipfile, hashlib, struct, time, collections
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import canim2, elenco
ANIM = os.path.join(elenco.DADOS, 'animations'); TEX = os.path.join(elenco.RAIZ, 'data-pc', 'textures'); OUT = os.path.join(AQUI, '..', 'estudo', 'personagens')
r5 = lambda m: [float('%.6g' % v) for v in m]
def juntar(n, d): return 'P(%s,%s);' % (json.dumps(n), json.dumps(d, separators=(',', ':')))

def build(n):
    """Uma fonte de peças: folhas em PNG + ficheiro js com símbolos, recortes e folhas embutidas."""
    S, A, v = canim2.ler(os.path.join(ANIM, n + '.canim')); zp = os.path.join(TEX, n + '.zip'); T = {}; F = {}; med = dict(n=n, mb=0., vazio=0., pecas=0, area=0, folhas=0); H = []
    if os.path.exists(zp):
        z = zipfile.ZipFile(zp); nomes = {i.lower(): i for i in z.namelist()}; xml = z.read(next(i for i in z.namelist() if i.endswith('.xml'))).decode('latin1')
        for t, f, x, y, w, h in re.findall(r'<Texture name="(.+?)" file="(.+?)" x="(\d+)" y="(\d+)" w="(\d+)" h="(\d+)"', xml):
            if f.lower() not in nomes: continue
            if f not in F:
                b = z.read(nomes[f.lower()]); im = Image.open(io.BytesIO(b)).convert('RGBA'); F[f] = (len(F), im); al = np.asarray(im)[:, :, 3]; H4, W4 = al.shape[0] // 4, al.shape[1] // 4
                med['mb'] += (len(b) - 128) / 2**20; med['folhas'] += 1; med['vazio'] += (len(b) - 128) / 2**20 * float((al[:H4*4, :W4*4].reshape(H4, 4, W4, 4).max((1, 3)) == 0).mean())
            x, y, w, h = int(x), int(y), int(w), int(h); T[t.lower()] = [F[f][0], x, y, w, h]; med['pecas'] += 1; med['area'] += w * h
            H.append([hashlib.md5(F[f][1].crop((x, y, x + w, y + h)).tobytes()).hexdigest(), w * h])
    def uri(im): o = io.BytesIO(); im.save(o, 'WEBP', lossless=True, quality=40, method=2); return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()
    sim = [[k, canim2.sdbm(k), [([T.get(q[0]['tex'].lower())] + r5(q[0]['m'])) if q else None for q in fr]] for k, fr in S.items()]
    med['semtex'] = sum(1 for k, _, fr in sim for q in fr if q and q[0] is None)
    d = dict(sim=sim, im=[uri(im) for i, im in sorted(F.values(), key=lambda t: t[0])])
    if S: open(os.path.join(OUT, 'pecas', n + '.js'), 'w').write(juntar('p:' + n, d))
    med['hash'] = H; med['zip'] = os.path.getsize(zp) if os.path.exists(zp) else 0; return med

def anim(n):
    """Um ficheiro de animações: elementos já ordenados de trás para a frente, em binário."""
    p = os.path.join(ANIM, n + '.canim'); S, A, v = canim2.ler(p); L = []; el = rep = 0; usa = collections.Counter()
    for a, d in A.items():
        cont = []; fr = []; sy = []; M = []; C = []; ant = {}
        for q in d['frames']:
            q = [dict(e, z=i) for i, e in enumerate(q)] if v[1] == 0 else q
            q = sorted(q, key=lambda e: -e['z']); cont.append(len(q)); agora = {}
            for e in q:
                k = (e['sym'], e['layer']); val = (e['frame'], e['m'], e['resto']); el += 1; rep += ant.get(k) == val; agora[k] = val; usa[(e['sym'], e['frame'])] += 1
                fr.append(min(e['frame'], 65535)); sy.append(e['sym']); M += e['m']
                c = e['resto'] if v[1] == 48 else b''; C.append(0 if c in (b'', b'dddd\0\0\0\0') else c.hex())
            ant = agora
        us = sorted(set(sy)); ix = {s: i for i, s in enumerate(us)}
        L.append(dict(n=a, fps=round(d['fps'], 3), c=cont, s=us, b=base64.b64encode(np.array(M, '<f4').tobytes() + np.array(fr, '<u2').tobytes() + np.array([ix[s] for s in sy], '<u2').tobytes()).decode(), k={i: c for i, c in enumerate(C) if c}))
    if L: open(os.path.join(OUT, 'anims', n + '.js'), 'w').write(juntar('a:' + n, L))
    return dict(n=n, bytes=os.path.getsize(p), anims=[[a['n'], len(a['c']), a['fps'], round(sum(a['c']) / max(1, len(a['c'])), 1)] for a in L], el=el, rep=rep, usa=[list(k) for k in usa], antigo=v[1] == 0)

if __name__ == '__main__':
    t = time.time(); [os.makedirs(os.path.join(OUT, d), exist_ok=True) for d in ('pecas', 'anims')]
    N = sorted({os.path.basename(p)[:-6].lower() for p in glob.glob(os.path.join(ANIM, '*.canim'))}, key=lambda n: -os.path.getsize(os.path.join(ANIM, n + '.canim')))
    with ProcessPoolExecutor(int(sys.argv[1])) as ex: B = {m['n']: m for m in ex.map(build, N, chunksize=4)}; AN = {m['n']: m for m in ex.map(anim, N, chunksize=2)}
    print('exportado', round(time.time() - t), 's', flush=True)
    print(len(B), 'fontes')
