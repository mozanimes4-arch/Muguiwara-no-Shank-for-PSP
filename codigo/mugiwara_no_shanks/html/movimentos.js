'use strict';
// Movimentos e armas que aparecem a partir da fase 1b: corrida na parede do fundo, barras, postes, rampas, espingarda e machete.
// Números de data/stategraphs/shank (wallrun, shimmy, poleslide, poleclimb, sliding, attacks_shotgun, attacks_machete).
let corridas = [], barras = [], ganchos = [];
function montaMovimentos(N) {
  corridas = N.corridas || []; ganchos = N.ganchos || []; barras = [];
  for (const b of N.barras || []) for (let i = 0; i + 1 < b.p.length; i++) { const [A, B] = [b.p[i], b.p[i + 1]], v = Math.abs(A[0] - B[0]) < 40, [p, q] = (v ? A[1] <= B[1] : A[0] <= B[0]) ? [A, B] : [B, A]; barras.push({ x1: p[0], y1: p[1], x2: q[0], y2: q[1], v, desce: b.desce && v }); }
}
const MAOS = 192, naBarra = (b, x) => b.y1 + (b.y2 - b.y1) * lim((x - b.x1) / (b.x2 - b.x1), 0, 1);
function saltoLongo(D, v, an = 'jump_long') { S.est = 'livre'; S.pulos = 0; S.solta = /swing/.test(an) ? .17 : .28; S.dir = D; S.vx = D * v * MPS * .7071; S.longo = Math.abs(S.vx); S.vy = v * MPS * .7071; S.chao = false; Som.toca('barra_pula', .5); toca(TS.n[an] ? an : 'jump'); }

function prendeMov(ex) {   // no ar: agarra gancho, barra, poste ou corre na parede do fundo
  const g = ganchos.find(g => Math.abs(S.x - g[0]) < 75 && S.y + MAOS - g[1] > -110 && S.y + MAOS - g[1] < 150); if (g) { if (Math.abs(S.vx) > 60) S.dir = Math.sign(S.vx); S.est = 'gancho'; S.cabo = g; S.vx = S.vy = 0; S.pulos = 0; S.pos0 = [S.x, S.y]; toca('pole_swing'); Som.toca('poste', .5); return true; }
  for (const b of barras) {
    if (b.v) { if (Math.abs(S.x - b.x1) < 44 && S.y + MAOS > b.y1 + 14 && S.y + 60 < b.y2) { S.est = 'poste'; S.cabo = b; S.x = b.x1; S.vx = S.vy = 0; S.pulos = 0; Som.toca('poste', .5); toca(b.desce ? 'pole_slide' : 'pole_climb'); return true; } }
    else if (S.x > b.x1 - 30 && S.x < b.x2 + 30) { const h = naBarra(b, S.x), m = S.y + MAOS; if (m > h - 60 && m < h + 60 && S.vy < 700) { S.est = 'cabo'; S.cabo = b; S.x = lim(S.x, b.x1 + 5, b.x2 - 5); S.vx = S.vy = 0; S.pulos = 0; toca('shimmy_start'); Som.toca('barra', .5); return true; } }
  }
  if (ex && Math.abs(S.vx) > 200) { const r = corridas.find(r => S.x > r[0] - 40 && S.x < r[2] + 40 && S.y + 170 > r[1] && S.y + 90 < r[3]); if (r && !(S.x > r[2] - 90 && ex > 0) && !(S.x < r[0] + 90 && ex < 0)) { S.est = 'corrida'; S.area = r; S.dir = Math.sign(ex); S.pulos = 0; S.corre = 0; S.passos = 0; toca('wall_run_start'); return true; } }
  return false;
}
function maoNoGancho(k) { const m = osso('hdl'), g = S.cabo; S.x += (g[0] - m.x) * k; S.y += (g[1] - m.y) * k; }   // PinBone("hdl")
function outraPonta(b, x, y) { return barras.find(o => o != b && [[o.x1, o.y1], [o.x2, o.y2]].some(p => Math.hypot(p[0] - x, p[1] - y) < 40)); }
function passoMov(dt, ex) {   // devolve true quando o Shank está numa dessas situações
  const f = S.t * 30;
  if (S.est == 'cabo') {   // shimmy.lua: 3 m/s
    const b = S.cabo, inc = (b.y2 - b.y1) / (b.x2 - b.x1); S.x += ex * 3 * MPS * dt; if (ex) S.dir = Math.sign(ex); S.vx = S.vy = 0;
    const sobe = inc * S.dir, n = S.an == 'shimmy_start' && f < 8 ? S.an : !ex ? 'shimmy_idle' : sobe > .15 && TS.n.shimmy_up ? 'shimmy_up' : sobe < -.15 && TS.n.shimmy_dwn ? 'shimmy_dwn' : 'shimmy'; if (S.an != n) toca(n);
    if (ex && (S.passoT = (S.passoT || 0) - dt) < 0) { S.passoT = .38; Som.toca('barra', .2); }
    const fora = S.x < b.x1 ? -1 : S.x > b.x2 ? 1 : 0; S.x = lim(S.x, b.x1, b.x2); S.y = naBarra(b, S.x) - MAOS;
    if (apertou('agarrar')) { S.solta = .4; S.pulos = 0; I.baixo ? caca(alvoCaca()) : bote(ex); return true; }
    if (fora) { const o = outraPonta(b, S.x, naBarra(b, S.x)); if (o?.v) { S.est = 'poste'; S.cabo = o; S.x = o.x1; S.y = lim(S.y, o.y1 - 60, o.y2 - MAOS - 4); toca('pole_climb'); return true; } }
    if (apertou('pulo')) { if (I.baixo) { S.est = 'livre'; S.solta = .4; toca('fall'); } else if (I.cima) { S.est = 'livre'; S.solta = .07; S.vx = 0; S.vy = 16 * MPS; S.chao = false; S.pulos = 0; Som.toca('barra_pula', .5); toca('shimmy_jump_up'); } else saltoLongo(ex ? Math.sign(ex) : S.dir, 15, 'shimmy_jump_out'); }   // salto de 45 graus a 15 m/s
    else if (I.baixo && apertou('rolar')) { S.est = 'livre'; S.solta = .4; toca('fall'); } return true;
  }
  if (S.est == 'gancho') {   // poleswing.lua: balança 6 quadros; pular sai a 45 graus e 16 m/s
    S.vx = S.vy = 0; const pula0 = S.quer || apertou('pulo'), vira = ex && Math.sign(ex) != S.dir; S.quer = false;
    if (S.an == 'pole_swing' && f >= 6) { if (pula0) return saltoLongo(S.dir, 16, 'pole_swing_jump'), true; toca('pole_hang'); } else if (S.an == 'pole_swing' && pula0) S.quer = true;
    else if (S.an == 'pole_hang_jump') { if (f >= 6) return saltoLongo(S.dir, 16, 'pole_swing_jump'), true; }
    else if (pula0) { if (I.baixo) { S.est = 'livre'; S.solta = .4; S.vx = S.dir * 5 * MPS; toca('pole_swing_fall'); return true; } if (S.an == 'pole_hang' && f < 8) return saltoLongo(S.dir, 16, 'pole_swing_jump'), true; if (vira) S.dir *= -1; toca('pole_hang_jump'); }
    else if (vira && (S.an != 'pole_hang' || f >= 13) && !(S.an == 'pole_hang_turn' && f < 7)) { S.dir *= -1; toca('pole_hang_turn'); }
    else if (S.t >= animS().dur) toca('pole_hang_idle');
    if (apertou('agarrar') && S.est == 'gancho') { S.solta = .4; bote(ex); return true; } maoNoGancho(S.an == 'pole_swing' && f < 4 ? .35 : 1); return true;   // chega à mão no gancho em 4 quadros
  }
  if (S.est == 'poste') {
    const b = S.cabo; S.x = b.x1; S.vx = 0; const v = b.desce ? (I.baixo ? -14 : I.cima ? -2 : -8) : I.cima || I.pulo && false ? 3.5 : I.baixo ? -8 : -2.5; S.y += v * MPS * dt; S.vy = 0;
    const L = b.desce ? (v == -14 ? 'pole_slide_fast' : v == -2 ? 'pole_slide_slow' : 'pole_slide_loop') : v > 0 ? 'pole_climb' : v == -8 ? 'pole_slide_fast' : 'pole_slide_slow'; const n = TS.n[L] ? L : 'pole_slide_loop'; if (S.an != n && !(S.an == 'pole_slide' && f < 6)) toca(n);
    if (ex && Math.sign(ex) != S.dir) { S.dir = Math.sign(ex); Som.toca('poste_troca', .4); }
    if (apertou('pulo')) { saltoLongo(ex ? Math.sign(ex) : S.dir, 16, 'pole_hang_jump'); return true; }
    if (S.y + MAOS > b.y2) { S.y = b.y2 - MAOS; const o = outraPonta(b, b.x2, b.y2); if (o && !o.v) { S.est = 'cabo'; S.cabo = o; toca('shimmy_start'); } }
    const c = chaoAbaixo(S.x, S.y + 40); if (S.y <= c + 2 && v < 0) { S.y = c; S.chao = true; S.est = 'livre'; S.pulos = 0; toca('land'); return true; }
    if (v < 0 && S.y + MAOS - 12 < b.y1) { S.est = 'livre'; S.solta = .4; S.vy = v * MPS; S.chao = false; toca('fall'); } return true;
  }
  if (S.est == 'corrida') {   // wallrun.lua: 5 quadros de subida e depois 8 m/s em linha reta
    const r = S.area; S.corre += dt * 30; if (S.an == 'wall_run_start' && f >= 5) toca('wall_run'); S.vx = S.dir * 8 * MPS; const o = { ...S, vy: S.corre < 5 ? 1.2 * MPS : 0, chao: false }; move(o, dt); S.x = o.x; S.y = o.y; S.vy = 0;
    if (S.corre > S.passos * 6) { S.passos++; Som.toca(um(['passo_parede1', 'passo_parede2']), .4); }
    if (apertou('pulo')) { saltoLongo(S.dir, 11.5 * 1.2); return true; }
    if (o.chao) { S.chao = true; S.est = 'livre'; return true; }
    if (S.x < r[0] - 45 || S.x > r[2] + 45 || o.parede || S.corre > 12 && ex * S.dir <= 0) { S.est = 'livre'; S.solta = .25; S.vx = S.dir * 5 * MPS; toca('wall_run_fall'); } return true;
  }
  if (S.est == 'rampa') {   // sliding.lua: 13 m/s ladeira abaixo; só dá para pular
    const D = S.solo?.tag & 2 ? 1 : S.solo?.tag & 4 ? -1 : 0; if (S.chao && D) S.ramp = D; S.dir = S.ramp; S.vx = S.ramp * 13 * MPS * .74; if (S.an == 'slide' && f >= 9) toca('slide_idle');
    for (const k of ['faca', 'serra', 'tiro', 'rolar', 'agarrar', 'granada']) apertos[k] = 0; if (Math.random() < .4) fx.push({ fogo2: true, x: S.x - S.dir * 20, y: S.y + 4, t: 0, dura: .25 });
    if (apertou('pulo')) { S.est = 'livre'; S.pulos = 0; S.vx = S.dir * 6.9 * MPS; S.longo = Math.abs(S.vx); pula(11.95 * MPS); toca(TS.n.jump_long ? 'jump_long' : 'jump'); return false; }   // jumplong: 60 graus a 13,8 m/s
    if (S.chao && !D) { S.est = 'livre'; toca('run'); return false; } if (!S.chao && (S.forad = (S.forad || 0) + dt) > .12) { S.est = 'livre'; S.longo = Math.abs(S.vx); S.forad = 0; toca('slide_fall'); return false; } if (S.chao) S.forad = 0;
    S.vy = S.chao ? -900 : S.vy - GRAV * dt; const y = S.y; move(S, dt); if (S.chao) S.vy = 0; return true;
  }
  if (S.chao && S.solo?.tag & 6 && !['morto', 'dor', 'preso', 'agarra', 'sobe', 'beiral'].includes(S.est)) { S.est = 'rampa'; S.ramp = S.solo.tag & 2 ? 1 : -1; S.g = null; S.d = null; S.forad = 0; Som.toca('escorrega', .5); toca('slide'); return true; }
  return false;
}

// ---------- espingarda ----------
const DOZE = {   // pre: [animação, quadros]; tiro: x e y do cano a partir da cabeça; ang e mira em graus
  frente: { pre: ['shot_pre', 9], fogo: ['shot_atk', 6], engata: ['shot_cock', 14], cano: [180, -10], mira: 0, arco: 30, tag: 'popback', dy: -35 }, cima: { pre: ['shot_pre_up', 9], fogo: ['shot_atk_up', 6], engata: ['shot_cock_up', 14], cano: [150, 90], mira: 30, arco: 37, tag: 'popback', dy: 0 },
  baixo: { pre: ['shot_pre_dwn', 10], fogo: ['shot_atk_dwn', 6], engata: ['shot_cock_dwn', 14], cano: [120, -110], mira: -50, arco: 30, tag: 'knockback', dy: -60, chao: true }, ar: { fogo: ['shotgun_air_attack1', 16], cano: [150, -80], mira: -25, arco: 30, tag: 'falldown', dy: -70, chao: true, em: 10 }
};
function atiraDoze() { const m = !S.chao ? 'ar' : I.cima ? 'cima' : I.baixo ? 'baixo' : 'frente'; if (S.chao && eixo) S.dir = Math.sign(eixo); S.est = 'atira'; faseDoze(m, m == 'ar' ? 'fogo' : 'pre', 0); }
function faseDoze(modo, fase, n) { S.g = { doze: true, modo, fase, n, prox: null, feito: true, saiu: false }; toca(fase == 'recarga' ? 'shotgun_reload' : DOZE[modo][fase][0]); if (fase == 'pre' || fase == 'engata') Som.toca('doze_arma', .5); else if (fase == 'recarga') Som.toca('doze_recarga', .6); }
function passoDoze(ex) {
  const q = S.g, M = DOZE[q.modo], f = S.t * 30, ar = q.modo == 'ar', dura = q.fase == 'recarga' ? 34 : M[q.fase][1];
  if (ar && S.chao) { S.est = 'livre'; S.vx = 0; return toca('land'); } if (!ar && !S.chao) { S.est = 'livre'; return toca('fall'); }
  if (!ar) S.vx = 0; for (const k of ['faca', 'serra', 'tiro', 'granada']) if (apertou(k)) q.prox = k;
  if (q.fase == 'fogo' && !q.saiu && f >= (M.em || 1)) { q.saiu = true; q.n++; disparaDoze(M); if (ar) { const a = 135 * Math.PI / 180, v = .6 * 11.5 * MPS; S.vx = S.dir * v * Math.cos(a); S.vy = v * Math.sin(a); } }
  const ramo = q.fase == 'engata' ? 8 : q.fase == 'recarga' ? 22 : dura; if (f < ramo) return;
  if (!ar && q.fase != 'pre' && q.fase != 'fogo') { if (apertou('rolar')) return rola(ex); if (apertou('pulo')) { S.est = 'livre'; S.pulos = 0; pula(); return toca('jump'); } if (q.prox == 'granada') { S.est = 'livre'; return jogaGranada(); } if (q.prox == 'faca' || q.prox == 'serra') { if (ex) S.dir = Math.sign(ex); return ataca(q.prox); } }
  const novo = () => I.cima ? 'cima' : I.baixo ? 'baixo' : 'frente';
  if (q.fase == 'pre') return faseDoze(q.modo, 'fogo', q.n);
  if (q.fase == 'fogo') { if (f < dura) return; if (ar) { S.est = 'livre'; if (q.prox == 'tiro') return atiraDoze(); return toca('fall'); } return faseDoze(q.modo, q.n >= 2 ? 'recarga' : 'engata', q.n >= 2 ? 0 : q.n); }   // SHOTGUN_SHOTS = 2
  if (q.prox == 'tiro') { if (ex) S.dir = Math.sign(ex); return faseDoze(novo(), 'fogo', q.n); }
  if (f >= dura) { S.est = 'livre'; toca('shotgun_pst'); }
}
function disparaDoze(M, dano = 10) {   // até 8 alvos num leque de 8 blocos
  const c = osso('hed'), tg = Math.tan(M.mira * Math.PI / 180), ab = Math.tan(M.arco * Math.PI / 180), oy = c.y + M.dy; fx.push({ fogo: true, doze: true, x: c.x + S.dir * M.cano[0], y: c.y + M.cano[1], dir: S.dir, ang: M.mira * Math.PI / 180, t: 0, dura: .4 }); Som.toca('explode3', .35); Som.toca('tiro', .7); tremor = Math.max(tremor, .15);
  let max = 512; for (const w of S.dir > 0 ? parD : parE) { const l = (w.x - S.x) * S.dir, y = oy + tg * l; if (l > 0 && l < max && y > w.a && y < w.b) max = l; } let n = 0;
  const dentro = (x, y0, y1, r) => { const l = (x - S.x) * S.dir; if (l < -20 || l - r > max) return false; const k = Math.max(l, 0), y = oy + tg * k, a = ab * k + 40; return y - a < y1 && y + a > y0; };
  for (const e of [...ini]) if (n < 8 && !['morto', 'agarrado'].includes(e.est) && !(e.est == 'chao' && !M.chao) && e.hp > 0 && dentro(e.x, e.y, e.y + e.alt, e.r)) { n++; fere(e, { dano, doze: true, forte: true, tag: M.tag, dir: S.dir }); }
  for (const o of objs) if (n < 8 && alvoObj(o) && o.def.tiro && dentro(o.x, o.y + (o.def.meio ?? o.def.h / 2) - o.def.h / 2, o.y + (o.def.meio ?? o.def.h / 2) + o.def.h / 2, o.def.w / 2)) { n++; o.def.bate(o, S.dir); }
}

// ---------- troca de armas ----------
let pesada = k => S.armaP != 'machete' ? k : k == 'serra' ? 'machete' : k == 'arSerra' ? 'arMachete' : k;
function trocaArma(q) {
  if (q == 'P') { if (!S.armas.machete) return; S.armaP = S.armaP == 'machete' ? 'serra' : 'machete'; mostra(S.armaP == 'machete' ? 'Machete' : 'Motosserra', 1.2); } else { if (!S.armas.doze) return; S.armaT = S.armaT == 'doze' ? 'pistola' : 'doze'; mostra(S.armaT == 'doze' ? 'Espingarda' : 'Pistolas', 1.2); } Som.toca('arma', .5); guardaArmas();
}
let GOLPE_NOVO = m => S.armaP == 'machete' && { serra: 'mFim', serraCima: 'mFim', gSerra: 'gMachete' }[m] || S.armaT == 'doze' && { tiro: 'dFim', gTiroPre: 'gDozePre', gTiroTPre: 'gDozeTPre' }[m] || m;
Object.assign(DOZE, { gFrente: { cano: [140, -20], mira: 0, arco: 30, tag: 'popback', dy: -35 } });
const GOLPES_NOVOS = () => ({
  mFim: { s: 'grapple_machete_finish', e: 'grappled_machete_finish', dura: 40, ramo: 36, inv: 15, ev: [[5, () => Som.toca('machete1', .6)], [15, e => { Som.toca('machete_hit', .7); machuca(e, 20, 'corte', true); larga(e, 160, e.k.grande ? 7 : 12); }]] },
  gMachete: { s: 'grd_grapple_machete', e: 'grd_grappled_machete', dura: 42, ramo: 38, inv: 99, chao: true, ev: [[9, () => Som.toca('machete2', .6)], [11, e => { Som.toca('machete_hit', .6); machuca(e, 5, 'corte'); }], [20, e => { Som.toca('machete_hit', .7); machuca(e, 10, 'corte', true); larga(e, 160, 10); }]] },
  dFim: { s: 'grapple_shot_finish', e: 'grappled_shot_finish', dura: 38, ramo: 32, inv: 14, ev: [[2, () => Som.toca('doze_arma', .5)], [13, e => { const c = osso('hed'); fx.push({ fogo: true, doze: true, x: c.x + S.dir * 170, y: c.y - 10, dir: S.dir, ang: 0, t: 0, dura: .4 }); Som.toca('explode3', .4); machuca(e, 15, 'tiro', true); larga(e, 160, e.k.grande ? 9 : 14); }]] },
  gDozePre: { s: 'grd_grapple_shotgun_pre', e: 'grd_grappled_idle', dura: 7, ramo: 99, chao: true, ev: [[0, () => Som.toca('doze_arma', .5)]], fim: () => 'gDoze' }, gDoze: { s: 'grd_grapple_shotgun', e: 'grd_grappled_idle', dura: 10, ramo: 99, chao: true, ev: [[1, () => disparaDoze(DOZE.gFrente)]], fim: () => 'gDozeFim' }, gDozeFim: { s: 'grd_grapple_shotgun_cock', e: 'grd_grappled_idle', dura: 14, ramo: 8, chao: true, ev: [[0, () => Som.toca('doze_arma', .5)]], fim: () => 'gEspera' },
  gDozeTPre: { s: 'grd_grapple_shotgun_bk_pre', e: 'grd_grappled_idle', dura: 7, ramo: 99, chao: true, ev: [[0, () => Som.toca('doze_arma', .5)]], fim: () => 'gDozeT' }, gDozeT: { s: 'grd_grapple_shotgun_bk', e: 'grd_grappled_idle', dura: 10, ramo: 99, chao: true, ev: [[1, () => { S.dir *= -1; disparaDoze(DOZE.gFrente); S.dir *= -1; }]], fim: () => 'gDozeTFim' }, gDozeTFim: { s: 'grd_grapple_shotgun_reload_bk', e: 'grd_grappled_idle', dura: 14, ramo: 8, chao: true, ev: [], fim: () => 'gEspera' }
});
const COMBO_NOVO = {   // BASE_MACHETE_DAMAGE = 4
  machete: [golpe(['machete_attack1_pre', 'machete_attack1'], 1, 230, 4, { em: .02, av: 160 }), golpe(['machete_attack2_pre', 'machete_attack2'], 1, 230, 8, { em: .1, av: 180, tag: 'stagger' }), golpe(['machete_attack3_pre', 'machete_attack3'], 1, 230, 4, { em: .14, av: 160, forte: true, roda: true, tag: 'knockback' })],
  macheteSobe: [golpe(['machete_uppercut_pre', 'machete_uppercut'], 1, 230, 8, { em: .08, av: 120, forte: true, tag: 'popup' })], macheteCorre: [golpe(['machete_attack4_pre', 'machete_attack4'], 1, 240, 4, { em: .15, corre: true, forte: true, roda: true, tag: 'knockback' }), golpe(['machete_attack5_pre', 'machete_attack5'], 1, 240, 4, { em: .1, corre: true }), golpe(['machete_attack6_pre', 'machete_attack6'], 1, 240, 4, { em: .1, corre: true, forte: true, tag: 'fallback' })],
  arMachete: [golpe(['machete_air_attack1'], 0, 230, 4, { em: .25 }), golpe(['machete_air_attack2', 'machete_air_attack2_pst'], 0, 230, 4, { em: .25, forte: true, tag: 'falldown' })]
};
