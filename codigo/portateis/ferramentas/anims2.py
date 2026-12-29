# Animacoes comprimidas uma a uma (SHA2): o motor so abre as que estao em uso. anims2.py <entrada SHA1> <saida>
import struct, zlib, sys
b = open(sys.argv[1], 'rb').read(); n = struct.unpack_from('<I', b, 4)[0]; ini = 8+76*n; ini += -ini % 32; reg = []; dados = []; pos = 0; tot = [0, 0, 0]
for i in range(n):
    nm, of, z, nn = struct.unpack_from('<64sIII', b, 8+76*i); r = zlib.decompress(b[ini+of:ini+of+z]); na, tc, no = struct.unpack_from('<III', r); o = 12; P = 12+tc; meta = b''; corpo = b''
    for _ in range(na):
        cab = r[o:o+80]; h, an, fps, nf, ns, nk = struct.unpack('<I64sfHHI', cab); o += 80; s = r[o:o+4*ns]; o += 4*ns; F = [struct.unpack_from('<IHH', r, o+8*k) for k in range(nf)]; o += 8*nf; K = r[o:o+12*nk]; o += 12*nk
        a = min((f[0] for f in F), default=0); e = max((f[0]+f[1] for f in F), default=0); u = s+b''.join(struct.pack('<IHH', f[0]-a, f[1], 0) for f in F)+K+r[P+16*a:P+16*e]
        c = zlib.compressobj(9, zlib.DEFLATED, 13); q = c.compress(u)+c.flush(); meta += cab+struct.pack('<III', len(corpo), len(q), len(u)); corpo += q; tot[2] = max(tot[2], len(u))
    zm = zlib.compress(meta, 9); bl = struct.pack('<III', na, len(zm), len(meta))+zm; bl += b'\0'*(-len(bl) % 4); bl = bl+corpo; bl += b'\0'*(-len(bl) % 32); reg.append(struct.pack('<64sIII', nm, pos, len(bl), 0)); dados.append(bl); pos += len(bl); tot[0] += na; tot[1] += len(meta)
cab = struct.pack('<4sI', b'SHA2', n)+b''.join(reg); cab += b'\0'*(-len(cab) % 32); open(sys.argv[2], 'wb').write(cab+b''.join(dados)); print('animacoes', tot[0], 'MB', round(pos/1e6, 1), 'cabecalhos MB', round(tot[1]/1e6, 2), 'maior KB', tot[2]//1024)
