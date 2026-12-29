'use strict';
// Inimigos comuns da fase 1a, com os números de "Shank the game/data/stategraphs/goon" (dificuldade normal, nível 1).
// Tempos em quadros de 1/30 s; velocidades em metros por segundo (96 unidades); distâncias em blocos de 64 unidades.
const BLOCO = 64;
const golpe = (anims, i, alc, dano, x = {}) => ({ anims, i, alc, dano, ...x });   // i = qual animação da sequência acerta
const COMUM_A = ['med_shared_basic', 'med_shared_hits', 'med_generic_entries', 'shank_grappled_med', 'med_shared_grappled', 'med_shared_grappled_ground', 'shank_airgrapples'], COMUM_P = ['swipe_source', 'weapon_source'];
const GRANDE_A = ['large_generic_basic', 'large_generic_attacks', 'large_shared_grappled', 'large_generic_grappled', 'shank_grappled_lrg'];

// hp: character_constants.lua | alc: DefaultAttackRange | sob e soma: ScreenedRange e ruído | prio: MeleePriority
// def: chances de bloquear, passar por trás, contra-atacar, recuar, desviar do tiro, rolar sob o tiro e bloquear o tiro
const TIPOS = {
  faca: { p: [...COMUM_P, 'weapon_knifel_source', 'med_thug_hermoso'], a: [...COMUM_A, 'med_generic_basic', 'med_knife_attacks'], hp: 30, luta: 'faca', alc: 4, sob: 4, soma: 1, prio: 120, def: { lado: .05, contra: .1, rola: .1 }, volta: 'facaForte' },
  machete: { p: [...COMUM_P, 'weapon_macheter_source', 'med_thug_baldyellowshrt'], a: [...COMUM_A, 'med_machete_specials', 'med_machete_attacks'], hp: 30, luta: 'machete', alc: 4, sob: 2, soma: 1, prio: 100, def: { bloq: .1, tras: .1, rola: .1, bloqT: .1 }, parado: 'idle_far' },
  pistola: { p: [...COMUM_P, 'weapon_pistolr_source', 'med_thug_blondredshirt'], a: [...COMUM_A, 'med_generic_attacks', 'med_gun_attacks'], hp: 30, luta: 'pistola', alc: 6, longe: 16, esq: 16, tiro: true, def: { lado: .1, tras: .1, desvia: .05, rola: .05 } },
  bastao: { p: [...COMUM_P, 'weapon_batonr_source', 'weapon_pistoll_source', 'med_thug_greenhatblkshirt'], a: [...COMUM_A, 'med_gunbaton_attacks'], hp: 30, luta: 'bastao', alc: 4, sob: 2, soma: 1, prio: 100, longe: 12, def: { bloq: .05, lado: .05, contra: .05, tras: .1, desvia: .05, rola: .05, bloqT: .05 }, parado: 'idle_far', volta: 'comboPre' },
  grande: { p: [...COMUM_P, 'lrg_thug_bald'], a: GRANDE_A, hp: 64, grande: true, luta: 'agarrador', alc: 4, sob: 2, soma: 2, prio: 160, soAnda: true, def: { bloq: .1 } },   // large_thug_grappler
  socos: { p: [...COMUM_P, 'lrg_thug_brwnfrograyshrt'], a: [...GRANDE_A, 'large_fists_attacks'], hp: 64, grande: true, luta: 'socos', alc: 4, sob: 2, soma: 1, prio: 140, def: { bloq: .1 } },
  investida: { p: [...COMUM_P, 'lrg_thug_mohawkorangeshirt'], a: [...GRANDE_A, 'large_shieldbaton_attacks'], hp: 64, grande: true, luta: 'investida', alc: 10, sob: 2, soma: 2, prio: 100, def: { bloq: .05 }, parado: 'idle_far' },
  ariete: { p: [...COMUM_P, 'weapon_ramr_source', 'lrg_thug_blkbrwnshirtblkvest'], a: [...GRANDE_A, 'large_ram_basic', 'large_ram_attacks'], hp: 64, grande: true, luta: 'ariete', alc: 4, sob: 2, soma: 2, prio: 145, def: { bloq: .1 } },
  cao: { p: ['dog_black'], a: ['shank_grappled_dog', 'dog_generic_attacks', 'dog_generic_grappled'], hp: 35, cao: true, alt: 100, luta: 'cao', alc: 0, def: {} },
  // fakebutcher_transitions.lua: chute, arremesso (ou bote de longe), investida até a parede e soco no chão, sempre nesta ordem
  // DamageMultipliers de boss_fake_butcher.lua: tiros valem 30% e granadas 50%
  chefe: { p: ['swipe_source', 'fakebutcher_source'], a: ['toro_basic', 'shank_grapples_boss_fakebutcher'], hp: 400, chefe: true, grande: true, alt: 220, multT: .3, multG: .5, atq: [
    golpe(['kick_pre', 'kick'], 1, 310, 10, { em: 0, forte: true, chute: true }), golpe(['throw_pre', 'throw_lunge', 'throw_pst'], 1, 0, 0, { garra: 'cJoga' }), golpe(['grapple_charge_pre', 'grapple_charge', 'grapple_charge_pst'], 1, 0, 25, { garra: 'cBate' }),
    golpe(['charge_start_pre', 'charge_start', 'charge', 'charge_stop'], 2, 190, 10, { forte: true, carga: true }), golpe(['ground_punch_pre', 'ground_punch', 'ground_punch_pst'], 1, 500, 10, { em: 5 / 16, ate: .95, tras: 200, forte: true, baixo: true })] }
};
// med_thug_snp_pistol: 5 de vida, não anda nem se defende. tutorial_*: os mesmos golpes, sem defesa
const VARIA = n => typeof ELENCO != 'undefined' && ELENCO[n] ? null : /snp_/.test(n) ? { hp: /security/.test(n) ? 10 : 5, fixo: true, def: {} } : /tutorial/.test(n) ? { def: {} } : null;
// tipoDe: inimigos2.js
const AN = {   // nomes alternativos: cada família chama os movimentos de outra forma
  parado: ['idle_close', 'idle'], anda: ['walkloop', 'walk'], corre: ['run_loop', 'run', 'walkloop'], recua: ['shuffle_back_loop', 'walkloop'], dor: ['impact1', 'impact2', 'impact3'],
  voa: ['knockback_hit', 'wall_hit'], morre: ['death_standing_slash', 'death', 'wall_hit'], morreTiro: ['death_standing_shot', 'death', 'wall_hit'], salta: ['jump_apex', 'walkloop'], cai: ['fall', 'walkloop']
};

// ---------- estados ----------
// a: animação; f: duração; v: [quadro, velocidade]; r: áreas de acerto; ramo: quadro a partir do qual ele pode se defender; seg: próximo estado
// abs: sente o dano mas não para; inv: não pode ser ferido (true ou [de, até]); brilha: aviso de golpe especial
const R = (f, x, y, w, h, dura, dano, tag = '', ang, vel) => ({ f, x, y, w, h, dura, dano, tag, ang, vel });   // SpawnActionRegion, medida a partir do quadril
const faca = q => [q, ['faca1', 'faca2'], .45], punho = q => [q, 'golpe', .5], berro = q => [q, 'grande_grito', .5];
const provoca = e => um(['provoca1', 'provoca2', 'provoca3']);
const depoisMachete = e => { const x = Math.random(); if (x < .2) { if (distS(e) <= 4 * BLOCO) { e.recuo = ale(1.5, 2.5); return 'recua'; } } else if (x < .7 && e.bateu) return provoca(e); return null; };
const depoisTiro = e => { const x = Math.random() * (e.tiroPose == 'gun' ? 1.67 : 1); return x < .33 ? 'recarrega' : x < (e.tiroPose == 'gun' ? 1.33 : .66) ? provoca(e) : 'guarda'; };
const ESTADO = {
  // faca (attacks_knife.lua)
  facaPre: { a: 'knife_attack_big_pre', f: 16, ramo: 0, seg: 'facaForte' },
  facaForte: { a: 'knife_attack_big', f: 18, som: [faca(0)], r: [R(0, 170, 60, 230, 100, 3, 20, 'stagger')], seg: e => e.bateu && provoca(e) },
  facaBotePre: { a: 'knife_attack_lunge_pre', f: 16, ramo: 0, seg: 'facaBote' },
  facaBote: { a: 'knife_attack_lunge', f: 26, som: [faca(0)], v: [[0, 8], [10, 2], [12, 0]], r: [R(1, 110, 60, 40, 160, 10, 0, 'stagger'), R(10, 110, 60, 191, 100, 4, 15, 'stagger')], seg: e => e.bateu && provoca(e) },
  // machete (attacks_machete.lua)
  mach1Pre: { a: 'mach_pre1', f: 23, ramo: 0, seg: 'mach1' }, mach1: { a: 'mach_attack1', f: 18, som: [faca(0)], r: [R(1, 150, 60, 280, 160, 3, 10, 'stagger')], seg: depoisMachete },
  mach2Pre: { a: 'mach_pre2', f: 22, ramo: 0, seg: 'mach2' }, mach2: { a: 'mach_attack2', f: 17, som: [faca(0)], r: [R(2, 150, 100, 240, 200, 3, 10, 'knockup')], seg: depoisMachete },
  machBotePre: { a: 'mach_lunge_pre', f: 23, ramo: 0, brilha: true, seg: 'machBote' }, machBote: { a: 'mach_lunge', f: 22, abs: true, som: [faca(0)], v: [[1, 8], [10, 4], [16, 0]], r: [R(1, 150, 80, 280, 130, 8, 20, 'knockback')], seg: depoisMachete },
  machSaltoPre: { a: 'antic_atk_pre', f: 20, ramo: 0, brilha: true, seg: 'machSalto' }, machSalto: { a: 'antic_atk_lunge', f: 11, abs: true, som: [faca(0)], v: [[1, 8]], r: [R(1, 120, 80, 80, 160, 9, 0, 'stagger')], seg: 'machSaltoFim' },
  machSaltoFim: { a: 'antic_atk', f: 16, abs: true, v: [[1, 2], [3, 0]], r: [R(1, 150, 50, 280, 130, 2, 20, 'knockback')], seg: depoisMachete },
  // bastão e pistola (attacks_gunbaton.lua)
  bastaoPre: { a: 'baton_attack_1_pre', f: 17, ramo: 0, seg: 'bastao' }, bastao: { a: 'baton_attack_1', f: 37, som: [punho(1), punho(17)], r: [R(1, 180, 80, 280, 200, 3, 7), R(17, 180, 100, 200, 240, 3, 8, 'knockback')] },
  comboPre: { a: 'baton_pistol_combo_pre', f: 17, ramo: 0, seg: 'combo' }, combo: { a: 'baton_pistol_combo', f: 36, som: [punho(2), punho(16)], r: [R(2, 140, 140, 280, 240, 3, 7), R(16, 140, 120, 220, 240, 3, 7, 'stagger')], ev: [[28, e => atiraReto(e)]] },
  miraBastao: { a: 'pistol_pre1', f: 1e9, ramo: 0, som: [[0, 'arma', .35]], ini: e => e.mira = ale(.9, 1.5), cada: e => (S.x - e.x) * e.dir < 0 ? 'baixaBastao' : e.mira < 0 ? 'tiroBastao' : null },
  tiroBastao: { a: 'pistol_attack1', f: 37, r: [R(0, 150, 100, 120, 100, 5, 0, 'stagger')], ev: [[0, e => atiraReto(e)]] }, baixaBastao: { a: 'pistol_post1', f: 13, ramo: 0 },
  // pistola (attacks_gun.lua): três alturas de mira, para a frente, para cima e para baixo
  mira: { a: e => e.tiroPose + '_pre1', f: 16, ramo: 0, som: [[0, 'arma', .35]], ini: e => { if (e.mira < 0) e.mira = ale(1, 2); }, seg: 'miraEspera' },
  miraEspera: { a: e => e.tiroPose + '_idle', f: 34, ramo: 0, cada: e => { const p = poseTiro(e); return (S.x - e.x) * e.dir < 0 || p != e.tiroPose && !(e.tiroPose == 'gun' && p == 'gun_up' && anguloS(e) < 40) ? 'guarda' : e.mira < 0 ? 'atira' : null; }, seg: 'miraEspera' },
  atira: { a: e => e.tiroPose + '_attack1', f: 11, ev: [[0, e => atiraMirado(e)]], seg: depoisTiro },
  recarrega: { a: e => e.tiroPose + '_reload', f: e => ({ gun: 33, gun_up: 38, gun_down: 28 })[e.tiroPose], ramo: 0, som: [[0, 'pega', .35]], seg: 'guarda' },
  guarda: { a: e => e.tiroPose + '_pst1', f: 14, ramo: 0, seg: e => { if (Math.random() < .5 && !e.k.fixo && distS(e) < 20 * BLOCO) { e.recuo = ale(1, 2); return 'recua'; } return null; } },
  // comuns a todos (attacks_basic.lua)
  empurrao: { a: 'push_back', f: e => e.k.grande ? 20 : 18, som: [punho(0)], r: [R(4, 110, 50, 191, 100, 3, 5, 'stagger')] },
  provoca1: { a: ['taunt_med', 'taunt_close'], f: 31, est: 'livre' }, provoca2: { a: 'taunt_close', f: 25, est: 'livre' }, provoca3: { a: ['taunt_far', 'taunt_close'], f: 29, est: 'livre' },
  vira: { a: ['switch', 'turn'], f: e => e.k.cao ? 10 : e.k.grande ? 9 : 6, est: 'livre', ramo: 0, fim: e => e.dir *= -1 },
  recua: { a: 'shuffle_back_loop', f: 26, est: 'livre', ramo: 0, v: e => [[0, e.k.grande ? -1.5 : -2]], seg: e => distS(e) < (e.k.longe || 0) * BLOCO && !beira(e, -e.dir) ? 'recua' : null },
  freia: { a: 'run_stop', f: 8, est: 'livre', ramo: 0, v: [[0, 2]] },
  // defesas (blocks.lua e dodges.lua)
  bloqueia: { a: 'block', f: 6, est: 'defende', ini: e => e.guarda = 1, seg: 'bloqueando' },
  bloqueando: { a: 'block_loop', f: 33, est: 'defende', cada: e => e.guarda < 0 ? 'baixaGuarda' : null, seg: 'bloqueando' },
  bloqueou: { a: 'block_hit', f: 5, est: 'defende', v: [[0, -1], [3, 0]], seg: e => e.k.luta == 'machete' && distS(e) < 4 * BLOCO && Math.random() < .05 ? 'bloqueioBate' : 'bloqueando' },
  baixaGuarda: { a: 'block_out', f: 5, ramo: 0, est: 'livre' },
  bloqueioBate: { a: 'block_attack', f: 22, brilha: true, som: [faca(5)], r: [R(7, 160, 60, 200, 160, 3, 5, 'stagger')] },
  passaPre: { a: 'side_step_pre', f: 4, est: 'esquiva', inv: true, som: [[0, 'esquiva', .5]], seg: 'passa' },
  passa: { a: 'side_step', f: 9, est: 'esquiva', inv: true, v: e => [[0, e.k.esq || 12], [5, .6 * (e.k.esq || 12)]], seg: 'passaFim' },
  passaFim: { a: 'side_step_pst', f: 10, est: 'esquiva', inv: true, v: e => [[0, .3 * (e.k.esq || 12)], [4, 0]], fim: e => e.dir *= -1, seg: e => contraEsquiva(e) },
  recuaPre: { a: 'dodge_bk_pre', f: 3, est: 'esquiva', inv: true, brilha: true, seg: 'recuaSalto' },
  recuaSalto: { a: 'dodge_bk', f: 6, est: 'esquiva', inv: true, brilha: true, som: [[0, 'esquiva', .5]], v: e => [[0, -(e.k.esq || 12)]], seg: 'recuaFim' },
  recuaFim: { a: 'dodge_bk_pst', f: 13, est: 'esquiva', inv: true, brilha: true, v: e => [[0, -.5 * (e.k.esq || 12)], [4, 0]], cada: (e, f) => f < 6 || !vivoS() ? null : e.k.contra ? e.k.contra(e) : e.k.luta == 'machete' ? noAlcance(e, 8) && 'machBote' : e.k.luta == 'pistola' ? miraJa(e) : noAlcance(e, 12) && 'miraBastao' },
  rolaPre: { a: 'dodge_roll_pre', f: 3, est: 'esquiva', inv: true, brilha: true, seg: 'rolaBote' },
  rolaBote: { a: 'dodge_roll_lunge', f: 6, est: 'esquiva', inv: true, brilha: true, som: [[0, 'rolar', .4]], v: e => [[2, e.k.esq || 12]], seg: 'rola' },
  rola: { a: 'dodge_roll', f: 9, est: 'esquiva', inv: true, brilha: true, v: e => [[0, e.k.esq || 12]], seg: 'rolaFim' },
  rolaFim: { a: 'dodge_roll_pst', f: 17, est: 'esquiva', inv: true, brilha: true, v: e => [[0, .3 * (e.k.esq || 12)], [8, 0]], cada: (e, f) => f >= 11 && vivoS() ? contraEsquiva(e, true) : null },
  desvia: { a: e => um(['deak_bk', 'deak_frwd']), f: 24, est: 'esquiva', inv: true, brilha: true },
  // grandes: punhos (attacks_fist.lua)
  soco1Pre: { a: 'fist_atk1_pre', f: 12, ramo: 0, seg: 'soco1' }, soco1: { a: 'fist_atk1', f: 13, som: [punho(0)], r: [R(0, 170, 60, 191, 100, 1, 4)], cada: (e, f) => e.bateu && f >= 4 ? 'soco2' : null },
  soco2: { a: 'fist_atk2', f: 14, som: [punho(0), punho(5)], r: [R(5, 170, 60, 191, 100, 1, 4, 'stagger')], cada: (e, f) => e.bateu && f >= 6 ? 'soco3' : null },
  soco3: { a: 'fist_atk3', f: 18, som: [punho(0), berro(6)], v: [[4, 12], [10, 6], [17, 0]], r: [R(8, 100, 100, 200, 200, 1, 8, 'popup', 105, 15)] },
  marretaPre: { a: 'fist_smash_pre', f: 17, ramo: 0, seg: 'marreta' }, marreta: { a: 'fist_smash', f: 15, som: [punho(0), berro(0)], r: [R(1, 170, 60, 191, 100, 1, 20, 'popback', 160, 10)] },
  socoBotePre: { a: 'fist_lunge_pre', f: 18, ramo: 0, brilha: true, seg: 'socoBote' }, socoBote: { a: 'fist_lunge', f: 21, som: [berro(0), punho(6)], v: [[0, 6], [13, 3], [20, 0]], r: [R(2, 100, 180, 80, 100, 3, 0, 'stagger'), R(5, 220, 180, 240, 120, 4, 15, 'popback', 160, 12)] },
  // grandes: aríete (attacks_ram.lua), sempre sem parar quando apanham
  ariete1Pre: { a: 'ram_pre', f: 21, ramo: 0, abs: true, seg: 'ariete1' }, ariete1: { a: 'ram_atk1', f: 27, abs: true, som: [punho(0), berro(0)], r: [R(3, 220, 60, 440, 100, 4, 20, 'gut_hit')], cada: (e, f) => e.bateu && f >= 19 ? 'arieteEsmaga' : null },
  ariete2Pre: { a: 'ram_pre', f: 21, ramo: 0, abs: true, seg: 'ariete2' }, ariete2: { a: 'ram_atk2', f: 33, abs: true, som: [punho(6), berro(6)], r: [R(7, 160, 140, 320, 320, 4, 20, 'popup', 105, 15)] },
  arieteEsmaga: { a: 'ram_smash_atk', f: 36, abs: true, brilha: true, som: [punho(10), berro(10)], r: [R(13, 240, 120, 240, 260, 2, 20, 'popback', 150, 15)] },
  arieteBotePre: { a: 'ram_pre', f: 21, ramo: 0, abs: true, brilha: true, seg: 'arieteBote' }, arieteBote: { a: 'ram_lunging_atk', f: 44, abs: true, som: [punho(21), berro(21)], v: [[7, 6], [16, 2], [24, 1], [27, 0]], r: [R(7, 100, 80, 80, 200, 12, 0, 'stagger'), R(24, 240, 80, 320, 120, 3, 30, 'popback', 160, 16)] },
  // grandes: investida (attacks_charge.lua), corre 1,5 a 2 s e só para depois de passar pelo Shank
  cargaPre: { a: 'shield_charge_pre', f: 33, ramo: 0, brilha: true, som: [punho(14)], ini: e => e.correndo = false, seg: 'cargaSai' }, cargaSai: { a: 'shield_charge_start', f: 5, abs: true, som: [berro(0)], seg: 'carga' },
  carga: { a: 'shield_charge_loop', f: 23, abs: true, semGarra: true, v: [[0, 12]], ini: e => { if (!e.correndo) { e.correndo = true; e.corrida = ale(1, 2); } }, r: [R(0, 100, 80, 100, 180, 23, 10, 'fallback_invincible', 160, 14)],
    cada: e => e.parede && e.parede.s == e.dir || beira(e, e.dir) || (S.x - e.x) * e.dir < 0 && (e.corrida < 0 || distS(e) > 16 * BLOCO || beira(e, e.dir, 6 * BLOCO)) ? 'cargaPara' : null, seg: 'carga' },
  cargaPara: { a: 'shield_charge_stop', f: 20, v: [[0, 12], [5, 6], [11, 0]], ini: e => { e.correndo = false; e.espera = 20 / 30 + ale(3.5, 4.5); } },
  // grandes: agarrão (large/states/grapples.lua)
  garraPre: { a: 'grab_lunge_pre', f: 25, ramo: 0, brilha: true, seg: e => distS(e) <= 4 * BLOCO ? 'garra' : 'garraBote' },
  garra: { a: 'grab', f: 18, abs: true, som: [berro(0)], v: [[0, 4], [9, 2], [14, 0]], r: [R(1, 100, 80, 50, 180, 8, 0, 'garra')] }, garraBote: { a: 'grab_lunge', f: 23, abs: true, som: [berro(0)], v: [[0, 8], [10, 0]], r: [R(0, 100, 80, 50, 180, 9, 0, 'garra')] },
  // cão (attacks_bite.lua, dog/states/grapples.lua, dog_states.lua)
  late1: { a: 'bark_1', f: 14, est: 'livre', som: [[2, 'cao', .4]], cada: e => e.espera < 0 ? depoisLatido(e) : null }, late2: { a: 'bark_2', f: 25, est: 'livre', som: [[2, 'cao', .4], [14, 'cao', .4]], cada: e => e.espera < 0 ? depoisLatido(e) : null },
  rosnaPre: { a: 'growl_pre', f: 6, est: 'livre', som: [[0, 'rosna', .5]], seg: 'rosna' }, rosna: { a: 'growl_loop', f: 14, est: 'livre', cada: e => e.espera < 0 ? 'rosnaFim' : null, seg: 'rosna' }, rosnaFim: { a: 'growl_post', f: 7, est: 'livre', seg: e => depoisLatido(e) },
  morde1: { a: 'bite_1', f: 16, som: [[3, 'cao', .4]], r: [R(3, 100, 25, 150, 150, 2, 6)] }, morde2: { a: 'bite_2', f: 21, som: [[1, 'cao', .4]], r: [R(3, 100, 25, 150, 150, 2, 6), R(9, 100, 25, 150, 150, 2, 6, 'stagger')] },
  corre: { a: 'run', f: 14, est: 'livre', v: [[0, 10]], cada: e => correCao(e), seg: 'corre' }, derrapa: { a: 'skid_switch', f: 18, est: 'livre', fim: e => e.dir *= -1, seg: 'corre' }, paraCao: { a: 'run_stop', f: 21, est: 'livre', v: [[0, 5], [8, 0]] },
  salto: { a: 'pounce', f: 15, som: [[0, 'cao', .5]], v: [[0, 10.5], [3, 11], [12, 8.25]], ini: e => e.tarde = S.est == 'ataque' || S.est == 'atira', r: [R(2, 30, 90, 150, 100, 10, 0, 'garra')], seg: 'pousaCao' }, pousaCao: { a: 'land', f: 10, est: 'livre' },
  // reações (med_hitresponse.lua, large_hitresponse.lua, dog_hitresponse.lua)
  bate: { a: e => um(['impact1', 'impact2']), f: e => e.k.cao ? 20 : 14, est: 'dor' },
  tropeca: { a: 'stumble_hit', f: e => e.k.cao ? 25 : 31, est: 'dor', v: e => e.k.cao ? [[0, -6], [6, -3], [9, 0]] : [[0, -5], [13, 2], [20, 0]] },
  empurra: { a: 'knockback_hit', f: 22, est: 'dor', inv: true, v: [[0, -8], [4, -4], [8, -1], [12, 0]] },
  gancho: { a: 'uppercut_hit', f: 20, est: 'dor', v: [[0, -8], [5, -4], [11, 0]] },
  serrado: { a: 'saw_hit4', f: 25, est: 'dor', seg: 'caiFrente' }, caiFrente: { a: 'death_standing_slash_long', f: 40, est: 'dor', seg: 'deitadoFrente' },
  derruba: { a: 'death', f: 25, est: 'dor', inv: true, seg: 'deitado' },
  baleado: { a: e => e.k.cao ? 'shot_stumble' : um(['shot_stumble1', 'shot_stumble2', 'shot_stumble3', 'shot_stumble4']), f: 9, est: 'dor' },
  baleadoChao: { a: 'shot_grd_hit1', f: 17, est: 'chao', seg: 'deitado' },
  sobe1: { a: 'fall_up', ar: true, est: 'voa' }, sobe2: { a: ['fall_up2', 'fall_up'], ar: true, est: 'voa' }, sobe3: { a: ['fall_up3', 'fall_up2', 'fall_up'], ar: true, est: 'voa' }, cai: { a: 'fall_back', ar: true, est: 'voa' }, caiReto: { a: ['fall_hard1', 'fall_back'], ar: true, est: 'voa' }, caoVoa: { a: 'grappled_dog_kickup', ar: true, est: 'voa', direito: true },
  caiu: { a: 'fall_down', f: 10, est: 'chao', som: [[0, 'cair', .5]], seg: 'deitado' }, quica: { a: 'bounce', f: 36, est: 'chao', som: [[0, 'cair', .6]], v: [[0, -8], [12, -4], [19, -1], [24, 0]], seg: 'deitado' }, quica2: { a: 'bounce2', f: 18, est: 'chao', som: [[0, 'cair', .6]], v: [[0, -8], [5, -6], [9, -4], [14, -1], [16, 0]], seg: 'deitado' },
  deitado: { a: 'dead', f: e => e.k.cao ? ale(5, 15) : ale(7.5, 22.5), est: 'chao', seg: e => levanta(e, false) }, deitadoFrente: { a: 'dead_front', f: () => ale(5, 15), est: 'chao', seg: e => levanta(e, true) },
  ergue: { a: 'getup', f: 19, est: 'dor', inv: [0, 8], ramo: 8 }, ergueLento: { a: 'getup_slow', f: 46, est: 'dor', inv: [0, 8], ramo: 8 }, ergueFerido: { a: 'getup_hurt', f: 78, est: 'dor', inv: [0, 8], ramo: 8 },
  ergueFrente: { a: 'getup_frnt', f: 24, est: 'dor', inv: [0, 8], ramo: 8 }, ergueFrenteLento: { a: 'getup_slow_frnt', f: 35, est: 'dor', inv: [0, 8], ramo: 8 }, ergueCao: { a: 'thrown_recover', f: 40, est: 'chao' },
  ergueRola: { a: 'getup_roll', f: e => e.k.grande ? 36 : 40, est: 'esquiva', inv: [0, 28], brilha: true, v: [[7, 10], [17, 5], [22, 0]], fim: e => e.dir *= -1 },
  ergueBate: { a: 'getup_hit', f: 25, inv: true, brilha: true, som: [faca(10)], r: [R(10, 150, 80, 280, 130, 2, 5, 'knockback')] }, ergueSoco: { a: 'getup_hit', f: 28, som: [berro(10), punho(12)], r: [R(12, 110, 50, 200, 100, 3, 5, 'popback', 160, 12)] }
};

function vai(e, n) {
  const M = ESTADO[n]; let a = typeof M.a == 'function' ? M.a(e) : M.a; if (Array.isArray(a)) a = a.find(x => e.tab.n[x]); if (!e.tab.n[a]) a = e.tab.n.idle ? 'idle' : e.an;
  const mira = e.mira, espera = e.espera; M.ini?.(e); if (DIF != 1) ajustaEstado(e, n, mira, espera); Object.assign(e, { m: M, mn: n, ma: a, an: a, t: 0, ns: 0, ne: 0, bateu: false, regs: [], est: M.est || 'ataque', dur: DIF == 2 && PRE_DIFICIL[n] || (typeof M.f == 'function' ? M.f(e) : M.f) });
}
const emEstado = e => e.m && e.est == (e.m.est || 'ataque') && e.an == e.ma ? e.m : null;   // um agarrão ou golpe do Shank troca est ou an e encerra o estado
function solto(e) { e.m = null; e.est = 'livre'; tocaI(e, 'parado'); }
function invul(e) { const i = emEstado(e)?.inv; return i === true || !!i && e.t * 30 >= i[0] && e.t * 30 < i[1]; }
const vivoS = () => S.est != 'morto' && !fim, distS = e => Math.abs(S.x - e.x), anguloS = e => Math.atan2(S.y - e.y, Math.max(distS(e), 1)) * 180 / Math.PI;
const beira = (e, d, l = 60) => chaoAbaixo(e.x + d * l, e.y) < e.y - 60;
const noAlcance = (e, b) => { const f = (S.x - e.x) * e.dir; return f > -S.r && f < b * BLOCO && S.y < e.y + PES + 132 && S.y + S.alt > e.y + PES - 132; };   // Probe com ATTACK_PROBE_HEIGHT = 264
const poseTiro = e => { const a = anguloS(e); return a > 10 ? 'gun_up' : a < -10 ? 'gun_down' : 'gun'; };
const miraJa = e => { if (distS(e) > 20 * BLOCO) return null; e.tiroPose = poseTiro(e); return e.k.mira || 'mira'; };
const foraTrava = e => !!trava && !e.k.fixo && e.onda == trava.onda && !!e.onda && (e.x < trava.a + 38 ? 1 : e.x > trava.b - 38 ? -1 : 0);   // para que lado fica a área travada
const naTela = e => e.x > cam.x + 30 && e.x < cam.x + larguraTela() - 30;
let vezAcerto = 0;   // depois de um acerto, ninguém do grupo volta a bater por 1 s; o empurrão respeita só isto (canattacktargetnothrottle)
const podeAtacar = () => vezGrupo < 0, podeEmpurrar = () => vezAcerto < T, podeAtirar = () => vezTiro < 0;   // strategy.lua: AttackPeriod 0,5 ± 0,1 s; ShotPeriod 2,5 ± 0,5 s; HitPeriod 1 ± 0,2 s
const avisaAtaque = () => { vezGrupo = ale(.4, .6) * ESPERA_GRUPO[DIF]; }, avisaTiro = () => { vezTiro = ale(2, 3) * ESPERA_GRUPO[DIF]; };
function contraEsquiva(e, daFrente) {   // POST_SIDESTEP e POST_DODGE_FORWARD
  if (!vivoS()) return null; const L = e.k.luta; if (e.k.contra) return e.k.contra(e);
  if (L == 'pistola') return noAlcance(e, 2) ? 'empurrao' : (S.x - e.x) * e.dir > 0 ? miraJa(e) : null;
  if (!noAlcance(e, L == 'machete' ? 4 : 5)) return null; return L == 'faca' ? (daFrente ? 'facaForte' : 'facaPre') : L == 'machete' ? um(['mach1Pre', 'mach2Pre']) : um(['bastaoPre', 'comboPre']);
}
const pontaDaArma = (e, dx, dy) => { let x = e.x + e.dir * dx; for (const w of e.dir > 0 ? parD : parE) if (w.a < e.y + dy && w.b > e.y + dy && (w.x - e.x) * e.dir > 0 && (x - w.x) * e.dir > -10) x = w.x - e.dir * 10; return x; };
function soltaBala(e, x, y, a) { clarao(x, y, e.dir, Math.sin(a) * 57); Som.toca('tiro', .35); balas.push({ x, y, vx: e.dir * 1920 * Math.cos(a), vy: 1920 * Math.sin(a), d: 10, t: 0 }); }   // BULLET_DAMAGE = 10, 20 m/s
const atiraReto = e => soltaBala(e, pontaDaArma(e, 135, 178), e.y + 178, 0);
function atiraMirado(e) {   // SpawnGameObject com aimattarget: sai da arma em direção ao Shank, com 2 graus de erro
  const [dx, dy] = { gun: [135, 203], gun_up: [75, 303], gun_down: [135, 123] }[e.tiroPose], x = pontaDaArma(e, dx, dy), y = e.y + dy, a = Math.atan2(S.y + PES - y, Math.max((S.x - x) * e.dir, 40));
  soltaBala(e, x, y, lim(a, -1.4, 1.4) + ale(-.035, .035));
}

// ---------- defesa: sorteada a cada 0,1 s enquanto o Shank prepara um golpe ou atira na direção dele ----------
function defesa(e) {
  const d = e.def; if (e.semDef > 0) return false; const f = (e.x - S.x) * S.dir, frente = (S.x - e.x) * e.dir > 0; if (!frente || f < 0) return false;
  let L; if (S.est == 'ataque' && !S.g.feito && !COMBO[S.g.k][S.g.passo].solta && f < 350 && Math.abs(S.y - e.y) < 200) L = [['tras', 'recuaPre'], ['bloq', 'bloqueia'], ['lado', 'passaPre'], ['contra', 'contra']];
  else if (S.est == 'atira' && S.g.fase != 'recarga' && f < 1500 && Math.abs(S.y - e.y) < 150) L = [['desvia', 'desvia'], ['rola', 'rolaPre'], ['bloqT', 'bloqueia']]; else return false;
  let x = Math.random(); for (const [k, n] of L) if ((x -= (d[k] || 0) * CHANCE_DEF[DIF]) < 0) {
    if (n == 'contra') { if (distS(e) > 4 * BLOCO) vai(e, 'bloqueia'); else if (S.chao && e.chao && distS(e) < 300 + S.r && pegavel()) prendeShank(e, 'contra'); else return false; }
    else vai(e, n == 'recuaPre' && beira(e, -e.dir, 2 * BLOCO) ? 'rolaPre' : n);
    return true;
  }
  e.semDef = .1; return false;   // NO_DEFEND_TIME = 3 quadros
}

// ---------- decisões ----------
function encoberto(e) {   // "isscreened": já existe um colega com prioridade maior na frente, deste mesmo lado do Shank
  const s = Math.sign(S.x - e.x); for (const o of ini) if (o != e && o.hp > 0 && o.k.prio && !['morto', 'chao', 'agarrado'].includes(o.est) && Math.sign(S.x - o.x) == s && Math.abs(o.y - e.y) < 200 && distS(o) < 900 && (o.prio > e.prio || o.prio == e.prio && distS(o) < distS(e))) return true; return false;
}
function decide(e, cob) {   // devolve o golpe que começa agora, se houver
  const L = e.k.luta, perto = b => noAlcance(e, b), pode = podeAtacar(); if ((S.x - e.x) * e.dir < 0) return null; const ataque = n => { avisaAtaque(); return n; };
  if (DECIDE[L]) return DECIDE[L](e, cob, perto, pode);
  if (L == 'faca') return pode && !cob && perto(4.7) ? ataque('facaPre') : cob && perto(7) ? 'facaBotePre' : null;
  if (L == 'machete') return !pode || e.recuo > 0 ? null : !cob && perto(4) ? ataque(um(['mach1Pre', 'mach2Pre'])) : perto(8) ? ataque(um(['machBotePre', 'machSaltoPre'])) : null;
  if (L == 'bastao') return e.recuo > 0 ? null : pode && !cob && perto(5) ? ataque(um(['bastaoPre', 'comboPre'])) : podeAtirar() && naTela(e) && cob && perto(12) && distS(e) > 8 * BLOCO ? (avisaTiro(), 'miraBastao') : null;
  if (L == 'pistola') { if (perto(2) && podeEmpurrar()) return 'empurrao'; if (podeAtirar() && naTela(e) && !(e.recuo > 0) && distS(e) < 20 * BLOCO && visada(e)) { avisaTiro(); return miraJa(e); } return null; }
  if (L == 'socos') return !pode ? null : !cob && perto(4) ? ataque(um(['soco1Pre', 'marretaPre'])) : perto(8) ? ataque('socoBotePre') : null;
  if (L == 'ariete') return !pode ? null : !cob && perto(4) ? ataque(um(['ariete1Pre', 'ariete2Pre'])) : perto(8) ? ataque('arieteBotePre') : null;
  if (L == 'investida') return perto(4) && podeEmpurrar() ? 'empurrao' : e.espera < 0 && perto(32) ? 'cargaPre' : null;
  if (L == 'agarrador') return naTela(e) && pegavel() && perto(6) ? ataque('garraPre') : null;
  return null;
}
function visada(e) { const y0 = e.y + 190, y1 = S.y + PES; for (const w of e.dir > 0 ? parD : parE) { const k = (w.x - e.x) / (S.x - e.x); if (k > 0 && k < 1) { const y = y0 + (y1 - y0) * k; if (y > w.a && y < w.b) return false; } } return true; }
function depoisLatido(e) { return !vivoS() ? null : distS(e) < 3 * BLOCO ? 'morde2' : noAlcance(e, 6) && caoPode() ? 'salto' : 'corre'; }
const caoPode = () => T > (S.caoLivre || 0) && S.chao && pegavel();   // DOG_GRAPPLE_DELAY_TIME = 3 s
function correCao(e) { if (!vivoS()) return 'paraCao'; if ((S.x - e.x) * e.dir < 0) return distS(e) > 60 ? 'derrapa' : null; if (noAlcance(e, 3) && caoPode() && e.k.pula != true) return 'salto'; if (e.k.pula && noAlcance(e, 9) && caoPode()) return 'saltoAr'; return beira(e, e.dir) || e.parede && e.parede.s == e.dir || S.chao && Math.abs(S.y - e.y) > 130 ? 'paraCao' : null; }
function levanta(e, frente) {   // GETUP_TRANSITIONS
  if (e.k.cao) return 'ergueCao'; const L = e.k.luta, olha = (S.x - e.x) * e.dir > 0, ferido = e.hp / e.hp0 < .5, outro = ini.some(o => o != e && o.hp > 0 && o.est != 'morto' && Math.sign(S.x - o.x) == Math.sign(S.x - e.x) && distS(o) < 700 && Math.abs(o.y - e.y) < 200), bate = L == 'machete' ? 'ergueBate' : L == 'socos' ? 'ergueSoco' : null;
  if (olha && L != 'ariete' && distS(e) < 4 * BLOCO && vivoS() && (outro || beira(e, -e.dir, 2 * BLOCO) || e.parede && e.parede.s == -e.dir)) return bate && Math.random() < .5 ? bate : 'ergueRola';
  if (bate && Math.random() < porDif(.05, .06)) return bate;
  return frente ? (ferido ? 'ergueFrenteLento' : 'ergueFrente') : ferido ? 'ergueFerido' : Math.random() < .4 ? 'ergueLento' : 'ergue';
}

// ---------- golpes recebidos ----------
function lanca(e, D, ang, v, n) { const a = ang * Math.PI / 180; vai(e, n); e.vx = -D * Math.cos(a) * v * MPS; e.vy = Math.sin(a) * v * MPS; e.chao = false; if (e.vy > 0) e.y += 1; }   // Jump: 90 graus é para cima e 180 para longe de quem bateu
function reage(e, tag, D) {
  const G = e.k.grande, C = e.k.cao; e.dir = -D || e.dir;
  if (tag == 'granada') { const [a, n] = um(G ? [[120, 1], [130, 1], [100, 1]] : [[120, 1], [C ? 130 : 150, 2], [C ? 100 : 80, 3]]); return lanca(e, D, a, G ? 12 : 15, 'sobe' + n); }
  if (e.est == 'chao') { if (tag == 'tiro' && !C) vai(e, 'baleadoChao'); return; }
  if (!e.chao) {
    if (G) return tag == 'popup' ? lanca(e, D, 110, 10, 'sobe1') : tag == 'knockback' ? lanca(e, D, 160, 10, 'cai') : tag == 'fallback' ? lanca(e, D, 210, 8, 'cai') : tag == 'falldown' ? lanca(e, D, 260, 8, 'caiReto') : lanca(e, D, 140, 10, 'cai');
    return tag == 'popup' ? lanca(e, D, 98, 15, 'sobe1') : ['fallback', 'popback', 'knockback'].includes(tag) ? lanca(e, D, 160, 15, 'cai') : tag == 'falldown' ? lanca(e, D, 260, 15, 'caiReto') : tag == 'stagger' ? lanca(e, D, 135, 8, 'sobe1') : tag == 'tiro' ? lanca(e, D, C ? 95 : 120, 2, 'sobe1') : lanca(e, D, 95, C ? 6 : 3, 'sobe1');
  }
  if (tag == 'tiro') { if (G && ++e.tiros <= 10) return; return vai(e, G ? 'bate' : 'baleado'); }   // MAX_SHOTS_ABSORBED = 10
  if (tag == 'popup') return G ? vai(e, 'gancho') : lanca(e, D, 98, 15, 'sobe1');
  if (tag == 'fallback' || tag == 'popback') return G ? vai(e, 'empurra') : lanca(e, D, 160, 6, 'cai');
  if (tag == 'falldown' && !C) return vai(e, 'derruba');
  if (tag == 'serra' && !G && !C) return vai(e, 'serrado');
  if (tag == 'knockback') return vai(e, G ? 'tropeca' : 'empurra');
  if (tag == 'stagger') return vai(e, 'tropeca');
  if (T - (e.nbatT || 0) > 1.5) e.nbat = 0; e.nbatT = T; if (++e.nbat > 7) { e.nbat = 0; return vai(e, 'empurra'); }   // FALLDOWN_MAX_HITS
  vai(e, 'bate');
}
function pousou(e) {
  const v = Math.abs(e.vx); if (e.jogado || /^thrown/.test(e.an)) { e.jogado = null; return vai(e, e.k.cao ? 'ergueCao' : 'quica2'); }
  if (e.k.cao) return vai(e, 'ergueCao'); vai(e, e.t >= 9 ? 'deitado' : v > 10 * MPS ? 'quica' : 'caiu');
}
const tocaArea = (e, r) => { const f = (S.x - e.x) * e.dir, py = e.y + (e.k.cao ? 80 : PES) + r.y; return f > Math.min(r.x - r.w / 2, 30) - S.r && f < r.x + r.w / 2 + S.r && S.y < py + r.h / 2 && S.y + S.alt > py - r.h / 2; };

// ---------- o inimigo segura o Shank: os dois personagens vêm na mesma animação, com origem no inimigo ----------
const danoPreso = d => { perde(dano2(S.g?.e, d)); Tela.golpe = .33; hits = 0; tremor = .2; sangue(S.x, S.y + 100, -S.dir, true); Som.toca('soco2', .6); Som.toca(um(['shank1', 'shank2']), .6); };
const mordida = d => e => { danoPreso(d); Som.toca('mordida', .6); if (S.hp <= 0) { S.x = livreX(e.x, e.x + e.dir * 72, e.y, S.r); S.y = e.y; morre(); solto(e); } };
const PRESO = {
  joga: { a: 'lrg_grappled_throw', f: 27, ev: [[12, () => Som.toca('grande_grito', .5)], [18, () => danoPreso(10)], [19, e => soltaPreso(e, 190, 14, 'thrown', true)]] },   // GRAPPLE_THROW_DAMAGE
  bate: { a: 'lrg_grappled_beats', f: 33, ev: [[8, () => danoPreso(6)], [19, () => danoPreso(9)], [20, e => soltaPreso(e, 160, 14, 'fall_back')]] },
  cao: { a: 'grappled_dog', f: 13, ev: [[2, () => Som.toca('mordida', .4)]], seg: 'caoMorde' }, caoMorde: { a: 'grappled_dog_bite', f: 53, ev: [[5, mordida(3)], [16, () => Som.toca('rosna', .5)], [18, mordida(6)], [45, mordida(1.5)]], seg: 'caoMorde' },
  caoChuta: { a: 'grappled_dog_kickup_pre', f: 6, ev: [], fim: e => { const D = e.dir; S.x = livreX(e.x, e.x + D * 72, e.y, S.r); S.y = e.y; S.dir = -D; S.chao = true; S.caoLivre = T + 3; doi('chutaCao'); vai(e, 'caoVoa'); e.vx = D * Math.cos(140 * Math.PI / 180) * 10 * MPS; e.vy = 10 * MPS * .643; e.chao = false; e.y += 1; Som.toca('soco2', .6); Som.toca('cao_dor', .5); } },
  contra: { a: 'med_grappled_parry_reversed', f: 30, ev: [[0, () => { Som.toca('contra', .7); Som.toca('shank2', .4); }]], fim: e => falhouContra(e) }   // PARRY_TIME = 30 quadros; responde-se a partir do 12
};
const H_G0 = hash0('grapple_0');
function hash0(s) { let h = 0; for (const c of s) h = (c.charCodeAt(0) + (h << 6) + (h << 16) - h) >>> 0; return h; }
function encaixe(a, q) { for (; q >= 0; q--) for (let k = a.o[q], f = k + a.c[q]; k < f; k++) if (a.s[a.y[k]] == H_G0) return [a.M[k * 6 + 2], a.M[k * 6 + 5]]; return [100, 0]; }
function prendeShank(e, m) {
  soltaRefem(); const [gx] = encaixe(e.tab.n[PRESO[m].a], 0); S.est = 'preso'; S.g = { e, tempo: 0 }; S.vx = S.vy = 0; S.d = null; toques.length = 0; e.vx = e.vy = 0; e.x = livreX(S.x, S.x - e.dir * gx, e.y, e.r); S.x = e.x + e.dir * gx; S.y = e.y; S.chao = true; S.pulos = 0; S.dir = -e.dir; mudaPreso(e, m);
  if (m != 'contra') { Som.toca('agarra', .7); vezGrupo = Math.max(vezGrupo, 1.5); }
}
function mudaPreso(e, m) { e.est = 'segura'; e.p = m; e.np = 0; e.m = null; e.an = PRESO[m].a; e.t = 0; }
function soltaPreso(e, ang, v, an, vira) {
  const a = e.tab.n[e.an], [gx, gy] = encaixe(a, Math.min(e.t * 30 | 0, a.c.length - 1)); S.x = livreX(e.x, e.x + e.dir * gx, e.y, S.r); S.y = Math.max(e.y, e.y - gy); S.dir = vira ? e.dir : -e.dir; S.g = null;
  if (S.hp <= 0) return morre(); const r = ang * Math.PI / 180; doi('voa', an); S.vx = S.dir * Math.cos(r) * v * MPS; S.vy = Math.sin(r) * v * MPS; S.chao = false;
}
function falhouContra(e) { S.g = null; S.dir = -e.dir; doi('stagger'); vai(e, e.k.volta || 'facaForte'); }
function passoPreso(e, dt) {
  const M = PRESO[e.p], f = e.t * 30, meu = S.est == 'preso' && S.g?.e == e; if (S.est == 'preso' && !meu || !meu && (M.precisa || ['caoMorde', 'cao', 'caoChuta', 'contra'].includes(e.p))) return solto(e);
  while (M.ev && e.np < M.ev.length && f >= M.ev[e.np][0]) { M.ev[e.np++][1](e); if (e.est != 'segura') return; }
  if (meu && S.est == 'preso') {
    S.g.tempo += dt; const [gx] = encaixe(e.tab.n[e.an], 0); S.x = e.x + e.dir * gx; S.y = e.y;
    if (e.p == 'cao' && f < 5 && apertou('agarrar')) { S.dir = -e.dir; S.g = null; prende(e); Som.toca('agarra', .7); return golpeAgarra(eixo * S.dir < 0 ? 'jogaTras' : 'joga'); }
    if (e.p == 'caoMorde') { for (const k of ['faca', 'serra', 'tiro', 'pulo', 'agarrar', 'rolar', 'granada']) if (apertou(k)) toques.push(T); if (S.g.tempo > 1 && ritmo() >= 3 || S.g.tempo > 6) return mudaPreso(e, 'caoChuta'); }   // MIN e MAX_GRAPPLED_DOG_TIME
    if (e.p == 'mNelsonL') { for (const k of ['faca', 'serra', 'tiro', 'pulo', 'agarrar', 'rolar', 'granada']) if (apertou(k)) toques.push(T); if (S.g.tempo > .8 && ritmo() >= 3) { S.dir = -e.dir; S.g = null; S.est = 'livre'; S.inv = .4; toca('idle'); Som.toca('agarra_fim', .7); return vai(e, 'tropeca'); } }
    if (e.p == 'contra' && f >= 12) {
      if (apertou('rolar')) { S.dir = -e.dir; S.g = null; prende(e); for (const o of [...ini]) if (o != e && o.hp > 0 && o.chao && !o.k.chefe && o.est != 'chao' && Math.abs(o.x - S.x) < 300 && Math.abs(o.y - S.y) < 150) { o.dir = Math.sign(S.x - o.x) || 1; vai(o, 'tropeca'); } Som.toca('contra', .8); return golpeAgarra('contra'); }
      if (f >= 20 && ['faca', 'serra', 'tiro'].some(k => apertou(k))) return falhouContra(e);
    }
  }
  if (f >= M.f) { if (M.fim) return M.fim(e); M.seg ? mudaPreso(e, M.seg) : solto(e); }
}

// ---------- passo ----------
const TAB = {};   // tabelas por tipo
function cria(tipo, x, y, nome = '') {
  const k = { ...TIPOS[tipo], ...VARIA(nome) }; ini.push({ tipo, k, tab: TAB[tipo], x, y: Math.max(y, chaoAbaixo(x, y + 60)), vx: 0, vy: 0, r: k.grande ? 45 : 32, alt: k.alt || (k.grande ? 200 : 165), dorme: 0, tags: [], dir: S.x > x ? 1 : -1, hp: k.hp, hp0: k.hp, def: k.def || {}, prio: k.prio, est: 'livre', an: '', t: 0, cd: ale(.4, 1.4), espera: 0, recuo: 0, mira: -1, semDef: 0, guarda: 0, corrida: 0, tiros: 0, nbat: 0, tela: ale(1, 3), sob: ((k.sob || 0) + ale(-1, 1) * (k.soma || 0)) * BLOCO, mov: null, barra: 0, vaga: -1, nome: nomeDe(k), chao: false, longe: 0 });
  const e = ini.at(-1); tocaI(e, 'parado'); return e;
}
function tocaI(e, n, manter) {
  if (n == 'anda' && e.k.andar && e.tab.n[e.k.andar]) n = e.k.andar;
  if (n == 'parado' && e.k.parado && e.tab.n[e.k.parado]) { if (!(manter && e.an == e.k.parado)) { e.an = e.k.parado; e.t = 0; } return; }
  const L = (AN[n] || [n]).filter(q => e.tab.n[q]); const q = n == 'dor' ? um(L) : L[0]; if (!q || (manter && e.an == q)) return; e.an = q; e.t = 0;
}
function passoEstado(e, M) {
  const f = e.t * 30;
  if (M.ar) { if (e.chao && e.t > .05) pousou(e); return; }
  let v = 0; const V = typeof M.v == 'function' ? M.v(e) : M.v; if (V) for (const [k, n] of V) if (f >= k) v = n; e.vx = e.dir * v * MPS; if (v && e.chao && beira(e, Math.sign(e.vx))) e.vx = 0;
  while (M.som && e.ns < M.som.length && f >= M.som[e.ns][0]) { const [, n, vol] = M.som[e.ns++]; Som.toca(Array.isArray(n) ? um(n) : n, vol); }
  while (M.ev && e.ne < M.ev.length && f >= M.ev[e.ne][0]) M.ev[e.ne++][1](e);
  if (M.r && vivoS()) for (const r of M.r) {
    const q = r.f + (e.tarde ? 2 : 0); if (f < q || f >= q + r.dura || e.regs.includes(r) || !tocaArea(e, r)) continue;
    if (r.tag == 'garra') { if (!pegavel(e.k.pegaParede) || !e.k.pegaParede && (!e.chao && !e.k.pula || Math.abs(S.y - e.y) > (e.chao ? 60 : 170))) continue; e.tarde = false; if (!e.chao && !e.k.pegaParede) { if (!S.chao) continue; e.y = S.y; e.vy = 0; } return prendeShank(e, e.k.cao ? 'cao' : um(e.k.presas ? e.k.presas(e) : ['bate', 'joga'])); }
    if (fereShank(dano2(e, r.dano), e.dir, r.tag, r.ang, r.vel, e)) { if (e.est == 'agarrado') return; e.regs.push(r); e.bateu = true; { const v = ale(.8, 1.2); vezGrupo = Math.max(vezGrupo, v); vezAcerto = T + v; } if (e.k.cao) Som.toca('mordida', .6); }
  }
  if (e.m != M) return;
  if (M.ramo != null && f >= M.ramo && defesa(e)) return;
  const c = M.cada?.(e, f); if (c) return vai(e, c);
  if (f >= e.dur) { e.tarde = false; M.fim?.(e); const n = typeof M.seg == 'function' ? M.seg(e) : M.seg; n ? vai(e, n) : solto(e); }
}
function pensaCao(e) {
  if (!vivoS()) return tocaI(e, 'parado', true); const f = (S.x - e.x) * e.dir;
  if (f < 0 && (e.ativo || distS(e) < 8 * BLOCO)) return vai(e, 'vira');
  if (e.ativo && f > 0 && e.cd < 0 && noAlcance(e, 3)) { e.cd = ale(1, 2); return vai(e, um(['morde1', 'morde2'])); }   // BITE_ATTACK_COOLDOWN_TIME
  if (e.ativo || distS(e) < 12 * BLOCO) { e.ativo = true; e.espera = Math.max(.05, ale(-.35, .65)); return vai(e, um(['late1', 'late2', 'rosnaPre'])); }   // DOG_WAIT_ATTACK_TIME
  tocaI(e, 'parado', true);
}
function descida(e) {   // beira por onde se desce do piso atual, dentro da área travada
  if (e.desce !== undefined && e.desceT > T) return e.desce; e.desceT = T + 1.5; let m = null, melhor = 1e9;
  for (const d of [1, -1]) for (let x = e.x, y = e.y, k = 0; k < 40; k++) { x += 64 * d; if (trava && (x < trava.a + 40 || x > trava.b - 40)) break; const c = chaoAbaixo(x, y + 60); if (c < y - 130) { const v = Math.abs(x - e.x) + Math.abs(x - S.x) * .5; if (c > S.y - 400 && v < melhor) melhor = v, m = { x: x - 32 * d, d }; break; } y = c; if (e.parede?.s == d && k < 1) break; }
  return e.desce = m;
}
function pensa(e, dx, dy) {
  const ad = Math.abs(dx), lado = Math.sign(dx) || 1, G = e.k.grande; e.vx = 0;
  if (!vivoS()) { e.mov = null; return tocaI(e, 'parado', true); }
  const bloq = e.parede && e.parede.s == lado, vazio = beira(e, lado, 70) && chaoAbaixo(e.x + lado * 70, e.y) < e.y - 130;
  if (!e.k.fixo && ad < 1300 && S.chao && (dy > 70 || dy < -130 || bloq || vazio) && ad > 40 && dy < 900 && dy > -1300 && !(e.k.tiro && ad < 1000 && Math.abs(dy) < 700 && visada(e)) && !(e.k.cao && e.est != 'livre')) {   // alcança outra plataforma com um salto
    e.mov = null; const q = dy < -130 && e.chao && !vazio && !bloq && descida(e);   // em cima de um telhado: corre até a beira mais próxima e salta de lá
    if (q) { e.dir = q.d; if ((q.x - e.x) * q.d > 70) { e.vx = q.d * (e.k.soAnda ? 3 : 6) * MPS; return tocaI(e, e.k.soAnda ? 'anda' : 'corre', true); } e.vx = q.d * 420; e.vy = 520; e.desce = null; e.fantasma = false; e.chao = false; e.est = 'salto'; e.cd = .8; return tocaI(e, 'salta'); }
    e.dir = lado; if (e.cd >= 0) return tocaI(e, 'parado', true);
    const alvo = e.x + lado * Math.min(Math.max(ad - 60, dy < -70 ? 170 : 40), 650), cs = chaoAbaixo(alvo, Math.max(S.y, e.y) + 450), h = lim(cs - e.y, -1300, 900), sobe = Math.max(h, 0) + 150, vy = Math.sqrt(2 * GRAV * sobe), t = vy / GRAV + Math.sqrt(2 * (sobe - h) / GRAV);
    e.vy = vy; e.vx = (alvo - e.x) / t; e.fantasma = dy > 60 || bloq; e.chao = false; e.est = 'salto'; e.cd = .8; return tocaI(e, 'salta');
  }
  if (e.k.cao) return pensaCao(e);
  if (e.rumo) {   // addwaypoint: corre até o lugar marcado
    const d = e.rumo[0] - e.x; if ((e.rumoT -= DT) < 0 || Math.abs(d) < 60 || beira(e, Math.sign(d)) || e.parede) e.rumo = null; else { e.dir = Math.sign(d); e.vx = e.dir * (e.k.soAnda ? 3 : 6) * MPS; return tocaI(e, e.k.soAnda ? 'anda' : 'corre', true); }
  }
  const volta = foraTrava(e); if (volta && !e.k.fixo) { e.mov = null; e.dir = volta; e.vx = volta * (e.k.soAnda ? 2.5 : 5) * MPS; return tocaI(e, e.k.soAnda ? 'anda' : 'corre', true); }   // quem ficou fora da área travada entra antes de lutar
  if (defesa(e)) return;
  const cob = !!e.k.prio && encoberto(e), g = Math.abs(dy) < 200 || e.k.tiro ? decide(e, cob) : null; if (g) { e.mov = null; return vai(e, g); }
  if (cob && (e.tela -= DT) < 0) {   // SCREENED_TRANSITIONS: quem espera provoca, recua ou passa à frente
    e.tela = ale(1, 3); const x = Math.random(); if (e.k.luta == 'faca') { if (x < .5) return vai(e, provoca(e)); e.prio = x < .75 ? 150 : 120; } else if (['machete', 'bo', 'uzi'].includes(e.k.luta) && x < .33) return vai(e, provoca(e));
    else if (e.k.luta == 'bastao' && x < .5 && ad < 8 * BLOCO && !beira(e, -e.dir)) { e.recuo = ale(1, 2); return vai(e, 'recua'); }
  }
  if (e.k.fixo) { if (dx * e.dir < 0) return vai(e, 'vira'); return tocaI(e, 'parado', true); }
  const quer = e.k.alc * BLOCO + (cob ? e.sob : 0), falta = ad - quer, fora = !naTela(e);
  if (e.mov == 'foge') { if (falta > -BLOCO || beira(e, e.dir) || e.parede && e.parede.s == e.dir || e.foge < 0) e.mov = null; else { e.vx = e.dir * 5 * MPS; return tocaI(e, 'corre', true); } }
  if (dx * e.dir < 0 && ad > 32) { e.mov = null; return vai(e, 'vira'); }
  if (e.mov == 'corre' && falta <= 0) { e.mov = null; return vai(e, 'freia'); } if (e.mov == 'anda' && falta <= 0) e.mov = null;
  if (vazio) e.mov = null;
  else if (e.mov != 'corre' && (falta > (e.mov ? 5 : 4) * BLOCO || fora && falta > 0)) e.mov = e.k.soAnda ? 'anda' : 'corre'; else if (!e.mov && falta > BLOCO) e.mov = 'anda';
  if (!e.mov && !G && falta < -3 * BLOCO && !beira(e, -lado, 150) && !e.k.tiro && !(e.foge > 0) && !podeAtacar()) { e.dir = -lado; e.mov = 'foge'; e.foge = .6; return; }
  if (!e.mov && falta < -BLOCO && (G || S.dir == -lado) && !beira(e, -e.dir) && !(e.parede && e.parede.s == -e.dir)) return vai(e, 'recua');
  if (!e.mov) return tocaI(e, 'parado', true); e.vx = lado * (e.mov == 'corre' ? 5 : 2.5) * MPS; tocaI(e, e.mov, true);
}
function passoInimigo(e, dt) {
  if (e.dorme) { e.t += dt; if (distS(e) < e.dorme && Math.abs(S.y - e.y) < 420 && vivoS()) acorda(e); else { if (e.t >= e.tab.n[e.an].dur) e.t = 0; if (!e.chao) { e.vy -= GRAV * dt; e.vx = 0; move(e, dt); if (e.y < e.casa[1] - 600) { e.y = e.casa[1]; e.vy = 0; } } return; } }
  if (e.k.passo) return e.k.passo(e, dt);
  e.t += dt; if (e.barra > 0) e.barra -= dt; for (const k of ['cd', 'espera', 'recuo', 'mira', 'semDef', 'guarda', 'corrida', 'foge']) e[k] -= dt;
  const a = e.tab.n[e.an], acabou = e.t >= a.dur, dx = S.x - e.x, ad = Math.abs(dx), lado = Math.sign(dx) || 1, dy = S.y - e.y, vivo = vivoS(); let M;
  if (e.est == 'agarrado') { e.m = null; if (S.est != 'agarra' || S.g.refem != e) { solto(e); e.y = Math.max(e.y, chaoAbaixo(e.x, e.y + 60)); } return; }   // quem manda é passoAgarra
  if (e.est == 'segura') return passoPreso(e, dt);
  if (e.jogado) { if (e.chao || Math.abs(e.vx) < 60) { if (!e.chao || e.hp <= 0) e.jogado = null; } else for (const o of [...ini]) if (!e.jogado.has(o) && !['morto', 'chao', 'agarrado', 'segura'].includes(o.est) && Math.abs(o.x - e.x) < 75 + o.r && o.y < e.y + 120 && o.y + o.alt > e.y) bateCorpo(e, o, 5); }
  if (e.est == 'morto') { if (e.k.deixa) largaArma(e); if (e.chao) { e.vx *= Math.max(0, 1 - 4 * dt); if (e.voando && e.t > .05) { e.voando = false; for (const n of ['thrown_dead', 'fall_down']) if (e.tab.n[n]) { e.an = n; e.t = 0; break; } } } e.morto += dt; if (e.morto > 6) { if (!e.fora) deixaCorpo(e); e.fora = true; } }
  else if (M = emEstado(e)) passoEstado(e, M);
  else if (e.est == 'dor') { e.vx *= Math.max(0, 1 - 6 * dt); if (acabou && e.chao) solto(e); }
  else if (e.est == 'voa') { if (e.chao) pousou(e); }
  else if (e.est == 'tonto') passoTonto(e, dt, acabou);
  else if (e.est == 'salto') { if (e.vy < 0) tocaI(e, 'cai', true); if (e.chao) { e.vx = 0; solto(e); } }
  else if (e.k.chefe) { if (e.est == 'ataque') { if (ataqueChefe(e, dt, a, acabou, dx, dy, vivo)) return; } else if (e.chao) passoChefe(e, ad, lado, vivo); }
  else if (e.est != 'livre') solto(e);
  else if (e.chao) { if (acabou) e.t = 0; pensa(e, dx, dy); }
  if (e.est == 'segura') return;
  e.vy = Math.max(e.vy - GRAV * dt, -1700); const dentro = !foraTrava(e); move(e, dt); if (dentro && trava && e.hp > 0 && foraTrava(e)) e.x = lim(e.x, trava.a + 38, trava.b - 38);
  if (e.est == 'morto' || faseChefe) return;
  e.longe = ad > 1100 || Math.abs(dy) > 1000 || foraTrava(e) ? e.longe + dt : 0;   // quem se perdeu volta para perto do Shank
  if ((e.longe > 4 || naFatal(e)) && trava && e.onda == trava.onda && S.chao) for (const k of [-500, 500, -250, 250, -90, 90]) { const x = lim(S.x + S.dir * k, trava.a + 60, trava.b - 60), c = chaoAbaixo(x, S.y + 200); if (c > S.y - (Math.abs(k) > 400 ? 700 : 300)) { e.x = x; e.y = c + 5; e.vx = e.vy = 0; e.longe = 0; solto(e); return; } }
  if (naFatal(e)) { e.hp = 0; e.fora = true; }
}
