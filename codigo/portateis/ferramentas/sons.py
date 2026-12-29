# Sons, musicas e audio dos filmes em ADPCM (IMA) num ficheiro so. sons.py <saida>  (precisa de ffmpeg no PATH)
import subprocess, struct, glob, os, sys, hashlib, concurrent.futures as c
H = os.path.dirname(os.path.abspath(__file__))+'/../../mugiwara_no_shanks/html/'
def um(a):
    n, f = a; dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout or 0); g = n.startswith(('musica_', 'amb_', 'cena_')) or dur > 8; ch, fr = (2, 32000) if g else (1, 22050)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', str(ch), '-ar', str(fr), '-c:a', 'adpcm_ima_wav', '-block_size', '1024', '-f', 'wav', '-'], capture_output=True).stdout
    if not r: return n, None
    am = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', str(ch), '-ar', str(fr), '-f', 's16le', '-'], capture_output=True).stdout; o = 12; d = None
    while o+8 <= len(r):
        k, s = struct.unpack_from('<4sI', r, o)
        if k == b'fmt ': assert struct.unpack_from('<H', r, o+8+12)[0] == 1024
        if k == b'data': d = r[o+8:]; break
        o += 8+s+(s & 1)
    d += b'\0'*(-len(d) % 1024); return n, (d, len(am)//(2*ch), ch, fr)
if __name__ == '__main__':
    L = [(os.path.basename(f)[:-4], f) for f in sorted(glob.glob(H+'sons/*.ogg'))]+[('cena_'+os.path.basename(f)[:-4], f) for f in sorted(glob.glob(H+'cenas/*.mp4')) if not os.path.basename(f).startswith(('5a', '5b', '5c', '5d'))]
    with c.ThreadPoolExecutor(3) as e: R = list(e.map(um, L))
    ja = {}; dados = []; pos = 0; reg = []
    for n, v in R:
        if not v: print('sem som', n); continue
        d, am, ch, fr = v; k = hashlib.md5(d).digest()
        if k not in ja: ja[k] = pos; dados.append(d); pos += len(d)
        reg.append(struct.pack('<44sIIIHHI', n.encode()[:43], ja[k], len(d)//1024, am, ch, fr, 0))
    ini = 16+64*len(reg); ini += -ini % 1024; b = struct.pack('<4sIII', b'SHS1', len(reg), ini, 0)+b''.join(reg); b += b'\0'*(ini-len(b)); open(sys.argv[1], 'wb').write(b+b''.join(dados)); print('sons', len(reg), 'MB', round((ini+pos)/1e6, 1), 'curtos MB', round(sum(len(v[0]) for n, v in R if v and v[2] == 1)/1e6, 1), 'nome maior', max(len(n) for n, _ in R))
