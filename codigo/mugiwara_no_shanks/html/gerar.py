"""Gera os dados da fase 1a para a versão HTML: python gerar.py <dados|cenas|sons> [ffmpeg]
Lê a pasta do jogo (SHANK_JOGO, só leitura) e escreve nivel1a.js e sons/*.ogg nesta pasta."""
import sys, os, re, json, struct, glob, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); PROJ = os.path.dirname(AQUI)
sys.path.insert(0, os.path.join(PROJ, 'tools'))
import slev, som
JOGO = os.environ['SHANK_JOGO']; N = 'campaign_1a_wrestlingring'
BASE = os.path.join(JOGO, 'data-pc', 'levels', N, N)

def sdbm(s):
    h = 0
    for c in s.lower().encode(): h = (c + (h << 6) + (h << 16) - h) & 0xffffffff
    return h

# ---------- script da fase (tabelas Lua) ----------
def ler_lua(p):
    t = re.sub(r'--[^\n]*', '', open(p, encoding='latin1').read())
    tok = re.findall(r'"(?:[^"\\]|\\.)*"|[{}=,\[\]]|[^\s{}=,\[\]"]+', t); i = 0
    def val():
        nonlocal i
        k = tok[i]; i += 1
        if k == '{':
            L, D = [], {}
            while tok[i] != '}':
                if tok[i] == ',': i += 1
                elif tok[i] == '[': c = tok[i + 1].strip('"'); i += 4; D[c] = val()
                elif tok[i + 1] == '=': c = tok[i]; i += 2; D[c] = val()
                else: L.append(val())
            i += 1
            if D and L: D['_'] = L
            return D or L
        if k[0] == '"': return k[1:-1]
        try: return float(k)
        except ValueError: return k
    G = {}
    while i < len(tok): c = tok[i]; i += 2; G[c] = val()
    return G

def fase():
    noclimb = sdbm('noclimb'); segs = []
    for s in slev.parse(BASE + '.slev')['segs']:
        tags = struct.unpack('<%dI' % len(s['extra']), struct.pack('<%df' % len(s['extra']), *s['extra']))
        segs.append([round(v) for v in s['p']] + [int(noclimb in tags)])
    ini, vidas, granadas, fatal, limites = [], [], [], [], {}
    def anda(x, reg):
        if isinstance(x, dict):
            t = x.get('Type')
            if t == 'spawncharacter': ini.append(dict(t=x['Attributes'], x=round(x['Position'][0]), y=round(x['Position'][1]), r=reg))
            elif t == 'spawnprop' and x.get('proptype') == 'health_pickup': vidas.append([round(v) for v in x['offset']])
            elif t == 'spawnprop' and x.get('proptype') == 'grenadepickup': granadas.append([round(v) for v in x['offset']])
            elif t == 'addareaeffect' and x['fatal'] == 'true': fatal.append([round(v) for v in x['lower'] + x['upper']])
            elif t == 'setbounds' and reg and 'p1' in x: limites.setdefault(reg[0], [round(x['p1'][0]), round(x['p2'][0])])
            if t == 'spawnregiontrigger': reg = [round(v) for v in x['Region']['Position'] + x['Region']['Size']]
            for v in x.values(): anda(v, reg)
        elif isinstance(x, list):
            for v in x: anda(v, reg)
    anda(ler_lua(BASE + '.lua'), None)
    # paralaxe: janela de 1212 x 727,27 unidades do nível
    import vlev
    L = vlev.parse(BASE + '.vlev')['layers']; m = max((l for l in L if l['z'] == 0), key=lambda l: l['w']); r = lambda v, t, j: round(max(0, (v - j) / (t - j)), 5); par = {l['id']: (r(l['w'], m['w'], 1212), r(l['h'], m['h'], 8000 / 11)) for l in L}
    cam = []
    for p in sorted(glob.glob(os.path.join(PROJ, 'estudo', 'camadas', N, 'blocos', '*.json'))):
        c = json.load(open(p)); i = int(re.search(r'camada(-?\d+)', c['nome'])[1])
        cam.append(dict(id=i, nome=c['nome'], w=c['w'], h=c['h'], x0=c['x0'], topo=c['topo'], ex=c['tw'] / 256, ey=c['th'] / 256, rx=par[i][0], ry=par[i][1], b=c['b']))
    d = dict(nome=N, segs=segs, camadas=cam, inimigos=ini, vidas=vidas, granadas=granadas, fatal=fatal, limites=limites, cabos=[cabo()])
    open(os.path.join(AQUI, 'nivel1a.js'), 'w', encoding='utf-8').write('const NIVEL1A=' + json.dumps(d, separators=(',', ':')) + ';\n')
    print(len(segs), 'colisões,', len(cam), 'camadas,', len(ini), 'inimigos,', len(vidas), 'vidas,', len(granadas), 'caixas de granadas,', len(fatal), 'áreas fatais; limites', limites)

def cabo():   # logo a seguir à câmara de abertura do .slev: quantidade + pontos (x1, y1, x2, y2)
    d = open(BASE + '.slev', 'rb').read(); o = d.index(b'_animatic.lua\0') + 14 + 12 + 4   # 3 floats e 1 campo
    o = d.index(struct.pack('<ff', 16656, 2304)) + 6 * 8 + 4
    return [round(v) for v in struct.unpack_from('<4f', d, o)]

SONS = [('effects.fsb', a, b) for a, b in [
    ('Sword_Swipe1.wav', 'faca1'), ('Sword_Swipe2.wav', 'faca2'), ('ATK_ChainsawSwipe1.wav', 'serra1'), ('ATK_ChainsawSwipe2.wav', 'serra2'),
    ('IMP_SawHit1.wav', 'serra_hit1'), ('IMP_SawHit2.wav', 'serra_hit2'), ('ATK_PistolShoot_V3.wav', 'tiro'), ('sliceHit1.ogg', 'corte1'), ('sliceHit2.ogg', 'corte2'),
    ('IMP_PunchHit1.wav', 'soco'), ('Generic_DodgeRoll_1.ogg', 'rolar'), ('Generic_JumpFromAir_1V3.ogg', 'salto2'), ('Generic_JumpFromGround_1V3.ogg', 'salto'),
    ('Generic_LandOnGround_1V2.ogg', 'cair'), ('MOV_WallJump1.wav', 'parede'), ('Dog_Bark1.wav', 'cao'), ('Dog_Hit1.wav', 'cao_dor'), ('Hit_BiteDog1.wav', 'mordida'),
    ('Butcher_PainShort_01_ohhh.wav', 'chefe_dor'), ('Butcher_YellAngry_02.wav', 'chefe_grito'), ('LargeGoon_Death_01.wav', 'grande_morte'),
    ('ATK_GrenadeThrow_V2.wav', 'granada_joga'), ('Grenade_Bounce1_V2.wav', 'quica1'), ('Grenade_Bounce2_V2.wav', 'quica2'), ('Grenade_Bounce3_V2.wav', 'quica3'), ('ATK_PistolReload.wav', 'pega'), ('ATK_PistolArm.wav', 'arma'), ('Grapple_Grab.wav', 'agarra'), ('Grapple_Break.wav', 'agarra_fim'), ('IMP_PunchHit2.wav', 'soco2'),
    ('ATK_Punch1.wav', 'golpe'), ('Hit_Blocked1_V2.wav', 'bloqueio'), ('Generic_Parry_1.ogg', 'contra'), ('Movement_Deke1.wav', 'esquiva'), ('Dog_Growl1.wav', 'rosna'), ('LargeGoon_YellAngry_02.wav', 'grande_grito'),
    ('MediumGoon_Death_01.wav', 'morte1'), ('MediumGoon_Death_02.wav', 'morte2')]] + [('streaming_bank.fsb', a, b) for a, b in [
    ('Shank_Grunt_05.wav', 'shank1'), ('Shank_Grunt_17.wav', 'shank2'), ('MediumGoon_Pain_10.wav', 'dor1'), ('MediumGoon_Pain_14.wav', 'dor2'),
    ('Hazard_Explosion1_V2.wav', 'explode1'), ('Hazard_Explosion2_V2.wav', 'explode2'), ('Hazard_Explosion3_V2.wav', 'explode3')]]

def sons(ff):
    out = os.path.join(AQUI, 'sons'); os.makedirs(out, exist_ok=True); B = {}; n = 0
    for f, a, b in SONS:
        if f not in B: B[f] = som.ler_fsb(os.path.join(JOGO, 'data-pc', 'bootstrap', 'sound', f))
        k = som.achar(B[f], a) or som.achar(B[f], a[:29])
        if not k: print('som não encontrado:', a); continue
        q = ['-ac', '2', '-ar', '44100', '-q:a', '4'] if b.startswith('musica') else ['-ac', '1', '-ar', '32000', '-q:a', '4']
        r = subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'mp3', '-i', 'pipe:0'] + q + ['-c:a', 'libvorbis', os.path.join(out, b + '.ogg')], input=som.tramas(B[f][k]['dados']))
        n += r.returncode == 0
    print(n, 'de', len(SONS), 'sons')

# tela cheia: 02 abre a fase, 06 porta do ringue, 07 morte do chefe; 03 e 04 são quadros de 40% da tela, por isso menores
CENAS = {'1a_02': 27, '1a_03': None, '1a_04': None, '1a_06': 25, '1a_07': 25}

def cena(ff, nome):   # data/movies/*.usm: vídeo MPEG-1 e áudio ADX em blocos @SFV e @SFA
    b = open(os.path.join(JOGO, 'data', 'movies', nome + '.usm'), 'rb').read(); i = 0; v = bytearray(); a = bytearray()
    while i + 32 <= len(b):
        t = b[i:i + 4]; n = int.from_bytes(b[i + 4:i + 8], 'big'); fim = i + 8 + n - int.from_bytes(b[i + 10:i + 12], 'big')
        if b[i + 15] & 3 == 0 and t in (b'@SFV', b'@SFA'): (v if t == b'@SFV' else a).extend(b[i + 8 + b[i + 9]:fim])
        i += 8 + n
    crf = CENAS[nome]; tam = ['-crf', str(crf)] if crf else ['-vf', 'scale=768:312', '-crf', '24']
    with tempfile.TemporaryDirectory() as d:
        V, A = os.path.join(d, 'v.m1v'), os.path.join(d, 'a.adx')
        for f, x in ((V, v), (A, a)):
            with open(f, 'wb') as s: s.write(x)
        subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-y', '-r', '30', '-i', V, '-i', A, '-c:v', 'libx264', '-preset', 'medium', *tam, '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '3.1',
                        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', os.path.join(AQUI, 'cenas', nome + '.mp4')], check=True)
    return nome

def cenas(ff):
    os.makedirs(os.path.join(AQUI, 'cenas'), exist_ok=True)
    with ThreadPoolExecutor(2) as p: print('cenas prontas:', ', '.join(p.map(lambda n: cena(ff, n), CENAS)))

if __name__ == '__main__':
    ff = sys.argv[2] if len(sys.argv) > 2 else 'ffmpeg'; {'dados': fase, 'cenas': lambda: cenas(ff), 'sons': lambda: sons(ff)}[sys.argv[1]]()
