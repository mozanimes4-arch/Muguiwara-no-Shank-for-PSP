'use strict';
// Partitura do original, lida de data-pc/bootstrap/sound/shank.fev: parte -> [tema, parte que segue sozinha, { pista: parte }].
// Quando chega uma pista ligada à parte atual, a troca espera a parte acabar; sem ligação, as duas se cruzam em 2 s.
const PARTITURA = {
  city1: ['1-A_Ambient', 'city2'], city2: ['1-A_Ambient', 'city2', { '1-A_Calm': 'city3' }], city3: ['1-A_Calm', 'city3', { '1-A_Build': 'city4' }],
  city4: ['1-A_Build', 'city4b', { '1-A_Climax': 'city5' }], city4b: ['1-A_Build', 'city4', { '1-A_Climax': 'city5' }], city5: ['1-A_Climax', 'city5b'], city5b: ['1-A_Climax', 'city5c'], city5c: ['1-A_Climax', 'city5'],
  train1: ['1-B_Ambient', 'train1', { '1-B_Calm': 'train2' }], train2: ['1-B_Calm', 'train2', { '1-B_Build': 'train4' }], train4: ['1-B_Build', 'train4', { '1-B_Build2': 'train3' }], train3: ['1-B_Build2', 'train3'],
  train6: ['TrainClimax', 'train5'], train5: ['TrainClimax', 'train5b'], train5b: ['TrainClimax', 'train5'],
  meat1: ['1-C_Ambient', 'meat1', { '1-C_Calm': 'meat2' }], meat2: ['1-C_Calm', 'meat2', { '1-C_Build1': 'meat3' }], meat3: ['1-C_Build1', 'meat3', { '1-C_Build2': 'meat4' }],
  meat4: ['1-C_Build2', 'meat5', { '1-C_Climax': 'meat6' }], meat5: ['1-C_Build2', 'meat4', { '1-C_Climax': 'meat6' }], meat6: ['1-C_Climax', 'meat6b'], meat6b: ['1-C_Climax', 'meat6'],
  boss1: ['GenericBoss', 'boss2'], boss2: ['GenericBoss', 'boss3'], boss3: ['GenericBoss', 'boss3b'], boss3b: ['GenericBoss', 'boss3']
};
const Musica = {
  parte: '', pista: '', prox: null, proxNome: '',
  abre(p) { const a = new Audio('sons/musica_' + p + '.ogg'); a.preload = 'auto'; return a; },
  existe: n => Object.values(PARTITURA).some(p => p[0] == n),
  toca(n) {   // n = pista (MusicCue)
    if (!this.existe(n)) return; const P = PARTITURA[this.parte], m = Som.musica;
    if (P && m && P[0] == n) { this.pista = ''; this.prepara(); if (m.paused && !m.ended) m.play().catch(() => {}); return; }
    if (P && m && !m.paused && P[2]?.[n]) { this.pista = n; return this.prepara(); }
    if (m && !m.paused) this.some(m); this.pista = ''; this.comeca(Object.keys(PARTITURA).find(p => PARTITURA[p][0] == n));
  },
  comeca(p, a = this.abre(p)) { this.parte = p; Som.musica = a; a.volume = .4 * Som.vol; a.onended = () => { if (Som.musica == a) { if (PARTITURA[p][2]?.[this.pista]) this.pista = ''; this.comeca(this.proxNome, this.prox); } }; this.prepara(); a.play().catch(() => {}); },
  prepara() {   // deixa a próxima parte carregada, para a emenda não ter buraco
    const P = PARTITURA[this.parte], q = P[2]?.[this.pista] || P[1]; Som.musica.loop = q == this.parte; if (Som.musica.loop) { this.prox = null; this.proxNome = ''; return; }
    if (this.proxNome != q || !this.prox) { this.prox = this.abre(q); this.proxNome = q; }
  },
  some(a) { a.onended = null; a.loop = false; const v = a.volume, t0 = performance.now(), id = setInterval(() => { const k = 1 - (performance.now() - t0) / 2000; if (k <= 0) { a.pause(); clearInterval(id); } else a.volume = v * k; }, 50); }
};
