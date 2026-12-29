"""Menu inicial do original: python gerar_menu.py [ffmpeg]
Le data/ui/*.gfx e *.dds, data/ui/levels (imagens dos capitulos), campaigns.lua, a musica e o filme de entrada;
escreve menudados.js, menu/*, sons/musica_menu.ogg e cenas/introtomain.mp4."""
import sys, os, re, io, json, zlib, zipfile
sys.dont_write_bytecode = True
from PIL import Image
import gerar, gerar_hud as h
J, A = gerar.JOGO, gerar.AQUI; OUT = os.path.join(A, 'menu'); os.makedirs(OUT, exist_ok=True)
def imagens():
    for d, n in (('data/ui', 'titlescreen_i4'), ('data-pc/ui', 'splashscreen_i2'), ('data-pc/ui', 'splashscreen_i4'), ('data-pc/ui', 'splashscreen_i6'), ('data/ui', 'pausedialog_i7')):
        Image.open(os.path.join(J, d, n + '.dds')).convert('RGB').save(os.path.join(OUT, n + '.jpg'), quality=90)
    for d, n in (('data/ui', 'levelselectscreen_i20'), ('data/ui', 'levelselectscreen_i1f'), ('data/ui', 'helpoptionsdialog_i7'), ('data/ui', 'pausedialog_i9'), ('data/bootstrap/ui', 'introscreen_i4')):
        Image.open(os.path.join(J, d, n + '.dds')).convert('RGBA').save(os.path.join(OUT, n + '.webp'), quality=92, method=6)
    P = os.path.join(J, 'data', 'ui', 'levels'); Z = os.path.join(J, 'data', 'data.zip'); n = 0      # soltas na copia da Steam; dentro de data.zip nalgumas copias
    z = None if os.path.isdir(P) else zipfile.ZipFile(Z); le = lambda f: open(os.path.join(P, f), 'rb').read() if z is None else z.read('ui/levels/' + f)
    for f in sorted(os.listdir(P) if z is None else [x[10:] for x in z.namelist() if x.startswith('ui/levels/')]):
        m = re.fullmatch(r'(_|small_)(\d{4})_\w+\.dds', f)
        if m: Image.open(io.BytesIO(le(f))).convert('RGB').save(os.path.join(OUT, ('g' if m[1] == '_' else 'p') + m[2] + '.jpg'), quality=86); n += 1
    print(n, 'imagens de capitulos')
    if not n: sys.exit('faltam as imagens dos capitulos: data/ui/levels')
def letras():
    b = open(os.path.join(J, 'data', 'ui', 'levelselectscreen.gfx'), 'rb').read(); b = b[:8] + zlib.decompress(b[8:]) if b[:1] == b'C' else b; _, p = h.ret(b, 8)
    return {('B' if b'Bronic' in d[5:5 + d[4]] else 'T'): h.fonte(d) for t, d in h.tags(b, p + 4) if t == 75}
def capitulos():
    t = open(os.path.join(J, 'data', 'campaigns.lua'), encoding='latin1').read(); L = []; nivel = ''
    for bloco in re.split(r'(?=\n\t{3,}\{)', t):
        if m := re.search(r'level="(\w+)"', re.sub(r'(start)level', '', bloco)): nivel = m[1]
        if (n := re.search(r'name="([^"]+)"', bloco)) and (i := re.search(r'small_(\d{4})', bloco)): L.append([nivel, n[1], (re.search(r'startcp="([^"]*)"', bloco) or ['', ''])[1], i[1]])
    return L
if __name__ == '__main__':
    ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'; imagens(); C = capitulos(); print(len(C), 'capitulos'); [print(' ', *c, sep=' | ') for c in C]
    s = '// gerado por gerar_menu.py a partir de levelselectscreen.gfx e campaigns.lua. Uso local: nao partilhar.\nconst MENUD=' + json.dumps({'letras': letras(), 'capitulos': C}, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(A, 'menudados.js'), 'w', encoding='utf-8').write(s); print('menudados.js', len(s) // 1024, 'KB')
    gerar.SONS[:] = [('streaming_bank.fsb', 'intro 1-17-A 1.wav', 'musica_menu')]; gerar.sons(ff)
    jogo, gerar.JOGO = gerar.JOGO, os.path.join(J, 'data', '_'); cam = os.path.join
    class P:   # o filme de entrada mora em data/bootstrap/movies
        def __getattr__(s, k): return getattr(os.path, k)
        def join(s, *a): return cam(J, 'data', 'bootstrap', 'movies', a[-1]) if a[-1].endswith('.usm') else cam(*a)
    class O:
        path = P()
        def __getattr__(s, k): return getattr(os, k)
    gerar.os = O(); gerar.CENAS.clear(); gerar.CENAS['introtomain'] = 24; print('filme', gerar.cena(ff, 'introtomain'))
