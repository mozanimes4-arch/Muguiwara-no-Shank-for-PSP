# Perfil de cada console. dev = quantos pontos da tela valem 1 ponto do jogo original (1280x720).
# raster: consoles com o mesmo valor partilham os cenarios ja reduzidos. orc = memoria (MB) reservada para CENARIO + PERSONAGENS.
CONSOLES = {
    'psp':     dict(nome='PSP (2000 ou mais novo)', tela=(480, 272), dev=(.375, .3778),  raster='psp',  pagina=512,  cel=126, fmt='t8',   orc=30),
    'psvita':  dict(nome='PS Vita',                 tela=(960, 544), dev=(.75, .7556),   raster='hd',   pagina=1024, cel=254, fmt='bc',   orc=100),
    '3ds':     dict(nome='Nintendo 3DS / New 3DS',  tela=(400, 240), dev=(.3333, .3333), raster='3ds',  pagina=512,  cel=126, fmt='etc1', orc=24),
    'switch':  dict(nome='Nintendo Switch',         tela=(1280, 720), dev=(1, 1),        raster='hd',   pagina=1024, cel=254, fmt='bc',   orc=400),
    'wiiu':    dict(nome='Wii U',                   tela=(1280, 720), dev=(1, 1),        raster='hd',   pagina=1024, cel=254, fmt='bc',   orc=300),
    'android': dict(nome='Android',                 tela=(1280, 720), dev=(1, 1),        raster='hd',   pagina=1024, cel=254, fmt='etc2', orc=200),
    'wii':     dict(nome='Wii',                     tela=(640, 480), dev=(.5, .6667),    raster='wii',  pagina=512,  cel=126, fmt='cmpr', orc=40),
}
