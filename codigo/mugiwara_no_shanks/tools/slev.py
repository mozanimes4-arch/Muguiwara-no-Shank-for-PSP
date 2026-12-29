"""Leitor parcial do .slev (colisões + objetos). Só a 1.ª secção (segmentos) está decifrada."""
import struct
def parse(path):
    b = open(path, 'rb').read(); assert b[:4] == b'LVEL'
    ver, n1, n2, nseg = struct.unpack_from('<IIII', b, 4)
    o = 20; segs = []
    for i in range(nseg):
        x1, y1, x2, y2 = struct.unpack_from('<4f', b, o); flag = b[o + 16]; t = struct.unpack_from('<I', b, o + 17)[0]; o += 21
        extra = list(struct.unpack_from('<%df' % t, b, o)); o += 4 * t
        segs.append(dict(p=(x1, y1, x2, y2), flag=flag, type=t, extra=extra))
    return dict(ver=ver, n1=n1, n2=n2, segs=segs, resto=o, size=len(b))
if __name__ == '__main__':
    import sys, collections
    r = parse(sys.argv[1])
    print('versão', r['ver'], 'n1', r['n1'], 'n2', r['n2'], 'segmentos', len(r['segs']), 'resto começa em', r['resto'], 'de', r['size'])
    print(collections.Counter(s['type'] for s in r['segs']))
