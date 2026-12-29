"""Gera as fases 1b (antes do trem), 1b (trem) e 1c (frigorifico) para a versao HTML: python gerar_fases.py [ffmpeg]
Le "Shank the game" (so leitura) e escreve fases.js, retratos.js, cenas/*.mp4 e sons/*.ogg nesta pasta."""
import sys, os, re, json, struct, glob
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode = True
import gerar, slev, vlev, gerar_hud
AQUI, PROJ, JOGO = gerar.AQUI, gerar.PROJ, gerar.JOGO
FASES = {'1a': 'campaign_1a_wrestlingring', '1b1': 'campaign_1b_pretrain', '1b2': 'campaign_1b_train', '1c': 'campaign_1c_meatpacking',
         '2a': 'campaign_2a_brothel', '2b': 'campaign_2b_lovehotel', '2c': 'campaign_2c_redlight', '3c': 'campaign_3c_church', '4a': 'campaign_4a_winecellar', '4c': 'campaign_4c_thevilla',
         'c1': 'coop_1_bikersinabrothel', 'c2': 'coop_1_getthosebikerboys', 'c3': 'coop_5b_retrobutcher', 'c4': 'coop3_5c_church', 'c5': 'coop_5d_themark'}   # c1 a c5: campanha para dois (The Backstory)
LIXO = set('TriggerPath TriggerName ease_predefined ease_duration ease_blend enablepan movieclip track layer PlaceOnGround rotation deltaoffset scale nodeOffset FlagID Notes Description GUID determ StartAnim'.split())

def limpa(x):
    if isinstance(x, float): return int(x) if x == int(x) else round(x, 4)
    if isinstance(x, str): return {'true': True, 'false': False}.get(x, x)
    if isinstance(x, list): return [limpa(v) for v in x]
    nos = [(int(k[4:]), v) for k, v in x.items() if re.fullmatch(r'node\d+', k)]
    d = {k: limpa(v) for k, v in x.items() if k not in LIXO and not re.fullmatch(r'node\d+', k)}
    if nos: d['nos'] = [[*limpa(v['position']), limpa(v.get('zoom', x.get('zoom', 1.0))), *limpa(v.get('pushoffset', [0.0, 0.0])), limpa(v.get('pushfacing', 0.0))] for _, v in sorted(nos, key=lambda z: z[0])]
    return {k: v for k, v in d.items() if v != {} and v != [] and v is not None}

def geometria(n):   # colisoes, areas de corrida na parede do fundo, barras e postes (.slev)
    p = os.path.join(JOGO, 'data-pc', 'levels', n, n + '.slev'); r = slev.parse(p); b = open(p, 'rb').read()
    T = {gerar.sdbm('noclimb'): 1, gerar.sdbm('slipperyRight'): 2, gerar.sdbm('slipperyLeft'): 4}; segs = []
    for s in r['segs']:
        t = struct.unpack('<%dI' % len(s['extra']), struct.pack('<%df' % len(s['extra']), *s['extra']))
        segs.append([round(v) for v in s['p']] + [sum(T.get(v, 0) for v in set(t)) + (8 if s['flag'] else 0)])
    q = r['resto']; k = struct.unpack_from('<I', b, q)[0] if b[q] == 0 else None; q += 1 + b[q] + 0
    u = lambda: struct.unpack_from('<I', b, q)[0]
    q += 16; c = u(); ganchos = [[round(v) for v in struct.unpack_from('<2f', b, q + 4 + 8 * i)] for i in range(c)]; q += 4 + 8 * c; c = u(); q += 4; corridas = [[round(v) for v in struct.unpack_from('<4f', b, q + 16 * i)] for i in range(c)]; q += 16 * c
    barras = []; c = u(); q += 4
    for _ in range(c):
        m = u(); q += 4; P = []; tg = []
        for i in range(m):
            P.append([round(v) for v in struct.unpack_from('<2f', b, q)]); q += 8
            if i < m - 1: k = u(); q += 4; tg += struct.unpack_from('<%dI' % k, b, q); q += 4 * k
        barras.append(dict(p=P, desce=int(gerar.sdbm('slide') in tg)))
    return segs, corridas, barras, ganchos, tons(b, q)

def tons(b, q):   # fim do .slev: transparencia e cor de cada camada conforme a posicao do Shank
    I = struct.unpack_from('<%di' % ((len(b) - q) // 4), b, q); F = struct.unpack_from('<%df' % ((len(b) - q) // 4), b, q); p = 4; R = []
    def props(p): return [round(F[p + 3 + 3 * j], 3) for j in range(11)], p + 34
    while I[p] in (1, 2):
        y0, x0, x1, y1 = I[p + 1:p + 5]; tipo = I[p]; p += 5; dentro = [x0, y0, x1, y1]
        if tipo == 1: P, p = props(p)
        else:
            c = I[p]; p += 1; P = None
            for _ in range(c):
                cheio, a0, b0, b1, a1 = I[p:p + 5]; p += 5
                for _ in range(1 if cheio else 4):
                    v, p = props(p)
                    if cheio: P = v; dentro = [b0, a0, b1, a1]
        if P: R.append(dict(c=int(P[0]), f=[x0, y0, x1, y1], d=dentro, v=[limpa(v) for v in P[3:]]))
        if I[p] != 1: break
        p += 1
    esp = None   # em cada regiao, a sequencia 0, 1, 2 vale para as camadas dos personagens (nao ha cenario na camada 0)
    for r in R:
        k = tuple(r['f']); n = r['c']
        if n == 0 or esp == (k, n): r['c'] = 100 + n; esp = (k, n + 1) if n < 2 else None
        else: esp = None
    return R

def camadas(n):
    L = vlev.parse(os.path.join(JOGO, 'data-pc', 'levels', n, n + '.vlev'))['layers']; m = max((l for l in L if l['z'] == 0), key=lambda l: l['w']); LW, LH = m['w'], m['h']; par = {}
    for l in L:
        rx = max(0, (l['w'] - 1280) / (LW - 1280)); ry = max(0, (l['h'] - 720) / (LH - 720))
        if l['w'] == LW and l['z'] != 0: rx = ry = 808 / (808 + l['z'])
        par[l['id']] = (round(rx, 5), round(ry, 5), l['extra'][0] if l['extra'] else 0, [l['w'], l['h'], round(l['z'], 2)])
    cam = []
    for p in sorted(glob.glob(os.path.join(PROJ, 'estudo', 'camadas', n, 'blocos', '*.json'))):
        c = json.load(open(p)); i = int(re.search(r'camada(-?\d+)', c['nome'])[1])
        d = dict(id=i, nome=c['nome'], w=c['w'], h=c['h'], x0=c['x0'], topo=c['topo'], ex=c['tw'] / 256, ey=c['th'] / 256, rx=par[i][0], ry=par[i][1], prof=par[i][3], b=c['b'])
        if par[i][2]: d['periodo'] = par[i][2]
        cam.append(d)
    return cam, LW, LH

def regioes_camera(x, R):   # 1a: cada regiao empilha a sua camera (o chefe e tratado no jogo)
    if isinstance(x, dict):
        if x.get('Type') == 'spawnregiontrigger':
            for a in x.get('EnterActions', {}).get('_', []) if isinstance(x.get('EnterActions'), dict) else x.get('EnterActions') or []:
                if re.fullmatch('Push(Rail|Positional|Game)Camera', a.get('Type', '')): R.append(dict(r=limpa(x['Region']['Position'] + x['Region']['Size']), c=limpa(a)))
        for v in x.values(): regioes_camera(v, R)
    elif isinstance(x, list):
        for v in x: regioes_camera(v, R)
    return R

def fases():
    S = {}
    for c, n in FASES.items():
        segs, corridas, barras, ganchos, cores = geometria(n)
        if c == '1a': cam, LW, LH = camadas(n); S[c] = dict(larg=LW, alto=LH, prof={q['id']: q['prof'] for q in cam}, cams=regioes_camera(gerar.ler_lua(os.path.join(JOGO, 'data-pc', 'levels', n, n + '.lua')), []), tons=cores, corridas=corridas, barras=barras, ganchos=ganchos, escorrega=[s for s in segs if s[4] & 6]); continue
        cam, LW, LH = camadas(n) if c[0] != 'c' else ([], 0, 0); G = gerar.ler_lua(os.path.join(JOGO, 'data-pc', 'levels', n, n + '.lua')); C = G['Checkpoints']
        ini = C.get('Initial') or C['_'][0]; resto = C.get('_') or C.get('Checkpoints') or [v for k, v in C.items() if k != 'Initial']
        S[c] = dict(nome=n, larg=LW, alto=LH, segs=segs, corridas=corridas, barras=barras, ganchos=ganchos, tons=cores, camadas=cam, acoes=limpa(G['Actions']), pontos=[limpa(ini)] + limpa(resto))
        print(c, len(segs), 'colisoes', corridas and len(corridas), 'corridas', [(b['p'], b['desce']) for b in barras], len(S[c]['acoes']), 'acoes', [p.get('Name') for p in S[c]['pontos']], 'chaves', sorted(G))
    s = 'const NIVEIS=' + json.dumps(S, separators=(',', ':'), ensure_ascii=False) + ';\n'
    open(os.path.join(AQUI, 'fases.js'), 'w', encoding='utf-8').write(s); print('fases.js', len(s) // 1024, 'KB')

RET = {'ak47': 'thug/med_thug_green_pinkshirt', 'granadeiro': 'thug/med_thug_greenhatblkshirt', 'garra': 'thug/med_thug_beardyellocamo', 'mini': 'thug/lrg_thug_blonderedshirt', 'l_investida': 'thug/lrg_luchador_bald_creamsuit', 'l_socos': 'thug/lrg_luchador_masked',
       's_boina': 'security/med_security_beretstache', 's_quepe': 'security/med_security_milithatpointnose', 's_bege': 'security/lrg_security_browntanshirt', 's_verde': 'security/lrg_security_orangegreencamo', 'caoPula': 'dog/dog_lightbrown', 'caoBote': 'dog/dog_brown', 'jipe': 'bosses/jeep', 'acougueiro': 'bosses/butcher'}
def retratos():
    s = '// gerado por gerar_fases.py. Uso local: nao partilhar.\nObject.assign(HUDO.retratos, ' + json.dumps({k: gerar_hud.uri(os.path.join(JOGO, 'data', 'textures', 'ui', 'profiles', f + '.png')) for k, f in RET.items()}) + ');\n'
    open(os.path.join(AQUI, 'retratos.js'), 'w', encoding='utf-8').write(s); print('retratos.js', len(s) // 1024, 'KB')

SONS = [('effects.fsb', a, b) for a, b in [
    ('Shotgun_Arm.wav', 'doze_arma'), ('Shotgun_Reload.wav', 'doze_recarga'), ('Machete_Swipe1.wav', 'machete1'), ('Machete_Swipe2.wav', 'machete2'), ('slice_machete_v2.wav', 'machete_hit'),
    ('Minigun_RevUp.wav', 'mini_sobe'), ('Minigun_RevDown.wav', 'mini_desce'), ('Minigun_Shoot_V3.wav', 'mini_tiro'), ('GrenadeLauncher_Arm.wav', 'lanca_arma'), ('GrenadeLauncher_Shoot1.wav', 'lanca_tiro'), ('rocketlauncherarm_shootV2.wav', 'foguete_tiro'), ('RocketLauncherRocket_Fly_v2.wa', 'foguete_voa'),
    ('IMP_CrateBreak.wav', 'caixa_quebra'), ('IMP_GlassBreak.wav', 'vidro'), ('Prop_MeatGrind.wav', 'moedor'), ('Movement_WallRunStep1.wav', 'passo_parede1'), ('Movement_WallRunStep2.wav', 'passo_parede2'), ('Movement_ShimmyAttach_v2.wav', 'barra'), ('Movement_ShimmyJump_v2.wav', 'barra_pula'), ('Movement_PoleHangAttach.wav', 'poste'), ('Movement_PoleSwitch1.wav', 'poste_troca'), ('Generic_WallSlideV2.ogg', 'escorrega'),
    ('Butcher_ChainSwing1.wav', 'corrente1'), ('Butcher_ChainSwing2.wav', 'corrente2'), ('Butcher_ChainHitsMeat.wav', 'corrente_carne'), ('Butcher_CarcassLand.wav', 'carne_cai'), ('Butcher_ChainTwirl.wav', 'corrente_gira'), ('FistChain_Choke1.wav', 'enforca1'), ('FistChain_Choke2.wav', 'enforca2'), ('Butcher_Choked_01_choke sound.', 'engasga'),
    ('Butcher_ChainStuckGrunt1.wav', 'preso1'), ('Butcher_Grunt_03_rrrrahhh.wav', 'acou_golpe'), ('Butcher_Growl_01_rrrrrr.wav', 'acou_rosna'), ('Butcher_Banter_04_evil laugh.w', 'acou_ri'), ('Butcher_YellAngry_03.wav', 'acou_grito'), ('Shank_DeathMeatgrinder_01.wav', 'shank_moido'), ('MediumGoon_DeathMeatgrinder_01', 'medio_moido'), ('Hit_Blocked1_V2.wav', 'escudo')]] + [('streaming_bank.fsb', a, b) for a, b in [
    ('amb_wind.wav', 'amb_vento'), ('Prop_TrainOnTracks.wav', 'amb_trem'), ('MeatPacking_Ambience.wav', 'amb_frigorifico'),
    ('City_part1_Final.wav', 'musica_city1'), ('City_part2_Final.wav', 'musica_city2'), ('City_part3_Final.wav', 'musica_city3'), ('City_part4_Final.wav', 'musica_city4'), ('City_part4b_Final.wav', 'musica_city4b'), ('City_part5_Final.wav', 'musica_city5'), ('City_part5b_Final.wav', 'musica_city5b'), ('City_part5c_Final.wav', 'musica_city5c'),
    ('Train_Part1_Mix_Final.wav', 'musica_train1'), ('Train_Part2_Mix_Final.wav', 'musica_train2'), ('Train_Part3_Mix_Final.wav', 'musica_train3'), ('Train_Part4_Mix_Final.wav', 'musica_train4'), ('Train_Part5_Mix_Final.wav', 'musica_train5'), ('Train_Part5b_Mix_Final.wav', 'musica_train5b'), ('Train_Part6_Percussion_Mix_Fin', 'musica_train6'),
    ('MeatPacking_Part1.wav', 'musica_meat1'), ('MeatPacking_Part2.wav', 'musica_meat2'), ('MeatPacking_Part3.wav', 'musica_meat3'), ('MeatPacking_Part4.wav', 'musica_meat4'), ('MeatPacking_Part5.wav', 'musica_meat5'), ('MeatPacking_Part6.wav', 'musica_meat6'), ('MeatPacking_Part6b.wav', 'musica_meat6b'),
    ('Boss-Generic_Part1.wav', 'musica_boss1'), ('Boss-Generic_Part2.wav', 'musica_boss2'), ('Boss-Generic_Part3.wav', 'musica_boss3'), ('Boss-Generic_Part3b.wav', 'musica_boss3b')]]

if __name__ == '__main__':
    ff = sys.argv[2] if len(sys.argv) > 2 else 'ffmpeg'; q = sys.argv[1] if len(sys.argv) > 1 else 'tudo'
    if q in ('tudo', 'dados'): fases(); retratos()
    if q in ('tudo', 'sons'): gerar.SONS[:] = SONS; gerar.sons(ff)
    if q == 'coop': gerar.CENAS.clear(); gerar.CENAS.update({**{n: 26 for n in '5a_01 5a_03 5a_04 5a_05 5b_01 5b_02 5b_04 5b_05 5c_01 5c_02 5c_03 5d_01 5d_08 5d_09'.split()}, '5d_02': None}); gerar.cenas(ff)
    if q in ('tudo', 'cenas', 'novas'):
        gerar.CENAS.clear(); gerar.CENAS.update({**{n: 26 for n in '2a_01 2a_04 2a_05 2b_02_0 2b_02_1 2b_03 2b_04 2c_01 2c_04 2c_05 3c_01 3c_03 3c_07 3c_08 4a_01 4a_02 4c_04 4c_05 4c_06 4c_07 toro_intro_Movie'.split()}, **{n: None for n in '2a_02 2c_02 2c_03_0 2c_03_1 2c_03_2 3c_02 3c_06 toro_intro_scene1 toro_intro_scene1A'.split()}} if q == 'novas' else {'1b_02': None, '1b_03': 26, '1b_04': 26, '1b_05': 26, '1c_01': 26, '1c_02': 26, '1c_03': 26}); gerar.cenas(ff)
