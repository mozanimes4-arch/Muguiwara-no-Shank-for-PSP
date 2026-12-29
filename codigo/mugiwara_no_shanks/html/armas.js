'use strict';
// Armas que o Shank ganha da fase 2b em diante. Números de data/stategraphs/shank (attacks_chains, attacks_sword, attacks_uzi, grapples_*, carryweapon_*) e constants.lua.
const ARMAS_P = [['serra', 'Motosserra'], ['machete', 'Machete'], ['corrente', 'Correntes'], ['espada', 'Espada']], ARMAS_T = [['pistola', 'Pistolas'], ['doze', 'Espingarda'], ['uzi', 'Uzi']];
const GOLPES_P = { machete: 'achete', corrente: 'orrente', espada: 'spada' }, SOM_P = { orrente: [['punho1', 'punho2'], ['punho_hit1', 'punho_hit2']], spada: [['espada1', 'espada2', 'espada3'], ['espada_hit']] };
const somArma = (k, bate) => { for (const q in SOM_P) if (k?.includes(q)) return um(SOM_P[q][bate ? 1 : 0]); return ''; };
const pesadaN = k => { const a = S.armaP; return a == 'serra' ? k : k == 'serra' ? a : k == 'arSerra' ? 'ar' + a[0].toUpperCase() + a.slice(1) : k; };
const varianteP = k => k == 'serra' || !GOLPES_P[k] ? k : I.baixo ? k + 'Sobe' : eixo && Math.abs(S.vx) > 500 ? k + 'Corre' : k;
trocaArma = q => {
  const L = (q == 'P' ? ARMAS_P : ARMAS_T).filter(([k], i) => !i || S.armas[k]), c = q == 'P' ? 'armaP' : 'armaT'; if (S.est == 'carga') return largaCarga(); if (L.length < 2) return;
  const n = L[(L.findIndex(a => a[0] == S[c]) + 1) % L.length]; S[c] = n[0]; mostra(n[1], 1.2); Som.toca(n[0] == 'uzi' ? 'uzi_arma' : 'arma', .5); guardaArmas();
};
function ganhaArma(k) { if (['minigun', 'flamethrower'].includes(k)) return pegaCarga(k); S.armas[k] = true; const p = ARMAS_P.find(a => a[0] == k), t = ARMAS_T.find(a => a[0] == k); if (p) S.armaP = k; else S.armaT = k; mostra(`${(p || t)[1]}! Troque com ${p ? 'Q' : 'E'}`, 4); guardaArmas(); }

const COMBO_ARMAS = {   // chains: 8 por golpe e 16 no fim; sword: 6
  corrente: [golpe(['chain_attack1_pre', 'chain_attack1'], 1, 230, 8, { em: .07, av: 180, tag: 'stagger' }), golpe(['chain_attack2_pre', 'chain_attack2'], 1, 215, 8, { em: .18, av: 130 }), golpe(['chain_combo_end_pre', 'chain_combo_end'], 1, 255, 16, { em: .14, av: 260, forte: true, tag: 'fallback' })],
  correnteSobe: [golpe(['fist_sweep'], 0, 255, 8, { em: .32, av: 200, forte: true, tag: 'popup' })],
  correnteCorre: [golpe(['chain_attack3_pre', 'chain_attack3'], 1, 235, 8, { em: .15, corre: true, tag: 'stagger' }), golpe(['chain_attack4_pre', 'chain_attack4'], 1, 160, 8, { em: .19, av: 200 }), golpe(['chain_combo_end2_pre', 'chain_combo_end2'], 1, 250, 8, { em: .14, av: 200, forte: true, tag: 'fallback' })],
  arCorrente: [golpe(['air_punch_pre', 'air_punch'], 1, 200, 8, { em: .15, forte: true, tag: 'fallback' })],
  espada: [golpe(['sword_attack1_pre', 'sword_attack1'], 1, 325, 6, { em: .06, av: 200 }), golpe(['sword_attack2_pre', 'sword_attack2'], 1, 300, 6, { em: .06, av: 200, tag: 'stagger' }), golpe(['sword_leap_pre', 'sword_leap_atk1', 'sword_leap_atk2', 'sword_leap_pst'], 1, 320, 12, { em: .2, av: 420, forte: true, roda: true, tag: 'knockback' })],
  espadaSobe: [golpe(['sword_uppercut_pre', 'sword_uppercut'], 1, 290, 6, { em: .08, av: 160, forte: true, tag: 'popup' })],
  espadaCorre: [golpe(['sword_attack3_pre', 'sword_attack3'], 1, 300, 6, { em: .12, corre: true, tag: 'stagger' }), golpe(['sword_attack4_pre', 'sword_attack4'], 1, 300, 6, { em: .05, corre: true }), golpe(['sword_attack5_pre', 'sword_attack5'], 1, 300, 6, { em: .1, av: 250, forte: true, tag: 'fallback' })],
  arEspada: [golpe(['sword_dwn_atk_pre', 'sword_dwn_atk'], 1, 290, 6, { em: .1, forte: true, tag: 'falldown' })]
};
const chicote = (e, d) => { Som.toca(um(['punho_hit1', 'punho_hit2']), .5); machuca(e, d, 'soco'); };
const rajadaMao = (n, dx, dy, d) => Array.from({ length: n }, (_, i) => [11 + i * 2, e => { const c = osso('hed'); clarao(c.x + S.dir * dx, c.y + dy, S.dir, -20); Som.toca('uzi_tiro', .4); machuca(e, d, 'tiro'); }]);
const AGARRA_ARMAS = {
  corr: { s: 'grapple_chains', e: 'grappled_chains', dura: 5, ramo: 99, ev: [[0, () => { S.g.voltasC = 0; Som.toca('enforca1', .6); }]], fim: () => 'corrL' },
  corrL: { s: 'grapple_chains_loop', e: 'grappled_chains_loop', dura: 25, ramo: 10, ev: [[0, () => S.g.voltasC = (S.g.voltasC || 0) + 1], ...[3, 6, 9].map(f => [f, e => machuca(e, 2, 'soco')])], escolhe: q => q.prox == 'faca' ? 'corrFim' : null, fim: q => q.prox == 'serra' && q.voltasC < 3 ? 'corrL' : 'corrFim' },
  corrFim: { s: 'grapple_chains_slam', e: 'grappled_chains_slam', dura: 34, ramo: 23, inv: 16, ev: [[2, () => Som.toca('shank2', .5)], [15, e => { chicote(e, 16); tremor = .3; }], [16, e => larga(e, 160, 6)]] },
  corrChuta: { s: 'grapple_chains_kick', e: 'grappled_chains_hit', dura: 24, ramo: 16, inv: 5, ev: [[4, e => chicote(e, 16)], [5, e => larga(e, 160, 8)]] },
  gCorr: { s: 'grd_grapple_chains_finisher', e: 'grd_grappled_chains_finisher', dura: 53, ramo: 45, inv: 99, chao: true, ev: [[10, e => chicote(e, 8)], [19, e => chicote(e, 8)], [34, e => { chicote(e, 16); tremor = .3; larga(e, 160, 3); }]] },
  espFim: { s: 'grapple_sword_finisher', e: 'grappled_sword_finish', dura: 66, ramo: 58, inv: 48, ev: [[8, e => { Som.toca('espada1', .6); machuca(e, 6, 'corte'); }], [24, e => { Som.toca('espada2', .6); machuca(e, 6, 'corte', true); }], [44, e => { Som.toca('espada_hit', .7); machuca(e, 16, 'corte', true); larga(e, 160, 12); }]] },
  gEsp: { s: 'grd_grapple_sword', e: 'grd_grappled_sword', dura: 38, ramo: 34, inv: 99, chao: true, ev: [[8, () => Som.toca('espada2', .6)], [12, e => { Som.toca('espada_hit', .6); machuca(e, 16, 'corte', true); }], [26, e => larga(e, 160, 5)]] },
  uziFim: { s: 'grapple_uzi_finish', e: 'grappled_uzi_finish', dura: 55, ramo: 48, ev: [[2, () => Som.toca('uzi_arma', .5)], ...rajadaMao(12, 60, 20, 1.5), [36, e => { machuca(e, 5, 'soco', true); larga(e, 160, 8); }]] },
  gUziPre: { s: 'grd_grapple_uzi_pre', e: 'grd_grappled_shoot_pre', dura: 10, ramo: 99, chao: true, ev: [[0, () => { S.g.tiros = 0; Som.toca('uzi_arma', .4); }]], fim: () => 'gUzi' },
  gUzi: { s: 'grd_grapple_uzi', e: 'grd_grappled_shoot', dura: 13, ramo: 99, chao: true, ev: [0, 2, 4, 6, 8, 10, 12].map(f => [f, () => disparaUzi({ cano: [110, 15], ve: 0, mira: 0, dy: 0 })]), fim: q => q.prox == 'tiro' && (q.rajadas = (q.rajadas || 0) + 1) < 4 ? 'gUzi' : 'gUziFim' },
  gUziFim: { s: 'grd_grapple_uzi_pst', e: 'grd_grappled_shoot_pst', dura: 14, ramo: 8, chao: true, ev: [], fim: () => 'gEspera' }
};
const TROCA_AG = {   // que agarrão cada arma usa no lugar do da motosserra ou das pistolas
  machete: { serra: 'mFim', serraCima: 'mFim', gSerra: 'gMachete' }, corrente: { serra: 'corr', serraCima: 'corr', gSerra: 'gCorr' }, espada: { serra: 'espFim', serraCima: 'espFim', gSerra: 'gEsp' },
  doze: { tiro: 'dFim', gTiroPre: 'gDozePre', gTiroTPre: 'gDozeTPre' }, uzi: { tiro: 'uziFim', gTiroPre: 'gUziPre' }
};
const golpeNovoN = m => { const n = TROCA_AG[S.armaP]?.[m] || TROCA_AG[S.armaT]?.[m] || m; return n == 'corrFim' && S.g?.refem?.k.grande ? 'corrChuta' : n; };

// ---------- uzi: segurar o tiro mantém a rajada; 1,25 s até recarregar ----------
const UZI = { frente: { pre: 'uzi_pre', fogo: 'uzi_atk', carrega: 'uzi_reload', cano: [160, 8], ve: 0, mira: 0, dy: 0 }, cima: { pre: 'uzi_pre_up', fogo: 'uzi_atk_up', carrega: 'uzi_reload_up', cano: [150, 75], ve: 30, mira: 33, dy: -30, arco: 30 }, baixo: { pre: 'uzi_pre_dwn', fogo: 'uzi_atk_dwn', carrega: 'uzi_reload_dwn', cano: [130, -100], ve: -40, mira: -38, dy: -20, chao: true }, ar: { fogo: 'uzi_air_attack', cano: [140, -70], ve: -35, mira: -35, dy: -20, chao: true }, dive: { fogo: 'uzi_dive', cano: [170, -40], ve: 0, mira: 0, dy: -35 } };
function atiraUzi() { const m = !S.chao ? 'ar' : I.cima ? 'cima' : I.baixo ? 'baixo' : eixo && Math.abs(S.vx) > 500 ? 'dive' : 'frente'; if (S.chao && eixo) S.dir = Math.sign(eixo); S.est = 'atira'; S.g = { uzi: true, modo: m, fase: UZI[m].pre ? 'pre' : 'fogo', gasto: 0, prox: null, feito: true, n: 0 }; toca(UZI[m][S.g.fase]); Som.toca('uzi_arma', .5); }
function disparaUzi(M) { multiDispara(M, 1, 20, 3, 1920); Som.toca('uzi_tiro', .35); }
function multiDispara(M, dano, arco, alvos, alc) {   // atinge até n alvos dentro do leque, os mais próximos primeiro
  const c = osso('hed'), tg = Math.tan(M.mira * Math.PI / 180), ab = Math.tan((M.arco || arco) * Math.PI / 180), oy = c.y + M.dy; clarao(c.x + S.dir * M.cano[0], c.y + M.cano[1], S.dir, M.ve + ale(-5, 5));
  let max = alc; for (const w of S.dir > 0 ? parD : parE) { const l = (w.x - S.x) * S.dir, y = oy + tg * l; if (l > 0 && l < max && y > w.a && y < w.b) max = l; }
  const dentro = (x, y0, y1, r) => { const l = (x - S.x) * S.dir; if (l < -20 || l - r > max) return false; const k = Math.max(l, 0), y = oy + tg * k, a = ab * k * .5 + 14; return y - a < y1 && y + a > y0; };
  const L = [...ini.filter(e => !['morto', 'agarrado'].includes(e.est) && !(e.est == 'chao' && !M.chao) && dentro(e.x, e.y, e.y + e.alt + 30, e.r)).map(e => [Math.abs(e.x - S.x), e]), ...objs.filter(o => alvoObj(o) && o.def.tiro && dentro(o.x, o.y + (o.def.meio ?? o.def.h / 2) - o.def.h / 2, o.y + (o.def.meio ?? o.def.h / 2) + o.def.h / 2, o.def.w / 2)).map(o => [Math.abs(o.x - S.x), null, o])].sort((a, b) => a[0] - b[0]).slice(0, alvos);
  for (const [, e, o] of L) e ? fere(e, { dano, tiro: true, dir: S.dir, y: lim(c.y - 60, e.y + 30, e.y + e.alt * .85) }) : o.def.bate(o, S.dir);
}
function passoUzi(ex, dt) {
  const q = S.g, M = UZI[q.modo], f = S.t * 30, ar = q.modo == 'ar', D = animS().dur * 30, segura = I.tiro || q.prox == 'tiro'; if (ar && S.chao) { S.est = 'livre'; S.vx = 0; return toca('land'); } if (!ar && !S.chao) { S.est = 'livre'; return toca('fall'); }
  if (ar) { S.vy = Math.max(S.vy, -160); S.vx += (ex * 200 - S.vx) * Math.min(1, dt * 4); } else S.vx = q.modo == 'dive' && f < 14 ? S.dir * 700 : 0; for (const k of ['faca', 'serra', 'granada']) if (apertou(k)) q.prox = k;
  const atira1 = q.fase == 'fogo' && (q.modo != 'dive' || f > 8 && f < 24) || q.fase == 'pre' && f >= 10; if (atira1) { q.gasto += dt; while (q.n * 2 <= f - (q.fase == 'pre' ? 10 : 0)) { q.n++; disparaUzi(M); } }
  if (f > 6 && !ar && q.fase != 'recarga') { if (apertou('rolar')) return rola(ex); if (apertou('pulo')) { S.est = 'livre'; S.pulos = 0; pula(); return toca('jump'); } }
  if (q.prox && f > 9) { if (ex) S.dir = Math.sign(ex); S.est = 'livre'; return q.prox == 'granada' ? jogaGranada() : ataca(ar ? 'ar' + q.prox[0].toUpperCase() + q.prox.slice(1) : q.prox); }
  if (f < D) return; const vai1 = (m, fase) => { q.modo = m; q.fase = fase; q.n = 0; toca(UZI[m][fase == 'recarga' ? 'carrega' : fase]); };
  if (ar) { S.est = 'livre'; return toca('fall'); } if (q.fase == 'recarga') { q.gasto = 0; if (!segura) { S.est = 'livre'; return toca('uzi_pst'); } }
  if (segura && q.modo != 'dive') { if (q.gasto >= 1.25) { Som.toca('uzi_recarga', .6); return vai1(q.modo, 'recarga'); } if (ex) S.dir = Math.sign(ex); return vai1(I.cima ? 'cima' : I.baixo ? 'baixo' : 'frente', 'fogo'); }
  S.est = 'livre'; toca('uzi_pst');
}
function ligaArmas() {   // chamado por jogo.js, quando as pistolas já existem
  pesada = pesadaN; GOLPE_NOVO = golpeNovoN; const a = passoAtira, b = atira; passoAtira = ex => S.g.uzi ? passoUzi(ex, DT) : a(ex); atira = (modo, fase = 'pre') => S.armaT == 'uzi' && fase == 'pre' ? atiraUzi() : b(modo, fase);
  Object.assign(COMBO, COMBO_ARMAS); Object.assign(AGARRA, AGARRA_ARMAS); const c = apanha; apanha = () => { const o = S.chao && objs.find(o => o.def.carga && !o.fora && T > (o.espera0 || 0) && perto(o, 90, 120)); if (!o) return c(); o.fora = true; pegaCarga(o.def.carga); return true; };
}

// ---------- metralhadora e lança-chamas tirados dos inimigos: anda devagar e só atira; qualquer pancada, pulo ou rolagem larga a arma ----------
const CARGA = {
  minigun: { pega: 'mini_pickup', para: 'mini_idle', anda: 'mini_walk', pre: 'mini_atk_pre', fogo: ['mini_atk', 'mini_atk_up', 'mini_atk_dwn'], vira: 'mini_switch', v: 3.5, item: 'itemminigun', nome: 'Metralhadora' },
  flamethrower: { pega: 'flame_pickup', para: 'flame_idle', anda: 'flame_walk', fogo: ['flame_attack1_loop', 'flame_attack2_loop', 'flame_attack3_loop'], vira: 'flame_switch_high', v: 3.5, item: 'itemflamethrower', nome: 'Lança-chamas' }
};
function pegaCarga(k) { S.est = 'carga'; S.g = { carga: k, fase: 'pega', n: 0 }; S.vx = 0; S.fila = []; toca(CARGA[k].pega); Som.toca(k == 'minigun' ? 'lanca_arma' : 'chamas_liga', .7); mostra(CARGA[k].nome + '! Segure qualquer ataque para atirar', 3); }
function largaCarga(extra) { const k = S.carregando; if (!k) return; S.carregando = null; if (S.est == 'carga') { S.est = 'livre'; S.g = null; toca('idle'); } criaObjeto({ proptype: CARGA[k].item, offset: [S.x + S.dir * 80, S.y + 50], facing: 0 }, { espera0: T + .8, vy: 2 * MPS, ...extra }); }
function passoCarga(dt, ex) {
  if (S.carregando && S.est != 'carga') largaCarga(); if (S.est != 'carga') return false;
  const q = S.g, C = CARGA[q.carga], f = S.t * 30, D = animS().dur * 30, bate = I.faca || I.serra || I.tiro; S.carregando = q.carga; S.vx = 0; const vai1 = (n, fase) => { q.fase = fase; q.n = 0; toca(n); };
  if (!S.chao) { largaCarga(); return false; } if (q.fase != 'pega' && (apertou('pulo') || apertou('rolar') || apertou('agarrar'))) { largaCarga(); pula(); toca('jump'); return true; } for (const k of ['faca', 'serra', 'tiro', 'granada']) apertos[k] = 0;
  const m = I.cima ? 1 : I.baixo ? 2 : 0;
  if (q.fase == 'pega' || q.fase == 'vira') { if (f >= (q.fase == 'pega' ? 17 : 8)) vai1(C.para, 'para'); }
  else if (q.fase == 'pre') { if (f >= 16) vai1(C.fogo[m], 'fogo'); }
  else if (q.fase == 'fogo') { q.m ??= 0; if (q.carga == 'minigun') { while (q.n * 3 <= f) { q.n++; multiDispara([{ cano: [190, -60], ve: 0, mira: 0, dy: -60 }, { cano: [170, 60], ve: 35, mira: 35, dy: -30, arco: 22 }, { cano: [160, -140], ve: -35, mira: -30, dy: -50, chao: true }][q.m], 3, 15, 3, 2560); if (q.n % 2) Som.toca('mini_tiro', .35); tremor = Math.max(tremor, .05); } } else fogoShank(q.m); if (!bate) { if (q.carga == 'minigun') Som.toca('mini_desce', .5); vai1(C.para, 'para'); } else if (m != q.m || f >= D) { q.m = m; vai1(C.fogo[m], 'fogo'); } }
  else if (ex && Math.sign(ex) != S.dir) { S.dir = Math.sign(ex); vai1(C.vira, 'vira'); }
  else if (bate) { q.m = m; if (C.pre) { Som.toca('mini_sobe', .5); vai1(C.pre, 'pre'); } else vai1(C.fogo[m], 'fogo'); }
  else if (ex) { S.vx = S.dir * C.v * MPS; if (S.an != C.anda || f >= D) vai1(C.anda, 'anda'); } else if (S.an != C.para || f >= D) vai1(C.para, 'para');
  S.vy = -200; move(S, dt); if (naFatal(S)) largaCarga(); return true;
}
function fogoShank(m) {   // FLAMETHROWER_RANGE: 8 blocos; 10 por toque
  const c = osso('flamethrower'), g = [0, 35, -30][m] * Math.PI / 180, x0 = c.x + S.dir * 70, y0 = c.y - 30; if (T > (S.proxF || 0)) { S.proxF = T + .03; for (let i = 0; i < 2; i++) { const a = g + ale(-.15, .15); fx.push({ chama: true, x: x0, y: y0 + ale(-8, 8), vx: S.dir * ale(850, 1200) * Math.cos(a), vy: 1000 * Math.sin(a) + 40, t: 0, dura: ale(.3, .46), z: ale(.8, 1.25) }); } }
  if (T < (S.proxQ || 0)) return; S.proxQ = T + .2; for (const e of [...ini]) { const l = (e.x - S.x) * S.dir, y = y0 + Math.tan(g) * Math.max(l, 0); if (l > -20 && l < 512 + e.r && y > e.y - 90 && y < e.y + e.alt + 90 && !['morto', 'agarrado'].includes(e.est)) queima(e, 10, S.dir); }
  for (const o of objs) if (alvoObj(o) && o.def.tiro && (o.x - S.x) * S.dir > 0 && Math.abs(o.x - S.x) < 500 && Math.abs(o.y - S.y) < 170) o.def.bate(o, S.dir);
}
function queima(e, d, D) { fere(e, { dano: d, tiro: true, dir: D, fogo: true }); if (e.hp > 0 && !e.k.chefe && !(e.fogoT > 0)) e.fogoT = 5; Som.toca('k_item_flamethrowerflame', .2); }
function passoFogo(dt) {   // BURNING_DAMAGE: 10 de vida por segundo
  if (S.queima > 0) { S.queima -= dt; if (vivoS()) { perde(10 * dt); if (S.hp <= 0) morre(); } if ((S.queima * 30 | 0) % 3 == 0) fx.push({ chama: true, x: S.x + ale(-26, 26), y: S.y + ale(50, 170), vx: ale(-30, 30), vy: ale(60, 170), t: 0, dura: .4, z: .6 }); }
  for (const e of ini) if (e.fogoT > 0 && e.hp > 0) { e.fogoT -= dt; e.hp -= 10 * dt; e.barra = 1; if (Math.random() < .3) fx.push({ chama: true, x: e.x + ale(-30, 30), y: e.y + ale(40, e.alt), vx: ale(-30, 30), vy: ale(60, 170), t: 0, dura: .4, z: .7 }); if (e.hp <= 0) fere(e, { dano: 1, tiro: true, dir: S.dir }); }
}
