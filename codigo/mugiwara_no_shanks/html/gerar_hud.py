"""Extrai o HUD original (data/ui/gamescreen.gfx, Scaleform/SWF8) para hud.js: formas, texturas, fonte e montagem.
Só lê a pasta do jogo. Uso: python gerar_hud.py"""
import base64, io, json, os, struct, zlib
from collections import defaultdict
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
JOGO = os.environ['SHANK_JOGO']
RAIZES = (142, 74, 151)                    # PlayerUI, EnemyUI e barra do chefe
RETRATOS = {'j_shank': 'shank/shank retro.png', 'j_falcone': 'shank/falcone.png', 'faca': 'thug/med_thug_hermoso.png', 'machete': 'thug/med_thug_baldyellowshrt.png', 'pistola': 'thug/med_thug_blondredshirt.png',
            'bastao': 'thug/med_thug_greenhatblkshirt.png', 'grande': 'thug/lrg_thug_bald.png', 'socos': 'thug/lrg_thug_brwnfrograyshrt.png',
            'investida': 'thug/lrg_thug_mohawkorangeshirt.png', 'ariete': 'thug/lrg_thug_blkbrwnshirtblkvest.png', 'cao': 'dog/dog_black.png', 'chefe': 'bosses/fakebutcher.png'}
u16 = lambda d, p: struct.unpack_from('<H', d, p)[0]


class Bits:
    def __init__(s, d, p=0): s.d, s.p = d, p * 8
    def u(s, n):
        v = 0
        for _ in range(n): v = v << 1 | (s.d[s.p >> 3] >> (7 - (s.p & 7)) & 1); s.p += 1
        return v
    def i(s, n):
        v = s.u(n); return v - (1 << n) if n and v >> (n - 1) else v
    def fim(s): s.p = (s.p + 7) & ~7; return s.p >> 3


def ret(d, p):
    b = Bits(d, p); n = b.u(5); v = [b.i(n) / 20 for _ in range(4)]; return v, b.fim()
def mat(d, p):
    b = Bits(d, p); a = e = 1.; c = f = 0.
    if b.u(1): n = b.u(5); a = b.i(n) / 65536; e = b.i(n) / 65536
    if b.u(1): n = b.u(5); c = b.i(n) / 65536; f = b.i(n) / 65536
    n = b.u(5); x = b.i(n) / 20; y = b.i(n) / 20; return [round(v, 4) for v in (a, c, f, e, x, y)], b.fim()
def cor(d, p):
    b = Bits(d, p); soma, mult = b.u(1), b.u(1); n = b.u(4); m = [b.i(n) for _ in range(4)] if mult else [256] * 4
    if soma: [b.i(n) for _ in range(4)]
    return round(m[3] / 256, 3), b.fim()
def txt(d, p): e = d.index(0, p); return d[p:e].decode('latin1'), e + 1
def tags(d, p):
    while p < len(d):
        h = u16(d, p); p += 2; n = h & 63
        if n == 63: n, = struct.unpack_from('<I', d, p); p += 4
        yield h >> 6, d[p:p + n]; p += n
        if not h >> 6: return


def estilos(d, p, tag):
    """Preenchimentos e linhas de um DefineShape."""
    w = 4 if tag in (32, 83) else 3
    def rgba(p): return d[p:p + w].hex() + ('' if w == 4 else 'ff')
    def quantos(p): return (u16(d, p + 1), p + 3) if d[p] == 255 else (d[p], p + 1)
    n, p = quantos(p); F = []
    for _ in range(n):
        t = d[p]; p += 1
        if t == 0: F.append({'c': rgba(p)}); p += w
        elif 0x40 <= t <= 0x43: im = u16(d, p); m, p = mat(d, p + 2); F.append({'i': im, 'm': m})
        else: raise ValueError('preenchimento %#x' % t)
    n, p = quantos(p); L = []
    for _ in range(n):
        larg = u16(d, p) / 20; p += 2
        if tag == 83:
            f = d[p]; p += 2
            if f >> 4 & 3 == 2: p += 2
            assert not f & 8, 'linha com textura'
        L.append({'l': larg, 'c': rgba(p)}); p += w
    return F, L, p


def arestas(d, p, tag, F=(), L=()):
    """Lista de (preench0, preench1, linha, x0,y0, cx,cy, x,y); novos estilos são acrescentados a F e L."""
    F, L = list(F), list(L); b = Bits(d, p); nf, nl = b.u(4), b.u(4); x = y = 0; f0 = f1 = li = 0; bf = bl = 0; R = []
    while 1:
        if not b.u(1):
            f = b.u(5)
            if not f: break
            if f & 1: n = b.u(5); x = b.i(n); y = b.i(n)
            if f & 2: v = b.u(nf); f0 = v and v + bf
            if f & 4: v = b.u(nf); f1 = v and v + bf
            if f & 8: v = b.u(nl); li = v and v + bl
            if f & 16:
                bf, bl = len(F), len(L); a, c, p = estilos(d, b.fim(), tag); F += a; L += c; b.p = p * 8; nf, nl = b.u(4), b.u(4)
        else:
            reta = b.u(1); n = b.u(4) + 2; x0, y0 = x, y
            if reta:
                if b.u(1): x += b.i(n); y += b.i(n)
                elif b.u(1): y += b.i(n)
                else: x += b.i(n)
                cx, cy = (x0 + x) / 2, (y0 + y) / 2
            else: cx = x + b.i(n); cy = y + b.i(n); x = cx + b.i(n); y = cy + b.i(n)
            R.append((f0, f1, li, x0, y0, cx, cy, x, y))
    return R, F, L


def lacos(E):
    """Liga arestas (com índice) em contornos fechados."""
    dep = defaultdict(list)
    for e in E: dep[e[0][0], e[0][1]].append(e)
    S = []
    while any(dep.values()):
        k = next(k for k, v in dep.items() if v); ini = k; laco = []
        while dep.get(k):
            e = dep[k].pop(); laco.append(e); k = e[0][4], e[0][5]
            if k == ini: break
        S.append(laco)
    return S
def lados(R, n):
    """Arestas orientadas do preenchimento n: (pontos, índice, invertida)."""
    E = []
    for i, r in enumerate(R):
        if r[1] == n and r[0] != n: E.append((r[3:], i, 0))
        elif r[0] == n and r[1] != n: E.append((r[7:9] + r[5:7] + r[3:5], i, 1))
    return E
num = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
def caminho(S, k=1 / 20):
    o = []
    for l in S:
        o.append('M%s %s' % tuple(num(v * k) for v in l[0][0][:2]))
        for (x0, y0, cx, cy, x, y), *_ in l:
            o.append(('L%s %s' % (num(x * k), num(y * k))) if abs(cx - (x0 + x) / 2) < .01 and abs(cy - (y0 + y) / 2) < .01 else 'Q%s %s %s %s' % tuple(num(v * k) for v in (cx, cy, x, y)))
    return ''.join(o)


def forma(tag, d):
    _, p = ret(d, 2)
    if tag == 83: _, p = ret(d, p); p += 1
    F, L, p = estilos(d, p, tag); R, F, L = arestas(d, p, tag, F, L); out = []
    for n, f in enumerate(F, 1):
        S = lacos(lados(R, n))
        if S and f.get('i') != 65535: out.append({**f, 'd': caminho(S)})
    for n, l in enumerate(L, 1):
        S = lacos([(r[3:], 0, 0) for r in R if r[2] == n])
        if S: out.append({**l, 'd': caminho(S)})
    return out
def morfo(d):
    _, p = ret(d, 2); _, p = ret(d, p); fim = p + 4 + struct.unpack_from('<I', d, p)[0]; p += 4
    assert d[p] == 1 and d[p + 1] == 0, 'morfo com mais de uma cor'
    ca, cb = d[p + 2:p + 6].hex(), d[p + 6:p + 10].hex(); p += 10
    n = d[p]; p += 1 + n * 12
    A, _, _ = arestas(d, p, 32); B, _, _ = arestas(d, fim, 32); assert len(A) == len(B), 'morfo desigual'
    ls = []
    for l in lacos(lados(A, 1)):
        a, b = [], []
        for pts, i, inv in l:
            q = B[i][3:]; q = q[4:6] + q[2:4] + q[:2] if inv else q
            a += [round(v / 20, 2) for v in pts]; b += [round(v / 20, 2) for v in q]
        ls.append([a, b])
    return {'ca': ca, 'cb': cb, 'l': ls}


def poe(t, d):
    r = {}; f = d[0]; g = 0; p = 1
    if t == 70: g = d[1]; p = 2
    prof = u16(d, p); p += 2
    if f & 2: r['id'] = u16(d, p); p += 2
    if f & 4: r['m'], p = mat(d, p)
    if f & 8: r['a'], p = cor(d, p)
    if f & 16: r['r'] = round(u16(d, p) / 65535, 4); p += 2
    if f & 32: r['n'], p = txt(d, p)
    assert not f & 64, 'máscara não suportada'
    if g & 1: r['contorno'] = 1            # no HUD o único filtro é o brilho preto em volta dos nomes
    elif g & 2: r['mult'] = 1; assert d[p] == 3, 'mistura %d' % d[p]
    return prof, r, f & 1
def sprite(d):
    tela, quadros, rot = {}, [], {}
    for t, x in tags(d, 4):
        if t in (26, 70):
            prof, r, move = poe(t, x); tela[prof] = {**(tela.get(prof, {}) if move else {}), **r}
        elif t == 28: tela.pop(u16(x, 0), None)
        elif t == 43: rot[txt(x, 0)[0]] = len(quadros)
        elif t == 1: quadros.append([tela[k] for k in sorted(tela)])
    if all(q == quadros[0] for q in quadros): quadros = quadros[:1]
    return {'q': quadros, **({'rot': rot} if rot else {})}
def fonte(d):
    f = d[2]; p = 5 + d[4]; n = u16(d, p); p += 2; w = 4 if f & 8 else 2; ler = lambda q: struct.unpack_from('<I' if w == 4 else '<H', d, q)[0]
    ini = [ler(p + i * w) + p for i in range(n)]; c = ler(p + n * w) + p; letras = [chr(u16(d, c + 2 * i)) for i in range(n)]; q = c + 2 * n
    sobe, desce, entre = struct.unpack_from('<HHh', d, q); q += 6; k = 1 / 20480          # DefineFont3: em = 1024*20
    G = {}
    for i, l in enumerate(letras):
        R, _, _ = arestas(d, ini[i], 2); S = lacos(lados(R, 1))
        G[l] = [round(struct.unpack_from('<h', d, q + 2 * i)[0] * k, 4), caminho(S, 1000 * k)]   # contornos em milésimos do corpo da letra
    return {'sobe': round(sobe * k, 4), 'desce': round(desce * k, 4), 'entre': round(entre * k, 4), 'g': G}
def texto(d):
    r, p = ret(d, 2); f1, f2 = d[p], d[p + 1]; p += 2; o = {'r': r}
    if f1 & 1: o['f'] = u16(d, p); p += 2
    if f2 & 128: _, p = txt(d, p)
    o['t'] = u16(d, p) / 20; p += 2
    if f1 & 4: o['c'] = d[p:p + 4].hex(); p += 4
    if f1 & 2: p += 2
    if f2 & 32: o['al'] = d[p]; o['ent'] = struct.unpack_from('<h', d, p + 7)[0] / 20; p += 9
    _, p = txt(d, p); o['s'] = txt(d, p)[0].replace('\r', '\n') if f1 & 128 else ''
    return o
def uri(cam):
    im = Image.open(cam).convert('RGBA'); o = io.BytesIO(); im.save(o, 'WEBP', quality=92, alpha_quality=100, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()


def main():
    b = open(os.path.join(JOGO, 'data', 'ui', 'gamescreen.gfx'), 'rb').read()
    if b[:1] == b'C': b = b[:8] + zlib.decompress(b[8:])
    _, p = ret(b, 8); cru = {}
    for t, d in tags(b, p + 4):
        if t in (2, 22, 32, 83, 46, 39, 37, 75, 1009): cru[u16(d, 0)] = t, d
    H = {'formas': {}, 'morfos': {}, 'sprites': {}, 'textos': {}, 'fontes': {}, 'imgs': {}, 'retratos': {}}; fila = list(RAIZES); visto = set()
    while fila:
        i = fila.pop()
        if i in visto: continue
        visto.add(i); t, d = cru[i]
        if t == 39:
            s = H['sprites'][i] = sprite(d)
            if i == 127: s['q'] = s['q'][:1]; s.pop('rot')                 # só o retrato do Shank, sem as outras roupas
            if i == 93: s['q'] = [s['q'][s['rot'][n]] for n in ('empty', 'saw', 'guns', 'machete', 'shotgun')]; s['rot'] = {'empty': 0, 'saw': 1, 'guns': 2, 'machete': 3, 'shotgun': 4}
            if i == 141: s['q'] = s['q'][:1]; s.pop('rot')
            fila += [x['id'] for q in s['q'] for x in q]
        elif t == 46: H['morfos'][i] = morfo(d)
        elif t == 37: H['textos'][i] = texto(d); fila.append(H['textos'][i]['f'])
        elif t == 75: H['fontes'][i] = fonte(d)
        elif t == 1009:
            nome = d[d.index(b'gamescreen'):].split(b'\0')[0].decode(); H['imgs'][i] = uri(os.path.join(JOGO, 'data', 'ui', nome))
        else: H['formas'][i] = forma(t, d); fila += [f['i'] for f in H['formas'][i] if 'i' in f]
    for k, f in RETRATOS.items(): H['retratos'][k] = uri(os.path.join(JOGO, 'data', 'textures', 'ui', 'profiles', f))
    s = '// gerado por gerar_hud.py a partir de data/ui/gamescreen.gfx. Uso local: não partilhar.\nconst HUDO = ' + json.dumps(H, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(AQUI, 'hud.js'), 'w', encoding='utf-8').write(s)
    print('hud.js', len(s) // 1024, 'KB', {k: len(v) for k, v in H.items()})
    print('cores das barras', {i: (m['ca'], m['cb']) for i, m in H['morfos'].items()})


if __name__ == '__main__': main()
