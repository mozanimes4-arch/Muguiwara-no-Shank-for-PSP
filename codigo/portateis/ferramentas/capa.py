# Capa (ICON0, 144x80) e fundo (PIC1, 480x272) da PSP, sem assinatura: ela fica so dentro do jogo. capa.py <pasta>
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H = os.path.dirname(os.path.abspath(__file__))+'/../../mugiwara_no_shanks/html/menu/'; T = Image.open(H+'titlescreen_i4.jpg').convert('RGB')
# logotipo recortado do titulo: o vermelho vivo mais um contorno preto
c = T.crop((85, 60, 610, 250)); a = np.asarray(c).astype(int); m = Image.fromarray(((a[..., 0] > 185) & (a[..., 1] < 75) & (a[..., 2] < 75)).astype(np.uint8)*255).filter(ImageFilter.MedianFilter(5))
def logo(larg, borda):
    k = larg/c.width; s = (larg, round(c.height*k)); q = Image.new('L', (s[0]+4*borda, s[1]+4*borda)); q.paste(m.resize(s, Image.LANCZOS), (2*borda, 2*borda)); f = Image.new('L', (c.width, c.height)); g = Image.new('RGBA', q.size); fora = q.filter(ImageFilter.MaxFilter(2*borda+1)); g.paste((12, 4, 4, 255), (0, 0), fora); r = Image.new('RGB', q.size, (226, 20, 14)); r.paste(c.resize(s, Image.LANCZOS), (2*borda, 2*borda)); g.paste(r, (0, 0), q); return g
E = 8; W, h = 144*E, 80*E; b = T.crop((590, 96, 1166, 416)).resize((W, h), Image.LANCZOS); esc = Image.new('L', (W, 1)); esc.putdata([int(150*max(0, 1-x/(W*.62))) for x in range(W)]); b.paste((110, 0, 0), (0, 0), esc.resize((W, h)))
L = logo(540, 14); b.paste(L, (12, 200), L); b = b.resize((144, 80), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.6, 60, 0)); d = ImageDraw.Draw(b); d.rectangle((0, 0, 143, 79), outline=(0, 0, 0, 255)); b.save(sys.argv[1]+'/ICON0.PNG')
p = T.resize((480, 270), Image.LANCZOS); q = Image.new('RGB', (480, 272)); q.paste(p, (0, 1)); q.save(sys.argv[1]+'/PIC1.PNG')
