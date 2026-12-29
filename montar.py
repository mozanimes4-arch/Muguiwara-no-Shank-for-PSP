#!/usr/bin/env python3
"""Monta o Shank para a PSP a partir da SUA copia do jogo.
  python montar.py [--jogo "pasta do Shank"] [--processos N] [--do-zero]
O jogo so e lido. Tudo o que sai dele fica em trabalho/ e PARA_A_PSP/, que nao devem ser partilhadas.
Se parar a meio, corra outra vez: continua de onde ficou."""
import argparse, glob, hashlib, json, os, re, shutil, subprocess, sys, threading, time
AQUI = os.path.dirname(os.path.abspath(__file__)); COD = os.path.join(AQUI, 'codigo'); TR = os.path.join(AQUI, 'trabalho'); SAI = os.path.join(AQUI, 'PARA_A_PSP')
WEB = os.path.join(TR, 'mugiwara_no_shanks'); H = os.path.join(WEB, 'html'); POR = os.path.join(TR, 'portateis'); FE = os.path.join(POR, 'ferramentas'); DAD = os.path.join(POR, 'psp', 'dados'); GER = os.path.join(TR, 'gerado'); FEITO = os.path.join(TR, 'feito')
FASES = {'1a': 'campaign_1a_wrestlingring', '1b1': 'campaign_1b_pretrain', '1b2': 'campaign_1b_train', '1c': 'campaign_1c_meatpacking', '2a': 'campaign_2a_brothel', '2b': 'campaign_2b_lovehotel', '2c': 'campaign_2c_redlight', '3c': 'campaign_3c_church', '4a': 'campaign_4a_winecellar', '4c': 'campaign_4c_thevilla'}
JS = 'plataforma idioma ajustes inimigos inimigos2 inimigos3 musica roteiro roteiro2 objetos objetos2 movimentos armas chefes grafo coop menu jogo teste'.split()
WIN = os.name == 'nt'; DISTRO = 'shank-psp'
sair = lambda t: sys.exit('\nERRO: ' + t)

# ---------- a copia do jogo ----------
SINAIS = ('data/campaigns.lua', 'data-pc/levels/campaign_1a_wrestlingring/tiles.zip', 'data-pc/bootstrap/sound/shank.fev')
def faltam(p): return [f for f in SINAIS if not os.path.exists(os.path.join(p, *f.split('/')))]
def serve(p): return bool(p) and not faltam(p)
def bibliotecas():
    R = []
    if WIN:
        import winreg
        for k, s, v in ((winreg.HKEY_CURRENT_USER, r'Software\Valve\Steam', 'SteamPath'), (winreg.HKEY_LOCAL_MACHINE, r'SOFTWARE\WOW6432Node\Valve\Steam', 'InstallPath')):
            try: R.append(winreg.QueryValueEx(winreg.OpenKey(k, s), v)[0])
            except OSError: pass
    else: R += [os.path.expanduser(p) for p in ('~/.steam/steam', '~/.local/share/Steam', '~/.var/app/com.valvesoftware.Steam/.local/share/Steam')]
    for r in list(R):
        v = os.path.join(r, 'steamapps', 'libraryfolders.vdf')
        if os.path.exists(v): R += [p.replace('\\\\', '\\') for p in re.findall(r'"path"\s+"([^"]+)"', open(v, encoding='utf8', errors='replace').read())]
    return list(dict.fromkeys(R))
def acha_jogo(p):
    if p:
        p = os.path.abspath(p.strip().strip('"'))
        if not os.path.isdir(p): sair(f'a pasta "{p}" nao existe.\nThis folder does not exist. In Steam: right-click Shank > Manage > Browse local files, and copy that path.')
        for q in (p, os.path.dirname(p), os.path.join(p, 'Shank')):      # aceita tambem a pasta bin ou data, ou a de cima
            if serve(q): return q
        sair(f'a pasta "{p}" nao tem todos os arquivos do Shank.\nThis folder is missing files of the game:\n  ' + '\n  '.join(faltam(p)) + '\nO que ha na pasta / what is in it: ' + (', '.join(sorted(os.listdir(p))[:20]) or 'nada / nothing'))
    for b in bibliotecas():
        for d in sorted(glob.glob(os.path.join(glob.escape(b), 'steamapps', 'common', '*hank*'))):
            if serve(d): return d
    sair('nao achei o Shank da Steam. Instale-o na Steam ou diga onde esta: --jogo "C:\\pasta\\do\\Shank"')
def confere(j):   # original.json so tem nomes, tamanhos e somas de controlo
    O = json.load(open(os.path.join(AQUI, 'original.json'), encoding='utf8')); falta = []; outro = []
    for f, (tam, soma) in O.items():
        p = os.path.join(j, *f.split('/'))
        if not os.path.exists(p): falta.append(f)
        elif os.path.getsize(p) != tam or soma and hashlib.sha1(open(p, 'rb').read()).hexdigest() != soma: outro.append(f)
    if not os.path.isdir(os.path.join(j, 'data', 'ui', 'levels')) and not os.path.exists(os.path.join(j, 'data', 'data.zip')): falta.append('data/ui/levels')
    if falta: sair('a copia do jogo esta incompleta. Na Steam: Propriedades > Arquivos instalados > Verificar integridade. Faltam: ' + ', '.join(falta[:8]))
    if outro: print(f'AVISO: {len(outro)} arquivos sao diferentes da edicao usada nos testes ({", ".join(outro[:4])}). Vou tentar, mas pode falhar.')
    else: print(f'copia do jogo conferida ({len(O)} arquivos)')

# ---------- as ferramentas ----------
def acha_nav():
    L = [os.environ.get('SHANK_NAVEGADOR')]
    if WIN: L += [os.path.join(os.environ.get(b, ''), *p) for b in ('ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA') for p in (('Microsoft', 'Edge', 'Application', 'msedge.exe'), ('Google', 'Chrome', 'Application', 'chrome.exe'))]
    else: L += [shutil.which(n) for n in ('google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge')] + ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    return next((p for p in L if p and os.path.exists(p)), None)
def no_wsl(p): p = os.path.abspath(p); return '/mnt/' + p[0].lower() + p[2:].replace('\\', '/')
def compilador(): return ['wsl.exe', '-d', DISTRO, '-u', 'root', '--', 'sh'] if WIN else ['sh']
def ferramentas():
    falta = []
    for m, n in (('numpy', 'numpy'), ('PIL', 'pillow')):
        try: __import__(m)
        except ImportError: falta.append(f'{n} (python -m pip install {n})')
    falta += [n for n in ('node', 'ffmpeg', 'ffprobe') if not shutil.which(n)]
    if not acha_nav(): falta.append('Edge ou Chrome')
    try: ok = subprocess.run(compilador() + ['-c', 'PATH="$PATH:${PSPDEV:-/usr/local/pspdev}/bin"; command -v psp-gcc'], capture_output=True).returncode == 0
    except OSError: ok = False
    if not ok: falta.append('compilador da PSP (pspdev)')
    if falta: sair('faltam ferramentas: ' + '; '.join(falta) + ('.\nCorra primeiro 1_preparar.ps1.' if WIN else '.\nVeja o LEIA-ME.md.'))

# ---------- passos ----------
def corre(nome, *C, em=None, mais=None):
    with open(os.path.join(TR, 'registros', nome + '.txt'), 'a', encoding='utf8') as g:
        for c in C:
            g.write('> ' + ' '.join(map(str, c)) + '\n'); g.flush()
            r = subprocess.run(list(map(str, c)), cwd=em or H, env={**AMB, **(mais or {})}, stdout=g, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
            if r.returncode: raise RuntimeError(f'codigo {r.returncode}')
def existe(*F):
    for f in F:
        if not os.path.exists(f) or not os.path.getsize(f): raise RuntimeError('nao saiu ' + os.path.relpath(f, TR))
def passos(N):
    py = [sys.executable, '-X', 'utf8']; T = lambda f: os.path.join(WEB, 'tools', f); F = lambda f: os.path.join(FE, f); D = lambda f: os.path.join(DAD, f); node = ['node', '--no-warnings']; P = {}
    def p(nome, peso, dep, f): P[nome] = (min(peso, N), dep.split(), f)
    p('camadas', max(1, N - 1), '', lambda: corre('camadas', py + [T('camadas.py'), max(1, N - 1), *FASES.values()]))
    p('personagens', max(1, N - 1), '', lambda: corre('personagens', py + [T('personagens.py'), max(1, N - 1)]))
    p('hud', 1, '', lambda: corre('hud', py + ['gerar_hud.py'])); p('grafos', 1, '', lambda: corre('grafos', py + ['gerar_grafos.py'])); p('tela', 1, '', lambda: corre('tela', py + ['gerar_tela.py']))
    p('menu', 2, '', lambda: corre('menu', py + ['gerar_menu.py', 'ffmpeg']))
    p('capa', 1, 'menu', lambda: corre('capa', py + [F('capa.py'), GER], em=FE))
    for n, c in (('cenas_1a', ['gerar.py', 'cenas']), ('cenas_1', ['gerar_fases.py', 'cenas']), ('cenas_2', ['gerar_fases.py', 'novas'])): p(n, 2, '', lambda n=n, c=c: corre(n, py + c + ['ffmpeg']))
    for n, c in (('sons_1a', ['gerar.py', 'sons']), ('sons_1', ['gerar_fases.py', 'sons'])): p(n, 1, '', lambda n=n, c=c: corre(n, py + c + ['ffmpeg']))
    p('fases', 1, 'camadas', lambda: corre('fases', py + ['gerar.py', 'dados'], py + ['gerar_fases.py', 'dados']))
    p('elenco', 1, 'fases personagens', lambda: corre('elenco', py + ['gerar_elenco.py']))
    p('sons_2', 1, 'grafos fases', lambda: corre('sons_2', py + ['gerar_som.py', 'ffmpeg', 'sons']))
    p('niveis', 1, 'fases', lambda: corre('niveis', node + [F('niveis.js'), F('niveis.json')], em=FE))
    for f in '4a 3c 2c 2b 4c 1c 1b1 1a 1b2 2a'.split(): p('cenario_' + f, 1, 'niveis', lambda f=f: (corre('cenario_' + f, py + [F('cenario.py'), f, 'psp'], em=FE), existe(D(f + '.pak'))))
    p('animacoes', 1, 'personagens niveis', lambda: (corre('animacoes', py + [F('personagens.py')], py + [F('anims2.py'), os.path.join(POR, 'comum', 'anims_le.pak'), D('anims.pak')], em=FE), existe(D('anims.pak'))))
    p('pecas', 1, 'personagens niveis', lambda: (corre('pecas', py + [F('personagens.py'), 'psp'], em=FE), existe(D('personagens.pak'))))
    p('sons', 2, 'sons_1a sons_1 sons_2 menu cenas_1a cenas_1 cenas_2', lambda: (corre('sons', py + [F('sons.py'), D('sons.pak')], em=FE), existe(D('sons.pak'))))
    for i in range(3): p(f'filmes_{i}', 1, 'menu cenas_1a cenas_1 cenas_2', lambda i=i: corre(f'filmes_{i}', py + [F('filmes.py'), D('cenas'), i, 3], em=FE))
    p('imagens', 2, 'hud tela menu elenco grafos sons_2', lambda: (corre('imagens', node + [F('assa_auto.js'), os.path.join(GER, 'img'), acha_nav()], py + [F('imagens.py'), os.path.join(GER, 'img'), D('imagens.pak')], em=FE), existe(D('imagens.pak'))))
    p('dados', 1, 'hud menu elenco grafos sons_2', lambda: (corre('dados', node + [F('dados.js'), os.path.join(GER, 'dados.bin')], em=FE), existe(os.path.join(GER, 'dados.bin'))))
    p('codigo', 1, '', lambda: corre('codigo', node + ['--expose-internals', F('adapta.js'), os.path.join(GER, 'js')], node + ['--expose-internals', F('js2c.js'), os.path.join(GER, 'c'), *[os.path.join(GER, 'js', j + '.js') for j in JS]], em=FE))
    p('compila', 2, 'codigo capa', compila); return P
def compila():
    B = os.path.join(TR, 'fonte_psp'); shutil.rmtree(B, ignore_errors=True); os.makedirs(B)
    for f in glob.glob(os.path.join(glob.escape(POR), 'motor', '*.[ch]')) + glob.glob(os.path.join(glob.escape(POR), 'psp', 'motor', '*')) + glob.glob(os.path.join(glob.escape(GER), 'c', '*.[ch]')) + glob.glob(os.path.join(glob.escape(GER), '*.PNG')): shutil.copy(f, B)
    s = os.path.join(TR, 'compila.sh'); corre('compila', compilador() + ([no_wsl(s), no_wsl(B)] if WIN else [s, B]), em=TR); existe(os.path.join(B, 'EBOOT.PBP'))
def junta():
    G = os.path.join(SAI, 'PSP', 'GAME', 'SHANK'); shutil.rmtree(G, ignore_errors=True); os.makedirs(os.path.join(G, 'dados', 'cenas')); L = [(os.path.join(TR, 'fonte_psp', 'EBOOT.PBP'), 'EBOOT.PBP'), (os.path.join(GER, 'dados.bin'), 'dados/dados.bin')]
    L += [(os.path.join(DAD, n), 'dados/' + n) for n in ['anims.pak', 'personagens.pak', 'sons.pak', 'imagens.pak'] + [f + '.pak' for f in FASES]]; C = sorted(glob.glob(os.path.join(glob.escape(DAD), 'cenas', '*.shv')))
    if len(C) != len(glob.glob(os.path.join(glob.escape(H), 'cenas', '*.mp4'))): sair('faltam filmes')
    L += [(c, 'dados/cenas/' + os.path.basename(c)) for c in C]
    for a, b in L: existe(a); shutil.copyfile(a, os.path.join(G, *b.split('/')))
    shutil.copyfile(os.path.join(AQUI, 'COMO_JOGAR.txt'), os.path.join(SAI, 'LEIA-ME.txt')); print(f'\nPRONTO: {len(L)} arquivos, {sum(os.path.getsize(a) for a, _ in L) / 1e6:.0f} MB em {SAI}\nCopie a pasta PSP que esta la dentro para a raiz da sua PSP.\nEsta versao foi feita da sua copia do jogo: e so para si, nao a partilhe.')

def marca(jogo):   # se o codigo ou a copia do jogo mudar, refaz tudo
    h = hashlib.sha1(jogo.encode('utf8'))
    for r, ds, fs in os.walk(COD):
        ds[:] = sorted(d for d in ds if d != '__pycache__')
        for f in sorted(fs): h.update(os.path.relpath(os.path.join(r, f), COD).replace('\\', '/').encode()); h.update(open(os.path.join(r, f), 'rb').read())
    return h.hexdigest()
def main():
    global AMB
    a = argparse.ArgumentParser(description='Monta o Shank para a PSP a partir da sua copia do jogo.'); a.add_argument('--jogo'); a.add_argument('--processos', type=int, default=min(8, max(2, (os.cpu_count() or 2)))); a.add_argument('--do-zero', action='store_true'); a = a.parse_args()
    jogo = acha_jogo(a.jogo); print('jogo:', jogo); confere(jogo); ferramentas(); N = max(1, a.processos)
    if shutil.disk_usage(AQUI).free < 5e9: sair('sao precisos 5 GB livres neste disco.')
    m = marca(jogo); antes = os.path.join(TR, 'marca.txt')
    if os.path.exists(TR) and (a.do_zero or not os.path.exists(antes) or open(antes).read() != m): print('a comecar do zero'); shutil.rmtree(TR)
    if not os.path.exists(TR): shutil.copytree(COD, TR, ignore=shutil.ignore_patterns('__pycache__')); open(antes, 'w').write(m)
    for d in (FEITO, GER, os.path.join(TR, 'registros'), os.path.join(DAD, 'cenas'), os.path.join(H, 'cenas'), os.path.join(H, 'sons'), os.path.join(POR, 'comum')): os.makedirs(d, exist_ok=True)
    AMB = {**os.environ, 'SHANK_JOGO': jogo, 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONUTF8': '1', 'OMP_NUM_THREADS': '1', 'OPENBLAS_NUM_THREADS': '1'}
    P = passos(N); feito = {n for n in P if os.path.exists(os.path.join(FEITO, n))}; cv = threading.Condition(); indo = set(); livre = [N]; erro = []; t0 = time.time()
    print(f'{len(P)} passos, {len(feito)} ja prontos, {N} de cada vez. Demora cerca de 10 a 60 minutos, conforme o PC.', flush=True)
    def faz(n):
        t = time.time()
        try: P[n][2](); open(os.path.join(FEITO, n), 'w').close(); ok = True
        except Exception as e: ok = False; erro.append(f'{n}: {e}. Veja trabalho/registros/{n}.txt')
        with cv:
            indo.discard(n); livre[0] += P[n][0]
            if ok: feito.add(n); print(f'[{len(feito)}/{len(P)}] {n}: {time.time() - t:.0f} s', flush=True)
            cv.notify()
    with cv:
        while len(feito) < len(P):
            if not erro:
                for n, (peso, dep, _) in P.items():
                    if n not in feito and n not in indo and peso <= livre[0] and all(d in feito for d in dep): indo.add(n); livre[0] -= peso; threading.Thread(target=faz, args=(n,), daemon=True).start()
            if erro and not indo: sair('\n'.join(erro))
            cv.wait()
    junta(); print(f'tempo: {(time.time() - t0) / 60:.0f} minutos')
if __name__ == '__main__': main()
