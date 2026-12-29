"""Extrai sons e música dos bancos FMOD (.fsb, FSB4 com MPEG) da TUA cópia do Shank e converte-os para .ogg.
Uso: python som.py <pasta do Shank> <pasta de saída> [ffmpeg.exe]      (ou: python som.py <pasta> --lista)
Resultado só para uso pessoal, não partilhar."""
import os, sys, struct, subprocess, re

def ler_fsb(path):
    b = open(path, 'rb').read(); assert b[:4] == b'FSB4'
    n, sh, ds = struct.unpack_from('<3I', b, 4); o = 48; d = 48 + sh; out = {}
    for i in range(n):
        size = struct.unpack_from('<H', b, o)[0]; nome = b[o + 2:o + 32].split(b'\0')[0].decode('latin1')
        ln, cs, ls, le, modo, fr = struct.unpack_from('<6I', b, o + 32); ch = struct.unpack_from('<H', b, o + 62)[0]
        # entre amostras há enchimento a zeros de tamanho variável: avançar até ao primeiro cabeçalho MPEG (FF Ex)
        lim = min(len(b) - 1, d + 4096)
        while d < lim and not (b[d] == 0xFF and (b[d + 1] & 0xE0) == 0xE0): d += 1
        out[nome] = dict(dados=b[d:d + cs], amostras=ln, freq=fr, canais=ch, modo=modo)
        d += cs
        o += size
    return out

# (nome no banco, ficheiro de saída, tipo): "static" = carregado em memória (efeitos curtos), "stream" = lido do cartão aos bocados
SONS = [
    ('effects.fsb', 'Sword_Swipe1.wav', 's_faca1', 'static'), ('effects.fsb', 'Sword_Swipe2.wav', 's_faca2', 'static'),
    ('effects.fsb', 'Machete_Swipe1.wav', 's_machete1', 'static'), ('effects.fsb', 'Machete_Swipe2.wav', 's_machete2', 'static'),
    ('effects.fsb', 'ATK_PistolShoot_V3.wav', 's_tiro', 'static'), ('effects.fsb', 'sliceHit1.ogg', 's_corte1', 'static'),
    ('effects.fsb', 'sliceHit2.ogg', 's_corte2', 'static'), ('effects.fsb', 'slice_machete_v2.wav', 's_corte_machete', 'static'),
    ('effects.fsb', 'IMP_PunchHit1.wav', 's_soco', 'static'), ('streaming_bank.fsb', 'blood_squirt.wav', 's_sangue', 'static'),
    ('streaming_bank.fsb', 'Shank_Grunt_05.wav', 's_shank1', 'static'), ('streaming_bank.fsb', 'Shank_Grunt_17.wav', 's_shank2', 'static'),
    ('streaming_bank.fsb', 'MediumGoon_Pain_10.wav', 's_inimigo1', 'static'), ('streaming_bank.fsb', 'MediumGoon_Pain_14.wav', 's_inimigo2', 'static'),
    ('streaming_bank.fsb', 'City_part1_Final.wav', 'm_musica', 'stream'), ('streaming_bank.fsb', 'Wrestling_CrowdNoise_v2.wav', 'm_publico', 'stream'),
]

BR = {1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}
FR = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}
def tramas(d):
    """O FMOD guarda as tramas MP3 com enchimento a zeros entre elas: juntar só as tramas, seguidas."""
    out = bytearray(); i = 0
    while i + 4 <= len(d):
        if d[i] != 0xFF or (d[i + 1] & 0xE0) != 0xE0: i += 1; continue
        ver = (d[i + 1] >> 3) & 3; lay = (d[i + 1] >> 1) & 3; bri = d[i + 2] >> 4; fri = (d[i + 2] >> 2) & 3; pad = (d[i + 2] >> 1) & 1
        if lay != 1 or bri in (0, 15) or fri == 3 or ver == 1: i += 1; continue
        br = BR[1 if ver == 3 else 2][bri] * 1000; fr = FR[ver][fri]
        n = (144 if ver == 3 else 72) * br // fr + pad
        out += d[i:i + n]; i += n
    return bytes(out)

def achar(banco, nome):
    if nome in banco: return nome
    c = [k for k in banco if k.lower().startswith(nome.lower())]
    return c[0] if c else None

def main(root, out, ffmpeg='ffmpeg'):
    pasta = os.path.join(root, 'data-pc', 'bootstrap', 'sound'); bancos = {}
    for f in os.listdir(out):
        if re.match(r'[sm]_.*\.ogg$', f): os.remove(os.path.join(out, f))
    L = ['-- gerado por som.py a partir da tua cópia do Shank. Não partilhar.', 'return {']
    for fsb, nome, saida, tipo in SONS:
        if fsb not in bancos: bancos[fsb] = ler_fsb(os.path.join(pasta, fsb))
        k = achar(bancos[fsb], nome)
        if not k: print('não encontrado:', nome); continue
        a = bancos[fsb][k]; tmp = os.path.join(out, '_tmp.mp3'); open(tmp, 'wb').write(tramas(a['dados']))
        # efeitos: mono 22 kHz (leves para a memória); música/ambiente: estéreo 32 kHz em streaming
        args = ['-ac', '1', '-ar', '22050', '-q:a', '2'] if tipo == 'static' else ['-ac', '2', '-ar', '32000', '-q:a', '3']
        subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'mp3', '-i', tmp] + args +
                       ['-c:a', 'libvorbis', os.path.join(out, saida + '.ogg')], check=True)
        os.remove(tmp)
        L.append('%s={"%s.ogg","%s"},' % (saida, saida, tipo))
        print('%-16s <- %-32s %5.1f s %s %d KB' % (saida, k, a['amostras'] / a['freq'], tipo, os.path.getsize(os.path.join(out, saida + '.ogg')) // 1024))
    L.append('}')
    open(os.path.join(out, 'shanksom.lua'), 'w').write('\n'.join(L))

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == '--lista':
        for fsb in ('effects.fsb', 'streaming_bank.fsb'):
            b = ler_fsb(os.path.join(sys.argv[1], 'data-pc', 'bootstrap', 'sound', fsb))
            print(fsb, ' '.join(k for k in b if re.search('(?i)knife|punch|hit|swipe', k)))
    else: main(*sys.argv[1:4])
