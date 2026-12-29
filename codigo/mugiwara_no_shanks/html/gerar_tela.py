"""Molduras, manchas do chao e faixa das dicas: python gerar_tela.py -> cenas/tela/*.webp (le so a pasta do jogo)."""
import os, sys
sys.dont_write_bytecode = True
from PIL import Image
import gerar
O = os.path.join(gerar.AQUI, 'cenas', 'tela'); os.makedirs(O, exist_ok=True); T = 'data-pc/textures/'
L = {**{n: T + 'splats/' + n for n in 'blood_ground_1 blood_ground_2 blood_ground_3 blood_ground_4 grenades_ground smashed_ground1 smashed_ground2'.split()},
     'bordas': T + 'halo', 'fraco': T + 'redhalo', 'golpe': T + 'bloodoverlay', 'dica': 'data/ui/tutorialhint_i1'}
for n, f in L.items(): Image.open(os.path.join(gerar.JOGO, f + '.dds')).convert('RGBA').save(os.path.join(O, n + '.webp'), quality=88)
print(len(L), 'imagens de tela')
