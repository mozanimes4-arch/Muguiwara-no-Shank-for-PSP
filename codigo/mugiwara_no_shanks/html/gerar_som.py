"""Sons e musicas ligados aos acontecimentos do original: python gerar_som.py [ffmpeg]
Le shank.fev (definicoes e partitura) e commonpresentation.lua; escreve somdados.js e sons/*.ogg."""
import sys, os, re, json, struct, glob
sys.dont_write_bytecode = True
import gerar, gerar_grafos as g
PASTA = os.path.join(gerar.JOGO, 'data-pc', 'bootstrap', 'sound'); b = open(os.path.join(PASTA, 'shank.fev'), 'rb').read()
u = lambda p: struct.unpack_from('<I', b, p)[0]
def definicoes():
    D = {}; at = None; p = 0
    while p < 219600:
        n = u(p)
        if 4 < n < 120 and b[p + 3 + n] == 0 and re.fullmatch(rb'[\x20-\x7e]+', b[p + 4:p + 3 + n]):
            t = b[p + 4:p + 3 + n].decode(); p += 4 + n
            if t.lower().endswith(('.wav', '.ogg', '.mp3', '.aif')):
                if at and t.split('/')[-1] not in D[at]: D[at].append(t.split('/')[-1])
            elif t.startswith('/'): at = t[1:].lower(); D.setdefault(at, [])
        else: p += 1
    return {k: v for k, v in D.items() if v}
def curto(w):   # City_part4b_Final.wav -> city4b
    w = re.sub(r'\.wav$', '', w); m = re.match(r'(.+?)_[Pp]art(\d\w*?)(_.*)?$', w); return re.sub(r'\W', '', m[1].replace('MeatPacking', 'meat').replace('Boss-Generic', 'boss').lower()) + m[2] if m else re.sub(r'\W', '', w.replace('_BNC', '').lower())
def partitura():
    p = b.find(b'entl', 219650); fim = p - 4 + u(p - 4); q = b.find(b'1-A_Ambient', p); N = [x.decode() for x in b[q:fim].split(b'\0') if x]; CUE = {u(q - 4 * len(N) + 4 * j): n for j, n in enumerate(N)}
    LK = {}; i = b.find(b'lnkh', 219000)
    for m in re.finditer(b'lnk (?s:.{4})lnkd', b[219000:]):
        z = m.start() + 219000; t = u(z - 4); c = b.find(b'cms ', z, z + t + 90); prox = b.find(b'lnkd', z + 12)
        LK[u(z + 12)] = (u(z + 16), CUE.get(u(c + 9)) if 0 < c < prox else None)
    SL = {}
    for m in re.finditer(b'lfsd', b[219000:]): z = m.start() + 219000; k = struct.unpack_from('<H', b, z + 8)[0]; SL[u(z + 4)] = [u(z + 10 + 4 * j) for j in range(k)]
    z = b.find(b'str ', 231000); k = u(z + 4); off = [u(z + 8 + 4 * j) for j in range(k)]; base = z + 8 + 4 * k; base += 4 if b[base + off[0]:base + off[0] + 5] != b'music' and b[base + 4:base + 9] == b'music' else 0
    W = [b[base + o:b.index(b'\0', base + o)].decode().replace('\\', '/').split('/')[-1] for o in off]
    z = b.find(b'smpm', 233000); SEG = {u(z + 8 + 12 * j): curto(W[u(z + 16 + 12 * j)]) for j in range(u(z + 4))}; ONDA = {curto(w): w for w in W}
    SC = b.find(b'scnd', 219000); C2 = {u(SC + 14 + 8 * j): CUE.get(u(SC + 10 + 8 * j)) for j in range(struct.unpack_from('<H', b, SC + 8)[0])}; TEMA = {}; Z = [m.start() + 219000 for m in re.finditer(b'thmd', b[219000:])]
    for z in Z:   # inicio do tema e a pista que o chama
        TEMA[C2.get(u(z + 4))] = u(z + 23)
    P = {}
    for tema, s0 in TEMA.items():
        fila = [s0]; visto = set()
        while fila:
            s = fila.pop(0)
            if s in visto or s not in SEG: continue
            visto.add(s); L = [LK[l] for l in SL.get(s, []) if l in LK]; livre = next((SEG.get(t) for t, c in L if not c), None); por = {c: SEG[t] for t, c in L if c and t in SEG}
            if SEG[s] not in P or s == s0: P[SEG[s]] = [tema, livre or SEG[s], por]
            fila += [t for t, c in L if not c]
    return P, ONDA, TEMA
def eventos():
    L = g.lua(); G = L.G; G['ReIndexTable'] = lambda k, t: t; L.carrega('commonpresentation.lua'); L.carrega('cooppresentation.lua')
    for f in sorted(glob.glob(os.path.join(gerar.JOGO, 'data', 'defaultpresentation_*.lua'))):
        try: L.carrega(os.path.basename(f).lower())
        except Exception as e: print('apresentacao', f, e)
    E = {}
    for k, v in G.items():
        if not k.startswith('GenericEvents') or not isinstance(v, dict): continue
        for x in v.values():
            x = g.simples(x)
            if isinstance(x, list) and x and x[0] == 'DoGenEvent': E.setdefault(x[1].lower(), x[2] if len(x) > 2 else [])
    return E
def usados():
    R = open(os.path.join(gerar.AQUI, 'grafos.js'), encoding='utf8').read(); N = open(os.path.join(gerar.AQUI, 'fases.js'), encoding='utf8').read()
    S = {m[1].lower() for m in re.finditer(r'\["GenEvent(?:Bone)?","(\w+)"', R)} | {m[1].lower() for m in re.finditer(r'\["AddTagWatch","\w+","(\w+)"', R)} | {m[1].lower() for m in re.finditer(r'"Type":"genevent","name":"([^"]+)"', N)} | {m[1].lower() for m in re.finditer(r'"name":"([^"]+)","Type":"genevent"', N)}
    return S | set('cassandra_music playmusiccuepriest cesar_part2 cesar_part3 uzi uzi_arm uzi_reload sword_swipe hitbysword chainfist_swipe chainfist_hit minigun_start minigun_stop ceiling_break dome_break glassbreak barrelbreak rockfall bats dove_explode window_break toro_roar coop_slam start_pounce coopfancymovestart coopfancymovestop start_coop_special end_coop_special mediumgoon_choked mediumgoon_choked_stop mediumgoon_death mediumgoon_deathmeatgrinder mediumgoon_painfire mediumgoon_painlong mediumgoon_yellfalling reloadpistols'.split())
FICAM = {'PlaySound', 'PlayLoopingSound', 'StopLoopingSound', 'PlayInstantMusicCue', 'StartMusicCue', 'StopMusicCue', 'PushZoomCamera', 'PopCamera', 'SetSimSpeed', 'ShakeCamera', 'ShakeCameraHorizontal', 'ShakeCameraVertical', 'SpawnEffect', 'SpawnFollowingEffect', 'KillFollowingFX', 'FlashCharacter', 'StartZoomBlur', 'EndZoomBlur', 'FlashScreen'}
ALIAS = {'taser': 'Taser_1 Taser_2_V2 Taser_3', 'denny_banter': 'Denny_Banter_01 Denny_Banter_02', 'butcher_throwoff': 'Butcher_GruntLong_03_uhnn ahh', 'chainfist_hit': 'FistChain_Hit1 FistChain_Hit2 FistChain_Hit3', 'chainfist_swipe': 'FistChain_Swipe1_v2 FistChain_Swipe2_v2 FistChain_Swipe3_v2', 'mello_walk1': 'Mello_sp_89_90', 'mello_walk2': 'Mello_sp_91', 'mello_phonecall': 'Mello_sp_106_107_108', 'church_praying': 'Church_SinglePraying', 'church_tower': 'Church_InsideAmbience', 'cesar_painlong': 'Cesar_Pain_04 Cesar_Pain_05', 'parry_break': 'Grapple_Break', 'shotgunfire': 'GunRifleSingle_LTL2.99', 'redlight_stripperambience': 'Fetish_StripperAmbience', 'torochargebreathing': 'Bodyguard_HeavyBreath', 'torogroundhitpre': 'MOV_ToroGroundHit_Charge_V2', 'city_nightcrowd': 'amb_night_city', 'knifeswipe': 'ATK_Lunge', 'wrestlingarena_crowddin': 'Wrestling_CrowdDin1 Wrestling_CrowdDin2', 'wrestlingarena_shoutblood': 'Wrestling_ShoutBloodBloodBlood'}   # nomes de acontecimento diferentes dos ficheiros
MUSICAS = re.compile(r'^(redlight|church|tunnel|villa|cassandraboss|cesar|priestboss|biker|genericboss)\d')
if __name__ == '__main__':
    D = definicoes(); P, ONDA, T = partitura(); E = eventos(); ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
    B = {f: gerar.som.ler_fsb(os.path.join(PASTA, f)) for f in ('effects.fsb', 'streaming_bank.fsb')}; ARQ = {}; pul = set(); SOM = {}
    FIM = {}
    for k, v in D.items(): FIM.setdefault(k.split('/')[-1], v)
    def ficheiros(c):   # caminho do som -> ficheiros .ogg
        c = c.lower(); L = D.get(c) or FIM.get(c.split('/')[-1]) or [w + '.wav' for w in ALIAS.get(c.split('/')[-1], '').split()]; R = []
        for w in L:
            for f in B:
                k = gerar.som.achar(B[f], w) or gerar.som.achar(B[f], w[:29])
                if k is not None and k is not False: n = 'k_' + re.sub(r'\W+', '_', re.sub(r'\.\w+$', '', w)).lower(); ARQ[n] = (f, w); R.append(n); break
        if not R: pul.add(c)
        return R
    US = usados(); sem = sorted(e for e in US if e not in E)
    for e in sorted(US & set(E)):
        A = []
        for a in E[e]:
            if not isinstance(a, list) or a[0] not in FICAM: continue
            if a[0] in ('PlaySound', 'PlayLoopingSound', 'StopLoopingSound'):
                s = ficheiros(a[1])
                if s: A.append([{'PlaySound': 'som', 'PlayLoopingSound': 'laco', 'StopLoopingSound': 'cala'}[a[0]], s])
            else: A.append(a)
        if A: SOM[e] = A
    MU = {p: v for p, v in P.items() if MUSICAS.match(p)}
    o = '// gerado por gerar_som.py a partir de shank.fev e commonpresentation.lua. Uso local: nao partilhar.\nconst PARTITURA2=' + json.dumps(MU, separators=(',', ':')) + ',SOMEV=' + json.dumps(SOM, separators=(',', ':')) + ';\n'
    open(os.path.join(gerar.AQUI, 'somdados.js'), 'w', encoding='utf-8').write(o); print('somdados.js', len(o) // 1024, 'KB;', len(SOM), 'acontecimentos;', len(ARQ), 'sons;', len(MU), 'partes de musica'); print('sem definicao:', sem); print('som nao achado:', sorted(pul))
    print('efeitos:', sorted({a[1] for v in SOM.values() for a in v if a[0] in ('SpawnEffect', 'SpawnFollowingEffect')}))
    EXTRA = {'taser1': 'Taser_1', 'falcone_grito1': 'Falcone_Grunt_02', 'falcone_grito2': 'Falcone_Grunt_04', 'falcone_grito3': 'Falcone_Grunt_05', 'falcone_dor1': 'Falcone_PainShort_01', 'falcone_dor2': 'Falcone_PainShort_02', 'falcone_dor3': 'Falcone_PainShort_06', 'falcone_dor4': 'Falcone_PainShort_09', 'falcone_longa1': 'Falcone_PainLong_02', 'falcone_longa2': 'Falcone_PainLong_05', 'falcone_raiva': 'Falcone_YellAngry_01', 'falcone_queda': 'Falcone_YellFalling_02', 'caixa_barril': 'wine_barrel_break', 'morcegos': 'bats', 'desaba': 'Hazard_DebrisFalling_v2', 'treme_chao': 'Prop_GroundRumble', 'espada1': 'Sword_Swipe1', 'espada2': 'Sword_Swipe2', 'espada3': 'Sword_Swipe3', 'espada_hit': 'slice_sword_v3', 'uzi_tiro': 'Uzi_Shoot', 'uzi_arma': 'Uzi_Arm', 'uzi_recarga': 'Uzi_Reload', 'punho1': 'FistChain_Swipe1_v2', 'punho2': 'FistChain_Swipe2_v2', 'punho_hit1': 'FistChain_Hit1', 'punho_hit2': 'FistChain_Hit2', 'punho_joia': 'FistChain_Jingle1', 'chamas': 'Item_FlamethrowerFlame', 'chamas_liga': 'FlamethrowerStart_V2', 'moca_dor1': 'GirlGoon_Pain_01', 'moca_dor2': 'GirlGoon_Pain_03', 'moca_morte': 'GirlGoon_Death_02', 'escorrega_pedra': 'Movement_WallScrape_Rock_V2'}
    if 'sons' in sys.argv: gerar.SONS[:] = [(f, w, n) for n, (f, w) in ARQ.items()] + [('streaming_bank.fsb', ONDA[p], 'musica_' + p) for p in MU] + [*[(next(f for f in B if gerar.som.achar(B[f], w + '.wav') or gerar.som.achar(B[f], w)), w + '.wav', n) for n, w in EXTRA.items()], ('streaming_bank.fsb', 'Church_InsideAmbience.wav', 'amb_igreja'), ('streaming_bank.fsb', 'Fetish_StripperAmbience.wav', 'amb_bordel'), ('streaming_bank.fsb', 'amb_night_city.wav', 'amb_noite'), ('streaming_bank.fsb', 'amb_cellar_fire.wav', 'amb_adega'), ('streaming_bank.fsb', 'Hacienda_DayAmbience.wav', 'amb_vila')]; gerar.sons(ff)