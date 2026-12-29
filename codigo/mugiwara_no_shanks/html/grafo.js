'use strict';
// Chefes das fases 2a a 4c: Cassandra, Denny, Angelo, Toro, Cesar e Mello.
// As regras não foram reescritas: grafos.js traz os estados do jogo original e este ficheiro só os executa.
const GR = {};   // grafos já montados, por chefe
const GR_VIVO = o => o && typeof o == 'object' ? '$' in o ? (GRAFO_I[o.$].pronto ??= { v: GR_VIVO(GRAFO_I[o.$]) }).v : Array.isArray(o) ? o.map(GR_VIVO) : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, GR_VIVO(v)])) : o;
const marcas = s => (s || '').toLowerCase().split(/[\s,]+/).filter(Boolean), lista1 = a => !a ? [] : Array.isArray(a[0]) ? a : [a];
function grafo(n) {
  const c = n + (DIF == 2 ? '|d' : ''); if (GR[c]) return GR[c]; const H = DIF == 2 && GRAFO_D[c] || {}, D = { ...GRAFO_D[n], ...H, estados: { ...GRAFO_D[n].estados, ...H.estados } }, E = {}, tempos = o => (o.at_time || []).map(([, t, a]) => [t, lista1(a)]).sort((a, b) => a[0] - b[0]);
  for (const [k, v] of Object.entries(D.estados)) { const s = GR_VIVO(v); s.nome = k; s.tg = marcas(s.tags); s.at = tempos(s); for (const q of s.substates || []) { q.at = tempos(q); q.tg = marcas(q.tags); } E[k.toLowerCase()] = s; }
  const ev = L => { const m = new Map(); for (const e of L || []) if (e?.event) { const k = e.event.toLowerCase(), l = m.get(k); l ? l.push(e) : m.set(k, [e]); } return m; };
  for (const s of Object.values(E)) s.ev = ev(s.events); return GR[c] = { nome: n, E, ev: ev([...GR_VIVO(D.eventos || []), ...GR_VIVO(D.agarrado || [])]), mult: GR_VIVO(D.mult || []), tags: new Set(D.tags) };
}

// ---------- o que o chefe enxerga ----------
const FERRAMENTAS = { 0: 'pulo', 1: 'agarrar', 4: 'cima', 5: 'baixo', 11: 'agarrar', 12: 'rolar', 13: 'faca', 14: 'tiro', 15: 'serra', 16: 'granada' };
const seguraG = (e, n) => n == 2 ? eixo * e.dir > 0 : n == 3 ? eixo * e.dir < 0 : !!I[FERRAMENTAS[n]];
const apertouG = n => { const k = FERRAMENTAS[n]; return apertos[k] > 0 || k == 'rolar' && S.est == 'guarda' && S.t < .1 || S.est == 'ataque' && S.t < .1 && S.g?.passo == 0 && [13, 15].includes(n) && (n == 15) == /erra/.test(S.g.k) || n == 14 && S.est == 'atira' && S.t < .05; };
function marcasS() {   // as "tags" do estado do Shank
  const t = new Set(), e = S.est; if (!S.chao) t.add('inair');
  if (e == 'ataque') { t.add('attack'); if (!S.g?.feito) t.add('telegraphattack'); if (/ranada/.test(S.g?.k)) t.add('grenade'); } else if (e == 'atira' || e == 'carga') t.add('ranged').add('attack'); else if (e == 'investe' || e == 'bote') { t.add('grappleattempt'); if (e == 'bote') t.add('pouncing'); }
  else if (e == 'dor') { t.add('hit'); if (S.d?.ar) t.add('thrown'); } else if (e == 'guarda') t.add('blocking'); else if (e == 'rolar') t.add('dodging').add('invincible'); else if (e == 'preso' || e == 'agarra') t.add('grappled').add('hit'); else if (e == 'morto') t.add('dead').add('hit');
  else if (e == 'livre' && S.chao && Math.abs(S.vx) > 300) t.add('running'); if (S.inv > 0) t.add('invincible'); return t;
}
function marcasE(e) { const g = e.gx, t = new Set(g.s.tg); for (const k of g.sub?.tg || []) t.add(k); for (const q of g.s.time_tags || []) if (g.t >= q.starttime && g.t <= q.endtime) for (const k of marcas(q.tag)) t.add(k); return t; }
const naParedeS = () => ['parede', 'cabo', 'poste', 'gancho', 'beiral'].includes(S.est);
function fimPlat(e, d) {   // até onde dá para andar nesse sentido
  let r = 3000; for (const w of d > 0 ? parD : parE) if (w.a < e.y + 90 && w.b > e.y + 90 && (w.x - e.x) * d > 0) r = Math.min(r, (w.x - e.x) * d);
  const L = Rot.limite; if (L) r = Math.min(r, d > 0 ? L.b - e.x : e.x - L.a); for (let x = 60; x < Math.min(r, 1300); x += 80) if (chaoAbaixo(e.x + d * x, e.y + 20) < e.y - 140) return x; return Math.max(0, r);
}
const vaoS = e => Math.max(0, Math.abs(S.x - e.x) - e.r - S.r);
function valor(e, n) {
  if (typeof n == 'number') return n; if (n == null) return 0; const g = e.gx, k = n.toLowerCase(), p = k.indexOf(':');
  if (p > 0) { const c = k.slice(p + 1); return k.startsWith('cnt') ? g.cnt[c] || 0 : g.rel - (g.tim[c] ?? 0); }
  switch (k) {
    case 'random': return Math.random(); case 'distancetotarget': case 'distancetoclosestenemy': return Math.abs(S.y - e.y) < 200 || k == 'distancetotarget' ? vaoS(e) : 9999;
    case 'disttoendofplatform': return fimPlat(e, e.dir); case 'disttoendofplatformbehind': return fimPlat(e, -e.dir);
    case 'airspeedy': return e.vy; case 'disttoclosestendofplatform': return Math.min(fimPlat(e, 1), fimPlat(e, -1)); case 'healthpercent': return e.hp / e.hp0; case 'timeinstatewithlooping': return g.tl; case 'timeinstate': return g.t; default: return g.cnt[k] || 0;
  }
}
function boleano(e, n) {
  const g = e.gx;
  switch (n.toLowerCase()) {
    case 'facingtarget': return (S.x - e.x) * e.dir >= 0; case 'backturnedonenemies': return (S.x - e.x) * e.dir < 0; case 'coinflip': return Math.random() < .5;
    case 'onground': return e.chao; case 'inair': return !e.chao; case 'targetisinair': return !S.chao; case 'hashitother': return g.bateu;
    case 'shoulddie': return e.hp <= 0; case 'isdead': return !!g.morto; case 'isgrappling': return meuG(e); case 'grappledfromback': return !!g.tras;
    case 'isbeingpounced': return S.est == 'bote' && S.g.fase != 'rola' && (S.g.alvo == e || Math.abs(S.x - e.x) < 420 && (e.x - S.x) * S.vx > 0 && S.vy < 200);
    case 'target_is_on_wall': return naParedeS(); case 'targetbusy': return ['agarra', 'preso', 'morto'].includes(S.est); case 'onwall': return !!e.parede && e.parede.s == e.dir;
    case 'isontargetplatform': return Math.abs(S.y - e.y) < 110 || !S.chao; case 'facingedge': return fimPlat(e, e.dir) < 90; case 'backtoedge': return fimPlat(e, -e.dir) < 90; case 'washitfromfront': return !g.portras; case 'canattacktarget': return vivoS() && !['preso', 'agarra', 'coop'].includes(S.est); case 'facingallenemies': return JOGS.every(p => p.est == 'morto' || (p.x - e.x) * e.dir >= 0); case 'facingallyonplatform': return ini.some(o => o != e && o.k.chefe && o.hp > 0 && Math.abs(o.y - e.y) < 110 && (o.x - e.x) * e.dir > 0); default: return !!g.bol[n.toLowerCase()];
  }
}
function sonda(e, P, c) {   // Probe
  const [ox, oy] = P.offset || [0, 0], [w, h] = P.size || [100, 100], g = e.gx;
  const dentro = o => { const f = (o.x - e.x) * e.dir; return Math.abs(f - ox) < w / 2 + o.r && o.y < e.y + PES + oy + h / 2 && o.y + o.alt > e.y + PES + oy - h / 2; };
  let r = false;
  if (P.ownteam && !P.mytarget && !P.otherteam) r = ini.some(o => o != e && o.hp > 0 && dentro(o) && (!P.condition || !o.gx || cond(o, P.condition)));
  else if (!P.props || P.characters) r = vivoS() && dentro(S) && (!P.facingme || (e.x - S.x) * S.dir > 0) && (!P.condition || cond(e, P.condition, true)) && (!P.startsgrapple || pegavel() || meuG(e));
  if (P.delay) { const t = g.son.get(c); if (!r) g.son.delete(c); else if (t === undefined) { g.son.set(c, g.rel); r = false; } else r = g.rel - t >= P.delay; }
  if (r && P.startsgrapple) segura(e); return P.nott ? !r : r;
}
const OPS = { gt: (a, b) => a > b, lt: (a, b) => a < b, gteq: (a, b) => a >= b, lteq: (a, b) => a <= b, eq: (a, b) => a === b, neq: (a, b) => a !== b };
function cond(e, c, noS) {   // noS: a pergunta é sobre o Shank, não sobre o chefe
  if (!c || c === true) return true; const g = e.gx, tem = t => (noS ? marcasS() : marcasE(e)).has(t.toLowerCase());
  switch (c[0]) {
    case 'And': return c.slice(1).every(q => cond(e, q, noS)); case 'Or': return c.slice(1).some(q => cond(e, q, noS)); case 'Not': return !cond(e, c[1], noS);
    case 'HasTag': return tem(c[1]); case 'LacksTag': return !tem(c[1]);
    case 'CheckBool': { const v = noS ? /onground/i.test(c[1]) ? S.chao : /inair/i.test(c[1]) ? !S.chao : /shoulddie|isdead/i.test(c[1]) ? !vivoS() : false : boleano(e, c[1]); return v === (c[2] ?? true); }
    case 'ValCmp': return OPS[c[2].toLowerCase()](valor(e, c[1]), valor(e, c[3])); case 'CountdownExpired': return !((g.cds[c[1].toLowerCase()] || 0) > g.rel); case 'Probe': return sonda(e, c[1], c);
    case 'AsGrappler': return cond(e, c[1], true); case 'AsGrapplee': return cond(e, c[2], true);
    case 'ControlHasBeenPressed': return apertouG(c[1]); case 'ControlIsDown': return seguraG(e, c[1]); case 'ControlIsUp': return !seguraG(e, c[1]);
    case 'AsCharacterByAttTag': { const o = ini.find(o => o != e && !o.fora && o.gx?.G.tags.has(c[1].toLowerCase())); return !!o && c.slice(2).every(q => cond(o, q)); }
    case 'GrapplePartnerHasTag': return c[1] == 'grappled' ? meuG(e) : meuG(e) && new RegExp(c[1]).test(g.pego || ''); case 'LastHitOtherHasAttributeTag': return false; case 'LastHitOtherLacksAttributeTag': return true; case 'ControlMashRate': return meuG(e) && ritmo() >= (c[2] || 3); case 'GroundHasTag': return false;
    case 'LastHitHasTag': return g.golpe.has(c[1].toLowerCase()); case 'LastHitLacksTag': return !g.golpe.has(c[1].toLowerCase());
    case 'HasAttributeTag': return noS ? false : g.G.tags.has(c[1].toLowerCase()); case 'GrapplePartnerHasAttributeTag': return !!g.par?.tags?.includes(c[1]);
  }
  return false;
}

// ---------- agarrões: os dois dividem a mesma animação ----------
const meuG = e => S.est == 'preso' && S.g?.e == e;
function segura(e) { if (meuG(e)) return; if (S.est == 'agarra') { S.g.refem = null; } S.est = 'preso'; S.g = { e, tempo: 0 }; S.d = null; S.fila = []; S.anda = null; S.vx = S.vy = 0; S.chao = true; S.pulos = 0; S.dir = -e.dir; e.est = 'segura'; e.gx.deS = null; toques.length = 0; }
function largaS(e, ang, v, est = '', vira) {   // EndGrapple, e o Shank segue para o estado pedido
  if (!meuG(e)) return; const a = e.tab.n[e.an], q = encaixe(a, Math.min(e.t * 30 | 0, a.c.length - 1)), gx = q && Math.abs(q[0]) < 420 ? q[0] : 110; e.est = 'livre'; e.gx.deS = null; S.g = null; S.d = null;
  S.x = livreX(e.x, e.x + e.dir * gx, e.y, S.r); S.y = Math.max(e.y, chaoAbaixo(S.x, e.y + 60)); S.dir = -e.dir; if (vira) S.dir *= -1; if (S.hp <= 0) return morre();
  if (ang != null) { const r = ang; if (/^dismount|jumplong/.test(est)) { S.est = 'livre'; toca(TS.n.jump_long ? 'jump_long' : 'jump'); S.inv = Math.max(S.inv, .4); } else doi('voa', /fallup/.test(est) ? 'fall_up' : 'fall_back'); S.vx = S.dir * Math.cos(r) * v; S.vy = Math.sin(r) * v; S.chao = false; if (S.vy > 0) S.y += 2; return; }
  if (/staydown|hitground|ground_grapple/.test(est)) { doi('voa', 'fall_down'); S.d = { ar: false, chao: 1, t: 0 }; S.vx = S.vy = 0; S.chao = true; S.inv = Math.max(S.inv, 16 / 30); return; }
  if (/parry_break|headbutt|atked_pst/.test(est)) { S.est = 'livre'; S.inv = Math.max(S.inv, .3); return toca('idle'); } S.est = 'livre'; S.inv = Math.max(S.inv, .3); toca('idle');
}
// golpes que ficam do lado do Shank (stategraphs/shank/grappleresponses_*.lua): [quadro, dano]
const DO_SHANK = { gimp_grapple_climb: [24, 26, 28, 30, 32].map(f => [f, 4]), gimp_grapple_kick_bk: [6, 8, 10].map(f => [f, 4]), gimp_grapple_kick: [...[0, 2, 4, 6, 8].map(f => [f, 4]), [13, 40]] };
Object.assign(DO_SHANK, { swat_grapple_taser_parry: [...[23, 25, 27, 29, 31, 33, 35, 37, 39, 41].map(f => [f, 3]), [43, 5]], swat_grapple_stunned: [[18, 8], ...[35, 37, 39, 41, 43, 45, 47, 49].map(f => [f, 8]), [51, 8]] });   // grappleresponses_swatboss.lua
const SOLTA = { tor_grapple_saw: [40, 15, 'jumplong', true], tor_grapple_finisherness: [160, 20, 'jumplong'], tor_grapple_finisherness_trans: [160, 20, 'jumplong'], tor_throw: [20, 15, 'thrown', true] };   // evento "release"
function doiG(e, d, tags = '') {   // dano dentro do agarrão
  if (!d) return; e.gx.golpe = new Set(marcas(tags + ' grab')); e.hp = Math.max(0, e.hp - d); e.barra = 4; hits++; hitsT = 1.6; tremor = Math.max(tremor, .12); sangue(e.x + e.dir * 40, e.y + e.alt * .9, um([-1, 1]), d > 12); Som.toca(/saw/.test(tags) ? um(['serra_hit1', 'serra_hit2']) : um(['corte1', 'corte2', 'soco2']), .6);
}

// ---------- ações ----------
const GRAUS = 180 / Math.PI, golpeDe = a => a?.[1] || a || {};
function etiqueta(t) { const m = marcas(t); if (m.includes('nodamage')) return ''; for (const [a, b] of [['toro_knockup', 'popup'], ['toro_knockback_light', 'popback'], ['toro_knockback', 'fallback'], ['toro_throw', 'fallback'], ['popup', 'popup'], ['popback', 'popback'], ['fallback', 'fallback'], ['juggle', 'popup'], ['knockup', 'knockup'], ['knockback', 'knockback'], ['bounceback', 'popback'], ['stagger', 'stagger']]) if (m.includes(a)) return b; return ''; }
const FORA_TAB = { toro_knockup: [98, 20], toro_knockback_light: [160, 16], toro_knockback: [160, 24], toro_throw: [160, 24] };
function bateS(e, D, r) {   // uma região de golpe encostou no Shank
  const m = marcas(D.tags), g = e.gx, frente = (e.x - S.x) * S.dir > 0; if (!vivoS() || S.inv > 0 || ['rolar', 'preso', 'sobe', 'beiral'].includes(S.est)) return false;
  if (S.est == 'guarda' && frente && !m.includes('unblockable')) {
    g.bateu = true; Som.toca('bloqueio', .6); S.vx = e.dir * (m.includes('block_stumble') ? 6 : 3) * MPS; if (m.includes('block_stumble')) { S.dir = -e.dir; doi('stagger'); } else toca('guard_block');
    manda(e, 'OnHitOther'); if (!m.includes('noparry')) manda(e, 'parried'); manda(e, 'onwasblocked'); return true;
  }
  const f = m.map(k => FORA_TAB[k]).find(Boolean), ang = D.knockbackangle !== undefined ? D.knockbackangle * GRAUS : f?.[0], v = D.knockbackspeed !== undefined ? D.knockbackspeed / MPS : f?.[1];
  const sente = !!(D.damage || etiqueta(D.tags)); if (sente && S.est == 'guarda') S.est = 'livre';
  if (sente && !fereShank(D.damage || 0, e.dir, etiqueta(D.tags), ang, v, e)) return false; g.bateu = true; manda(e, 'OnHitOther'); return true;
}
function balaG(e, o) {   // props/bulletweak mirada no Shank
  const x = pontaDaArma(e, o.offset[0], PES + o.offset[1]), y = e.y + PES + o.offset[1], v = Math.hypot(...o.velocity), a = o.aimattarget ? Math.atan2(S.y + PES + 20 - y, Math.max((S.x - x) * e.dir, 60)) : 0, b = lim(a, -1.1, 1.1) + ale(-.05, .05);
  clarao(x, y, e.dir, b * GRAUS); Som.toca('tiro', .35); balas.push({ x, y, vx: e.dir * v * Math.cos(b), vy: v * Math.sin(b), d: 3, t: 0 });
}
function noShank(e, L) {   // DoActionsToGrapplee: um grupo de ações do lado do Shank
  let fimG = false, ang = null, v = 0, est = '', vira = false;
  for (const a of L) switch (a[0]) { case 'HitGrappler': { const D = golpeDe(a[1]); doiG(e, D.damage, D.tags); break; } case 'EndGrapple': fimG = true; break; case 'Jump': ang = a[1]; v = a[2]; break; case 'GoToState': est = a[1]; break; case 'Toggle': vira = true; break; case 'GenEvent': Rot.evento(a[1], S); break; case 'ClearControlBuffer': for (const k in apertos) apertos[k] = 0; break; }
  if (fimG) largaS(e, ang, v, est, vira);
}
function faz(e, L) { for (const a of L) { const s = e.gx.s; fazUma(e, a); if (e.gx.s != s) return true; } return false; }
function fazUma(e, a) {
  if (!a) return; const g = e.gx, k = typeof a[1] == 'string' ? a[1].toLowerCase() : a[1];
  switch (a[0]) {
    case 'SetCountdown': g.cds[k] = g.rel + (a[2] ?? 1) + (a[3] ? ale(-a[3], a[3]) : 0); break; case 'ResetTimer': g.tim[k] = g.rel; break;
    case 'SetCounter': g.cnt[k] = a[2]; break; case 'IncCounter': g.cnt[k] = (g.cnt[k] || 0) + (a[2] || 1); break; case 'SetBool': if (k == 'isdead') g.morto = true; g.bol[k] = !!a[2]; break; case 'SetFloat': break;
    case 'SetGroundSpeed': g.v = a[1] ?? 1152; g.alvo = null; g.bol.friction = false; if (e.chao) e.vx = e.dir * g.v; break; case 'SetTargetSpeed': g.alvo = a[1] ?? 1152; break; case 'MultiplySpeed': g.v *= a[1]; e.vx *= a[1]; break;
    case 'Toggle': if (k == 'facing') { e.dir *= -1; if (meuG(e)) S.dir = -e.dir; } break;
    case 'GenEvent': sinalG(e, a[1]); break; case 'GenEventBone': if (/blood|hit_/.test(a[1])) sangue(e.x + e.dir * 40, e.y + e.alt * .9, um([-1, 1]), true); else if (/shotgun|revolver|gun/.test(a[1])) fx.push({ fogo: true, x: e.x + e.dir * (a[4]?.[0] || 80), y: e.y + PES + (a[4]?.[1] || 90), dir: e.dir, ang: a[5] || 0, t: 0, dura: .3 }); else sinalG(e, a[1]); break;
    case 'PlaySound': { const n = a[1].split('/').pop(); if (/ChainSwing/.test(n)) Som.toca('corrente1', .5); else if (/Jingle/.test(n)) Som.toca('punho_joia', .5); break; }
    case 'IfAction': return faz(e, cond(e, a[1]) ? lista1(a[2]) : lista1(a[3]));
    case 'SpawnActionRegion': g.regs.push({ r: a[1], t: g.rel, n: 0, prox: 0, x: e.x, y: e.y, dir: e.dir }); break;
    case 'AddTagWatch': g.vigia.push([a[1].toLowerCase(), a[2]]); break; case 'AddInvulnerability': g.imune.add(k); break; case 'RemoveInvulnerability': g.imune.delete(k); break;
    case 'Jump': { const [, an, v] = a; e.vx = e.dir * Math.cos(an) * v; e.vy = Math.sin(an) * v; g.ar = true; if (e.vy > 0) { e.chao = false; e.y += 2; } break; }
    case 'TargetedJump': { const h = Math.max(a[1].height || 256, S.y - e.y + 160); e.vy = Math.sqrt(2 * GRAV * h); const t = e.vy / GRAV + Math.sqrt(2 * Math.max(h - (S.y - e.y), 40) / GRAV); e.vx = lim((S.x + (a[1].predict ? S.vx * .25 : 0) - e.x) / t, -a[1].maxspeed, a[1].maxspeed); e.dir = Math.sign(e.vx) || e.dir; e.chao = false; e.y += 2; g.ar = true; break; }
    case 'SetOnGround': e.y = Math.max(chaoAbaixo(e.x, e.y + 80), e.y - 600); e.vy = 0; e.chao = true; g.ar = false; break;
    case 'DoKnockback': { const [an, v] = g.solta || [160, 8]; e.vx = -e.dir * Math.cos((180 - an) / GRAUS) * v * MPS; e.vy = Math.sin(an / GRAUS) * v * MPS; e.chao = false; e.y += 2; g.ar = true; break; }
    case 'StealGrapple': segura(e); break; case 'GrappleLastAttacker': if (Math.abs(S.x - e.x) < 512 && Math.abs(S.y - e.y) < 260 && vivoS() && S.est != 'rolar') { e.dir = Math.sign(S.x - e.x) || e.dir; segura(e); } break; case 'EndGrapple': largaS(e); break;
    case 'DoActionsToGrapplee': if (meuG(e)) noShank(e, lista1(a[2])); break;
    case 'SendGrappleeToState': if (DO_SHANK[a[2]] && meuG(e)) g.deS = { L: DO_SHANK[a[2]], i: 0, t: 0 }; break;
    case 'SendGrappleeEvent': if (a[2] == 'release' && meuG(e)) { const q = SOLTA[g.s.nome] || [160, 20, 'fallback']; largaS(e, q[0] / GRAUS, q[1] * MPS, q[2], q[3]); } else if (a[2] == 'gimp_cuddle' && g.par) g.par.fora = g.par.anun = true; break;
    case 'HitGrapplee': if (meuG(e)) { const D = golpeDe(a[2]); if (D.damage) danoPreso(D.damage); if (a[3]) largaS(e, D.knockbackangle ?? 170 / GRAUS, D.knockbackspeed ?? 20 * MPS, 'fallback'); else if (S.hp <= 0) largaS(e); } break;
    case 'HealthDelta': doiG(e, -(a[1]?.amount || 0)); break;
    case 'SpawnProp': { const [, n, , , , [ox, oy] = [0, 0], [vx, vy] = [0, 0], ruido = 0, ra = 0] = a, v = Math.hypot(vx, vy) + ale(-ruido, ruido), r = Math.atan2(vy, vx) + ale(-ra, ra); criaObjeto({ proptype: n, offset: [e.x + e.dir * ox, e.y + PES + oy], facing: e.dir > 0 ? 0 : 1 }, { vx: e.dir * v * Math.cos(r), vy: v * Math.sin(r), t: 0, an: 'air' }); Som.toca('lanca_tiro', .5); break; }
    case 'HitGrapplePartner': if (meuG(e)) { const D = golpeDe(a[1]); danoPreso(D.damage || 0); largaS(e, D.knockbackangle, D.knockbackspeed, 'fallback'); } break;
    case 'HitGrappler': { const D = golpeDe(a[1]); doiG(e, D.damage, D.tags); break; }
    case 'GoToState': entraG(e, a[1]); break; case 'PlayCinematic': { const n = nomeCena(a[1]); if (n == 'pax_outro') { g.fimToro = true; Rot.evento('toroOutroEnd'); Rot.evento('PostToroMusic'); } else Rot.cena(n); break; }
    case 'SpawnGameObject': { const o = a[1]; if (/itembarrel/.test(o.name)) { const v = Math.hypot(...o.velocity), r = Math.atan2(o.velocity[1], o.velocity[0]) + ale(-1, 1) * (o.anglenoise || 0); criaObjeto({ proptype: 'itembarrel', offset: [e.x + e.dir * o.offset[0], e.y + PES + o.offset[1]], facing: e.dir > 0 ? 0 : 1 }, { vx: e.dir * v * Math.cos(r), vy: v * Math.sin(r), t: 0, an: 'thrown' }); } else if (/bullet/.test(o.name)) balaG(e, o); else if (/gimp_slave/.test(o.name)) { const s = Rot.nasce({ Type: 'spawncharacter', Attributes: 'med_gimp_slave', Position: [e.x + e.dir * o.offset[0], e.y + 40], facing: e.dir > 0 ? 0 : 2, Tags: ['gimp_slave'] }); if (s) s.dorme = 0; } break; }
    case 'Shot': { const [, p, , dirG, abre, alc, , D] = a, y = e.y + PES + p[1], f = (S.x - e.x) * e.dir, an = Math.atan2(S.y + PES - y, Math.abs(f)); fx.push({ fogo: true, doze: true, x: e.x + e.dir * (p[0] || 120), y, dir: e.dir, ang: dirG, t: 0, dura: .4 }); Som.toca('explode3', .3); if (f > -40 && f < alc && Math.abs(an - dirG) < abre) bateS(e, golpeDe(D)); break; }
    case 'KnockEveryoneOffWalls': tremor = Math.max(tremor, .5); if (naParedeS()) { S.dir = Math.sign(e.x - S.x) || 1; S.cabo = null; doi('voa', 'fall_back'); S.vx = -S.dir * 300; S.vy = 200; S.chao = false; } break;
    case 'FlashCharacter': break; case 'Retire': e.fora = e.anun = true; break; case 'ClearControlBuffer': for (const q in apertos) apertos[q] = 0; break;
    case 'DoCommonActions': case 'SetDepth': case 'ResetDepth': case 'UnlockItem': case 'PlayOverrideAnim': break;
  }
}
const AVISO = { fx_press_y: 'ATAQUE!', fx_press_lt: 'DEFENDA!', fx_press_rt: 'AGARRE!' };
function sinalG(e, n) { if (!n) return; const m = /^(fx_press_\w+?)_(start|stop|fail)$/.exec(n); if (m) { e.gx.aviso = m[2] == 'start' ? AVISO[m[1]] : null; return; } if (/flash_start$/.test(n)) e.gx.brilha = true; else if (/^(flash_stop|invincible_flash_stop)$/.test(n)) e.gx.brilha = false; Rot.evento(n, e); }

// ---------- troca de estado ----------
function entraG(e, n, F = 0) {
  const g = e.gx, s = g.G.E[n.toLowerCase()] || g.G.E.idle, antes = g.s, novo = antes != s; if (F > 12 || (g.trocas = (g.trocas || 0) + 1) > 40) return;   // duas regras que se chamam uma à outra não prendem o jogo
 
  if (antes) { g.saindo = true; for (const a of lista1(antes.on_exit)) fazUma(e, a); g.saindo = false; }
  const velhas = antes ? marcasE(e) : new Set(); g.s = s; g.t = 0; g.i = g.j = 0; g.vez = (g.vez || 0) + 1; if (novo) { g.tl = 0; g.bateu = false; g.par = null; } g.regs = g.regs.filter(r => !r.r.follow && g.rel - r.t < r.r.lifespan); g.sub = null; g.brilha = false; g.bol.ignoregravity = false;
  if (novo) g.bateu = false; const vez = g.vez; if (transita(e, s.start_transitions, F + 1)) return;
  g.sub = (s.substates || []).find(q => cond(e, q.condition)) || null; const an = g.sub?.anim || s.anim; g.dur = g.sub?.duration ?? s.duration ?? (e.tab.n[an]?.dur || .5);
  const A = e.tab.n[an] ? an : Object.keys(e.tab.n).find(q => q.toLowerCase() == String(an).toLowerCase()); e.an = A || (e.tab.n[e.an] ? e.an : 'idle'); e.t = 0; if (!A) g.semAnim = an;
  const novas = marcasE(e); g.vigia = g.vigia.filter(([t, ev]) => { if (velhas.has(t) && !novas.has(t)) { sinalG(e, ev); manda(e, ev); return false; } return true; }); if (g.vez != vez) return;
  if (e.chao && !/walk|run|charge|dash|lunge|slide|flip|roll|spring|shim/i.test(s.nome) && g.v && !s.on_enter) g.v = e.vx = 0;
  if (novo) for (const a of lista1(s.on_new_enter)) { fazUma(e, a); if (g.vez != vez) return; } for (const a of [...lista1(s.on_enter), ...lista1(g.sub?.on_enter)]) { fazUma(e, a); if (g.vez != vez) return; }
}
function transita(e, L, F = 0) {   // devolve true quando mudou de estado
  for (const t of L || []) if (umaT(e, t.x || t, F)) return true; return false;
}
function umaT(e, t, F) {
  if (!cond(e, t.condition)) return false; const vez = e.gx.vez;
  if (t.type == 'null') { faz(e, lista1(t.actions)); return e.gx.vez != vez; }
  if (t.type == 'compound') {
    faz(e, lista1(t.actions)); if (e.gx.vez != vez) return true; let L = Object.values(t.transitions || []);
    if (t.rand) { L = L.filter(q => cond(e, (q.x || q).condition)); let s = L.reduce((a, q) => a + (q.p ?? 1), 0) * Math.random(); for (const q of L) if ((s -= q.p ?? 1) <= 0) { const m = q.x || q; if (umaT(e, { ...m, condition: null }, F)) return true; break; } }
    else if (transita(e, L, F)) return true; faz(e, lista1(t.failactions)); return e.gx.vez != vez;
  }
  faz(e, lista1(t.actions)); if (e.gx.vez != vez) return true; if (!t.dest) return false; entraG(e, t.dest, F); return true;
}
function manda(e, n) {   // eventos: primeiro os do estado, depois os do chefe
  const g = e.gx, k = n.toLowerCase(), L = g.s.ev.get(k) || g.G.ev.get(k); if (!L) return false; const vez = g.vez;
  for (const q of L) { faz(e, lista1(q.actions)); if (g.vez != vez || transita(e, q.transitions)) return true; } return false;
}

// ---------- passo ----------
function entraChefe(e, n) {
  const G = grafo(e.k.grafo); if (e.k.grafo == 'mascarado' && !G.dele) { G.dele = true; for (const k of ['grappled', 'air_grapple']) G.ev.get(k)?.reverse(); }   // as regras do mascarado valem sobre as do Açougueiro comum, que ele herda
  Object.assign(e, { r: e.k.raio || 45, semBarra: e.k.mudo, dica: 14, gx: { G, s: null, t: 0, tl: 0, rel: 0, v: 0, alvo: null, cnt: {}, tim: {}, cds: {}, bol: {}, son: new Map(), regs: [], vigia: [], imune: new Set(), golpe: new Set(), i: 0, j: 0 } });
  const g = e.gx; g.s = G.E.idle; faz(e, (G.ev.get('onspawn') || []).flatMap(q => lista1(q.actions))); g.s = null; entraG(e, G.E[(n || '').toLowerCase()] ? n : 'idle');
}
function passoGrafo(e, dt) {
  const g = e.gx; if (!g || e.fora) return; g.trocas = 0; e.t += dt; g.t += dt; g.tl += dt; g.rel += dt; if (e.barra > 0) e.barra -= dt; e.dica -= dt; if (e.dica < 0 && !e.dicaOk) { e.dicaOk = true; Rot.avisa(-2132830672); }
  if (S.est == 'agarra' && S.g.refem == e) soltaRefem();
  const meu = meuG(e); if (meu) for (const q of ['faca', 'serra', 'tiro', 'pulo', 'agarrar', 'rolar']) if (I[q] && !antes[q]) toques.push(T); if (!meu && e.est == 'segura') e.est = 'livre'; if (!meu) e.est = 'livre'; let vez = g.vez;
  if (meu) { S.g.tempo += dt; S.x = e.x + e.dir * 60; S.y = e.y; const d = g.deS; if (d) { d.t += dt * 30; while (d.i < d.L.length && d.t >= d.L[d.i][0]) doiG(e, d.L[d.i++][1]); } if (!vivoS() && S.est != 'morto') largaS(e); }
  const roda = (L, i) => { while (g.vez == vez && g[i] < L.length && g.t >= L[g[i]][0] - 1e-4) faz(e, L[g[i]++][1]); };
  roda(g.s.at, 'i'); if (g.vez == vez && g.sub) roda(g.sub.at, 'j');
  if (g.vez == vez) for (const q of [...g.regs]) { regiao(e, q); if (g.vez != vez) break; } g.regs = g.regs.filter(q => g.rel - q.t < (q.r.lifespan ?? .1) && q.n < (q.r.fullhits || 1));
  if (g.vez == vez && (vivoS() && !S.semControle || e.k.mudo || !/^(idle|walk)/i.test(g.s.nome))) transita(e, g.s.transitions);
  if (g.vez == vez && !e.k.mudo && e.hp <= 0 && !g.fim && !meuG(e) && g.G.ev.has('onkilled')) { g.fim = g.morto = true; Som.cala2?.(); manda(e, 'OnKilled'); }
  if (g.vez == vez && g.t >= g.dur) { const fimT = g.s.end_transitions; if (!transita(e, fimT) && g.vez == vez) { if (g.s.nome == 'dead' || g.morto && !fimT) { g.t = g.dur; e.t = Math.min(e.t, e.tab.n[e.an].dur - .01); } else if (e.k.mudo && !fimT) entraG(e, g.s.nome); else entraG(e, 'idle'); } }
  if (!meuG(e) && e.est != 'segura') e.est = 'livre'; if (meuG(e) && !/grapple|tor_|ces_|gimp_|cas_|ang_|fat_|skin_|swat_g|but_|bg_|parried|cuddle|headbutt|crowbar|taser|bite|grab|throw/i.test(g.s.nome + e.an)) largaS(e);
  // movimento
  if (e.chao && !g.ar) { if (g.alvo != null) { const d = g.alvo - g.v; g.v += Math.sign(d) * Math.min(Math.abs(d), 1200 * dt); } if (g.bol.friction) g.v *= Math.max(0, 1 - 6 * dt); e.vx = e.dir * g.v; }
  if (g.bol.ignoregravity) e.vy = 0; else e.vy = Math.max(e.vy - GRAV * dt, -2592); const noAr = !e.chao, vx = e.vx; move(e, dt);
  if (e.chao && noAr) { g.ar = false; g.v = 0; e.vx = 0; manda(e, 'OnLand'); } if (e.parede && Math.abs(vx) > 100 && e.parede.s == Math.sign(vx)) manda(e, e.chao ? 'OnRunIntoWall' : 'onhitwallinair');
  g.muro = e.parede && g.s.nome == 'charge' && g.G.E.charge_grab ? (g.muro || 0) + dt : 0; if (g.muro > 1.2) { g.muro = 0; entraG(e, 'charge_grab'); }   // não corre contra a parede para sempre
  const L = Rot.limite; if (L && !e.k.mudo) { const x = e.x; e.x = lim(e.x, L.a + 70, L.b - 70); if (x != e.x && Math.abs(vx) > 400 && (x - e.x) * vx > 0 && !g.naBeira) { g.naBeira = true; manda(e, e.chao ? 'OnRunIntoWall' : 'onhitwallinair'); } else if (x == e.x) g.naBeira = false; }
  if (!e.k.mudo && naFatal(e)) { e.x = e.casa ? e.casa[0] : S.x; e.y = e.casa ? e.casa[1] + 20 : S.y + 100; e.vy = 0; }
  e.convida = g.aviso || (!meuG(e) && marcasE(e).has('canbegrappled') && 'AGARRE!');
}
function regiao(e, q) {
  const r = q.r, g = e.gx, D = golpeDe(r.fulldamage); if (g.rel - q.t < (r.delay || 0) || q.prox > g.rel) return; const [ox, oy] = r.offset || [0, 0], [w, h] = r.size; const c = r.follow ? e : q;
  if (r.ignoreinair && !S.chao || !vivoS()) return; const f = (S.x - c.x) * c.dir, py = c.y + PES + oy; if (!(f > Math.min(ox - w / 2, 30) - S.r && f < ox + w / 2 + S.r && S.y < py + h / 2 && S.y + S.alt > py - h / 2)) {
    if (r.grapple && r.canhitownteam) { const o = ini.find(o => o != e && o.hp > 0 && o.tags?.includes('gimp_slave') && Math.abs((o.x - e.x) * e.dir - ox) < w / 2 + o.r && Math.abs(o.y - e.y) < 160); if (o) { q.n = 99; g.par = o; o.fora = o.anun = true; const p = g.par; if (manda(e, 'grapple')) g.par = p; } } return; }
  if (r.grapple) { if (meuG(e) || !pegavel() || S.est == 'guarda' && !marcas(D.tags).includes('unblockable')) { if (S.est == 'guarda' && !meuG(e) && bateS(e, D, r)) q.n = 99; return; } q.n = 99; g.par = null; g.bateu = true; e.dir = Math.sign(S.x - e.x) || e.dir; g.pego = r.grappleevent; segura(e); if (!manda(e, 'grapple') && g.G.E[(r.grappleevent || '').toLowerCase()]) entraG(e, r.grappleevent); return; }
  if (meuG(e)) return; if (bateS(e, D, r)) { q.n++; if ((r.maxhitspervictim || 1) <= q.n) q.n = 99; q.prox = g.rel + (r.hitperiod || 9); }
}
function recebeGrafo(e, g, D) {
  const G = e.gx, t = marcasE(e), k = S.g?.k || '', frente = (S.x - e.x) * e.dir > 0, tiro = g.tiro || g.doze, tg = new Set(g.granada && (g.dano >= 40 || g.tag == 'granada') ? ['grenade', 'grenadeexplode'] : tiro ? ['ranged', 'bullet', 'gun'] : ['attack']); if (e.k.mudo || G.morto) return;
  if (g.forte && !g.granada && !tiro) tg.add('finisher'); if (/spada/.test(k)) tg.add('sword'); if (/achete/.test(k)) tg.add('machete'); if (g.queima) tg.add('fireattack'); G.golpe = tg; G.solta = g.ang ? [g.ang, g.vel || 10] : [150, 8];
  if (t.has('invincible') || [...tg].some(q => G.imune.has(q))) return; const alem = !g.granada && (frente || t.has('blockingback'));
  if (alem && (tiro ? t.has('blockingshot') || t.has('blocking') : t.has('blocking')) || t.has('superblocking') && !g.granada) { Som.toca('bloqueio', .6); para = tiro ? 0 : .04; const n = tiro ? 'Shot' : 'Hit'; if (!manda(e, 'Blocked' + n)) manda(e, 'OnBlocked' + n); return; }
  let d = g.dano; for (const m of G.G.mult) if (tg.has(m.tag) || m.tag == 'ranged' && tiro) d *= m.multiplier; e.hp = Math.max(0, e.hp - d); e.ferido = T; e.barra = 4; hits++; hitsT = 1.6;
  if (!g.granada && !tiro) Som.toca(somArma(k, true) || (/achete/.test(k) ? 'machete_hit' : /erra/.test(k) ? um(['serra_hit1', 'serra_hit2']) : um(['corte1', 'corte2'])), .6); sangue(e.x - D * 35, g.y ?? e.y + e.alt * .6, D, g.forte); if (!tiro) { para = g.forte ? .07 : .04; tremor = Math.max(tremor, .1); }
  G.portras = !frente; const at = S; vezDe(alvoDe(e)); if (tiro && G.G.ev.has('onshot')) manda(e, 'OnShot'); else manda(e, 'OnHit'); vezDe(at);
}
function pegaGrafo(e, ar) {   // o Shank tentou agarrar
  const g = e.gx; g.tras = (S.x - e.x) * e.dir < 0; g.golpe = new Set(['grab']); const livre = () => { if (meuG(e)) return; if (['investe', 'bote', 'agarra'].includes(S.est)) { S.g = null; S.est = 'livre'; S.pulos = 0; S.dir = Math.sign(e.x - S.x) || S.dir; S.vx = -S.dir * 260; toca(S.chao ? 'idle' : 'fall'); } };
  if (g.morto || marcasE(e).has('invincible') || g.imune.has('grab')) { if (!manda(e, ar ? 'unsuccessfulairgrapple' : 'grappled')) manda(e, 'grappled'); if (!meuG(e) || g.imune.has('grab')) { if (meuG(e)) largaS(e); livre(); if (!S.chao) { S.vy = 500; S.vx = -S.dir * 350; } } return; }
  segura(e); if (!manda(e, ar ? 'air_grapple' : 'grappled')) { if (ar) manda(e, 'unsuccessfulairgrapple'); }
  if (meuG(e) && !/grapple|tor_|ces_|gimp_|ang_|fat_|skin_|but_|bg_|climb|ride|stun/i.test(g.s.nome + e.an)) largaS(e); if (meuG(e)) Som.toca('agarra', .7);
}
const CHEFES_G = {
  boss_cassandra: { grafo: 'cassandra', raio: 34, alt: 170 }, boss_gimp: { grafo: 'gimp', raio: 60, alt: 230, grande: true }, boss_priest: { grafo: 'priest', raio: 38, alt: 185 },
  boss_biker_fat: { grafo: 'gordo', raio: 55, alt: 220, grande: true }, boss_biker_skinny: { grafo: 'magro', raio: 38, alt: 190 }, boss_masked_butcher: { grafo: 'mascarado', raio: 55, alt: 230, grande: true }, boss_swat: { grafo: 'swat', raio: 42, alt: 190 }, boss_bodyguard: { grafo: 'guarda', raio: 50, alt: 220, grande: true },
  boss_toro: { grafo: 'toro', raio: 50, alt: 220, grande: true }, boss_cesar: { grafo: 'cesar', raio: 38, alt: 185 }, boss_mello: { grafo: 'mello', raio: 34, alt: 170, mudo: true }
};
for (const [n, c] of Object.entries(CHEFES_G)) {
  const E = ELENCO[n]; TIPOS[n] = { p: ['swipe_source', ...E.p.filter(p => p != 'swipe_source')], a: E.a, hp: E.hp, ret: E.ret, nome: E.nome, chefe: true, def: {}, junta: true, pegaParede: true, dor: 1, ...c, entra: entraChefe, passo: passoGrafo, recebe: recebeGrafo, pega: pegaGrafo,
    agarravel: e => !c.mudo && !!e.gx && !e.gx.morto && e.est != 'segura', prepara() { for (const [k, a] of Object.entries(TAB[n].n)) if (/^(cas|gimp|ang|tor|ces|fat|fatty|skin|skinny|swat|but|mbut|bg)_/i.test(k)) TS.n[k] ||= a; },
    evento(e, q) { if (!e.gx) return; const k = q.toLowerCase(); if (!manda(e, k) && e.gx.G.E[k]) entraG(e, k); } };
}
// med_gimp_slave: o parceiro acorrentado que o Denny agarra para se consolar
if (!ELENCO.med_gimp_slave) { const b = ELENCO[Object.keys(ELENCO).find(k => ELENCO[k].b == 'garra' && ELENCO[k].p.length)] || { p: [], a: [] }; ELENCO.med_gimp_slave = { b: 'garra', p: ['gimp_teddybear_3'], a: b.a, hp: 36, n: 2, nome: 'Gimp' }; }
