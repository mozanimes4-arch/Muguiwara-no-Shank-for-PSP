# Cenarios: junta camadas, grava a cor da fase nelas, reduz, corta o vazio e monta paginas. Uso: cenario.py <fase> [consoles...]
import numpy as np, json, os, sys, zlib, struct, hashlib, time
from PIL import Image
from consoles import CONSOLES
import texturas
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = AQUI+'/../../mugiwara_no_shanks/estudo/camadas/'; SAI = AQUI+'/../'; BL = 2048; Z = .8
N = json.load(open(AQUI+'/niveis.json', encoding='utf8'))
lim = lambda v, a, b: max(a, min(b, v))

def tom(F, cid, x, y):   # cor da regiao, igual a tomDa() do jogo
    v = np.array([1, 1, 1, 1, 1, 1, 1, 0], float); N1 = np.ones(8)
    for t in F['tons'] or []:
        if t['c'] != cid: continue
        a, b, c, d = t['f']; e, f, g, h = t['d']; r = lambda q, i, o: 1 if i == o else lim((q-o)/(i-o), 0, 1)
        if x < a or x > c or y < b or y > d: continue
        w = min(r(x, e, a), r(x, g, c))*min(r(y, f, b), r(y, h, d)); v = v*(1-w)+np.array([q if i < 7 else 1 for i, q in enumerate(v)])*np.array(t['v'], float)*w
    return v
def escala(F, c, z=Z):   # pontos de tela (1280x720) por unidade do mundo
    lw, lh, p = c['prof'][:3]
    return (640/(640/z+p)*(F['larg']+2*p)/lw, 360/(360/z+p)*(F['alto']+2*p)/lh) if p else (z, z)
def lente(F, c, vx, vy, z=Z):
    sx, sy = escala(F, c, z); lw, lh = c['prof'][:2]; return sx, sy, vx/(F['larg']-1280/z)*(lw-1280/sx), vy/(F['alto']-720/z)*(lh-720/sy)
def grupos(F):
    """camadas seguidas com a mesma profundidade viram uma so; ceu, repetidas, com brilho ou com transparencia propria ficam sozinhas"""
    G = []; ceu = True
    for c in F['camadas']:
        if c['id'] < 0 and c.get('rx') == 1 or c['id'] > 0: ceu = False
        T = [t['v'] for t in F['tons'] or [] if t['c'] == c['id']]; so = bool(c.get('periodo')) or any(v[7] > .02 or c['id'] > 0 and v[3] < .99 for v in T) or ceu and T
        k = None if so else (tuple(c['prof'][:3]), c['id'] > (0 if F['acoes'] else 2), ceu)
        if k and G and G[-1]['k'] == k: G[-1]['c'].append(c)
        else: G.append(dict(k=k, c=[c], ceu=ceu, so=so))
    return G
class Fonte:   # blocos originais, com a cor ja multiplicada pela transparencia
    def __init__(s, F): s.F = F; s.m = {}
    def bloco(s, c, i, j):
        k = (c['nome'], i, j)
        if k not in s.m:
            im = np.asarray(Image.open(f"{RAIZ}{s.F['nome']}/blocos/{c['nome']}_{i}_{j}.webp").convert('RGBA')).astype(np.float32); s.m[k] = s.tinge(c, i, j, im)
        s.m[k] = q = s.m.pop(k)
        while len(s.m) > 14: del s.m[next(iter(s.m))]
        return q
    def tinge(s, c, i, j, im):
        F = s.F; a = im[:, :, 3:]; x = im[:, :, :3]/255; h, w = im.shape[:2]
        if not s.ceu and any(t['c'] == c['id'] for t in F['tons'] or []):
            v = 1280/escala(F, c)[0]; lw = c['prof'][0]; y = c['topo']-(j*BL+h/2)*c['ey']; n = 17; meio = lambda q: 8192+800 if lw-v < 100 else (q-v/2)/(lw-v)*(F['larg']-1600)+800
            T = np.array([tom(F, c['id'], meio(c['x0']+(i*BL+w*q/16)*c['ex']), y) for q in range(n)]); px = np.arange(w)/w*16; T = np.stack([np.interp(px, np.arange(n), T[:, q]) for q in range(8)], 1).astype(np.float32); kk = np.minimum(1, T[:, 0])[None, :, None]; S = T[:, 2][None, :, None]; m = (T[:, 4:7]*T[:, 1:2])[None]
            L = np.float32([.2126, .7152, .0722]); 
            if (S > 1.01).any(): l = (x@L)[:, :, None]; x = np.clip(l+(x-l)*np.maximum(1, S), 0, 1)
            x = np.clip((x*kk+.502*(1-kk))*m, 0, 1)
            if (S < .99).any(): l = (x@np.float32([.3, .59, .11]))[:, :, None]; x = np.clip(l+(x-l)*np.minimum(1, S), 0, 1)
        return np.rint(np.concatenate([x*a, a], 2)).astype(np.uint8)
    def regiao(s, c, x0, y0, x1, y1):   # em pontos da camada original
        P = int(round((c.get('periodo') or 0)/c['ex']))
        if P and (x0 < 0 or x1 > P): q = s.regiao({**c, 'periodo': 0}, 0, y0, P, y1); return q[:, np.arange(x0, x1) % P]   # camada que se repete: a borda continua do outro lado
        o = np.zeros((y1-y0, x1-x0, 4), np.uint8)
        for i, j in c['b']:
            a, b = i*BL, j*BL; w, h = min(BL, c['w']-a), min(BL, c['h']-b); l, t, r, d = max(a, x0), max(b, y0), min(a+w, x1), min(b+h, y1)
            if l < r and t < d: q = s.bloco(c, i, j); o[t-y0:d-y0, l-x0:r-x0] = q[t-b:d-b, l-a:r-a]
        return o
def reduz(a, w, h, box): return np.asarray(Image.frombuffer('RGBa', (a.shape[1], a.shape[0]), a.tobytes(), 'raw', 'RGBa', 0, 1).resize((w, h), Image.BICUBIC, box=box))

class Paginas:   # encaixe em "linha do horizonte"
    def __init__(s, lado): s.L = lado; s.p = []; s.ab = []
    def poe(s, w, h):
        for n in s.ab[::-1]:
            r = s.cabe(n, w, h)
            if r: return (n, *r)
        s.p.append([[0, 0, s.L]]); s.ab = (s.ab+[len(s.p)-1])[-3:]; return (len(s.p)-1, *s.cabe(len(s.p)-1, w, h))
    def cabe(s, n, w, h):
        S = s.p[n]; m = None
        for i, (x, y, _) in enumerate(S):
            if x+w > s.L: break
            t, k = 0, i; r = w
            while r > 0: t = max(t, S[k][1]); r -= S[k][2]; k += 1
            if t+h <= s.L and (m is None or t < m[0]): m = (t, x)
        if m is None: return None
        y, x = m; nova = []
        for a, b, c in S:
            if a+c <= x or a >= x+w: nova.append([a, b, c]); continue
            if a < x: nova.append([a, b, x-a])
            if a+c > x+w: nova.append([x+w, b, a+c-x-w])
        nova.append([x, y+h, w]); nova.sort(); s.p[n] = [nova[0]]
        for q in nova[1:]:
            if q[1] == s.p[n][-1][1]: s.p[n][-1][2] += q[2]
            else: s.p[n].append(q)
        return x, y

def rasteriza(f, cons):
    """reduz e corta: devolve grupos e celulas"""
    F = N[f]; P = CONSOLES[cons]; C = P['cel']; fo = Fonte(F); GG = []; cel = []; vis = {}
    for g in grupos(F):
        cs = g['c']; fo.ceu = g['ceu']; fo.m = {}; sx, sy = escala(F, cs[0]); gx = min(P['dev'][0]*sx, max(1/c['ex'] for c in cs)); gy = min(P['dev'][1]*sy, max(1/c['ey'] for c in cs))
        if g['so'] and cs[0].get('periodo'): gx = max(1, round(cs[0]['periodo']*gx))/cs[0]['periodo']
        X0 = min(c['x0'] for c in cs); Y0 = max(c['topo'] for c in cs); X1 = max(c['x0']+c['w']*c['ex'] for c in cs); Y1 = min(c['topo']-c['h']*c['ey'] for c in cs); W, H = int(np.ceil((X1-X0)*gx)), int(np.ceil((Y0-Y1)*gy))
        gi = len(GG); GG.append(dict(ids=[c['id'] for c in cs], prof=cs[0]['prof'][:3], x0=X0, topo=Y0, gx=gx, gy=gy, periodo=cs[0].get('periodo') or 0, vel=cs[0].get('vel') or 0, frente=cs[0]['id'] > (0 if F['acoes'] else 2), ceu=g['ceu'], w=W, h=H)); TX = C*8
        for u in range(0, W, TX):
            w = min(TX, W-u); aw, ah = w+2, H+2; o = np.zeros((ah, aw, 4), np.float32); tem = False
            for c in cs:
                a0, a1 = (X0+(u-1)/gx-c['x0'])/c['ex'], (X0+(u+w+1)/gx-c['x0'])/c['ex']; b0, b1 = (c['topo']-Y0-1/gy)/c['ey'], (c['topo']-Y0+(H+1)/gy)/c['ey']
                if not c.get('periodo') and (a1 < 0 or a0 > c['w'] or not any(i*BL < a1 and (i+1)*BL > a0 for i, j in c['b'])): continue
                l, t, r, d = int(np.floor(a0))-8, int(np.floor(b0))-8, int(np.ceil(a1))+8, int(np.ceil(b1))+8; q = fo.regiao(c, l, t, r, d)
                if not q[:, :, 3].any(): continue
                q = reduz(q, aw, ah, (a0-l, b0-t, a1-l, b1-t)).astype(np.float32); o = q+o*(1-q[:, :, 3:]/255); tem = True
            if not tem: continue
            o = np.clip(np.rint(o), 0, 255).astype(np.uint8); A = o[:, :, 3] > 5
            for v in range(0, H, C):
                for e in range(0, w, C):
                    m = A[v+1:v+1+min(C, H-v), e+1:e+1+min(C, w-e)]
                    if not m.any(): continue
                    ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0)); y0, y1, x0, x1 = ys[0], ys[-1]+1, xs[0], xs[-1]+1; q = o[v+y0:v+y1+2, e+x0:e+x1+2].copy(); op = bool((q[:, :, 3] >= 250).all()); hh = hashlib.md5(q.tobytes()).digest()+struct.pack('<HH', *q.shape[:2]); j = vis.setdefault(hh, len(cel)); cel.append(dict(g=gi, x=u+e+x0, y=v+y0, w=x1-x0, h=y1-y0, op=op, im=None if j < len(cel) else q, ig=j))
    return F, GG, cel
def camera(F, G, x, y):   # onde esta a camera quando este ponto do cenario passa no meio da tela
    lw, lh, _ = G['prof']; sx, sy = escala(F, G); r = lambda w, l, L, s, v: v*w if l*s-L < L*.25 else lim((w-L/s)/(l-L/s)*0+(v*l-L/2/s)/(l-L/s), 0, 1)*(w-L/Z)
    return (lim((x-640/sx)/max(lw-1280/sx, 1), 0, 1)*(F['larg']-1600) if lw-1280/sx > 400 else -1), (lim((y-360/sy)/max(lh-720/sy, 1), 0, 1)*(F['alto']-900) if lh-720/sy > 200 else 0)
def monta(F, GG, cel, cons, amostra=None):
    P = CONSOLES[cons]; L = P['pagina']; ordem = []
    for i, c in enumerate(cel):
        G = GG[c['g']]; c['X'] = G['x0']+c['x']/G['gx']; c['Y'] = G['topo']-c['y']/G['gy']; c['W'] = c['w']/G['gx']; c['H'] = c['h']/G['gy']; cx, cy = camera(F, G, c['X']+c['W']/2, c['Y']-c['H']/2); c['z'] = (int(cx//1280), int(cy//1100)) if cx >= 0 else (-1, 0)
        if c['im'] is not None: ordem.append(i)
    ordem.sort(key=lambda i: (cel[i]['z'], -cel[i]['im'].shape[0], -cel[i]['im'].shape[1])); pk = {True: Paginas(L), False: Paginas(L)}; pag = []; mapa = {}
    for i in ordem:
        c = cel[i]; h, w = c['im'].shape[:2]; n, x, y = pk[c['op']].poe((w+3)//4*4, (h+3)//4*4); k = (c['op'], n)
        if k not in mapa: mapa[k] = len(pag); pag.append(dict(op=c['op'], im=np.zeros((L, L, 4), np.uint8), uso=0))
        q = pag[mapa[k]]; ww, hh = (w+3)//4*4, (h+3)//4*4; q['im'][y:y+hh, x:x+ww] = np.pad(c['im'], ((0, hh-h), (0, ww-w), (0, 0)), 'edge'); q['uso'] += ww*hh; c['pg'], c['u'], c['v'] = mapa[k], x+1, y+1
    for c in cel:
        if c['im'] is None: o = cel[c['ig']]; c['pg'], c['u'], c['v'] = o['pg'], o['u'], o['v']
    return pag
PAK = b'SHK1'
def grava(caminho, F, GG, cel, pag, cons, pronto=None):
    """um ficheiro por fase: cabecalho, grupos, pedacos, indice das paginas e as paginas comprimidas em zlib"""
    P = CONSOLES[cons]; E = '>' if cons in ('wii', 'wiiu') else '<'; os.makedirs(os.path.dirname(caminho), exist_ok=True); corpo = []; idx = b''; vram = []
    for p in pag:
        if 'z' not in p: r, vista = texturas.codifica(p['im'], P['fmt'], not p['op']); p['z'] = zlib.compress(r, 9); p['n'] = len(r); p['vista'] = vista; p['im'] = None
        z = p['z']; idx += struct.pack(E+'IIIBBH', sum(map(len, corpo)), len(z), p['n'], p['op'], 0, P['pagina']); z += b'\0'*(-len(z) % 32); corpo.append(z); vram.append(p['n'])
    g = b''.join(struct.pack(E+'ffffffffffBBHII', *G['prof'], G['x0'], G['topo'], G['gx'], G['gy'], G['periodo'], G['vel'], 0, G['frente'], G['ceu'], len(G['ids']), sum(c['g'] < i for c in cel), sum(c['g'] == i for c in cel)) for i, G in enumerate(GG))
    q = b''.join(struct.pack(E+'IIHHHHHH', c['x'], c['y'], c['w'], c['h'], c['pg'], c['u'], c['v'], 0) for c in cel); cab = struct.pack(E+'4sHHHHIffff', PAK, 1, P['pagina'], len(GG), len(pag), len(cel), F['larg'], F['alto'], *P['dev']); ini = len(cab)+len(g)+len(q)+len(idx)+4; ini += -ini % 32
    with open(caminho, 'wb') as h: h.write(cab+struct.pack(E+'I', ini)+g+q+idx); h.write(b'\0'*(ini-h.tell())); [h.write(z) for z in corpo]
    return vram
def caminho_camera(F):   # posicoes por onde o jogador passa: de um ponto salvo ao outro
    p = F['spawns']; o = []
    for (a, b), (c, d) in zip(p, p[1:]): n = max(1, int(max(abs(c-a), abs(d-b))/500)); o += [(a+(c-a)*k/n, b+(d-b)*k/n) for k in range(n)]
    return [(lim(x-800, 0, F['larg']-1600), lim(y-300, 0, F['alto']-900)) for x, y in o+[p[-1]]]
def visiveis(F, GG, cel, vx, vy, folga=0):
    L = [lente(F, dict(prof=G['prof']), vx, vy) for G in GG]; o = []
    for i, c in enumerate(cel):
        sx, sy, l, b = L[c['g']]; w, h = c['W']*sx, c['H']*sy; x = sx*(c['X']-l); y = 720-sy*(c['Y']-b)
        if (GG[c['g']]['periodo'] or x < 1280+folga and x+w > -folga) and y < 720+folga*.5 and y+h > -folga*.5: o.append((i, x, y, w, h))
    return o
def desenha(F, GG, cel, pag, cons, vx, vy, frente=None):
    P = CONSOLES[cons]; W, H = P['tela']; o = np.zeros((H, W, 4), np.float32); dx, dy = W/1280, H/720
    if cons == '3ds': dx = dy = 1/3
    for i, x, y, w, h in visiveis(F, GG, cel, vx, vy):
        c = cel[i]; G = GG[c['g']]
        if frente is not None and G['frente'] != frente: continue
        per = G['periodo']*escala(F, dict(prof=G['prof']))[0]; xs = [x] if not per else [x%per+k*per for k in range(-2, int(1280/per)+2)]
        for x in xs:
            X0, Y0, X1, Y1 = x*dx, y*dy, (x+w)*dx, (y+h)*dy; a, b, e, d = max(0, int(np.ceil(X0-.5))), max(0, int(np.ceil(Y0-.5))), min(W, int(np.ceil(X1-.5))), min(H, int(np.ceil(Y1-.5)))
            if a >= e or b >= d: continue
            q = pag[c['pg']]['vista'].astype(np.float32); u = c['u']+(np.arange(a, e)+.5-X0)/(X1-X0)*c['w']-.5; v = c['v']+(np.arange(b, d)+.5-Y0)/(Y1-Y0)*c['h']-.5; u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = (u-u0)[None, :, None], (v-v0)[:, None, None]; T = lambda i, j: q[np.clip(j, 0, len(q)-1)[:, None], np.clip(i, 0, len(q)-1)[None]]
            t = (T(u0, v0)*(1-fu)+T(u0+1, v0)*fu)*(1-fv)+(T(u0, v0+1)*(1-fu)+T(u0+1, v0+1)*fu)*fv; o[b:d, a:e] = t+o[b:d, a:e]*(1-t[:, :, 3:]/255)
    return np.clip(np.rint(o[:, :, :3]), 0, 255).astype(np.uint8)
def faz(f, consoles, vista=True):
    feito = {}; rel = []
    for r in dict.fromkeys(CONSOLES[c]['raster'] for c in consoles):
        t0 = time.time(); lst = [c for c in consoles if CONSOLES[c]['raster'] == r]; F, GG, cel = rasteriza(f, lst[0]); t1 = time.time()
        feitas = {}
        for c in lst:
            ch = (CONSOLES[c]['fmt'], CONSOLES[c]['pagina']); guarda = [q['im'] for q in cel]
            if ch not in feitas: feitas[ch] = monta(F, GG, cel, c)
            pag = feitas[ch]; uso = sum(p['uso'] for p in pag)/max(1, len(pag)*CONSOLES[c]['pagina']**2); vram = grava(f'{SAI}{c}/dados/{f}.pak', F, GG, cel, pag, c); cam = caminho_camera(F); mx = 0; mv = 0; md = 0; soma = []; ov = 0
            for x, y in cam:
                V = visiveis(F, GG, cel, x, y, 640); m = sum(vram[p] for p in {cel[i]['pg'] for i, *_ in V}); soma.append(m); U = visiveis(F, GG, cel, x, y); mv = max(mv, len(U)); md = max(md, len({(cel[i]['g'], cel[i]['pg']) for i, *_ in U})); ov = max(ov, sum(max(0, min(1280, a+w)-max(0, a))*max(0, min(720, b+h)-max(0, b)) for _, a, b, w, h in U)/921600)
            R = dict(fase=f, console=c, camadas=len(F['camadas']), grupos=len(GG), pedacos=len(cel), paginas=len(pag), ocupacao=round(uso, 2), mb_pak=round(os.path.getsize(f'{SAI}{c}/dados/{f}.pak')/1e6, 1), mb_tudo=round(sum(vram)/1e6, 1), mb_max=round(max(soma)/1e6, 1), mb_medio=round(sum(soma)/len(soma)/1e6, 1), pedacos_tela=mv, trocas=md, camadas_de_pintura=round(ov, 1), s=round(time.time()-t0)); rel.append(R); print(json.dumps(R), flush=True)
            if vista: x, y = cam[len(cam)//2]; os.makedirs(f'{SAI}{c}/previas', exist_ok=True); Image.fromarray(desenha(F, GG, cel, pag, c, x, y)).save(f'{SAI}{c}/previas/{f}.png')
            for q, im in zip(cel, guarda): q['im'] = im
    return rel
if __name__ == '__main__':
    r = faz(sys.argv[1], sys.argv[2:] or list(CONSOLES)); os.makedirs(AQUI+'/relatorio', exist_ok=True); json.dump(r, open(f'{AQUI}/relatorio/{sys.argv[1]}.json', 'w'))
