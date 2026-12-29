#!/usr/bin/env python3
"""Confere que nenhum arquivo do jogo entrou no pacote, antes de o publicar: python confere_pacote.py [--jogo "pasta do Shank"]
Com --jogo compara tambem o conteudo com cada arquivo do original."""
import hashlib, os, re, sys
A = os.path.dirname(os.path.abspath(__file__)); FORA = {'trabalho', 'PARA_A_PSP', 'baixados', '.git', '__pycache__'}; TEXTO = ('.py', '.js', '.c', '.h', '.ps1', '.sh', '.md', '.txt', '.json', '.html', '.gitignore', '.gitattributes'); mau = []; S = {}; tam = 0
for r, ds, fs in os.walk(A):
    if r == A: ds[:] = [d for d in ds if d not in FORA]
    ds[:] = [d for d in ds if d != '__pycache__']
    for f in fs:
        p = os.path.join(r, f); n = os.path.relpath(p, A).replace('\\', '/'); b = open(p, 'rb').read(); tam += len(b); S[hashlib.sha1(b).hexdigest()] = n
        if not f.endswith(TEXTO) and f != 'Makefile': mau.append(n + ': tipo de arquivo inesperado')
        try: t = b.decode('utf8')
        except UnicodeDecodeError: mau.append(n + ': nao e texto'); continue
        if n != 'original.json' and re.search(r'[A-Za-z0-9+/=]{400,}|data:(image|audio|font)/[\w+-]+;base64,[A-Za-z0-9+/]{40,}', t): mau.append(n + ': dados embutidos')
        if re.search(r'[A-Za-z]:[\\/]+Users[\\/]+\w|/home/\w+/|[\w.]+@(gmail|hotmail|outlook|yahoo)\.', t): mau.append(n + ': caminho ou endereco pessoal')
        if f.lower() in ('nivel1a.js', 'fases.js', 'hud.js', 'retratos.js', 'elenco.js', 'somdados.js', 'grafos.js', 'menudados.js', 'niveis.json'): mau.append(n + ': gerado a partir do jogo')
if '--jogo' in sys.argv:
    k = 0
    for r, _, fs in os.walk(sys.argv[sys.argv.index('--jogo') + 1]):
        for f in fs:
            h = hashlib.sha1()
            with open(os.path.join(r, f), 'rb') as g:
                while x := g.read(1 << 22): h.update(x)
            k += 1
            if h.hexdigest() in S and os.path.getsize(os.path.join(r, f)): mau.append(S[h.hexdigest()] + ' e igual a ' + f)
    print(k, 'arquivos do original comparados'); mau += ['a pasta indicada esta vazia'] if not k else []
print(len(S), 'arquivos no pacote,', round(tam / 1024), 'KB'); print('\n'.join(mau) if mau else 'Limpo: nenhum arquivo do jogo no pacote.'); sys.exit(bool(mau))
