"""Compila as maquinas de estados do original (stategraphs/*.lua) para grafos.js: python gerar_grafos.py
Avalia o Lua (subconjunto) e guarda as acoes e condicoes como listas ["Nome", args...], que grafo.js executa."""
import sys, os, re, json, math
sys.dont_write_bytecode = True
AQUI = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(os.environ['SHANK_JOGO'], 'data')
GRAFOS = {  # nome: (stategraph, atributos)
    'cassandra': ('goon/boss_cassandra/cassandra_stategraph.lua', 'boss_cassandra'), 'gimp': ('goon/gimp/gimp_stategraph.lua', 'boss_gimp'), 'priest': ('goon/boss_priest/priest_stategraph.lua', 'boss_priest'),
    'toro': ('goon/boss_toro/toro_stategraph.lua', 'boss_toro'), 'cesar': ('goon/boss_cesar/cesar_stategraph.lua', 'boss_cesar'), 'mello': ('goon/boss_mello/mello_stategraph.lua', 'boss_mello'),
    'gordo': ('goon/biker_fat/biker_fat_stategraph.lua', 'boss_biker_fat'), 'magro': ('goon/biker_skinny/biker_skinny_stategraph.lua', 'boss_biker_skinny'), 'mascarado': ('goon/boss_maskedbutcher/maskedbutcher_stategraph.lua', 'boss_masked_butcher'),
    'swat': ('goon/boss_swat/swat_stategraph.lua', 'boss_swat'), 'guarda': ('goon/boss_bodyguard/bodyguard_stategraph.lua', 'boss_bodyguard'),
    'bo': ('goon/girl/girl_bo/girl_bo_stategraph.lua', 'girl_mobster_bo'), 'uzi': ('goon/girl/girl_uzi/girl_uzi_stategraph.lua', 'girl_mobster_uzi'), 'cidada': ('goon/girl/girl_citizen/girl_citizen_stategraph.lua', 'girl_citizen_01'),
    'lancachamas': ('goon/large/large_flamethrower/large_flamethrower_stategraph.lua', 'large_viper_flamethrower'), 'escudodoze': ('goon/large/large_shieldshotgun/large_shieldshotgun_stategraph.lua', 'large_mobster_shieldshotgun'), 'lancagranadas': ('goon/large/large_grenadelauncher/large_grenadelauncher_stategraph.lua', 'large_mobster_grenadelauncher')}
TOK = re.compile(r'\s+|--\[\[.*?\]\]|--[^\n]*|(?P<n>0x[\da-fA-F]+|\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|(?P<s>\[\[.*?\]\]|"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\')|(?P<i>[A-Za-z_]\w*)|(?P<o>\.\.\.|\.\.|==|~=|<=|>=|[-+*/%^#<>=(){}\[\];:,.])', re.S)
RES = set('and break do else elseif end false for function if in local nil not or repeat return then true until while'.split())
PRI = {'or': 1, 'and': 2, '<': 3, '>': 3, '<=': 3, '>=': 3, '~=': 3, '==': 3, '..': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6}

class Tab(dict): pass   # tabela Lua: chaves inteiras a partir de 1
class Volta(Exception): pass
def analisa(txt, nome):
    T = []; p = 0
    while p < len(txt):
        m = TOK.match(txt, p)
        if not m: raise SyntaxError(f'{nome}: {txt[p:p+40]!r}')
        p = m.end()
        if m.lastgroup: T.append((m.lastgroup, m[m.lastgroup]))
    T.append(('fim', '')); i = 0
    def ve(v): return T[i][1] == v and T[i][0] != 's'
    def come(v=None):
        nonlocal i
        if v is not None and not ve(v): raise SyntaxError(f'{nome}: esperava {v!r}, veio {T[i-5:i+4]}')
        i += 1; return T[i - 1][1]
    def se(v):
        if ve(v): come(); return True
    def bloco(*fins):
        L = []
        while T[i][0] != 'fim' and not any(ve(f) for f in fins):
            s = comando()
            if s: L.append(s)
        return L
    def lista():
        L = [expr()]
        while se(','): L.append(expr())
        return L
    def funcao():
        come('('); P = []
        while not ve(')'): P.append(come()); se(',')
        come(')'); b = bloco('end'); come('end'); return ('func', P, b)
    def comando():
        if se(';'): return
        if se('if'):
            R = [(expr(), (come('then'), bloco('elseif', 'else', 'end'))[1])]; alt = None
            while True:
                if se('elseif'): R.append((expr(), (come('then'), bloco('elseif', 'else', 'end'))[1]))
                elif se('else'): alt = bloco('end')
                else: come('end'); return ('if', R, alt)
        if se('return'): return ('ret', None if ve('end') or ve('else') or ve('elseif') or T[i][0] == 'fim' else expr())
        if se('function'):
            n = come()
            while ve('.') or ve(':'): n += come() + come()
            return ('=', [('nome', n)], [funcao()])
        if se('do'): b = bloco('end'); come('end'); return ('do', b)
        if se('while'): q = expr(); come('do'); b = bloco('end'); come('end'); return ('while', q, b)
        if se('for'):
            N = [come()]
            while se(','): N.append(come())
            if se('='): L = lista(); come('do'); b = bloco('end'); come('end'); return ('fornum', N[0], L, b)
            come('in'); L = lista(); come('do'); b = bloco('end'); come('end'); return ('forin', N, L[0], b)
        if se('local'):
            if se('function'): n = come(); return ('local', [('nome', n)], [funcao()])
            N = [('nome', come())]
            while se(','): N.append(('nome', come()))
            return ('local', N, lista() if se('=') else [])
        e = sufixo()
        if ve('=') or ve(','):
            A = [e]
            while se(','): A.append(sufixo())
            come('='); return ('=', A, lista())
        return ('exp', e)
    def sufixo():
        if se('('): e = expr(); come(')')
        elif T[i][0] == 'i' and T[i][1] not in RES: e = ('nome', come())
        else: raise SyntaxError(f'{nome}: {T[i-6:i+4]}')
        while True:
            if se('.'): e = ('ind', e, ('val', come()))
            elif se('['): e = ('ind', e, expr()); come(']')
            elif se(':'): m = come(); e = ('cham', ('ind', e, ('val', m)), args())
            elif ve('(') or ve('{') or T[i][0] == 's': e = ('cham', e, args())
            else: return e
    def args():
        if T[i][0] == 's' or ve('{'): return [simples()]
        come('('); L = [] if ve(')') else lista(); come(')'); return L
    def simples():
        t, v = T[i]
        if t == 'n': come(); return ('val', float(int(v, 16)) if v[:2] == '0x' else float(v))
        if t == 's': come(); return ('val', v[2:-2] if v[0] == '[' else re.sub(r'\\(.)', lambda m: {'n': '\n'}.get(m[1], m[1]), v[1:-1]))
        if se('{'):
            L = []
            while not ve('}'):
                if se('['): k = expr(); come(']'); come('='); L.append((k, expr()))
                elif t and T[i][0] == 'i' and T[i][1] not in RES and T[i + 1][1] == '=' and T[i + 1][0] == 'o': k = ('val', come()); come('='); L.append((k, expr()))
                else: L.append((None, expr()))
                if not (se(',') or se(';')): break
            come('}'); return ('tab', L)
        for k, x in (('nil', None), ('true', True), ('false', False)):
            if ve(k): come(); return ('val', x)
        if se('...'): return ('nome', '...')
        if se('function'): return funcao()
        if se('-'): return ('neg', expr(7))
        if se('not'): return ('not', expr(7))
        if se('#'): return ('len', expr(7))
        return sufixo()
    def expr(m=0):
        a = simples()
        while T[i][0] != 's' and PRI.get(T[i][1], 0) > m: o = come(); a = ('bin', o, a, expr(PRI[o]))
        return a
    return bloco()

class Lua:
    def __init__(s): s.G = {}; s.feitos = set(); s.sim = set(); s.falta = set(); s.log = []
    def carrega(s, p):
        c = p.replace('\\', '/').lower()
        if c in s.feitos or re.search(r'luahelpers/(actions|conditionutil|debug)', c) or c.endswith('stategraphutil.lua') and s.G.setdefault('_u', 1) == 2: return
        s.feitos.add(c); f = acha(c)
        if not f: s.falta.add(c); return
        s.bloco(analisa(open(f, encoding='latin1').read(), c), s.G)
    def bloco(s, B, E):
        for c in B:
            k = c[0]
            if k == '=':
                V = [s.v(e, E) for e in c[2]] + [None] * len(c[1])
                for a, v in zip(c[1], V):
                    if a[0] == 'nome': s.poe(E, a[1], v)
                    else:
                        o = s.v(a[1], E)
                        if isinstance(o, dict): o[s.v(a[2], E)] = v
            elif k == 'local':
                V = [s.v(e, E) for e in c[2]] + [None] * len(c[1])
                for a, v in zip(c[1], V): E[a[1]] = v
            elif k == 'if':
                for q, b in c[1]:
                    if s.ver(s.v(q, E)): s.bloco(b, E); break
                else:
                    if c[2]: s.bloco(c[2], E)
            elif k == 'ret': e = Volta(); e.v = None if c[1] is None else s.v(c[1], E); raise e
            elif k == 'do': s.bloco(c[1], E)
            elif k == 'while':
                while s.ver(s.v(c[1], E)): s.bloco(c[2], E)
            elif k == 'exp': s.v(c[1], E)
            elif k == 'fornum':
                a, b, *q = [s.v(e, E) for e in c[2]]; q = q[0] if q else 1
                while a <= b if q > 0 else a >= b: E[c[1]] = a; s.bloco(c[3], E); a += q
            elif k == 'forin':
                d = s.v(c[2], E)
                for a, b in list(d.items() if isinstance(d, dict) else []): E[c[1][0]] = a; (len(c[1]) > 1) and E.__setitem__(c[1][1], b); s.bloco(c[3], E)
    def poe(s, E, n, v):
        while E is not None:
            if n in E: E[n] = v; return
            E = E.get('\0')
        s.G[n] = v
    def le(s, E, n):
        while E is not None:
            if n in E: return E[n]
            E = E.get('\0')
        return ('?', n)
    ver = staticmethod(lambda v: not (v is None or v is False or isinstance(v, tuple) and v[0] == '?'))
    def v(s, e, E):
        k = e[0]
        if k == 'val': return e[1]
        if k == 'nome': r = s.le(E, e[1]); return r if not (isinstance(r, tuple) and r[0] == '?') else r
        if k == 'func': return ('f', e[1], e[2], E)
        if k == 'tab':
            t = Tab(); n = 1
            for q, x in e[1]:
                x = s.v(x, E)
                if q is None:
                    if x is not None and not (isinstance(x, tuple) and x[0] == '?'): t[n] = x
                    n += 1
                elif not (isinstance(x, tuple) and x[0] == '?'): t[s.v(q, E)] = x
                else: s.log.append(x[1])
            return t
        if k == 'ind': o = s.v(e[1], E); i = s.v(e[2], E); return o.get(int(i) if isinstance(i, float) and i == int(i) else i) if isinstance(o, dict) else ('?', f'{o}.{i}')
        if k == 'neg': return -num(s.v(e[1], E))
        if k == 'not': return not s.ver(s.v(e[1], E))
        if k == 'len': o = s.v(e[1], E); return float(len(o))
        if k == 'bin':
            o = e[1]; a = s.v(e[2], E)
            if o == 'and': return s.v(e[3], E) if s.ver(a) else a
            if o == 'or': return a if s.ver(a) else s.v(e[3], E)
            b = s.v(e[3], E)
            if o in ('==', '~='):
                a, b = [None if isinstance(z, tuple) and z[0] == '?' else z for z in (a, b)]; return (a == b) == (o == '==')
            if o == '..': return str(a) + str(b)
            a, b = num(a), num(b); return {'+': lambda: a + b, '-': lambda: a - b, '*': lambda: a * b, '/': lambda: a / b if b else 0.0, '%': lambda: a % b, '<': lambda: a < b, '>': lambda: a > b, '<=': lambda: a <= b, '>=': lambda: a >= b}[o]()
        if k == 'cham':
            f = s.v(e[1], E); A = [s.v(a, E) for a in e[2]]
            if callable(f): m = f.__code__ if hasattr(f, '__code__') else None; return f(*(A if not m or m.co_flags & 4 else A[:m.co_argcount]))
            if isinstance(f, tuple) and f[0] == 'f':
                L = {'\0': f[3]}; va = Tab()
                for j, p in enumerate(f[1]):
                    if p == '...': va = Tab({q + 1: x for q, x in enumerate(A[j:])})
                    else: L[p] = A[j] if j < len(A) else None
                L['arg'] = va; L['...'] = va.get(1)
                try: s.bloco(f[2], L)
                except Volta as r: return r.v
                return None
            n = f[1] if isinstance(f, tuple) else str(f); s.sim.add(n)
            while A and A[-1] is None: A.pop()
            return Tab({'@': n, 'a': [None if isinstance(a, tuple) and a[0] == '?' else a for a in A]})
def num(x):
    if isinstance(x, tuple) and x[0] == '?': raise ValueError('sem valor: ' + x[1])
    return x or 0.0
IND = {}
for r, _, fs in os.walk(DATA):
    for f in fs:
        if f.lower().endswith('.lua'): q = os.path.join(r, f); IND[os.path.relpath(q, DATA).replace('\\', '/').lower()] = q
acha = lambda c: IND.get(c)

def cata(*T):   # CatTables: junta as partes numeradas
    r = Tab(); n = 1
    for t in T:
        if not isinstance(t, dict): continue
        for k, v in t.items():
            if isinstance(k, (int, float)): r[n] = v; n += 1
            else: r[k] = v
    return r
def lua(dificil=False):
    L = Lua(); G = L.G; G.update(LoadFile=lambda p: L.carrega(p), CatTables=cata, State=lambda t: t, DifficultyHard=lambda: dificil, math=Tab(cos=math.cos, sin=math.sin, pi=math.pi, floor=math.floor), Trans=lambda t: t, CompoundTrans=lambda t: Tab({**t, 'type': 'compound', 'rand': t.get('israndom')}), EventHandler=lambda t: t,
        Transition=lambda d, c=None, a=None, i=None: Tab({k: v for k, v in dict(dest=d, condition=c, actions=a).items() if v is not None}), NullTransition=lambda c=None, a=None, i=None: Tab(type='null', condition=c, actions=a), CompoundTransition=lambda c=None, a=None, f=None: Tab(type='compound', condition=c, actions=a, transitions=f),
        RandomTransition=lambda c=None, a=None, f=None: Tab(type='compound', rand=True, condition=c, actions=a, transitions=f), TimeTag=lambda n, a, b=None: Tab(tag=n, starttime=a, endtime=b or 1000.0), ConditionTag=lambda n, c, a=None, b=None: Tab(tag=n, condition=c, starttime=a, endtime=b),
        Event=lambda n, t=None, a=None: Tab({k: v for k, v in dict(event=n, transitions=t, actions=a).items() if v is not None}), PowerupEvent=lambda *a: None, CommonAction=lambda *a: None, Velocity=lambda s, a: Tab({1: s * math.cos(a), 2: s * math.sin(a)}), RandomWeight=lambda w, a=None, *_: Tab({'p': w, 'x': a}), ipairs=lambda t: t, pairs=lambda t: t, print=lambda *a: None, inherit=lambda p: (lambda t: junta(p, t)))
    L.feitos |= {'stategraphs/stategraphutil.lua', 'attributes/attributeutil.lua'}; [L.carrega(p) for p in ('attributes/units.lua', 'luahelpers/gameconstants.lua')]; G['MPS'] = 96.0; return L
def junta(p, t):
    r = Tab(p if isinstance(p, dict) else {})
    for k, v in t.items(): r[k] = junta(r[k], v) if isinstance(v, dict) and isinstance(r.get(k), dict) and not any(isinstance(q, int) for q in v) else v
    return r

def simples(x):   # tabela -> JSON curto
    if isinstance(x, tuple): return None
    if isinstance(x, float): return int(x) if x == int(x) else round(x, 5)
    if isinstance(x, list): return [simples(v) for v in x]
    if isinstance(x, dict):
        if '@' in x: return [x['@']] + [simples(v) for v in x['a']]
        K = [k for k in x if x[k] is not None]
        if all(isinstance(k, (int, float)) for k in K): return [simples(x[k]) for k in sorted(K)] if K else []
        return {(str(k)): simples(x[k]) for k in K if k not in ('source_file', 'source_file_line')}
    return x
def interna(d):   # partes repetidas ficam uma vez so: ["$", n]
    from collections import Counter
    C = Counter(); M = {}
    def conta(x):
        if isinstance(x, (list, dict)) and x:
            k = json.dumps(x, sort_keys=True); C[k] += 1
            if C[k] == 1: [conta(v) for v in (x if isinstance(x, list) else x.values())]
    conta(d); L = []
    def troca(x):
        if isinstance(x, (list, dict)) and x:
            k = json.dumps(x, sort_keys=True)
            if C[k] > 1 and len(k) > 60:
                if k not in M: y = dentro(x); M[k] = len(L); L.append(y)
                return {'$': M[k]}
            return dentro(x)
        return x
    dentro = lambda x: [troca(v) for v in x] if isinstance(x, list) else {k: troca(v) for k, v in x.items()}
    r = troca(d); return L, r

def tudo(dificil=False):
    R = {}; sim = set()
    for n, (g, at) in GRAFOS.items():
        L = lua(dificil); L.carrega('stategraphs/' + g); SG = L.G.get('StateGraph') or {}; E = SG.get('States') or L.G.get('GoonStates')
        S = {}
        for s in E.values():
            s = simples(s); s.pop('playmode', None) if s.get('playmode') == 'once' else None; S[s.pop('name')] = s
        A = lua(dificil); f = 'attributes/characters/' + at + '.lua'
        if acha(f): A.carrega(f)
        else: print('sem atributos', f)
        a = A.G.get(at) or {}; C = a.get('Combat') or {}; V = a.get('Viz') or {}; fonte = [os.path.basename(str(v).replace('\\', '/')).split('.')[0].lower() for v in (V.get('Sources') or {}).values()]
        R[n] = dict(estados=S, eventos=simples(SG.get('DefaultEvents') or L.G.get('GoonEvents') or Tab()), agarrado=simples(L.G.get('GrappledEvents') or Tab()), hp=simples(C.get('MaxHealth')), mult=simples(C.get('DamageMultipliers') or Tab()), tags=simples(a.get('Tags') or Tab()), fontes=fonte, nome=simples((V.get('HudNames') or {}).get(1)), perfil=simples(V.get('ProfileTexture')), ini=SG.get('InitialState') or 'idle')
        print(n, len(S), 'estados', len(R[n]['eventos']), 'eventos hp', R[n]['hp'], fonte, 'perfil', R[n]['perfil'], 'faltam', L.falta | A.falta, 'sem valor', sorted(set(L.log))[:12]); sim |= L.sim
    print('primitivas:', ' '.join(sorted(sim)))
    return R
def grava():   # grafos.js: tudo na dificuldade normal e, em "nome|d", so o que muda no dificil
    R, H = tudo(), tudo(True); T = dict(R)
    for n, d in H.items():
        E = {k: v for k, v in d['estados'].items() if v != R[n]['estados'].get(k)}; M = {k: v for k, v in d.items() if k != 'estados' and v != R[n][k]}
        if E or M: T[n + '|d'] = {**M, 'estados': E}; print(n, 'dificil muda', len(E), 'estados e', list(M))
    I, D = interna(T); s = '// gerado por gerar_grafos.py a partir dos stategraphs do original. Uso local: nao partilhar.\nconst GRAFO_I=' + json.dumps(I, separators=(',', ':')) + ',GRAFO_D=' + json.dumps(D, separators=(',', ':')) + ';\n'
    open(os.path.join(AQUI, 'grafos.js'), 'w', encoding='utf-8').write(s); print('grafos.js', len(s) // 1024, 'KB', len(I), 'partes')
if __name__ == '__main__': grava()
