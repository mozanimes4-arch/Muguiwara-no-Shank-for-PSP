'use strict';
// Inimigos que estreiam nas fases 1b e 1c, com os números de "Shank the game/data/stategraphs/goon" (dificuldade normal).
const BOINA = 'med_security_beretstache', QUEPE = 'med_security_milithatpointnose', BEGE = 'lrg_security_browntanshirt', VERDE = 'lrg_security_orangegreencamo';
const N2 = { 2: 3, 3: 3.5, 4: 5, 5: 8, 6: 8, 7: 8, 8: 10, 9: 12, 10: 15, 15: 20, 20: 25, 30: 35 };   // SetConstant(..., nível 1, nível 2): seguranças e lutadores batem mais forte
const dano2 = (e, d) => danoDif(e, e?.k?.n2 ? (e.k.n2 === 3 ? N3 : N2)[d] || d : d);
const contraGarra = e => noAlcance(e, 4) && pegavel() ? 'mgPre' : null, contraGranada = e => noAlcance(e, 2) ? 'empurrao' : null;
Object.assign(TIPOS, {
  ak47: { p: [...COMUM_P, 'weapon_ak47r_source', 'med_thug_green_pinkshirt'], a: [...COMUM_A, 'med_generic_attacks', 'med_ak-47_basic', 'med_ak-47_attacks'], hp: 30, luta: 'ak47', alc: 8, longe: 16, esq: 16, tiro: true, mira: 'akMira', def: { bloq: .1, desvia: .05, rola: .05, bloqT: .05 }, contra: e => noAlcance(e, 2) ? 'empurrao' : (S.x - e.x) * e.dir > 0 ? miraJa(e) : null },
  granadeiro: { p: [...COMUM_P, 'med_thug_greenhatblkshirt'], a: [...COMUM_A, 'med_generic_attacks', 'med_grenade_attacks'], hp: 30, luta: 'granadeiro', alc: 10, longe: 14, tiro: true, def: { lado: .1, tras: .1, desvia: .05 }, contra: contraGranada },
  garra: { p: [...COMUM_P, 'med_thug_beardyellocamo'], a: [...COMUM_A, 'med_generic_attacks'], hp: 30, luta: 'garra', alc: 4, sob: 2, soma: 1, prio: 110, def: { lado: .1, tras: .1, rola: .1 }, contra: contraGarra, presas: () => S.hp <= 45 ? ['mFinal'] : ['mJoga', 'mJoelho', 'mNelson'] },
  mini: { p: [...COMUM_P, 'weapon_minigunr_source', 'lrg_thug_blonderedshirt'], a: [...GRANDE_A, 'large_minigun_basic', 'large_minigun_attacks'], hp: 64, grande: true, luta: 'mini', alc: 6, sob: 3, soma: 3, prio: 80, soAnda: true, tiro: true, def: {} },
  escudo: { p: [...COMUM_P, 'weapon_shieldr_source', 'weapon_batonl_source', BEGE], a: [...GRANDE_A, 'large_shieldbaton_basic', 'large_shieldbaton_attacks', 'shank_grappled_lrg_swat'], hp: 72, n2: true, grande: true, luta: 'escudo', alc: 4, sob: 2, soma: 2, prio: 250, soAnda: true, escudo: true, parado: 'block_loop', andar: 'block_walk', def: {}, ret: 's_bege', presas: () => ['escBate'] },
  caoPula: { ...TIPOS.cao, p: ['dog_lightbrown'], hp: 50, pula: true }, caoBote: { ...TIPOS.cao, p: ['dog_brown'], hp: 50, pula: 2 }
});
{
  const T = TIPOS, m = (b, p, ret, hp = 36) => ({ ...T[b], p: [...COMUM_P, ...p], hp, n2: true, ret });
  Object.assign(TIPOS, {
    s_faca: m('faca', ['weapon_knife_brutel_source', BOINA], 's_boina'), s_machete: m('machete', ['weapon_machete_brushaxer_source', BOINA], 's_boina'), s_pistola: m('pistola', ['weapon_pistol_deagler_source', QUEPE], 's_quepe'),
    s_bastao: m('bastao', ['weapon_batonr_source', 'weapon_pistoll_source', BOINA], 's_boina'), s_ak47: m('ak47', ['weapon_ak47r_source', 'weapon_ak47_commandor_source', BOINA], 's_boina'), s_granadeiro: m('granadeiro', [QUEPE], 's_quepe'), s_garra: m('garra', [BOINA], 's_boina'),
    s_grande: m('grande', [BEGE], 's_bege', 80), s_socos: m('socos', [BEGE], 's_bege', 80), s_investida: m('investida', [BEGE], 's_bege', 72), s_ariete: m('ariete', ['weapon_ramr_source', VERDE], 's_verde', 80), s_mini: m('mini', ['weapon_minigunr_source', BEGE], 's_bege', 72), s_escudo: T.escudo,
    l_socos: m('socos', ['lrg_luchador_masked'], 'l_socos', 80), l_investida: m('investida', ['lrg_luchador_bald_creamsuit'], 'l_investida', 72)
  });
}
function tipoDe(n) {
  if (n == 'jeep') return 'jipe'; if (n == 'boss_butcher') return 'acougueiro'; if (/boss/.test(n)) return 'chefe'; if (/dog/.test(n)) return /brown/.test(n) ? 'caoPula' : /grey/.test(n) ? 'caoBote' : 'cao';
  const b = /large/.test(n) ? (/fists/.test(n) ? 'socos' : /charger/.test(n) ? 'investida' : /ram/.test(n) ? 'ariete' : /minigun/.test(n) ? 'mini' : /shieldbaton/.test(n) ? 'escudo' : 'grande') : /knifepistol|batonpistol/.test(n) ? 'bastao' : /ak47/.test(n) ? 'ak47' : /pistol/.test(n) ? 'pistola' : /mach/.test(n) ? 'machete' : /grenade/.test(n) ? 'granadeiro' : /grappler/.test(n) ? 'garra' : 'faca';
  return /security/.test(n) ? 's_' + b : /lucha/.test(n) ? 'l_' + b : b;
}

// ---------- golpes ----------
const POSE_AK = { gun: ['gun_pre1', 'gun_idle', 'gun_attack1', 'gun_pst1', [140, 195]], gun_up: ['gun_pre2', 'gun_idle_up', 'gun_attack_up', 'gun_pst2', [120, 290]], gun_down: ['gun_pre3', 'gun_idle_down', 'gun_attack_dwn', 'gun_pst3', [135, 125]] };
const poseAk = (e, i) => POSE_AK[e.tiroPose || 'gun'][i];
function balaAk(e) { const [dx, dy] = poseAk(e, 4), x = pontaDaArma(e, dx, dy), y = e.y + dy, a = Math.atan2(S.y + PES - y, Math.max((S.x - x) * e.dir, 40)); soltaBala(e, x, y, lim(a, -1.4, 1.4) + ale(-.087, .087)); }   // 3 balas, 5 graus de erro
function lancaGranada(e) {
  const dy = S.y - e.y, d = Math.max(distS(e) - 60, 80), ang = (dy > 200 ? 70 : dy < -200 ? 45 : 40) * Math.PI / 180, v = lim(Math.sqrt(d * GRANADA.grav / Math.sin(2 * ang)) * .85, 7 * MPS, 15 * MPS) * ale(.93, 1.05), x = pontaDaArma(e, 120, 190);
  Som.toca('granada_joga', .5); criaObjeto({ proptype: 'grenade_enemy', offset: [x, e.y + 190], facing: e.dir > 0 ? 0 : 1 }, { vx: e.dir * v * Math.cos(ang), vy: v * Math.sin(ang), an: 'air' });
}
const poseMini = e => { const a = anguloS(e); return a > 20 ? 1 : a < -20 ? 2 : 0; };
const MINI = [['chain_pre', 'chain_shoot', 'chain_pst', 44, 21, 16, [230, 40]], ['minigun_up_pre', 'minigun_up_loop', 'minigun_up_pst', 5, 16, 11, [190, 190]], ['minigun_down_pre', 'minigun_down_loop', 'minigun_down_pst', 7, 16, 14, [200, -50]]];
function rajada(e) {   // um tiro a cada 2 quadros, dano 3, alcance de 20 blocos
  if (T < (e.proxT || 0)) return; e.proxT = T + 2 / 30; const P = MINI[e.pm][6], x = e.x + e.dir * P[0], y = e.y + PES + P[1], ang = [0, 35, -35][e.pm]; clarao(x, y, e.dir, ang + ale(-6, 6)); if ((e.nt = (e.nt || 0) + 1) % 3 == 0) Som.toca('mini_tiro', .35); tremor = Math.max(tremor, .05);
  const f = (S.x - e.x) * e.dir; if (f < 0 || f > 20 * BLOCO || !vivoS() || !visada(e)) return; const a = Math.atan2(S.y + PES - y, Math.max(f - P[0], 20)) * 180 / Math.PI; if (Math.abs(a - ang) < (e.pm ? 25 : 14) && S.est != 'rolar') { const g = S.est; if (T - (e.dorT || 0) > .5 || g == 'dor' || g == 'guarda') { fereShank(dano2(e, 3), e.dir, '', undefined, undefined, 'bala'); S.inv = 0; } else { perde(dano2(e, 3)); hits = 0; sangue(S.x, S.y + 100, e.dir, false); if (S.hp <= 0) morre(); } e.dorT = T; }
}
Object.assign(ESTADO, {
  // AK-47 (med_ak47)
  akMira: { a: e => poseAk(e, 0), f: 16, ramo: 0, som: [[0, 'arma', .35]], ini: e => { if (e.mira < 0) e.mira = ale(1, 2); }, seg: 'akEspera' },
  akEspera: { a: e => poseAk(e, 1), f: 34, ramo: 0, cada: e => (S.x - e.x) * e.dir < 0 || poseTiro(e) != e.tiroPose && Math.abs(anguloS(e)) > 16 ? 'akGuarda' : e.mira < 0 ? 'akAtira' : null, seg: 'akEspera' },
  akAtira: { a: e => poseAk(e, 2), f: 16, ev: [0, 4, 8].map(f => [f, balaAk]), seg: e => { const x = Math.random(); return x < .33 ? 'akRecarga' : x < .66 ? provoca(e) : 'akGuarda'; } },
  akRecarga: { a: 'reload_pre', f: 7, seg: 'akRecarga2' }, akRecarga2: { a: 'reload', f: 29, som: [[4, 'pega', .4]], seg: 'akRecarga3' }, akRecarga3: { a: 'reload_pst', f: 11, ramo: 0 },
  akGuarda: { a: e => poseAk(e, 3), f: 13, ramo: 0, seg: e => { if (Math.random() < .5 && !e.k.fixo && distS(e) < 16 * BLOCO) { e.recuo = ale(2, 3); return 'recua'; } return null; } },
  // granadas (med_grenade)
  granPre: { a: 'grenade_pre', f: 13, ramo: 0, brilha: true, seg: 'granJoga' }, granJoga: { a: 'grenade_throw', f: 24, ini: e => e.espera = ale(1.5, 4.5), ev: [[6.5, lancaGranada]] },
  // agarrador médio (med_grappler)
  mgPre: { a: 'grab_lunge_pre', f: 27, ramo: 0, brilha: true, seg: e => distS(e) <= 4 * BLOCO ? 'mgPega' : 'mgBote' }, mgPega: { a: 'grab', f: 19, abs: true, som: [punho(0)], v: [[0, 4], [6, 0]], r: [R(1, 110, 80, 130, 100, 6, 0, 'garra')] }, mgBote: { a: 'grab_lunge', f: 23, abs: true, som: [punho(0)], v: [[0, 8], [10, 0]], r: [R(1, 100, 80, 130, 160, 12, 0, 'garra')] },
  // metralhadora giratória (large_minigun)
  miniPre: { a: 'chain_pre', f: 44, abs: true, brilha: true, som: [[0, 'mini_sobe', .6]], ini: e => { e.pm = 0; e.mira = 2 + 44 / 30; }, seg: 'miniTiro' },
  miniTiro: { a: e => MINI[e.pm][1], f: e => MINI[e.pm][4], abs: true, cada: e => { rajada(e); return e.mira < 0 || !vivoS() || (S.x - e.x) * e.dir < -60 ? 'miniPst' : poseMini(e) != e.pm ? (e.pm = poseMini(e), 'miniTroca') : null; }, seg: 'miniTiro' }, miniTroca: { a: e => MINI[e.pm][1], f: 4, abs: true, seg: 'miniTiro' },
  miniPst: { a: e => MINI[e.pm][2], f: e => MINI[e.pm][5], som: [[0, 'mini_desce', .5]], ini: e => e.espera = ale(4, 6) },
  miniBate1: { a: 'chain_atk1', f: 12, som: [berro(0), punho(1)], r: [R(3, 170, 60, 191, 100, 2, 8, 'stagger')], seg: 'miniBate2' }, miniBate2: { a: 'chain_atk2', f: 18, som: [punho(2)], r: [R(4, 170, 60, 191, 100, 2, 8, 'popback', 160, 12)] },
  // escudo e cassetete (large_shieldbaton)
  esc1Pre: { a: 'combo_pre', f: 20, seg: 'esc1' }, esc1: { a: 'atk1', f: 27, som: [punho(3)], r: [R(5, 200, 100, 200, 200, 3, 10)], cada: (e, f) => e.bateu && f >= 16 ? 'esc2' : null }, esc2: { a: 'atk2', f: 37, som: [punho(9)], r: [R(11, 200, 100, 200, 200, 3, 10, 'knockup')], cada: (e, f) => e.bateu && f >= 22 ? 'esc3' : null }, esc3: { a: 'atk3', f: 37, som: [punho(9), berro(8)], r: [R(11, 200, 100, 300, 200, 3, 10, 'knockback')] },
  escEmpurra: { a: 'shield_push', f: 23, som: [punho(6)], r: [R(8, 150, 100, 300, 300, 2, 6, 'popback', 160, 12)] }, escBotePre: { a: 'swat_lunge_pre', f: 25, brilha: true, seg: 'escBote' }, escBote: { a: 'swat_lunge', f: 23, abs: true, som: [berro(0)], v: [[0, 8], [10, 0]], r: [R(1, 110, 80, 130, 180, 11, 0, 'garra')] },
  // cães que saltam (dog_pouncer: 60 graus a 15 m/s)
  saltoAr: { a: 'pounce', f: 24, som: [[0, 'cao', .5]], v: [[0, 7.5]], ini: e => { e.vy = 15 * MPS * .866 * .8; e.chao = false; e.y += 1; }, r: [R(3, 30, 60, 150, 150, 21, 0, 'garra')], cada: (e, f) => f > 4 && e.chao ? 'pousaCao' : null, seg: 'pousaCao' }
});
Object.assign(PRESO, {
  mJoga: { a: 'med_grappled_throw', f: 25, ev: [[10, () => Som.toca('golpe', .5)], [14, e => { danoPreso(8); soltaPreso(e, 170, 12, 'fall_back'); }]] },
  mJoelho: { a: 'med_grappled_knee', f: 40, ev: [[9, () => danoPreso(6)], [14, () => danoPreso(6)], [18, e => soltaPreso(e, 160, 12, 'fall_back')]] },
  mNelson: { a: 'med_grappled_nelson', f: 13, ev: [[0, e => e.voltas = 0]], seg: 'mNelsonL', precisa: true }, mNelsonL: { a: 'med_grappled_nelson_loop', f: 39, precisa: true, mata: true, ev: [[1, e => e.voltas++], [12, () => danoPreso(2)], [30, () => danoPreso(2)]], fim: e => mudaPreso(e, S.hp <= 0 || e.voltas >= porDif(3, 4) ? 'mNelsonFim' : 'mNelsonL') },
  mNelsonFim: { a: 'med_grappled_nelson_pst', f: 19, ev: [[8, e => { danoPreso(2); soltaPreso(e, 160, 8, 'fall_back'); }]] },
  mFinal: { a: 'med_grappled_finish', f: 60, ev: [[15, () => danoPreso(5)], [30, () => danoPreso(5)], [47, e => { danoPreso(10); soltaPreso(e, 160, 12, 'fall_back'); }]] },
  escBate: { a: 'lrg_grappled_swat_beats', f: 60, ev: [[10, () => danoPreso(5)], [20, () => danoPreso(5)], [28, e => soltaPreso(e, 160, 12, 'fall_back')]] }
});
const DECIDE = {
  ak47: (e, cob, perto) => perto(2) && podeEmpurrar() ? 'empurrao' : podeAtirar() && naTela(e) && !(e.recuo > 0) && distS(e) < 20 * BLOCO && visada(e) ? (avisaTiro(), miraJa(e)) : null,
  granadeiro: (e, cob, perto) => perto(2) && podeEmpurrar() ? 'empurrao' : e.espera < 0 && podeAtirar() && naTela(e) && distS(e) < 16 * BLOCO && distS(e) > 4 * BLOCO ? (avisaTiro(), 'granPre') : null,
  garra: (e, cob, perto, pode) => pode && !cob && perto(6) && pegavel() && S.chao ? (avisaAtaque(), 'mgPre') : null,
  mini: (e, cob, perto, pode) => pode && !cob && perto(4.5) ? (avisaAtaque(), 'miniBate1') : e.espera < 0 && naTela(e) && podeAtirar() && distS(e) < 18 * BLOCO && distS(e) > 4 * BLOCO && visada(e) ? (avisaTiro(), 'miniPre') : null,
  escudo: (e, cob, perto, pode) => !pode ? null : perto(5) ? (avisaAtaque(), um(['esc1Pre', 'esc1Pre', 'escEmpurra'])) : perto(8) && pegavel() && Math.random() < .02 ? (avisaAtaque(), 'escBotePre') : null
};
