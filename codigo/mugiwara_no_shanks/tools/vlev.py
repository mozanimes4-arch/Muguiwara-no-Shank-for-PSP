import struct
def _proximo(b, o, lid):
    for p in range(o, min(len(b) - 40, o + 65536)):
        w, h, nid = struct.unpack_from('<IIi', b, p)
        if nid <= lid or nid > lid + 3 or not (0 < w < 1 << 20 and 0 < h < 1 << 20): continue
        f = b[p + 16]
        if f not in (0, 1): continue
        q = p + 17 + (16 if f else 0)
        if struct.unpack_from('<i', b, q)[0] == nid: return p
    raise ValueError('cabeçalho da camada seguinte não encontrado depois de %d' % o)

def parse(path):
    b = open(path, 'rb').read(); assert b[:4] == b'LVEL'
    ver, nl = struct.unpack_from('<II', b, 4); o = 12; layers = []
    for i in range(nl):
        w, h, lid, z = struct.unpack_from('<IIif', b, o); o += 16
        flag = b[o]; o += 1
        extra = None
        if flag == 1:   # camadas com flag 1 (ex.: 1b) têm 16 bytes extra antes dos campos normais (1024, 1024, 0, 1)
            extra = struct.unpack_from('<IIII', b, o); o += 16
            if not extra[3]:   # camada deslizante vazia: só um -1 e já vem a seguinte
                o += 4; layers.append(dict(id=lid, w=w, h=h, z=z, flag=flag, extra=extra, tw=512., th=512., tiles=[])); continue
        lid2, tw, th, n = struct.unpack_from('<iffI', b, o); o += 16
        tiles = []
        for k in range(n):
            L = b[o]; name = b[o + 1:o + 1 + L].decode('latin1'); o += 1 + L
            hsh, x, y, c, r = struct.unpack_from('<IIIII', b, o); o += 20
            tiles.append(dict(name=name.split('/')[-1], x=x, y=y, col=c, row=r))
        layers.append(dict(id=lid, w=w, h=h, z=z, flag=flag, extra=extra, tw=tw, th=th, tiles=tiles))
        if flag == 1:   # depois dos mosaicos destas camadas há um bloco extra:
            o += 24                      # 24 bytes (0, 122, 122, 0, 0, 0) antes da camada seguinte
    return dict(ver=ver, layers=layers, end=o, size=len(b))
if __name__ == '__main__':
    import sys; r = parse(sys.argv[1]); print(r['end'], r['size'])
    for l in r['layers']: print(l['id'], l['w'], l['h'], round(l['z'], 1), l['flag'], l['tw'], l['th'], len(l['tiles']), l['tiles'][0])
