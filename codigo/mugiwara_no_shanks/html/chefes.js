'use strict';
// Chefes das fases 1b (The APV) e 1c (The Butcher). Números de data/stategraphs/goon/jeep, goon/medium/jeep_passenger e goon/butcher.

// ---------- blindado: persegue o trem, atira granadas de perto e mísseis de longe ----------
const JIPE = { perto: 4 * 64, longe: 16 * 64, base: 32, mot: null, pas: null }, H_E0 = 4048575072, H_E1 = 4048575073;
TIPOS.jipe = {
  p: ['jeep_source'], a: ['jeep_basic'], hp: 200, chefe: true, grande: true, alt: 250, nome: 'The APV', def: {}, agarravel: () => false,
  async prepara() { JIPE.mot ||= await tabela(['lrg_soldier_source'], ['large_generic_jeep']); JIPE.pas ||= await tabela(['swipe_source', 'weapon_source', 'med_thug_hermoso', 'med_generic_jeep_rocket_launcher'], ['med_generic_jeep_grenade', 'med_generic_jeep_rocket_launcher']); },
  entra(e) { Object.assign(e, { r: 230, fase: 'entra', rel: 0, osc: 1, dir: 1, semBarra: true, relogio: 0, chamou: false, ref: false, base: S.x, dica: 14, pas: { an: 'idle_grenade', t: 0, espera: 3, tiros: 0 }, mot: { an: 'drive_loop', t: 0, prox: 5 }, brilho: 0 }); e.y = e.casa[1]; e.chao = true; },
  evento(e, n) { if (n == 'stop' && e.fase == 'entra') faseJipe(e, 'chega'); else if (n == 'reinforcementsSent') e.ref = true; else if (n == 'noMoreReinforcements') { e.ref = false; e.semRef = true; } },
  passo: passoJipe, pinta: pintaJipe,
  recebe(e, g, D) {
    if (e.fase == 'entra' || e.fase == 'morto') return; e.hp -= g.dano * (g.tiro || g.doze ? .4 : g.granada ? .5 : 1); e.brilho = .1; hits++; hitsT = 1.6; Som.toca('bloqueio', .5); fx.push({ fogo2: true, x: e.x + ale(-150, 150), y: e.y + ale(80, 220), t: 0, dura: .3 });
    if (e.hp <= 0) { e.hp = .01; faseJipe(e, 'morto'); } else if (!e.dano && e.hp / e.hp0 < .33) { e.dano = true; faseJipe(e, 'avariado'); }
  }
};
function faseJipe(e, f) {
  e.fase = f; e.t = 0; e.semBarra = f == 'entra'; const P = e.pas;
  if (f == 'chega') { Rot.evento('TRAIN_OnCloseUp'); if (/rocket/.test(P.an)) posePas(P, 'swap_grenade'); }
  else if (f == 'perto') { e.relogio = ale(15, 21); P.espera = 1; if (!e.ref) Rot.evento('TRAIN_OnSendForReinforcements'); }
  else if (f == 'afasta') { Rot.evento('TRAIN_OnFarAway'); posePas(P, 'swap_rocket'); }
  else if (f == 'longe') { e.relogio = 1e9; P.voltas = 0; P.espera = .5; }
  else if (f == 'avariado') { Som.toca('explode1', .8); tremor = .5; e.semRef = false; if (!e.ref) Rot.evento('TRAIN_OnSendForReinforcements'); }
  else if (f == 'morto') { Som.toca('explode2', .9); tremor = .6; balas = []; }
}
function posePas(P, an) { P.an = an; P.t = 0; P.fez = false; }
const boom = (x, y) => { fx.push({ boom: true, x, y, t: 0, dura: 1.5 }); Som.toca(um(['explode1', 'explode2', 'explode3']), .5); };
function passoJipe(e, dt) {
  e.t += dt; e.brilho -= dt; e.dica -= dt; if (e.dica < 0 && !e.dicaOk) { e.dicaOk = true; Rot.avisa(-2132830672); } const F = e.fase, f = e.t * 30;
  if (F == 'entra') e.x += 10 * MPS * dt;
  else {
    if (!e.solto) { e.solto = true; e.base = S.x; e.rel = e.x - S.x; } e.base += (S.x - e.base) * Math.min(1, dt * 1.5);
    const c = ['afasta', 'longe', 'avariado'].includes(F) ? JIPE.longe : JIPE.perto, d = e.rel - c; if (Math.abs(d) > 64) e.osc = -Math.sign(d); e.rel += e.osc * (Math.abs(d) > 70 ? 5 : 3) * MPS * dt; if (F == 'morto') e.rel -= 4 * MPS * dt;
    const x = lim(e.base + e.rel, 45300, 50300); e.x += lim(x - e.x, -12 * MPS * dt, 12 * MPS * dt);
    if (F == 'chega' && (Math.abs(d) < 70 || e.t > 8)) faseJipe(e, 'perto');
    else if (F == 'perto' && (e.relogio -= dt) < 0 && /idle/.test(e.pas.an)) faseJipe(e, 'afasta');
    else if (F == 'afasta' && (Math.abs(d) < 70 || e.t > 8) && /idle/.test(e.pas.an)) faseJipe(e, 'longe');
    else if (F == 'longe' && (e.relogio -= dt) < 0) faseJipe(e, 'chega');   // MISSILE_END_DELAY = 6 s
    else if (F == 'avariado') { if (f < 20 && Math.random() < dt * 10) boom(e.x + ale(-200, 200), e.y + ale(60, 240)); if (e.t > 3 && (e.semRef || e.t > 45)) faseJipe(e, 'chega'); }
    else if (F == 'morto') { if (Math.random() < dt * 12) boom(e.x + ale(-240, 240), e.y + ale(40, 260)); if (e.t > 1.4 && !e.fim) { e.fim = true; e.hp = 0; Rot.cena('1b-05'); } }
  }
  if (e.dano && Math.random() < dt * 6) fx.push({ fumo: true, x: e.x - 60, y: e.y + 200, t: 0, dura: .8 });
  const M = e.mot; M.t += dt; if (M.an == 'drive_loop' ? (M.prox -= dt) < 0 : M.t >= 40 / 30) { M.t = 0; M.an = M.an == 'drive_loop' ? um(['taunt_1', 'taunt_2']) : 'drive_loop'; M.prox = ale(4, 6); }
  passoPas(e, dt);
}
function passoPas(e, dt) {   // três granadas a cada 6 s de perto; duas levas de cinco mísseis de longe
  const P = e.pas, f = (P.t += dt) * 30, x = e.x - e.dir * 200, y = e.y + 330, D = Math.sign(S.x - x) || -1; P.espera -= dt; if (e.fase == 'morto') return;
  if (P.an == 'swap_rocket') { if (f >= 26) posePas(P, 'idle_rocket'); return; } if (P.an == 'swap_grenade') { if (f >= 19) posePas(P, 'idle_grenade'); return; }
  if (P.an == 'idle_grenade') { P.brilha = P.espera < .4 && e.fase == 'perto'; if (e.fase == 'perto' && P.espera < 0 && vivoS()) { P.espera = porDif(ale(4, 8), ale(2.5, 5.5)); P.tiros = 0; posePas(P, 'shoot_grenade'); } return; }
  if (P.an == 'shoot_grenade') {
    if (!P.fez) { P.fez = true; P.tiros++; const a = ale(50, 60) * Math.PI / 180, v = ale(14, 18) * MPS; Som.toca('lanca_tiro', .6); criaObjeto({ proptype: 'grenade_jeep', offset: [x + D * 50, y + 50], facing: D > 0 ? 0 : 1 }, { vx: D * v * Math.cos(a), vy: v * Math.sin(a), an: 'air', t: 0 }); }
    if (f >= 12) posePas(P, P.tiros < porDif(3, 4) ? 'shoot_grenade' : 'reload_grenade'); return;
  }
  if (P.an == 'reload_grenade') { if (f >= 27) posePas(P, 'idle_grenade'); return; }
  if (P.an == 'idle_rocket') { P.brilha = P.espera < .4 && e.fase == 'longe' && P.voltas < 2; if (e.fase == 'longe' && P.voltas < 2 && P.espera < 0) { P.voltas++; P.espera = porDif(8, 6); P.tiros = 0; Som.toca('lanca_arma', .5); posePas(P, 'shoot_rocket'); } return; }
  if (P.an == 'shoot_rocket') {
    if (!P.fez) { P.fez = true; P.tiros++; const a = 85 * Math.PI / 180; Som.toca('foguete_tiro', .6); criaObjeto({ proptype: 'guidedmissile', offset: [x + D * 10, y + 70], facing: 0 }, { vx: D * 16 * MPS * Math.cos(a), vy: 16 * MPS * Math.sin(a), t: 0, dono: e }); if (P.tiros == porDif(5, 8) && P.voltas >= 2) e.relogio = 6; }
    if (f >= 14) posePas(P, P.tiros < porDif(5, 8) ? 'shoot_rocket' : 'reload_rocket'); return;
  }
  if (f >= 34) posePas(P, 'idle_rocket');
}
function pintaJipe(e) {
  const t = e.tab.n, an = e.fase == 'avariado' && e.t < 32 / 30 ? 'impact1' : 'driveloop', a = t[an + (e.dano ? '_damaged' : '')] || t[an], M = e.mot, P = e.pas, laco = (T, n, t) => { const a = T.n[n]; return [a, /idle|loop/.test(n) ? (t * a.fps | 0) % a.c.length : Math.min(t * a.fps | 0, a.c.length - 1)]; };
  const dentro = (tab, q) => m => { const E = engates; engates = null; desenhaAnim(cx, tab, q[0], q[1], m); engates = E; };
  engates = new Map([[H_E0, dentro(JIPE.mot, laco(JIPE.mot, M.an, M.t))], [H_E1, dentro(JIPE.pas, laco(JIPE.pas, P.an, P.t))]]);
  const pinta = () => desenhaAnim(cx, e.tab, a, (e.t * a.fps | 0) % a.c.length, [-e.dir * K, 0, tx(e.x) * K, 0, K, (ty(e.y) - JIPE.base) * K]);
  pinta(); if (e.brilho > 0 || P.brilha && (e.t * 15 | 0) % 2) { base(); cx.globalCompositeOperation = 'lighter'; pinta(); cx.globalCompositeOperation = 'source-over'; } engates = null;
}

// ---------- Açougueiro ----------
const G_ACOU = R(0, 80, 160, 200, 360, 99, 0, 'garra'), entreS = (e, x, y, w, h) => tocaArea(e, { x, y, w, h }), DOR_AC = ['acou_grito', 'acou_rosna'];
TIPOS.acougueiro = {
  p: ['swipe_source', 'butcher_source'], a: ['butcher_basic', 'shank_grapples_boss_butcher'], hp: 500, chefe: true, grande: true, alt: 260, nome: 'The Butcher', def: {}, junta: true, pegaParede: true, dor: 1,
  prepara() { for (const [n, a] of Object.entries(TAB.acougueiro.n)) if (/^but_/.test(n)) TS.n[n] = a; },   // o Shank usa as mesmas animações quando escala o chefe
  entra(e, n) { Object.assign(e, { r: 75, soco: 0, carga: 4, gancho: 6, presoT: 0, dica: 14 }); if (n == 'grapple_charge_intro') vai(e, 'aIntro'); },
  presas: e => e.mn == 'aPuxa' ? ['aGancho'] : e.mn == 'aSalto' ? [S.y > e.y + 230 ? 'aPegaAlto' : 'aPegaBaixo'] : ['aGarra'],
  agarravel: e => e.chao && ['livre', 'ataque', 'dor', 'tonto'].includes(e.est) && !(emEstado(e) && /aCarga|aIntro|aSalto|aCaido/.test(e.mn)),
  pega(e, ar) {
    const tras = (S.x - e.x) * e.dir < 0; if (e.est == 'tonto') { poeNoChefe(e); return golpeAgarra((e.hp > 0 ? 'bSobe' : 'bFim') + (tras ? 'T' : '')); }
    prendeShank(e, ar ? 'aReverteAr' : tras ? 'aReverteT' : 'aReverte'); Som.toca('acou_ri', .7);
  },
  recebe(e, g, D) {
    if (emEstado(e)?.inv) return; e.hp = Math.max(0, e.hp - g.dano * (g.tiro || g.doze || g.granada ? .5 : 1)); hits++; hitsT = 1.6; if (!g.tiro && !g.doze && !g.granada) Som.toca(/achete/.test(S.g?.k) ? 'machete_hit' : /erra/.test(S.g?.k) ? um(['serra_hit1', 'serra_hit2']) : um(['corte1', 'corte2']), .6);
    sangue(e.x - D * 40, g.y ?? e.y + 150, D, g.forte); if (!g.tiro) { para = g.forte ? .07 : .04; tremor = Math.max(tremor, .1); } if (['segura', 'agarrado'].includes(e.est)) return;
    if (e.hp <= 0) { if (e.est != 'tonto' && e.chao) atordoa(e); } else if (g.granada && e.est != 'tonto' && e.chao) { vai(e, 'aImpacto'); Som.toca(um(DOR_AC), .6); }
  },
  passo: passoAcougueiro
};
function atordoa(e) { vai(e, 'aTonto'); Som.toca('acou_grito', .8); mostra('Agarre para acabar com ele!', 2.5); }
Object.assign(ESTADO, {
  aSoco1P: { a: 'punch1_pre', f: 29, som: [[0, 'acou_rosna', .6]], ini: e => e.soco = ale(3, 5) + 2, seg: 'aSoco1' }, aSoco1: { a: 'punch1', f: 10, som: [[0, 'acou_golpe', .6]], r: [R(4, 180, 100, 380, 240, 3, 25, 'stagger')], seg: 'aSoco2P' },
  aSoco2P: { a: 'punch2_pre', f: 6, seg: 'aSoco2' }, aSoco2: { a: 'punch2', f: 10, som: [[0, 'acou_golpe', .6]], r: [R(1, 230, 80, 460, 200, 3, 25, 'stagger')], seg: 'aSoco3P' },
  aSoco3P: { a: 'punch3_pre', f: 18, som: [[0, 'acou_grito', .5]], seg: 'aSoco3' }, aSoco3: { a: 'punch3', f: 11, som: [[0, 'acou_golpe', .7]], r: [R(4, 180, 100, 300, 240, 3, 30, 'popup', 135, 18)], seg: 'aSocoPst' }, aSocoPst: { a: 'punch3_pst', f: 19 },
  aCargaP: { a: 'grapple_charge_pre', f: 30, brilha: true, som: [[0, 'acou_ri', .7]], ini: e => { e.carga = ale(7, 13); e.voltas = 0; }, seg: 'aCargaI' }, aCargaI: { a: 'grapple_charge', f: 5, v: [[0, 12]], r: [G_ACOU], cada: e => batePar(e) ? 'aErra' : null, seg: 'aCarga' },
  aIntro: { a: 'grapple_charge', f: 5, v: [[0, 12]], r: [G_ACOU], seg: 'aCarga' }, aCarga: { a: 'grapple_charge_loop', f: 21, som: [[6, 'acou_golpe', .4], [17, 'acou_golpe', .4]], v: [[0, 12]], r: [G_ACOU], cada: e => batePar(e) ? 'aErra' : null, seg: 'aErra' },
  aErra: { a: 'grapple_charge_grab_miss', f: 11, v: [[0, 5], [4, 0]], seg: 'aErraPst' }, aErraPst: { a: 'grapple_charge_grab_pst', f: 19 },
  aSaltoP: { a: 'grapple_charge_pre', f: 30, brilha: true, seg: 'aSalto' },   // quando o Shank fica pendurado na parede
  aSalto: { a: 'but_grapple_charge_jump', f: 15, som: [[0, 'acou_grito', .7]], ini: e => e.vs = 0, v: e => [[0, 0], [2, e.vs]], ev: [[2, e => { const h = lim(S.y - e.y - 150, 120, 900); e.vy = Math.sqrt(2 * GRAV * h); e.vs = lim(distS(e) / (e.vy / GRAV) / MPS, 1, 14); e.chao = false; e.y += 1; }]], r: [R(4, 125, 260, 300, 420, 11, 0, 'garra')], seg: 'aSaltoCai' },
  aSaltoCai: { a: 'but_grapple_charge_jump_fall', f: 40, cada: e => e.chao ? 'aPousa' : null, seg: 'aPousa' }, aPousa: { a: 'but_grapple_charge_land', f: 21, som: [[0, 'parede', .7]] },
  aGanchoP: { a: 'hook_throw_pre', f: 27, som: [[5, 'corrente_gira', .6]], ini: e => e.gancho = ale(7, 13), seg: 'aLancaG' },
  aLancaG: { a: 'hook_throw', f: 7, som: [[0, 'corrente1', .7]], ev: [[4, e => { const X = e.x + e.dir * 350, Y = e.y + PES + 480, o = objs.find(o => o.tipo == 'meatslab' && /dwn/.test(o.est) && Math.abs(o.x - X) < 250 + 60 && Math.abs(o.y - 60 - Y) < 120 + 110); if (o) { muda(o, 'invisible', ale(180, 300)); e.presoT = porDif(3, 1); Som.toca('corrente_carne', .8); vai(e, 'aPreso'); mostra('Ele ficou preso: agarre!', 2.5); } }]], r: [R(6, 700, 100, 120, 240, 1, 0, 'stagger')], seg: 'aPuxa' },
  aPuxa: { a: 'but_hook_throw_pullin', f: 12, som: [[0, 'corrente2', .6]], r: [R(0, 450, 80, 640, 240, 3, 0, 'garra')], seg: 'aGanchoPst' }, aGanchoPst: { a: 'hook_throw_pst', f: 25 },
  aPreso: { a: 'hook_throw_stunned', f: 11, est: 'tonto', seg: 'aPresoL' }, aPresoL: { a: 'hook_throw_stunned_loop', f: 30, est: 'tonto', som: [[12, 'acou_rosna', .5]], seg: e => e.presoT < 0 ? 'aPresoPst' : 'aPresoL' }, aPresoPst: { a: 'hook_throw_stunned_loop_pst', f: 47, som: [[18, 'carne_cai', .6]] },
  aTonto: { a: 'stunned', f: 9, est: 'tonto', seg: 'aTontoL' }, aTontoL: { a: 'stunned_loop', f: 53, est: 'tonto', seg: 'aTontoL' }, aImpacto: { a: 'impact1', f: 25, est: 'dor' },
  aCaido: { a: 'fall_down', f: 32, inv: true, som: [[4, 'parede', .7]], seg: 'aErgue' }, aErgue: { a: 'getup', f: 34, inv: true, seg: e => e.hp <= 0 ? 'aTonto' : null }, aVira: { a: 'switch', f: 22, est: 'livre', fim: e => e.dir *= -1 }, aPara: { a: 'walk_stop', f: 23, est: 'livre' }, aRi: { a: 'idle2', f: 55, est: 'livre', som: [[0, 'acou_ri', .7]] }
});
const batePar = e => e.parede && e.parede.s == e.dir;
const fimPreso = n => e => vai(e, n);
Object.assign(PRESO, {
  aGarra: { a: 'but_grapple_charge_grab', f: 11, seg: 'aJoga' }, aJoga: { a: 'but_grapple_charge_throw', f: 21, ev: [[3, e => { if (chaoLivre(e) < 5 * BLOCO) e.dir *= -1; }], [15, e => { Som.toca('acou_grito', .7); danoPreso(20); soltaPreso(e, 165, 22, 'fall_back'); }]], fim: fimPreso('aErraPst') },
  aGancho: { a: 'but_hook_throw_pullin', f: 12, ev: [[0, () => Som.toca('corrente2', .6)]], seg: 'aGanchoB' }, aGanchoB: { a: 'but_hook_throw_atk', f: 37, ev: [[6, e => { Som.toca('acou_golpe', .8); danoPreso(20); soltaPreso(e, 150, 22, 'fall_back'); }]], fim: e => vai(e, Math.random() < .5 ? 'aRi' : 'aErraPst') },
  aPegaAlto: { a: 'but_grapple_charge_catch_high', f: 15, seg: 'aCrava' }, aPegaBaixo: { a: 'but_grapple_charge_catch_low', f: 15, seg: 'aCrava' }, aCrava: { a: 'but_grapple_charge_slam', f: 9, ev: [[5, e => { Som.toca('acou_grito', .7); danoPreso(20); soltaPreso(e, 210, 22, 'fall_back'); }]], fim: fimPreso('aSaltoCai') },
  aReverte: { a: 'but_grapple_reversal', f: 63, ev: revida(), fim: fimPreso('aRi') }, aReverteT: { a: 'but_grapple_reversal_bk', f: 63, ev: revida(), fim: fimPreso('aRi') },
  aReverteAr: { a: 'but_air_grapple_reversal', f: 35, ev: [[25, e => { Som.toca('acou_golpe', .8); danoPreso(10); soltaPreso(e, 165, 22, 'fall_back'); }]], seg: null, fim: fimPreso('aRi') }
});
function revida() { return [[16, () => { Som.toca('acou_golpe', .7); danoPreso(5); }], [32, e => { Som.toca('acou_golpe', .8); danoPreso(5); soltaPreso(e, 165, 22, 'fall_back'); }]]; }
function chaoLivre(e) { let d = 1e4; for (const w of e.dir > 0 ? parD : parE) if (w.a < e.y + 90 && w.b > e.y + 90 && (w.x - e.x) * e.dir > 0) d = Math.min(d, (w.x - e.x) * e.dir); return d; }
function passoAcougueiro(e, dt) {
  e.t += dt; for (const k of ['soco', 'carga', 'gancho', 'presoT', 'dica']) e[k] -= dt; if (e.dica < 0 && !e.dicaOk) { e.dicaOk = true; Rot.avisa(-2132830672); }
  if (e.est == 'agarrado') { e.m = null; if (S.est != 'agarra' || S.g.refem != e) e.hp > 0 ? solto(e) : atordoa(e); return; }
  if (e.est == 'segura') { passoPreso(e, dt); if (e.est == 'segura' && /^aPega|aCrava/.test(e.p)) { e.vx = e.vy = 0; return; } if (e.est == 'segura' && e.hp <= 0 && S.g?.e != e) atordoa(e); }
  else { const M = emEstado(e); if (M) passoEstado(e, M); else if (e.hp <= 0) atordoa(e); else pensaAcougueiro(e); if (e.est == 'segura') return; }
  e.vy = Math.max(e.vy - GRAV * dt, -1700); move(e, dt); const L = Rot.limite; if (L) e.x = lim(e.x, L.a + 80, L.b - 80);
}
function pensaAcougueiro(e) {
  const dx = S.x - e.x, ad = Math.abs(dx), f = dx * e.dir; e.est = 'livre'; e.vx = 0; if (e.t >= e.tab.n[e.an].dur) e.t = 0; if (!vivoS() || S.semControle) return tocaI(e, 'parado', true);
  if (S.est == 'parede' && ad < 14 * BLOCO && f > 0) return vai(e, 'aSaltoP');
  if (e.soco < 0 && entreS(e, 180, 100, 380, 240) && f > -40) return vai(e, 'aSoco1P');
  if (e.carga < 0 && f > 4 * BLOCO) return vai(e, 'aCargaP');
  if (e.gancho < 0 && f > 200 && entreS(e, 500, 100, 600, 240)) return vai(e, 'aGanchoP');
  if (f < 0 && ad > 32) return vai(e, 'aVira');
  if (ad > (e.an == 'walkloop' ? 6 : 7) * BLOCO) { e.vx = e.dir * 4 * MPS; return tocaI(e, 'anda', true); } if (e.an == 'walkloop') return vai(e, 'aPara'); tocaI(e, 'parado', true);
}
function doiAcou(e, d) { e.hp = Math.max(0, e.hp - d); hits++; hitsT = 1.6; tremor = Math.max(tremor, .12); sangue(e.x + e.dir * 30, e.y + 330, um([-1, 1]), false); Som.toca(um(['enforca1', 'enforca2']), .6); }
const APERTO = ['faca', 'serra', 'tiro', 'granada', 'pulo'], quis = q => APERTO.includes(q.prox);
// o Shank enrola a corrente no pescoço dele: aperte qualquer ataque para puxar; quatro puxões e o golpe final
const AGARRA_ACOU = {
  bSobe: { s: 'but_grapple_climb', dura: 18, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)]], segue: 'bPrep' }, bSobeT: { s: 'but_grapple_climb_bk', dura: 20, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)]], segue: 'bPrep' },
  bPrep: { s: 'but_grapple_chain_pre', dura: 16, ramo: 99, inv: 99, chefe: true, ev: [[4, () => Som.toca('corrente1', .6)]], segue: 'bCorrente' },
  bCorrente: { s: 'but_grapple_chain', dura: 19, ramo: 99, inv: 99, chefe: true, ev: [[0, () => { S.g.puxoes = 0; S.g.parado = 0; mostra('Aperte ataque para puxar a corrente!', 2); }], [6, () => Som.toca('engasga', .6)]], fim: q => quis(q) ? 'bPuxa' : 'bEspera' },
  bEspera: { s: 'but_grapple_chain_idle', dura: 24, ramo: 0, inv: 99, chefe: true, ev: [[0, () => S.g.parado++]], escolhe: q => quis(q) ? 'bPuxa' : null, fim: q => q.parado > porDif(3, 1) ? 'bSolta' : 'bEspera' },
  bPuxa: { s: 'but_grapple_chain_loop', dura: 13, ramo: 99, inv: 99, chefe: true, ev: [[0, () => { S.g.puxoes++; S.g.parado = 0; }], ...[3, 9, 12.5].map(f => [f, e => doiAcou(e, porDif(10, 5))])], fim: q => q.puxoes >= 4 ? 'bSolta' : 'bPuxaPst' },
  bPuxaPst: { s: 'but_grapple_chain_loop_pst', dura: 6, ramo: 99, inv: 99, chefe: true, ev: [], fim: q => quis(q) ? 'bPuxa' : 'bEspera' },
  bSolta: { s: 'but_grapple_chain_pst', dura: 21, ramo: 99, inv: 99, chefe: true, ev: [[19, e => { doiAcou(e, S.g.puxoes >= 4 ? porDif(50, 25) : 0); Som.toca('acou_grito', .8); S.g.refem = null; const D = e.dir; vai(e, 'aCaido'); S.x = livreX(e.x, e.x + D * 170, e.y, S.r); S.y = e.y; S.chao = true; S.dir = D; S.pulos = 0; S.inv = .6; S.g = null; rola(D); }]] },
  bFim: { s: 'but_grapple_doom', dura: 1e9, ramo: 1e9, inv: 1e9, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [17, () => Rot.cena('1c-03')]] }, bFimT: { s: 'but_grapple_doom_bk', dura: 1e9, ramo: 1e9, inv: 1e9, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [19, () => Rot.cena('1c-03')]] }
};
