# Filmes em imagens JPEG para a PSP. filmes.py <pasta> <parte> <partes>
import subprocess, struct, glob, os, sys, io, numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__))+'/../../mugiwara_no_shanks/html/cenas/'; O = sys.argv[1]; os.makedirs(O, exist_ok=True); L = sorted(glob.glob(H+'*.mp4'), key=os.path.getsize)[int(sys.argv[2])::int(sys.argv[3])]; tot = 0
for f in L:
    n = os.path.basename(f)[:-4]; w0, h0 = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip().split(',')[:2]); w = 480 if w0 > 800 else 240; h = round(w*h0/w0/4)*4
    if os.path.exists(f'{O}/{n}.shv'): continue
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '1', '-i', f, '-an', '-vf', f'scale={w}:{h}:flags=area,fps=30', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE); tab = [0]; D = []; ant = None
    while True:
        b = p.stdout.read(w*h*3)
        if len(b) < w*h*3: break
        a = np.frombuffer(b, np.uint8).reshape(h, w, 3)
        if ant is not None:
            d = np.abs(a[::2, ::2].astype(np.int16)-ant)
            if d.mean() < .7 and d.max() < 24: tab.append(tab[-1]); continue
        ant = a[::2, ::2].astype(np.int16); q = 62
        while True:
            s = io.BytesIO(); Image.fromarray(a).save(s, 'JPEG', quality=q, subsampling=2, optimize=True); s = s.getvalue()
            if len(s) < 17000 or q < 36: break
            q -= 9
        D.append(s); tab.append(tab[-1]+len(s))
    nf = len(tab)-1; open(f'{O}/{n}.tmp', 'wb').write(struct.pack('<4sIfIII', b'SHV1', nf, 30., w, h, 24)+struct.pack(f'<{nf+1}I', *tab)+b''.join(D)); os.replace(f'{O}/{n}.tmp', f'{O}/{n}.shv'); tot += tab[-1]
    print(n, nf, 'quadros', len(D), 'diferentes', round(tab[-1]/1e6, 1), 'MB', round(tab[-1]/max(1, nf)*30/1e3), 'KB/s', flush=True)
print('total', round(tot/1e6), 'MB')
