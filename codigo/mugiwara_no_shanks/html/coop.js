'use strict';
// Modo cooperativo ("The Backstory"): segundo jogador (Falcone), parceiro automático, reanimar e golpes em dupla.
// Regras de data/stategraphs/shank/coop.lua, death.lua e shank_transitions.lua. Todo o jogo fala do "S": aqui se troca de quem é a vez.
let JOGS = [], COOP = false, J1 = null, J2 = null, TS0 = null, PELES = null;
function vezDe(p) {
  if (!p || p == S) return; Object.assign(S.ent ||= {}, { I, antes, eixo, apertos, toques, TS, volta });
  S = p; ({ I, antes, eixo, apertos, toques, TS, volta } = p.ent);
}
const vivosJ = () => JOGS.filter(p => p.est != 'morto'), outroJ = (p = S) => COOP ? JOGS.find(q => q != p) : null, lider = () => vivosJ()[0] || J1;
const donoDe = e => JOGS.find(p => (p.est == 'preso' && p.g?.e == e) || (p.est == 'agarra' && p.g?.refem == e));
function porJog(f) { if (!COOP) return f(); const s = S; for (const p of vivosJ()) { vezDe(p); f(); } vezDe(s); }
function jogPerto(o) { if (!COOP) return S; const L = vivosJ(); return L.length < 2 ? L[0] || J1 : Math.hypot(L[0].x - o.x, L[0].y - o.y) <= Math.hypot(L[1].x - o.x, L[1].y - o.y) ? L[0] : L[1]; }
function alvoDe(e) {   // cada inimigo escolhe o mais próximo e só muda de ideia quando o outro está bem mais perto
  if (!COOP) return S; const d = donoDe(e); if (d) return e.alvoJ = d; const L = vivosJ(); if (!L.length) return J1; if (L.length == 1) return e.alvoJ = L[0];
  const m = p => Math.abs(p.x - e.x) + 2 * Math.abs(p.y - e.y), a = L.includes(e.alvoJ) ? e.alvoJ : null, p = m(L[0]) <= m(L[1]) ? L[0] : L[1];
  return e.alvoJ = !a || m(p) < m(a) * .65 - 40 ? p : a;
}
const novoJog = () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 32, alt: 160, dir: 1, chao: true, granadas: 3, armaP: 'serra', armaT: 'pistola', ent: { I: {}, antes: {}, eixo: 0, apertos: {}, toques: [], TS: null, volta: { x: 0, y: 0 } } });
async function preparaCoop(f) {   // antes de abrir a fase: um jogador na campanha, dois na coop
  vezDe(J1); COOP = /^c\d/.test(f); TS = TS0; if (!COOP) { JOGS = [J1]; return; }
  if (!PELES) {
    Menu.aviso = 'Carregando o segundo jogador…'; const [g, m, q] = await Promise.all([tabela([], ['shank_basic_coop', 'shank_grapples_coop']), tabela(['shank_multiplayer_source'], []), tabela(['falcone_source'], ['falcone_basic'])]);
    for (const k in g.n) TS0.n[k] ||= g.n[k]; for (const [h, a] of g.a) if (!TS0.a.has(h)) TS0.a.set(h, a);
    const pele = (t, n) => ({ s: new Map([...TS0.s, ...t.s]), a: new Map([...TS0.a, ...t.a]), n }); PELES = [pele(m, TS0.n), pele(q, Object.assign(Object.create(TS0.n), q.n))];
  }
  J2 ||= novoJog(); J2.armas = J1.armas; JOGS = [J1, J2]; TS = PELES[0]; J2.ent.TS = PELES[1]; Parceiro.zera();
}

// ---------- controles do segundo jogador ----------
const TECLAS2 = { Numpad0: 'pulo', Numpad1: 'faca', Numpad2: 'serra', Numpad3: 'tiro', Numpad4: 'agarrar', Numpad5: 'rolar', Numpad6: 'granada', Numpad7: 'trocaP', Numpad9: 'trocaT' }, SETAS = { ArrowLeft: 'esq', ArrowRight: 'dir', ArrowUp: 'cima', ArrowDown: 'baixo' }, tec2 = {};
let humano2 = 0;   // segundos desde que o segundo jogador mexeu; sem ninguém, o parceiro joga sozinho
addEventListener('keydown', e => { if (!COOP || !rodando) return; const b = TECLAS2[e.code] || humano2 > 0 && SETAS[e.code]; if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); humano2 = 30; if (!e.repeat && J2) (S == J2 ? apertos : J2.ent.apertos)[b] = .15; tec2[b] = true; }, true);
addEventListener('keyup', e => { const b = TECLAS2[e.code] || SETAS[e.code]; if (b) tec2[b] = false; }, true);
addEventListener('blur', () => { for (const k in tec2) tec2[k] = false; });
const BOTOES = ['esq', 'dir', 'cima', 'baixo', 'pulo', 'faca', 'serra', 'tiro', 'granada', 'agarrar', 'rolar', 'pausa', 'trocaP', 'trocaT'];
function leEntrada2(dt) {   // chamado com a vez do segundo jogador
  const c = {}, g = [...(navigator.getGamepads?.() || [])].filter(Boolean)[1]; let ex = 0; if (humano2 > 0) humano2 -= dt;
  if (g) { const b = i => !!g.buttons[i]?.pressed; ex = Math.abs(g.axes[0]) > .3 ? g.axes[0] : 0; Object.assign(c, { pulo: b(0), rolar: b(1), agarrar: b(4), faca: b(2), serra: b(3), tiro: b(7) || b(5), granada: b(6), trocaP: b(10), trocaT: b(11), esq: b(14), dir: b(15), cima: b(12) || g.axes[1] < -.6, baixo: b(13) || g.axes[1] > .6 }); if (ex || BOTOES.some(k => c[k])) humano2 = 30; }
  for (const k in tec2) if (tec2[k]) { c[k] = true; humano2 = 30; }
  if (!(humano2 > 0)) { for (const k in c) delete c[k]; ex = 0; Parceiro.pensa(dt, c); }
  antes = I; I = {}; for (const k in apertos) apertos[k] -= dt;
  for (const k of BOTOES) { I[k] = !!c[k]; if (I[k] && !antes[k] && !(tec2[k] && humano2 > 0)) apertos[k] = .15; }
  eixo = I.esq == I.dir ? ex : I.esq ? -1 : 1;
}

// ---------- parceiro automático ----------
const Parceiro = {
  zera() { Object.assign(this, { t: 0, bate: 0, pula: 0, perdido: 0, segura: 0, foge: 0, modo: 'faca' }); },
  pulsa(c, k, cada) { if (this.bate <= 0) { this.bate = cada; c[k] = true; } },
  pensa(dt, c) {
    const L = J1; this.t += dt; this.bate -= dt; this.pula -= dt; this.foge -= dt; if (S.est == 'morto' || S.semControle || S.anda) return;
    const anda = x => { const d = x - S.x; if (Math.abs(d) > 12) c[d > 0 ? 'dir' : 'esq'] = true; return Math.abs(d); }, dx = L.x - S.x, dy = L.y - S.y, longe = Math.abs(dx) > 1150 || Math.abs(dy) > 620 || S.x < cam.x - 60 || S.x > cam.x + larguraTela() + 60;
    this.perdido = longe || ['parede', 'cabo', 'poste', 'gancho', 'beiral'].includes(S.est) ? this.perdido + dt : 0;
    if (this.perdido > 1.6 && L.est == 'livre' && L.chao && !L.anda) { this.perdido = 0; juntaA(L); return; }
    if (S.est == 'preso') return this.pulsa(c, um(['faca', 'serra', 'pulo']), .12);
    if (S.est == 'agarra') { const r = S.g.refem; if (r && r.gx) return this.pulsa(c, um(['faca', 'serra', 'tiro']), .2); this.segura += dt; if (this.segura > 1.1) this.pulsa(c, this.modo, .3); return; } this.segura = 0;
    if (L.est == 'morto') { if (anda(L.x) < 90 && S.chao) this.pulsa(c, 'faca', .3); return this.salta(c, dx, dy); }
    if (S.est == 'coop') return;
    const med = L.est == 'agarra' && L.g.refem, G = med && !med.k.cao && !med.k.chefe && !AGARRA[L.g.m].chao && Math.abs(dy) < 60 && Math.abs(dx) < 560;
    if (G && S.chao && L.g.tempo > .25) { c[dx > 0 ? 'dir' : 'esq'] = true; if ((dx > 0 ? 1 : -1) == S.dir) this.pulsa(c, um(['faca', 'serra']), .3); return; }
    const livres = ini.filter(e => e.hp > 0 && !e.fora && !e.dorme && !['agarrado', 'morto'].includes(e.est) && Math.abs(e.y - S.y) < 170 && Math.abs(e.x - S.x) < 760 && Math.abs(e.x - L.x) < 1000 && !(e.gx && e.k.mudo)).sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x)), e = livres[0];
    if (!e) { const x = L.x - L.dir * 130; if (Math.abs(x - S.x) > 90 || Math.abs(dy) > 90) { anda(x); this.salta(c, x - S.x, dy); } return; }
    const d = e.x - S.x, a = Math.abs(d) - e.r, D = Math.sign(d) || 1, perigo = e.est == 'ataque' || e.gx && [...marcasE(e)].some(k => /attack|charge/.test(k));
    if (perigo && a < 260 && this.foge <= 0 && S.chao && Math.random() < .05) { this.foge = 1.2; c[Math.random() < .7 ? (D > 0 ? 'dir' : 'esq') : (D > 0 ? 'esq' : 'dir')] = c.rolar = true; return; }
    if (e.convida || e.est == 'tonto') { if (a > 110) anda(e.x); else { c[D > 0 ? 'dir' : 'esq'] = true; this.pulsa(c, 'agarrar', .4); } return; }
    if (a > 130) { if (a > 380 && S.chao && Math.random() < .5 && this.bate <= 0) { if (S.dir != D) c[D > 0 ? 'dir' : 'esq'] = true; else this.pulsa(c, 'tiro', .22); } else { anda(e.x); this.salta(c, d, e.y - S.y); } return; }
    if (S.dir != D) { c[D > 0 ? 'dir' : 'esq'] = true; return; }
    if (this.bate <= 0) { const x = Math.random(); this.modo = um(['faca', 'faca', 'serra', 'tiro']); this.pulsa(c, x < .74 ? 'faca' : x < .9 ? 'serra' : e.k.chefe ? 'faca' : 'agarrar', ale(.2, .34)); }
  },
  salta(c, dx, dy) {   // parede, buraco ou plataforma no caminho
    const D = Math.sign(dx) || 1, buraco = S.chao && Math.abs(dx) > 90 && chaoAbaixo(S.x + D * 80, S.y) < S.y - 160 && dy > -160, muro = S.parede && S.parede.s == D, alto = dy > 110 && Math.abs(dx) < 420;
    if (S.chao ? (buraco || muro || alto) : (S.vy < 80 && S.pulos < 1 && (dy > 40 || muro || buraco || chaoAbaixo(S.x, S.y) < S.y - 700))) { if (this.pula <= 0) { this.pula = .3; c.pulo = true; } } else if (this.pula > .05) c.pulo = true;
  }
};
function juntaA(p) {   // traz quem ficou para trás para junto do outro
  const s = S; if (S == p) return; soltaTudo(); for (const k of [-110, 110, -50, 0]) { const x = livreX(p.x, p.x + p.dir * k, p.y, 34), c = chaoAbaixo(x, p.y + 60); if (c < p.y - 60) continue; Object.assign(S, { x, y: c + 140 }); break; }
  if (Math.abs(S.x - p.x) > 200) Object.assign(S, { x: p.x, y: p.y + 60 }); Object.assign(S, { vx: 0, vy: 0, chao: false, est: 'livre', dir: p.dir, inv: 1, pulos: 1, fantasma: false }); toca('fall'); volta = { x: p.x, y: p.y }; vezDe(s);
}
function soltaTudo() { if (S.est == 'agarra') soltaRefem(); if (S.est == 'preso' && S.g?.e) { S.g.e.est = 'livre'; } S.g = S.d = S.cabo = S.c = null; S.carregando = null; }

// ---------- passo ----------
function passoJogs(dt) {
  if (!COOP) { passoShank(dt); return; }
  for (const p of JOGS) { vezDe(p); if (p == J2) leEntrada2(dt); passoShank(dt); if (S.cura?.t > 0) { S.cura.t -= dt; if (S.hp > 0) S.hp = Math.min(HP, S.hp + .3 * HP * dt / .5); }
    if (naFatal(S)) caiJ(); if (S.chao && S.est == 'livre' && chaoAbaixo(S.x - 60, S.y) > S.y - 30 && chaoAbaixo(S.x + 60, S.y) > S.y - 30) volta = { x: S.x, y: S.y }; }
  vezDe(lider()); if (!vivosJ().length) { if ((Rot.fimJ = (Rot.fimJ || 1.8) - dt) <= 0) { Rot.fimJ = 0; vezDe(J1); const n = J1.mortes; Rot.recomeca(); J1.mortes = n; } } else Rot.fimJ = 1.8;
}
function caiJ() {   // quem cai volta para junto do parceiro, sem 40 de vida; sem vida, fica no chão à espera de ajuda
  const o = outroJ(), moi = Rot.moedor(S); perde(40); tremor = .3; Som.toca(moi ? 'shank_moido' : 'shank2'); if (moi) { Som.toca('moedor', .7); for (let i = 0; i < 4; i++) sangue(S.x + ale(-60, 60), S.y + ale(40, 160), um([-1, 1]), true); }
  const morto = S.hp <= 0; soltaTudo(); if (o && o.est != 'morto' && o.chao && !Rot.fatal(o)) juntaA(o); else { Object.assign(S, { x: volta.x, y: volta.y + 10, vx: 0, vy: 0, chao: true, est: 'livre', inv: 1.5 }); toca('getup'); } if (morto) morre();
}
function limitaJ(L) {   // os dois ficam dentro da arena e da imagem
  const o = lider(); for (const p of JOGS) { if (p.est == 'morto' && !L) continue; const a = L ? L.a + 40 : 40, b = L ? L.b - 40 : NIVEL.larg - 40, x = lim(p.x, a, b); if (x == p.x) continue; if (Math.abs(x - p.x) > 260 && p != o && o.x > a - 1 && o.x < b + 1) { const s = S; vezDe(p); juntaA(o); if (p.est == 'livre' && p.hp <= 0) p.est = 'morto'; vezDe(s); } else { p.x = x; if (['corrida', 'rampa'].includes(p.est)) p.est = 'livre'; } }
  if (humano2 > 0 && vivosJ().length > 1) { const w = 1280 / Z; for (const p of JOGS) { const x = lim(p.x, cam.x + 45, cam.x + w - 45); if (x != p.x && Math.abs(J1.x - J2.x) > w * .8) p.x = x; } }
}
function cameraJ(alvo) {   // enquadra os dois; com o parceiro automático, a câmera acompanha o jogador
  if (!COOP) return alvo(); const L = vivosJ(); if (L.length < 2) { const s = S; vezDe(L[0] || J1); const r = alvo(); vezDe(s); return r; }
  const s = S; vezDe(J1); const a = alvo(); const dx = Math.abs(J1.x - J2.x), dy = Math.abs(J1.y - J2.y); if (Rot.cams.at(-1)?.Type == 'PushPositionalCamera' || !(humano2 > 0) && (dx > 760 || dy > 420)) { vezDe(s); return a; }
  vezDe(J2); const b = alvo(); vezDe(s); const w = humano2 > 0 ? .5 : .25; return [a[0] * (1 - w) + b[0] * w, a[1] * (1 - w) + b[1] * w, Math.min(a[2], Math.max(.5, Math.min(1280 / (dx + 620), 720 / (dy + 440))))];
}

// ---------- caído, reanimar (death.lua) ----------
function passoCaido(dt) {
  S.vx = 0; S.vy = Math.max(S.vy - GRAV * dt, -1700); move(S, dt); const o = outroJ();
  if (S.c?.tipo == 'levanta') {
    const f = S.t * 30; if (f < 19 && !(o.est == 'coop' && o.c?.tipo == 'reanima')) { S.c = null; toca('getup_hurt_loop'); return; }
    if (f >= 19 && S.hp <= 0) { S.hp = HP / 2; S.inv = 3; Som.toca('shank1', .5); } if (f >= 33) { S.c = null; S.est = 'livre'; S.pulos = 0; toca('idle'); } return;
  }
  if (S.an != 'getup_hurt_loop' && S.t >= animS().dur) toca('getup_hurt_loop');
}
function reanima() {
  const o = outroJ(); if (!o || Math.abs(o.y - S.y) > 90 || Math.abs(o.x - S.x) > 150) return false; const cego = o.est == 'coop' && o.c?.tipo == 'cego'; if (!(o.est == 'morto' && !o.c) && !cego) return false;
  S.dir = Math.sign(o.x - S.x) || S.dir; S.vx = 0; S.est = 'coop'; S.c = { tipo: 'reanima' }; toca('coop_reviver'); Som.toca('agarra', .5);
  if (cego) { o.est = 'livre'; o.c = null; const s = S; vezDe(o); toca('idle'); vezDe(s); return true; } const s = S; vezDe(o); S.dir = -s.dir; S.x = livreX(s.x, s.x + s.dir * 100, s.y, S.r); S.c = { tipo: 'levanta' }; toca('coop_revivee'); vezDe(s); return true;
}
function cega() {   // granada de luz do chefe da SWAT: quem não estava em guarda fica atordoado de 3 a 5 s
  porJog(() => { if (S.inv > 0 || ['guarda', 'morto', 'preso', 'agarra'].includes(S.est)) return; soltaTudo(); S.est = 'coop'; S.c = { tipo: 'cego', fim: ale(3, 5) }; S.vx = 0; toca('getup_hurt_loop'); });
}

// ---------- golpes em dupla (coop.lua) ----------
function dupla(k) {   // ataque ou agarrão com o parceiro segurando alguém: corre até ele
  const o = outroJ(); if (!o || o.est != 'agarra' || !S.chao) return false; const e = o.g.refem, M = AGARRA[o.g.m]; if (!e || e.k.cao || e.k.chefe || M.chao || M.ar || M.chefe || M.deitado) return false;
  const d = (o.x - S.x) * S.dir; if (d < 0 || d > (e.k.grande ? 650 : 600) || Math.abs(o.y - S.y) > 70) return false; S.est = 'coop'; S.c = { tipo: 'corre', e, serra: k == 'serra' }; toca('coop_rollby_low'); Som.toca('rolar', .5); return true;
}
function passoDupla(dt, ex) {
  const c = S.c, o = outroJ(), f = S.t * 30, fim1 = an => { S.est = 'livre'; S.c = null; S.pulos = 0; if (an) toca(an); }; if (!c || !o) return fim1('idle');
  if (c.tipo == 'reanima') { S.vx = 0; if (f >= 33) fim1('idle'); }
  else if (c.tipo == 'cego') { S.vx = 0; if ((c.fim -= dt) <= 0) fim1('idle'); }
  else if (c.tipo == 'corre') {
    c.t = (c.t || 0) + dt; if (o.est != 'agarra' || o.g.refem != c.e || c.t > 1.3 || S.parede || !S.chao) return fim1('idle'); o.g.tempo = 0; S.vx = S.dir * 1152; if (f >= 15) S.t = 0;
    if (Math.abs(o.x - S.x) > 120) return; const e = c.e, s = S; o.g.refem = null; S.vx = 0;
    if (e.k.grande) { S.c = { tipo: 'encontrao', e }; toca('grappled_coop_tackle'); vezDe(o); S.est = 'livre'; S.g = null; toca('idle'); S.vx = 0; vezDe(s); e.est = 'dor'; e.vx = 0; machuca(e, 10, 'soco'); return; }
    vezDe(o); S.est = 'coop'; S.g = null; S.dir = -s.dir; S.c = { tipo: 'ergue' }; toca('coop_allyoop'); vezDe(s); vai(e, 'sobe1'); Object.assign(e, { x: o.x + s.dir * 10, y: o.y + 190, vx: 0, vy: 13 * MPS, chao: false });
    S.c = { tipo: 'salta', e, serra: c.serra }; toca(c.serra ? 'coop_allyoop_jump_saw' : 'coop_allyoop_jump'); S.vx = S.dir * 16 * MPS * .174; S.vy = 16 * MPS * .985; S.chao = false; S.y += 1; Som.toca('salto2', .5);
  }
  else if (c.tipo == 'ergue') { S.vx = 0; if (S.an == 'coop_allyoop' && f >= 23) toca('grapple_coop_toss_pst'); else if (S.an != 'coop_allyoop' && f >= 15) fim1('idle'); }
  else if (c.tipo == 'salta') {
    const e = c.e; if (S.chao && f > 4) return fim1('land'); if (e.hp > 0 && f < 14) { e.vy = Math.max(e.vy, S.vy * .8); e.vx = 0; } if (f < 7) return;
    if (e.hp > 0 && !e.fora && !e.chao && Math.abs(e.x - S.x) < 260 && Math.abs(e.y - S.y) < 330) { S.c = null; prende(e); Som.toca('agarra', .7); return golpeAgarra(c.serra ? 'dSerra' : 'dPega'); } if (f >= 14) fim1('fall');
  }
  else if (c.tipo == 'encontrao') { S.vx = 0; if (!c.ok && f >= 9) { c.ok = true; const e = c.e; machuca(e, 20, 'soco', true); lanca(e, S.dir, 150, 14, 'cai'); if (e.hp <= 0) { e.m = null; e.est = 'morto'; e.morto = 0; e.voando = true; Som.toca('grande_morte'); } tremor = .35; } if (S.t >= animS().dur) fim1('idle'); }
  else if (c.tipo == 'rola') { S.vx = S.dir * 768 * (S.an == 'coop_rollby_high' && f >= 7 && f < 12 ? .4 : 1); if (S.an == 'coop_shoulderroll' && f >= 6 && apertou('pulo')) { fim1(); pula(11.5 * 1.25 * MPS, 'salto2'); return toca('wall_climb_jump'); } if (S.t >= animS().dur || S.parede) fim1('run'); }
  else fim1('idle');
}
function cruzaJ() {   // correndo ao encontro do parceiro: um passa por cima e o outro por baixo; agachado (Baixo), serve de trampolim
  const o = outroJ(); if (!o || S.corr < .2 || !S.chao || !o.chao || o.est != 'livre' || Math.abs(o.y - S.y) > 40) return false; const d = (o.x - S.x) * S.dir; if (d < 40 || d > 260) return false;
  const vem = o.vx * S.dir < -300, baixo = (o == S ? I : o.ent.I)?.baixo && Math.abs(o.vx) < 60; if (!vem && !baixo) return false;
  S.est = 'coop'; S.c = { tipo: 'rola' }; if (baixo) toca('coop_shoulderroll'); else { toca('coop_rollby_high'); const s = S; vezDe(o); S.est = 'coop'; S.c = { tipo: 'rola' }; toca('coop_rollby_low'); vezDe(s); } Som.toca('rolar', .5); return true;
}
function pulaNoParceiro() {   // caindo sobre o parceiro e apertando Pular: salto muito mais alto
  const o = outroJ(); if (!o || o.est == 'morto' || S.vy > 0 || Math.abs(o.x - S.x) > 100 || S.y < o.y + 60 || S.y > o.y + 330) return false; S.pulos = 1; pula(11.5 * 1.5 * MPS, 'salto2'); toca('dbl_jump'); return true;
}
const AGARRA_COOP = {
  dPega: { s: 'grapple_coop_catch', e: 'thrown', dura: 26, ramo: 99, inv: 99, ar: true, maos: true, cai: 'dBate', ev: [[0, () => { S.chao = false; S.y += 1; S.vx = S.dir * 5 * MPS; S.vy = 10 * MPS * .866; }], [19, () => { S.vx = 0; S.vy = -30 * MPS; }]], segue: 'dCai' },
  dCai: { s: 'air_grapple_grab_fall_loop', e: 'thrown', dura: 4, ramo: 99, inv: 99, ar: true, maos: true, cai: 'dBate', ev: [], segue: 'dCai' },
  dBate: { s: 'grapple_coop_catch_slam', e: 'thrown', dura: 21, ramo: 14, inv: 21, maos: true, ev: [[1, e => { machuca(e, 60, 'soco', true); tremor = .5; Som.toca('explode3', .5); po(S.x - 80, S.y); po(S.x + 80, S.y); for (const o of [...ini]) if (o != e && o.est != 'morto' && Math.abs(o.x - S.x) < 250 + o.r && Math.abs(o.y - S.y) < 110) fere(o, { dano: 15, forte: true, tag: 'fallback', granada: true, dir: Math.sign(o.x - S.x) || S.dir }); }], [5, e => larga(e, 160, 4)]] },
  dSerra: { s: 'grapple_coop_saw_slam', e: 'thrown', dura: 24, ramo: 20, inv: 24, ar: true, maos: true, ev: [[0, () => { S.chao = false; S.vx = 0; S.vy = 7 * MPS; }], ...[2, 5, 8].map(f => [f, e => machuca(e, 10, 'serra')]), [10, e => machuca(e, 20, 'serra', true)], [11, e => { larga(e, 160, 4); e.vy = -13 * MPS; tremor = .3; }]] }
};

// ---------- imagem ----------
function hudJ2() {
  if (!COOP) return; const s = S; vezDe(J2); poeHud(142, 505, 86.45, { image: { troca: HIMG.j_falcone }, healthBar: quadroVida(S.hp / HP), grenadeTxt: S.granadas, meleeSlot: { serra: 1, machete: 3 }[S.armaP] ?? 0, gunSlot: { pistola: 2, doze: 4 }[S.armaT] ?? 0, specialSlot: false, comboanim: false, comboNum: 0 }, 'p2'); pintaIcones(505); vezDe(s);
  cx.textAlign = 'left'; cx.font = '800 15px "Arial Narrow","Segoe UI",sans-serif'; cx.lineWidth = 4; cx.strokeStyle = '#000'; cx.fillStyle = '#ffe14a'; for (const [n, x] of [['SHANK', 206], ['FALCONE' + (humano2 > 0 ? '' : ' (automático)'), 521]]) { cx.strokeText(n, x, 40); cx.fillText(n, x, 40); }
}
function pedeAjuda() {   // indicador "help" sobre quem está caído
  for (const p of JOGS) if ((p.est == 'morto' || p.est == 'coop' && p.c?.tipo == 'cego') && p.t > .5 && !(p.c?.tipo == 'levanta') && (T * 3 | 0) % 4) { base(); const x = tx(p.x + 20), y = ty(p.y + 235); cx.font = '900 26px Impact, "Arial Black", sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.fillStyle = '#f5c21b'; cx.strokeText('AJUDE! (Faca)', x, y); cx.fillText('AJUDE! (Faca)', x, y); cx.textAlign = 'start'; }
}
