'use strict';
// O que as fases 2a a 4c pedem a mais do roteiro: cenas, sons por evento, passeios sem controle, dicas e ações novas.
Object.assign(PARTITURA, PARTITURA2);
Object.assign(FILMES, {
  '2a-04': { esc: 1, antes: 'bossIntroEnd', depois: 'cassandra_music' }, '2a-05': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  '2b-02-0': { esc: 1, depois: 'melloIntroEnd' }, '2b-02-1': { esc: 0, antes: 'melloWalkEnd' }, '2b-03': { esc: 0, antes: 'bossIntroEnd', musica: 'GenericBoss' }, '2b-03_boss': { esc: 0, antes: 'bossIntroEnd', musica: 'GenericBoss', n: '2b_03' }, '2b-04': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  '2c-04': { esc: 1, depois: 'bossIntroEnd' }, '2c-05': { esc: 1, depois: 'bossOutroEnd', fecha: true },
  '3c-02': { esc: 0, n: '3c_03', depois: 'churchIntroEnd', quadro: ['3c_02', 15.5] }, '3c-07': { esc: 0, antes: 'bossIntroEnd', depois: 'playMusicCuePriest' }, '3c-08': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  '4a-02': { esc: .5, depois: 'bossOutroEnd', fecha: true },
  '4c-04': { esc: .5, antes: 'bossIntroEnd', musica: 'Cesar_part1' }, '4c-05': { esc: .5, depois: 'boss66', musica: 'Cesar_part2' }, '4c-06': { esc: 0, antes: 'boss33', musica: 'Cesar_part3' }, '4c-07': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  toro_intro: { esc: 0, n: 'toro_intro_Movie', musica: 'GenericBoss', depois: 'toroIntroEnd', dois: ['toro_intro_scene1', 'toro_intro_scene1A'] }
});
Object.assign(FILMES, {   // coop
  '5a-03': { esc: 0, depois: 'strippersend', fecha: true }, '5a-04': { esc: 0, depois: 'bossIntroEnd', musica: 'Biker_part1' }, '5a-05': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  '5b-04': { esc: 0, depois: 'bossIntroEnd', musica: 'GenericBoss' }, '5b-02': { esc: 0 }, '5b-05': { esc: 0, antes: 'bossOutro', depois: 'bossOutroEnd', fecha: true },
  '5c-02': { esc: 0, depois: 'bossIntroEnd', musica: 'GenericBoss' }, '5c-03': { esc: 0, antes: 'reverbReset', depois: 'bossOutroEnd', fecha: true }, '5d-08': { esc: 0, depois: 'bossIntroEnd', musica: 'GenericBoss' }, '5d-09': { esc: 0, depois: 'bossOutroEnd', fecha: true }
});
const PEQUENOS = { '5d-02': '5d_02', '1b-02': '1b_02', '2a-02': '2a_02', '2c-02': '2c_02', '2c-03-0': '2c_03_0', '2c-03-1': '2c_03_1', '2c-03-2': '2c_03_2', '3c-06': '3c_06' };   // cenas pequenas no canto, com o jogo andando
DICAS.push([/block and press left or right/i, 'Segure Rolar (I) e aperte para o lado para esquivar'], [/Angelo into the fire/, 'Derrube Angelo no fogo'], [/opening and then counter/, 'Espere uma brecha e contra-ataque'], [/Grapple an enemy at the same time/, 'Agarrem o mesmo inimigo para um golpe em dupla'], [/throw enemies to your partner/, 'Agarre um inimigo e deixe o parceiro atacar junto'], [/Jump on top of your partner/, 'Pule em cima do parceiro e pule de novo para ir mais alto'], [/Unlock more weapons/, 'Ganhe mais armas jogando a campanha'], [/tag team move/, 'Fuja do ataque em dupla dos motoqueiros'], [/one of the Biker Boys/, 'Concentre-se em um motoqueiro de cada vez'], [/Shoot the Barrels/, 'Atire nos barris para atordoar o Açougueiro'], [/Counter the stun gun/, 'Rebata a arma de choque e agarre o chefe da SWAT quando ele ficar tonto'], [/Attack the Bodyguard/, 'Ataque o Guarda-costas para soltar o parceiro']);
const ARMA_HASH = { 974599268: 'uzi', 6800274: 'corrente', 1525975965: 'espada' };

// ---------- sons ligados aos eventos do jogo (somdados.js) ----------
function ligaSom() {   // chamado por jogo.js, onde Som nasce
  Object.assign(Som, {
  lacos: {},
  garante(n) { return this.b[n] ||= Array.from({ length: 3 }, () => { const a = new Audio('sons/' + n + '.ogg'); a.preload = 'auto'; return a; }); },
  laco(n, v = .3) { if (this.lacos[n]) return; const a = this.lacos[n] = new Audio('sons/' + n + '.ogg'); a.loop = /amb|ambience|anger|praying|flame|breathe|moan|minigun/i.test(n); a.volume = v * this.vol; a.v0 = v; a.play().catch(() => {}); a.onended = () => { if (this.lacos[n] == a) delete this.lacos[n]; }; },
  calaLaco(n) { this.lacos[n]?.pause(); delete this.lacos[n]; }, calaLacos() { for (const n in this.lacos) this.calaLaco(n); }
});
  { const c = Som.cala, v = Som.volta; Som.cala = function () { c.call(this); for (const a of Object.values(this.lacos)) a.pause(); }; Som.volta = function () { v.call(this); for (const a of Object.values(this.lacos)) a.play().catch(() => {}); }; }
}
const tocaK = (n, v = .5) => { Som.garante(n); Som.toca(n, v); };
const LONGOS = /ambience|_amb_|anger|praying/;
function eventoSom(n, quem) {   // devolve true quando o evento tem algum efeito conhecido
  const L = SOMEV[n.toLowerCase()]; if (!L) return false;
  for (const [t, a, b, c] of L) {
    if (t == 'som') { if (!quem || Math.abs((quem.x ?? S.x) - S.x) < 1400) tocaK(um(a), .55); }
    else if (t == 'laco') Som.laco(um(a), LONGOS.test(a[0]) ? .25 : .6); else if (t == 'cala') a.forEach(k => Som.calaLaco(k));
    else if (t == 'PlayInstantMusicCue' || t == 'StartMusicCue') Rot.toca(a);
    else if (t == 'SetSimSpeed') { Rot.sim = a; Rot.simT = 2.5; }
    else if (/^ShakeCamera/.test(t)) tremor = Math.max(tremor, Math.min(.5, a * b / 10));
    else if (t == 'FlashCharacter' && quem) quem.pisca = /loop/.test(a) ? 'laco' : /noflash/.test(a) ? '' : 'uma';
    else if (t == 'SpawnEffect' && quem && /blood/.test(a)) sangue(quem.x + (quem.dir || 1) * 20, quem.y + 130, um([-1, 1]), /lrg|gush|grd/.test(a));
    else if (t == 'SpawnEffect' && quem && /HitGround|groundpound|StepDust|^land$/.test(a)) { po(quem.x, quem.y); if (/groundpound/.test(a)) po(quem.x + (quem.dir || 1) * 200, quem.y); }
    else if (t == 'SpawnEffect' && /hit_splash/.test(a) && quem) fx.push({ fogo2: true, x: quem.x + (quem.dir || 1) * 60, y: quem.y + 150, t: 0, dura: .25 });
  }
  return true;
}
{
  const antigo = Rot.evento; Rot.evento = function (n, quem) {
    if (n == 'UnlockChainFists') ganhaArma('corrente'); else if (n == 'letterboxintight') this.faixas = true;
    else if (/^city_wind|^train_ontracks|^meatpacking_ambience/.test(n) || !eventoSom(n, quem)); antigo.call(this, n);
  };
}

// ---------- ações novas ----------
const nomeCena = c => c.replace(/\.lua$/, '').replace('_animatic', '').replace(/^(2b-02)_/, '$1-');
function enviaEvento(e, n) {
  const k = n.toLowerCase();
  if (e != S && JOGS.includes(e)) { const s = S; vezDe(e); enviaEvento(e, n); return vezDe(s); }
  if (e == S) {
    if (k == 'fullcontrol') S.semControle = false; else if (k == 'warprun') { S.anda = 'corre'; S.dir = 1; } else if (k == 'warp_walk_start') { S.anda = 'passo'; S.dir = 1; S.est = 'livre'; toca('walk'); }
    else if (k == 'warprunstop' || k == 'warp_walk_stop') { if (S.anda) { S.anda = null; S.vx = 0; toca(k == 'warprunstop' ? 'run_stop' : 'walk_stop'); } }
    else if (k == 'idle_right' || k == 'idle_left') { S.dir = k == 'idle_right' ? 1 : -1; S.est = 'livre'; S.d = S.g = null; toca('idle'); }
    else if (k == 'stumble') { soltaRefem(); S.g = null; doi('stagger'); } else if (k == 'falldeath') { if (!(S.inv > 0)) cai(); }
    return;
  }
  if (e.def && e.tipo && !e.k) return e.def.evento ? e.def.evento(e, n) : /triggerexplode|blowme/.test(k) ? e.def.bate?.(e, 1) : e.tab?.n[n] && muda(e, n);
  if (e.k?.evento) return e.k.evento(e, n);
  if (n == 'OnDeathGlass') fere(e, { dano: 999, forte: true, tag: 'fallback', granada: true, dir: S.dir }); else if (/ondeath/.test(k)) fere(e, { dano: 999, granada: true, dir: S.dir });
  else if (k == 'alert') acorda(e); else if (k == 'spooked') { acorda(e); vai(e, 'assusta'); } else if (k == 'stagger') vai(e, 'tropeca');
}
function acaoNova(a, ctx) {
  switch (a.Type) {
    case 'retire': for (const e of ctx || []) if (!JOGS.includes(e)) { e.fora = true; if (e.k) e.anun = true; } break;
    case 'gauntletaction': a.action ? Chuva.para() : Chuva.comeca(a); break;
    case 'setfloat': if (a.var == 'invincibletime') for (const p of JOGS) p.inv = Math.max(p.inv, a.val); break;
    case 'addwaypoint': for (const e of ctx || []) if (e != S) { acorda(e); e.rumo = a.dest; e.rumoT = 12; } break;
    case 'teleport': for (const e of ctx || []) if (e != S) Object.assign(e, { x: a.target[0], y: Math.max(chaoAbaixo(a.target[0], a.target[1] + 80), a.target[1] - 200), vx: 0, vy: 0 }); break;
  }
}
function passeia(dt) {   // nis_sprint e nis_walk: o jogo leva o Shank
  const corre = S.anda == 'corre'; S.t += dt; S.est = 'livre'; S.dir = 1; S.vx = corre ? 768 : 2.2 * MPS; const a = animS(), acabou = S.t >= a.dur;
  if (S.chao) { if (corre) { if (S.an != 'sprint') toca('sprint'); } else if (!/^walk/.test(S.an) || S.an == 'walk_stop') toca('walk'); else if (acabou) toca('walk_loop'); } else if (S.an != 'fall') toca('fall');
  if (corre && S.an == 'sprint' && acabou) S.t = 0; S.vy = Math.max(S.vy - GRAV * dt, -1700); move(S, dt);
  if (corre && S.parede && S.chao) { S.vy = 900; S.chao = false; }
}

// ---------- duas janelas lado a lado antes do Toro ----------
let duplo = null;
function abreDuplo(L) { fechaQuadro(); duplo = { t: 0, v: L.map(n => QUADROS[n] ||= criaQuadro(n)) }; duplo.v.forEach(v => { v.currentTime = 0; }); duplo.v[0].play().catch(() => {}); }
function criaQuadro(n) { const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.src = 'cenas/' + n + '.mp4'; return v; }
function passoDuplo(dt) { if (!duplo) return; const t0 = duplo.t; duplo.t += dt; if (t0 < 1.5 && duplo.t >= 1.5) duplo.v[1].play().catch(() => {}); if (duplo.t > 4.4) { duplo.v.forEach(v => v.pause()); duplo = null; return true; } }
function pintaDuplo() {
  if (!duplo) return; const f = k => 1 - (1 - lim(k, 0, 1)) ** 2, w = .3 * 1280, h = w * 9 / 16, y = .1 * 720 + 30;
  duplo.v.forEach((v, i) => { const x = i ? 1.3 + (.6 - 1.3) * f((duplo.t - 1.5) / .5) : -.3 + .45 * f(duplo.t / .5); if (v.readyState > 1) cx.drawImage(v, x * 1280, y, w, h); });
}
function calaRoteiro() { S.anda = null; S.queima = 0; S.carregando = null; Chuva.para(); duplo = null; Som.calaLacos(); Rot.sim = 1; Rot.simT = 0; }
