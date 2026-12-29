"""Elenco das fases 2a a 4c: python gerar_elenco.py
Le os atributos de cada personagem de "Shank the game" (so leitura) e escreve elenco.js (pecas, vida, nivel, nomes e retratos)."""
import sys, os, re, json
sys.dont_write_bytecode = True
import gerar, gerar_hud, gerar_grafos as g
EST = os.path.join(gerar.PROJ, 'estudo', 'personagens')
P = {f[:-3].lower(): f[:-3] for f in os.listdir(os.path.join(EST, 'pecas'))}; A = {f[:-3].lower(): f[:-3] for f in os.listdir(os.path.join(EST, 'anims'))}
FAM = [('swatboss_support', 'pistola'), ('large.*fists', 'socos'), ('large.*charger', 'investida'), ('large.*ram$', 'ariete'), ('large.*minigun', 'mini'), ('large.*shieldbaton', 'escudo'), ('large.*shieldshotgun', 'escudodoze'), ('large.*flamethrower', 'chamas'), ('large.*grenadelauncher', 'lanca'), ('large.*grappler', 'grande'),
       ('girl_citizen', 'cidada'), ('girl.*_bo', 'bo'), ('girl.*_uzi', 'uzi'), ('knifepistol|batonpistol', 'bastao'), ('ak47', 'ak47'), ('pistol', 'pistola'), ('mach', 'machete'), ('grenade', 'granadeiro'), ('grappler', 'garra'), ('knife', 'faca')]
CHEFES = 'boss_cassandra boss_mello boss_gimp boss_priest boss_toro boss_cesar boss_biker_fat boss_biker_skinny boss_masked_butcher boss_swat boss_bodyguard'.split()
def nomes(x, R):
    if isinstance(x, dict):
        for k, v in x.items():
            if k == 'Attributes' and isinstance(v, str): R.add(v)
            nomes(v, R)
    elif isinstance(x, list):
        for v in x: nomes(v, R)
    return R
N = json.loads(open(os.path.join(gerar.AQUI, 'fases.js'), encoding='utf8').read().split('const NIVEIS=')[1].rstrip().rstrip(';'))
U = sorted(nomes([[N[f]['acoes'], N[f]['pontos']] for f in ('2a', '2b', '2c', '3c', '4a', '4c', 'c1', 'c2', 'c3', 'c4', 'c5')], set())); E = {}; RET = {}; falta = set()
for n in U:
    if re.search('thug|security|^dog', n): continue
    L = g.lua(); L.G['MergeAttributes'] = lambda a, b: g.junta(a, b); L.carrega('attributes/characters/' + n + '.lua'); a = L.G.get(n)
    if not a: falta.add(n); continue
    v = a['Viz']; fontes = [os.path.basename(str(q).replace('\\', '/')).split('.')[0].lower() for q in v['Sources'].values()]; pec = []; an = []
    for q in fontes:
        c = q if q in P else q + '_source' if q + '_source' in P else None
        if c and P[c] not in pec: pec.append(P[c])
        if q in A and not (c and q == c and re.search('source$|^(med|lrg|girl)_', q) and q not in ('girl_bo_basic', 'girl_uzi_basic')): an.append(A[q])
        elif not c: falta.add(n + ':' + q)
    r = os.path.basename(str(v.get('ProfileTexture')).replace('\\', '/')).split('.')[0].lower(); f = os.path.join(gerar.JOGO, 'data', 'textures', 'ui', 'profiles', *re.split(r'[\\/]', str(v.get('ProfileTexture')).split('rofiles')[-1])[1:])
    if os.path.exists(f): RET.setdefault('r_' + r, f)
    else: falta.add('retrato ' + f); r = ''
    E[n] = dict(b=n if n in CHEFES else next(t for e, t in FAM if re.search(e, n)), p=pec, a=an, hp=a['Combat'].get('MaxHealth'), n=3 if '_3.lua' in str(a['StateGraph'].get('StateFile')) else 2, ret='r_' + r)
    h = v.get('HudNames'); h = list(h.values()) if isinstance(h, dict) else None
    if h and n.startswith('girl'): E[n]['nomes'] = h
    if n in CHEFES: E[n]['nome'] = h[0] if h else 'SWAT' if n.startswith('med') else str(v.get('Name') or v.get('HudName')); print(n, h, {k: a['Combat'][k] for k in a['Combat']}, a['Physics'] if 'Physics' in a else '')
s = '// gerado por gerar_elenco.py. Uso local: nao partilhar.\nconst ELENCO=' + json.dumps(E, separators=(',', ':')) + ';\nObject.assign(HUDO.retratos,' + json.dumps({k: gerar_hud.uri(f) for k, f in RET.items()}) + ');\n'
open(os.path.join(gerar.AQUI, 'elenco.js'), 'w', encoding='utf-8').write(s); print('elenco.js', len(s) // 1024, 'KB', len(E), 'personagens', len(RET), 'retratos'); print('falta', sorted(falta))
for n in ('girl_mobster_bo', 'girl_viper_uzi', 'girl_citizen_01', 'med_swat_knife', 'large_swat_shieldshotgun', 'boss_cassandra', 'boss_gimp', 'boss_cesar', 'boss_mello'): print(n, E.get(n))
