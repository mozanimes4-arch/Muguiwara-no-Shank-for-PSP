'use strict';
// Inimigos que estreiam da fase 2a à 4c, com os números de "Shank the game/data/stategraphs/goon" (dificuldade normal).
// As aparências (elenco.js) são lidas dos ficheiros de personagens; aqui ficam as famílias novas e os golpes delas.
const N3 = { 2: 4, 3: 4, 4: 6, 5: 10, 6: 10, 7: 9, 8: 12, 9: 15, 10: 15, 12: 18, 15: 25, 20: 30, 30: 40 };   // terceiro degrau de SetConstant: polícia
Object.assign(N2, { 12: 15 });
const MOCA_A = t => ['med_generic_entries', 'shank_grappled_girl_' + t, `girl_${t}_basic`, `girl_${t}_hits`, `girl_${t}_grappled`, `girl_${t}_grappled_ground`, 'girl_generic_idle', `girl_${t}_attacks`, 'shank_airgrapples'];
const NOMES_MOCA = 'Roxy,Maria,Pia,Cruz,Jess,Nika,Betty,Alma,Rose,Starlight,Elsey,Angel,Destiny,Holly'.split(',');
Object.assign(TIPOS, {
  bo: { p: [...COMUM_P, 'girl_bo_source'], a: MOCA_A('bo'), hp: 36, n2: 2, moca: 'bo', luta: 'bo', alc: 4, sob: 2, soma: 2, prio: 150, def: { bloq: .1, lado: .1, contra: .1, tras: .15, desvia: .1, rola: .1, bloqT: .1 }, contra: e => noAlcance(e, 4) ? 'bo1' : noAlcance(e, 8) ? 'boBotePre' : null, volta: 'bo1' },
  uzi: { p: [...COMUM_P, 'girl_bo_source', 'weapon_uzir'], a: MOCA_A('uzi'), hp: 36, n2: 2, moca: 'uzi', luta: 'uzi', alc: 6, longe: 14, esq: 12, tiro: true, prio: 130, def: { bloq: .1, lado: .1, contra: .1, tras: .15, desvia: .1, rola: .1, bloqT: .1 }, contra: e => noAlcance(e, 4) ? um(['uziChuta', 'uziEmpurra']) : null, volta: 'uziEmpurra' },
  chamas: { p: [...COMUM_P, 'weapon_flamethrowerr_source'], a: [...GRANDE_A, 'large_flamethrower_basic', 'large_flamethrower_attacks'], hp: 72, n2: 2, grande: true, luta: 'chamas', alc: 5, sob: 2, soma: 2, prio: 120, soAnda: true, def: {}, deixa: ['itemflamethrower', 'flamethrower'] },
  lanca: { p: [...COMUM_P, 'weapon_launcherr_source'], a: [...GRANDE_A, 'large_grenadelauncher_basic', 'large_grenadelauncher_attacks'], hp: 72, n2: 2, grande: true, luta: 'lanca', alc: 12, sob: 2, soma: 2, prio: 90, tiro: true, soAnda: true, def: {}, deixa: ['grenadepickup', ''] },
  escudodoze: { p: [...COMUM_P, 'weapon_shieldr_source'], a: [...GRANDE_A, 'large_shieldshotgun_basic', 'large_shieldshotgun_attacks', 'shank_grappled_lrg_swat'], hp: 72, n2: 2, grande: true, luta: 'escudodoze', alc: 6, sob: 2, soma: 1, prio: 200, soAnda: true, escudo: true, parado: 'block_loop', andar: 'block_walk', def: {}, presas: () => ['escBate'] },
  cidada: { p: ['girl_bo_source'], a: ['female_citizen_1'], hp: 50, civil: true, nomes: NOMES_MOCA, def: {}, entra: entraCivil, passo: passoCivil }
});
TIPOS.mini.deixa = ['itemminigun', 'minigun'];

// ---------- elenco: cada personagem herda a família e troca peças, vida e retrato ----------
{
  const antigo = tipoDe; let L = null;
  tipoDe = n => {
    const E = ELENCO[n]; if (!E) return antigo(n); if (TIPOS[n]) return n; const b = TIPOS[E.b];
    TIPOS[n] = { ...b, p: [...COMUM_P, ...(b.moca || b.civil ? ['girl_bo_source'] : []), ...E.p], a: [...b.a, ...E.a], hp: E.hp, n2: E.n, ret: E.ret, nomes: E.nomes, ...(/_snp_/.test(n) ? { fixo: true, def: {}, snp: true } : {}), async prepara() { await b.prepara?.(); apelidos(TAB[n].n); } };
    return n;
  };
}
function apelidos(n) {   // as moças chamam alguns movimentos por outros nomes
  for (const [a, b] of [['getup_frnt', 'getup_front'], ['getup_slow_frnt', 'getup_front_slow'], ['med_grappled_parry_reversed', 'bo_grappled_parry_reversed'], ['med_grappled_parry_reversed', 'uzi_grappled_parry_reversed'], ['fall_down', 'fall_down2'], ['taunt_close', 'idle_pre']]) if (!n[a] && n[b]) n[a] = n[b];
}

// ---------- golpes ----------
const chuva = (L, y) => L.map(([f, g]) => [f, e => tiroFraco(e, g, y)]);
function tiroFraco(e, g, dy = 190) { const x = pontaDaArma(e, 140, dy), y = e.y + dy, a = g * Math.PI / 180; clarao(x, y, e.dir, g); Som.toca('uzi_tiro', .4); balas.push({ x, y, vx: e.dir * 1920 * Math.cos(a), vy: 1920 * Math.sin(a), d: 3, t: 0 }); }   // BULLET_WEAK_DAMAGE = 3
const POSE_ED = [['open_shoot', 15, [300, 130], 0], ['open_shoot_up', 18, [190, 330], 45], ['open_shoot_dwn', 19, [240, -10], -30]], poseEd = e => { const a = anguloS(e); return a > 20 ? 1 : a < -12 ? 2 : 0; };
function tiroEscudo(e) {   // Shot: 640 de alcance, 35 graus de abertura, joga longe
  const P = POSE_ED[e.pm], x = e.x + e.dir * P[2][0], y = e.y + P[2][1] + 30; fx.push({ fogo: true, doze: true, x, y, dir: e.dir, ang: P[3] * Math.PI / 180, t: 0, dura: .4 }); Som.toca('explode3', .35); Som.toca('tiro', .7); tremor = Math.max(tremor, .15);
  const f = (S.x - e.x) * e.dir; if (!vivoS() || f < 0 || f > 640 + S.r || !visada(e)) return; const a = Math.atan2(S.y + PES - e.y - 190, Math.max(f, 30)) * 180 / Math.PI; if (Math.abs(a - P[3]) < 22 || f < 170) fereShank(dano2(e, 12), e.dir, 'popback', 150, 14, e);
}
function fogoSai(e, f, larg) {   // jato do lança-chamas: labaredas e a área que queima
  if (T > (e.proxF || 0)) { e.proxF = T + .035; const x = e.x + e.dir * 190, y = e.y + PES + 10; for (let i = 0; i < 2; i++) { const a = ale(-.16, .16); fx.push({ chama: true, x, y: y + ale(-8, 8), vx: e.dir * ale(800, 1150) * Math.cos(a) * larg / 460, vy: 900 * Math.sin(a) + 40, t: 0, dura: ale(.3, .46), z: ale(.8, 1.25) }); } }
  if (vivoS() && tocaArea(e, { x: 40 + larg / 2, y: 0, w: larg, h: 130 }) && T > (S.queimaT || 0) && fereShank(0, e.dir, 'chama', undefined, undefined, e)) { S.queimaT = T + 1.1; S.queima = 1; }
}
Object.assign(ESTADO, {
  // bastão longo (girl/states/attacks_bo.lua)
  bo1: { a: 'bo_atk_1', f: 25, som: [punho(4)], r: [R(6, 200, 100, 300, 200, 3, 6, 'knockup')], cada: (e, f) => e.bateu && f >= 14 ? 'bo2' : null },
  bo2: { a: 'bo_atk_2', f: 26, som: [punho(4)], r: [R(6, 200, 50, 300, 100, 3, 6, 'knockup')], cada: (e, f) => e.bateu && f >= 12 ? 'bo3' : null },
  bo3: { a: 'bo_atk_3', f: 32, som: [punho(5)], v: [[4, 3], [7, 0]], r: [R(7, 150, 75, 200, 150, 3, 6, 'knockback')] },
  boBotePre: { a: 'bo_lunge_pre', f: 17, brilha: true, v: [[2, 6], [13, 3]], r: [R(5, 0, 50, 100, 100, 12, 0, 'stagger')], seg: 'boBote' }, boBote: { a: 'bo_lunge', f: 8, som: [punho(0)], v: [[0, 7]], r: [R(2, 50, 100, 200, 100, 6, 6, 'popback', 150, 12)], seg: 'boBoteFim' }, boBoteFim: { a: 'bo_lunge_pst', f: 20, v: [[0, 4], [4, 0]] },
  boSaltoPre: { a: 'bo_flip_pre', f: 60, som: [[2, 'salto', .4]], ev: [[2, e => { const d = distS(e), [g, v] = d < 256 ? [85, 14] : d < 512 ? [80, 14] : [75, 15]; e.vs = v * Math.cos(g * Math.PI / 180); e.vy = v * MPS * Math.sin(g * Math.PI / 180); e.chao = false; e.y += 1; }]], ini: e => e.vs = 0, v: e => [[0, 0], [2, e.vs]], cada: (e, f) => f < 6 ? null : e.chao ? 'boGiraFim' : e.vy < 0 && tocaArea(e, { x: 160, y: -120, w: 360, h: 320 }) ? 'boGira' : null, seg: 'boGira' },
  boGira: { a: 'bo_flip', f: 10, v: e => [[0, e.vs]], som: [punho(4)], seg: 'boGiraFim' }, boGiraFim: { a: 'bo_flip_pst', f: 19, r: [R(1, 175, 60, 350, 150, 8, 6, 'knockback')] },
  // uzi (girl/states/attacks_uzi.lua)
  uziPre: { a: 'shoot_pre', f: 13, ramo: 0, som: [[0, 'uzi_arma', .4]], seg: 'uziTiro' }, uziTiro: { a: 'spread_shoot', f: 30, r: [R(0, 40, 100, 120, 100, 4, 0, 'stagger')], ev: chuva([[0, 5], [3, 8], [6, 11], [9, 8], [12, 5], [15, 0], [18, -5], [21, -8], [24, -5], [27, 0]]), seg: 'uziPst' }, uziPst: { a: 'shoot_out', f: 13, ramo: 0 },
  uziChuta: { a: 'kick_shoot', f: 31, som: [punho(4)], r: [R(5, 100, 80, 200, 200, 3, 8, 'stagger')], ev: chuva([[16, 0], [19, -2], [22, 3], [25, -2], [28, 0]]), seg: 'uziPst' }, uziEmpurra: { a: 'kick_shove', f: 32, som: [punho(9)], r: [R(11, 160, 80, 200, 100, 3, 8, 'popback', 160, 10)] },
  // lança-chamas (large/states/attacks_flamethrower.lua)
  chamaPre: { a: 'flame_spray_pre', f: 6, abs: true, brilha: true, som: [[0, 'chamas_liga', .6]], seg: 'chamaAbre' }, chamaAbre: { a: 'flame_spray', f: 7, abs: true, cada: (e, f) => f >= 3 ? fogoSai(e, f, 200 + 45 * (f - 3)) : null, seg: 'chamaSolta' },
  chamaSolta: { a: 'flame_spray_loop', f: 26, abs: true, cada: (e, f) => fogoSai(e, f, 440), seg: 'chamaFim' }, chamaFim: { a: 'flame_spray_pst', f: 24, ini: e => e.espera = ale(3, 5) },
  // lança-granadas (large/states/attacks_grenadelauncher.lua)
  lancaPre: { a: ['shoot_pre'], f: 24, abs: true, brilha: true, som: [[0, 'lanca_arma', .5]], seg: 'lancaTiro' }, lancaTiro: { a: 'shoot_loop', f: 12, abs: true, ini: e => e.espera = ale(4, 6), ev: [[0, e => { const a = (45 + ale(-10, 10)) * Math.PI / 180, v = lim(Math.sqrt(Math.max(distS(e) - 100, 200) * GRANADA.grav), 9 * MPS, 14 * MPS); Som.toca('lanca_tiro', .6); criaObjeto({ proptype: 'grenade_projectile', offset: [pontaDaArma(e, 100, 270), e.y + 270], facing: e.dir > 0 ? 0 : 1 }, { vx: e.dir * v * Math.cos(a), vy: v * Math.sin(a), an: 'air', t: 0 }); }]], seg: e => (e.duplo = DIF == 2 && !e.duplo) ? 'lancaTiro' : 'lancaPst' }, lancaPst: { a: 'shoot_pst', f: 14 },
  // escudo e espingarda (large/large_shieldshotgun)
  edBate: { a: 'shield_bash', f: 22, som: [punho(0)], r: [R(1, 200, 100, 300, 300, 3, 6, 'knockback', 120, 16)] },
  edMira: { a: e => POSE_ED[e.pm = poseEd(e)][0] + '_pre', f: 1e9, som: [[0, 'doze_arma', .5]], ini: e => { e.mira = ale(.8, 1.2); }, cada: e => (S.x - e.x) * e.dir < 0 || !vivoS() ? 'edGuarda' : e.mira < 0 ? 'edTiro' : null },
  edTiro: { a: e => POSE_ED[e.pm][0], f: 10, ev: [[1, tiroEscudo]], seg: 'edGuarda' }, edGuarda: { a: e => POSE_ED[e.pm][0] + '_pst', f: e => POSE_ED[e.pm][1] },
  // chegadas
  entraCorre: { a: ['run_loop', 'walkloop'], f: 32, est: 'livre', v: e => [[0, e.k.soAnda ? 3 : 6]], cada: (e, f) => f > 8 && (beira(e, e.dir) || distS(e) < 260 && f > 14) ? 'freia' : null, seg: 'freia' },
  rapel: { a: ['rappel_top', 'fall'], f: 14, inv: true, seg: 'rapelDesce' }, rapelDesce: { a: ['rappel_top', 'fall'], f: 60, inv: true, cada: e => e.chao ? 'rapelChao' : null }, rapelChao: { a: ['rappel_top_land', 'land'], f: 16, inv: true },
  assusta: { a: ['nail_surprised', 'taunt_far', 'taunt_close', 'idle'], f: 22, est: 'livre', seg: e => (S.x - e.x) * e.dir < 0 ? 'vira' : null }
});
Object.assign(DECIDE, {
  bo: (e, cob, perto, pode) => !pode || e.recuo > 0 ? null : !cob && perto(4) ? (avisaAtaque(), 'bo1') : perto(8) && S.chao ? (avisaAtaque(), um(['boBotePre', 'boSaltoPre'])) : null,
  uzi: (e, cob, perto, pode) => pode && perto(4) ? (avisaAtaque(), um(['uziChuta', 'uziEmpurra'])) : podeAtirar() && naTela(e) && !(e.recuo > 0) && noAlcance(e, 14) && visada(e) ? (avisaTiro(), 'uziPre') : null,
  chamas: (e, cob, perto) => e.espera < 0 && perto(7) ? (avisaAtaque(), 'chamaPre') : perto(2) && podeEmpurrar() ? 'empurrao' : null,
  lanca: (e, cob, perto) => perto(2) && podeEmpurrar() ? 'empurrao' : e.espera < 0 && podeAtirar() && naTela(e) && distS(e) < 1024 && distS(e) > 3 * BLOCO && visada(e) ? (avisaTiro(), 'lancaPre') : null,
  escudodoze: (e, cob, perto, pode) => pode && perto(4) ? (avisaAtaque(), 'edBate') : podeAtirar() && naTela(e) && perto(10) && visada(e) ? (avisaTiro(), 'edMira') : null
});
ESTADO.bloqueou.seg = e => e.k.luta == 'machete' && distS(e) < 4 * BLOCO && Math.random() < .05 || e.k.luta == 'bo' && distS(e) < 4 * BLOCO && Math.random() < .1 ? 'bloqueioBate' : e.k.luta == 'escudodoze' && distS(e) < 4 * BLOCO && Math.random() < .33 ? 'edBate' : 'bloqueando';

// ---------- o que cai das mãos de quem carrega arma pesada ----------
function largaArma(e) {
  const d = e.k.deixa; if (!d || e.largou) return; e.largou = true;
  if (d[1]) { const h = new Set([hash(d[1]), hash('weaponR')]), f = m => new Map([...m].filter(([k]) => !h.has(k))); e.tab = { ...e.tab, s: f(e.tab.s), a: f(e.tab.a) }; }
  const x = livreX(e.x, e.x + e.dir * 90, e.y, 24), y = chaoAbaixo(x, e.y + 80); if (y < e.y - 700) return;
  if (d[0] == 'grenadepickup') caixas.push({ x, y }); else criaObjeto({ proptype: d[0], offset: [x, y], facing: 0 });
}

// ---------- moradoras: dançam, assustam-se com a briga e fogem ----------
const CIVIL = { windowdance: 'window_dance', lapdance: 'lap_dance_loop', dance1: 'dance1_loop', dance2: 'dance2_loop', poledance: 'pole_dance', idle_smoking: 'idle_smoking', sitting: 'sitting_idle' };
function entraCivil(e, n) { e.est = 'morto'; e.civil = true; e.faz = CIVIL[n] || 'idle'; e.an = e.faz; e.t = ale(0, 3); e.susto = 0; e.semSombra = false; if (n == 'run_away') { e.foge = true; e.an = 'run_loop'; } }
function passoCivil(e, dt) {
  e.t += dt; const a = e.tab.n[e.an], acabou = e.t >= a.dur, briga = Math.abs(S.y - e.y) < 260 && distS(e) < 520 && ['ataque', 'atira', 'agarra', 'dor'].includes(S.est), pose = n => { e.an = n; e.t = 0; };
  e.vx = e.foge ? e.dir * 6.5 * MPS : 0; e.vy = Math.max(e.vy - GRAV * dt, -1700); if (e.casa || e.foge) move(e, dt);
  if (e.foge) { if (acabou) e.t = 0; if (e.parede || beira(e, e.dir) || Math.abs(e.x - e.casa[0]) > 1900) e.fora = e.anun = true; return; }
  if (briga) e.susto = 3; else e.susto -= dt;
  if (e.susto > 0 && !/^(scared|shocked)/.test(e.an)) return pose('scared_pre'); if (!acabou) return;
  if (e.an == 'scared_pre' || e.an == 'scared_loop') pose(e.susto > 0 ? 'scared_loop' : 'scared_pst'); else if (e.an == 'scared_pst') pose(e.faz); else e.t = 0;
}
