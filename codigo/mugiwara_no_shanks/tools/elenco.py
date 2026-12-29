"""Quem usa o quê: lê attributes/characters/*.lua (herança por LoadFile + lista Viz.Sources), da cópia do utilizador."""
import os, re, glob
RAIZ = os.environ['SHANK_JOGO']; DADOS = os.path.join(RAIZ, 'data')
def _txt(p): return re.sub(r'--[^\n]*', '', re.sub(r'--\[\[.*?\]\]', '', open(p, encoding='latin1').read(), flags=re.S))
def _bloco(t, chave):
    m = re.search(r'(?<![A-Za-z])' + chave + r'\s*=\s*(?:CatTables\([^{]*)?\{', t)
    if not m: return ''
    n = 1; i = m.end()
    while n and i < len(t): n += {'{': 1, '}': -1}.get(t[i], 0); i += 1
    return t[m.end():i]
def _can(t): return [x.lower() for x in re.findall(r'animations[/\\]+([^\]"\']+?)\.canim', t, re.I)]
def fontes(nome, pasta='characters', _v=None):
    p = os.path.join(DADOS, 'attributes', pasta, nome + '.lua'); t = _txt(p); L = []
    for pai in re.findall(r'LoadFile\(\s*"attributes/' + pasta + r'/([^"]+)\.lua"', t, re.I):
        if os.path.exists(os.path.join(DADOS, 'attributes', pasta, pai.lower() + '.lua')): L += fontes(pai.lower(), pasta)
    L += _can(_bloco(t, 'Sources')); return list(dict.fromkeys(L))
def extras(nome): return _can(_bloco(_txt(os.path.join(DADOS, 'attributes', 'characters', nome + '.lua')), 'NoLoadSources'))
def roupas(): return re.findall(r'(\w+)\s*=\s*\{\s*index[^}]*?animations/([^\]]+?)\.canim', _txt(os.path.join(DADOS, 'unlocks.lua')).lower())
def todos(): return sorted(os.path.basename(p)[:-4].lower() for p in glob.glob(os.path.join(DADOS, 'attributes', 'characters', '*.lua')))
