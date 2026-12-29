"""Leitor único dos .canim do Shank (peças + animações). Testa as variantes do formato e só aceita se acabar exatamente no fim do ficheiro.
Devolve (símbolos, animações): símbolos = {nome: [quadro: [dict(m, bank, tex)]]}; animações = {nome: dict(fps, frames=[[dict(z, sym, frame, m)]])}"""
import struct
def sdbm(s):
    h = 0
    for c in s.lower().encode(): h = (c + (h << 6) + (h << 16) - h) & 0xffffffff
    return h
def _ler(b, cab, el, extra):   # cab = início das contagens; el = bytes por elemento (0 = antigo, com nome); extra = bytes a seguir à matriz da peça
    nsym, nan = struct.unpack_from('<II', b, cab); o = cab + 8; S = {}; A = {}
    if nsym > 5000 or nan > 5000: raise ValueError
    def s():
        nonlocal o; L = b[o]; v = b[o+1:o+1+L]; o += 1 + L
        if len(v) != L or any(c < 32 for c in v): raise ValueError
        return v.decode('latin1')
    def quadros(f):
        nonlocal o; fps, n = struct.unpack_from('<fI', b, o); o += 8; F = []
        if n > 20000 or not 0 <= fps < 1000: raise ValueError
        for _ in range(n):
            ne = struct.unpack_from('<I', b, o)[0]; o += 4
            if ne > 5000: raise ValueError
            F.append([f() for _ in range(ne)])
        return fps, F
    def peca():
        nonlocal o; m = struct.unpack_from('<6f', b, o); o += 24 + extra; return dict(m=m, bank=s(), tex=s())
    def elem():
        nonlocal o
        if not el:   # antigo: quadro, nome da peça por extenso, 8 bytes, matriz 3x3; sem profundidade (vale a ordem na lista)
            fr = struct.unpack_from('<I', b, o)[0]; o += 4; h = sdbm(s()); m = struct.unpack_from('<6f', b, o + 8); r = dict(z=0, sym=h, layer=0, frame=fr, m=m, resto=b[o:o+8]); o += 44; return r
        fr, h, lay, z = struct.unpack_from('<IIII', b, o); m = struct.unpack_from('<6f', b, o + 16); r = dict(z=z, sym=h, layer=lay, frame=fr, m=m, resto=b[o+40:o+el]); o += el
        return r
    for _ in range(nsym): n = s(); S[n] = quadros(peca)[1]
    for _ in range(nan): n = s(); f, F = quadros(elem); A[n] = dict(fps=f, frames=F)
    if o != len(b): raise ValueError
    return S, A
def ler(p):
    b = open(p, 'rb').read()
    # com 'ANIM': matrizes 2x3. Sem ele (ficheiros mais antigos): matrizes 3x3, cuja última linha é sempre 0 0 1
    V = [(32, el, 4) for el in (48, 40)] if b[:4] == b'ANIM' else [(36, el, 16) for el in (0,)]
    for v in V:
        try: return _ler(b, *v) + (v,)
        except (ValueError, struct.error, IndexError): pass
    raise ValueError('formato desconhecido')
