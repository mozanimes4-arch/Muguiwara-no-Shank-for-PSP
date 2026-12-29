"""Remonta as camadas dos cenarios a partir de tiles.zip: python camadas.py <processos> <nivel...>  -> estudo/camadas/<nivel>/blocos"""
import sys, os, io, glob, json, hashlib, zipfile, re, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import vlev
RAIZ = os.environ['SHANK_JOGO']; NIVEIS = os.path.join(RAIZ, 'data-pc', 'levels')
SAIDA = os.path.join(AQUI, '..', 'estudo', 'camadas')

def ler(nivel, z):
    try: return vlev.parse(os.path.join(NIVEIS, nivel, nivel + '.vlev'))['layers'], False
    except Exception:   # reserva: posição tirada do nome layer<id>_<coluna>_<linha>.dds; sem profundidade
        d = {}
        for n in z.namelist():
            m = re.match(r'(?:.*/)?layer(-?\d+)_(\d+)_(\d+)\.dds$', n)
            if m: d.setdefault(int(m[1]), []).append(dict(name=n, x=int(m[2]) * 512, y=int(m[3]) * 512))
        return [dict(id=i, z=None, tw=512., th=512., w=max(t['x'] for t in T) + 512, h=max(t['y'] for t in T) + 512, tiles=T) for i, T in sorted(d.items())], True

BL = 2048   # lado dos blocos do visualizador (um browser não abre uma imagem de 45 000 píxeis)
def inteiro(tarefa):
    """Uma camada no tamanho original: blocos webp sem perda. Se já estiver feita, não repete."""
    n, k = tarefa; z = zipfile.ZipFile(os.path.join(NIVEIS, n, 'tiles.zip')); l = ler(n, z)[0][k]
    nome = '%02d_camada%d' % (k, l['id']); out = os.path.join(SAIDA, n); bl = os.path.join(out, 'blocos'); os.makedirs(bl, exist_ok=True)
    reg = os.path.join(bl, nome + '.json')
    if os.path.exists(reg): return json.load(open(reg))
    T = l['tiles']; x0 = min(t['x'] for t in T); y1 = max(t['y'] for t in T); px = lambda v, t: round(v * 256 / t)
    im = Image.new('RGBA', (px(max(t['x'] for t in T) - x0, l['tw']) + 256, px(y1 - min(t['y'] for t in T), l['th']) + 256))
    for t in T: im.paste(Image.open(io.BytesIO(z.read(t['name']))).convert('RGBA'), (px(t['x'] - x0, l['tw']), px(y1 - t['y'], l['th'])))
    B = []
    for y in range(0, im.height, BL):
        for x in range(0, im.width, BL):
            c = im.crop((x, y, min(x + BL, im.width), min(y + BL, im.height)))
            if c.getchannel('A').getbbox(): c.save(os.path.join(bl, '%s_%d_%d.webp' % (nome, x // BL, y // BL)), lossless=True, quality=20, method=1); B.append([x // BL, y // BL])
    # x0 e topo em unidades do nível; o eixo vertical do jogo cresce para cima
    r = dict(n=n, i=k, nome=nome, w=im.width, h=im.height, x0=x0, topo=y1 + l['th'], tw=l['tw'], th=l['th'], b=B)
    json.dump(r, open(reg + '.tmp', 'w')); os.replace(reg + '.tmp', reg); return r

def inteiros(N):
    P = []
    for n in N:
        for k, l in enumerate(ler(n, zipfile.ZipFile(os.path.join(NIVEIS, n, 'tiles.zip')))[0]):
            if l['tiles']: P.append((len(l['tiles']), n, k))
    P.sort(reverse=True); D = {}
    with ProcessPoolExecutor(int(sys.argv[1])) as ex:
        for j, r in enumerate(ex.map(inteiro, [p[1:] for p in P])):
            D.setdefault(r.pop('n'), {})[r['i']] = r
            if j % 20 == 19: print(j + 1, 'de', len(P), 'camadas', flush=True)
    return D

if __name__ == '__main__':
    t = time.time(); D = inteiros(sys.argv[2:]); print(sum(len(d) for d in D.values()), 'camadas em', len(D), 'cenarios;', round(time.time() - t), 's')
