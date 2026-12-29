'use strict';
// Objetos e efeitos das fases 1b e 1c (data/stategraphs/props e data/attributes/props). Tempos em quadros de 1/30 s.
// tiro/golpe: o que pode atingir; meio: altura do centro; w, h: tamanho para acertos; y0: quanto a origem do desenho fica acima da posição
const MESA = n => ({ p: ['table_chairs'], a: ['table_chairs'], esc: 1, dy: 121, ini: n + '_idle', golpe: true, tiro: true, w: 230, h: 130, som: 'caixa_quebra', bate: (o, D) => muda(o, n + (D < 0 ? '_left' : '_right'), 48, true) }), PADRAO = .6;   // PADRAO: escala das garrafas e granadas; dy: altura da origem do desenho (medidas no vídeo)
const OBJ = {
  table_2chairsb: MESA('2chairb'), table_3chairs: MESA('3chair'), table_4chairs: MESA('4chair'),
  vase: { p: ['vase'], a: ['vase'], esc: 1, dy: 15, golpe: true, tiro: true, w: 80, h: 90, som: 'vidro', bate: (o, D) => muda(o, D < 0 ? 'smashleft' : 'smashright', 38, true) },
  window: { p: ['window'], a: ['window'], esc: 1, passo: janela },
  door_bar: { p: ['door_bar'], a: ['door_bar'], esc: .67, passo: o => { if (o.est == 'idle') { o.t = 0; if ([S, ...ini].some(q => Math.abs(q.x - o.x + 100 * o.dir) < 75 + q.r && Math.abs(q.y - o.y) < 200)) { muda(o, 'open'); o.fica = true; } } } },
  bird: { p: ['bird', 'blood_hit_source'], a: ['bird'], esc: 1, ini: 'bird_fly', golpe: true, tiro: true, w: 70, h: 60, y0: 0, meio: 0, bate: o => { muda(o, 'bird_explode', 70, true); sangue(o.x, o.y, S.dir, true); }, passo: (o, dt) => {
    if (o.est != 'bird_fly') return; if (o.espera) { if (!perto(o, 900, 900)) return; o.espera = false; o.vida = 20; o.passoT = 0; } if ((o.passoT -= dt) <= 0) { o.passoT = .5; const g = um([10, 0, -10]) * Math.PI / 180; o.vx = o.dir * 3 * MPS * Math.cos(g); o.vy = 3 * MPS * Math.sin(g); }
    o.x += o.vx * dt; o.y += o.vy * dt; if ((o.vida -= dt) < 0) o.fora = true; } },
  civilian_crowd_fg: { p: ['civilian_crowd_fg'], a: ['civilian_crowd_fg'], esc: 1, dy: 43, frente: true },
  meatgrinder: { p: ['meatgrinder'], a: ['meatgrinder'], esc: 1, anda: 'idle', atras: true },
  barrier: { p: ['barrier_break'], a: ['barrier'], esc: 1, golpe: true, tiro: true, w: 100, h: 160, bate: o => muda(o, 'burst', 27, true), passo: o => { if (o.est == 'idle' && perto(o, 100, 90)) o.def.bate(o); }, som: 'caixa_quebra' },
  rat: { p: ['rat', 'blood_hit_source'], a: ['rat'], esc: 1, golpe: true, tiro: true, w: 50, h: 50, bate: o => { sangue(o.x, o.y + 20, S.dir, true); Som.toca('corte1', .4); o.fora = true; }, passo: (o, dt) => { if (o.est == 'idle' && perto(o, 420, 200)) { o.dir = Math.sign(o.x - S.x) || 1; muda(o, 'run_loop', 1e9); } if (o.est == 'run_loop') { o.vx = o.dir * 10 * MPS; o.vy = Math.max((o.vy || 0) - GRAV * dt, -1700); o.r = 16; o.alt = 30; move(o, dt); if (o.parede) o.dir *= -1; if (o.t > 4) o.fora = true; } } },
  light: { luz: true },
  crate: { p: ['crate'], a: ['crate'], esc: 1, golpe: true, tiro: true, w: 110, h: 110, som: 'caixa_quebra', bate: (o, D) => muda(o, D < 0 ? 'crate_left' : 'crate_right', 36, true) },
  diablo_crate: { p: ['diablo_crate'], a: ['diablo_crate'], esc: 1, golpe: true, tiro: true, w: 110, h: 110, som: 'caixa_quebra', bate: (o, D) => {
    muda(o, D < 0 ? 'crate_left' : 'crate_right', 36, true); const v = S.hp / HP; if (!vidas.some(v => Math.abs(v.x - o.x) < 2500 && Math.abs(v.y - o.y) < 2500) && Math.random() < (v < .33 ? 1 : v < .67 ? .75 : v < 1 ? .25 : 0)) vidas.push({ x: livreX(o.x, o.x + D * 60, o.y, 20), y: chaoAbaixo(o.x, o.y + 60) }); } },
  propane_tank: { p: ['propane_tank'], a: ['propane_tank'], esc: .7, golpe: true, tiro: true, w: 80, h: 110, bate: o => { o.fora = true; explosao(o.x, o.y + 50, { dano: 50 }); } },
  explosive_barrel: { p: ['explosive_barrel'], a: ['explosive_barrel'], esc: .6, golpe: true, tiro: true, w: 80, h: 120, bate: o => { o.fora = true; explosao(o.x, o.y + 50, { dano: 50 }); } },
  train_meat: { p: ['meatgrinderfx_source', 'blood_hit_source', 'train_meat'], a: ['train_meat'], esc: 1, golpe: true, tiro: true, w: 150, h: 300, y0: 0, meio: -60, bate: o => { muda(o, 'explode', 21, true); sangue(o.x, o.y, 1, true); sangue(o.x, o.y - 60, -1, true); }, som: 'corte2' },
  meatslab: { p: ['meatslab'], a: ['meatslab'], esc: .75, tiro: true, golpe: true, w: 130, h: 260, meio: -100, bate: o => { if (o.est == 'idle') muda(o, 'shot', 20); else if (o.est == 'idle_dwn') muda(o, 'shot_dwn', 20); Som.toca('corte1', .5); }, passo: o => {
    if (o.dura && o.t * 30 >= o.dura) { if (['shot', 'shot_dwn'].includes(o.est)) muda(o, 'idle_dwn'); else if (o.est == 'invisible') { muda(o, 'drop', 40); Som.toca('carne_cai', .5); } else if (o.est == 'drop') muda(o, 'idle'); } } },
  window2: { p: ['mp_window_source'], a: ['window2'], esc: 1, atras: true, passo: janela }, window3: { p: ['mp_window_source'], a: ['window3'], esc: 1, passo: janela },
  itemmachete: { p: ['weapon_source', 'item_machete'], a: ['item_machete'], esc: .7, passo: o => pegaArma(o, 'machete') }, itemshotgun: { p: ['weapon_source', 'weapon_shotgunl_source'], a: ['item_shotgun'], esc: 1, passo: o => pegaArma(o, 'doze') },
  guidedmissile: { p: ['rocket'], a: ['rocket'], esc: 1, tiro: true, golpe: true, livre: true, w: 60, h: 60, meio: 0, bate: o => { o.fora = true; explosao(o.x, o.y, MISSIL); }, passo: passoMissil },
  grenade_jeep: { p: ['item_grenade_enemy_jeep'], a: ['item_grenade_enemy_jeep'], esc: .8, tiro: true, livre: true, w: 50, h: 50, meio: 0, bate: o => { if (o.t > .6) { o.fora = true; explosao(o.x, o.y, GRJIPE); } }, passo: passoGranadaInimiga }, grenade_enemy: { p: ['item_grenade_enemy'], a: ['item_grenade_enemy'], esc: .75, livre: true, w: 40, h: 40, meio: 0, passo: passoGranadaInimiga }
};
const MISSIL = { get dano() { return porDif(20, 60); }, tag: 'fallback_invincible', ang: 105, vel: 16, foguete: true }, GRJIPE = { get dano() { return porDif(20, 80); }, tag: 'fallback_invincible', ang: 160, vel: 14 }, GRINI = { dano: 15, tag: 'fallback_invincible', ang: 160, vel: 14 };
const EFE = { train_wheels: { p: ['train_wheels'], a: ['train_wheels'], n: 'train_wheels' }, fire: { p: ['fire_new'], a: ['fire_new'], n: 'fire1' }, med_civilian_crowd_bg: { p: ['med_civilian_crowd_bg'], a: ['med_civilian_crowd_bg'], n: 'idle', dx: -170, dy: 234, publico: true }, spotlights: { p: ['spotlights'], a: ['spotlights'], n: 'spotlight', luz: true } };
const TOBJ = {}, TEFE = {}; let objs = [], efs = [], neve = null, VIDA = null, BOTAO = null;
function objetosDe(N) {   // só o que a fase usa
  const q = JSON.stringify([N.acoes, N.pontos, N.objetos]);
  return { o: Object.entries(OBJ).filter(([k, d]) => d.p && (q.includes(`"proptype":"${k}"`) || /grenade_/.test(k) || DEPENDE[k]?.test(q))).map(d => d[0]), e: Object.keys(EFE).filter(k => q.includes(`"FX":"${k}"`)) };
}
async function carregaObjetos(N) {
  const u = objetosDe(N), L = [];
  for (const k of u.o) if (!TOBJ[k]) L.push(tabela(OBJ[k].p, OBJ[k].a).then(t => TOBJ[k] = t));
  for (const k of u.e) if (!TEFE[k]) L.push(tabela(EFE[k].p, EFE[k].a).then(t => TEFE[k] = t));
  VIDA ||= await tabela(['props_source'], ['health_pickup']); BOTAO ||= await tabela(['shank_button_1'], ['shank_button_1']); await Promise.all(L);
}
function criaObjeto(a, extra) {
  const t = a.proptype, d = OBJ[t], [x, y] = a.offset; if (t == 'grenadepickup') { caixas.push({ x, y: Math.max(chaoAbaixo(x, y + 60), y - 60) }); return; } if (t == 'health_pickup') { vidas.push({ x, y: Math.max(chaoAbaixo(x, y + 60), y - 60) }); return; }
  if (!d) return; if (d.luz) { Rot.luzes.push([x, y]); return; }
  const o = { tipo: t, def: d, tab: TOBJ[t], x, y, dir: a.facing == 1 ? -1 : 1, est: 'idle', an: 'idle', t: ale(0, 1), dura: 0, prof: a.depth, tags: a.Tags || [], ...extra }; if (d.ini) o.an = o.est = d.ini; if (a.PlaceOnGround && NIVEL.objetos) { const c = chaoAbaixo(x, y + 60); if (c > y - 900) o.y = c; } if (t == 'bird') o.espera = true; if (a.state && o.tab?.n[a.state]) o.an = o.est = a.state; if (a.state == 'attackDown') { const g = um([260, 265, 270, 275, 280]) * Math.PI / 180; const v = porDif(18, 21) * MPS; o.vx = v * Math.cos(g); o.vy = v * Math.sin(g); o.desce = true; }
  if (/^hit/.test(a.state || '')) d.bate(o, a.state == 'hitleft' ? -1 : 1); objs.push(o); return o;
}
function criaEfeito(a) {
  const [x, y] = a.Position; if (/pollen|snow/.test(a.FX)) { efs.push({ tipo: /snow/.test(a.FX) ? 'neve' : 'polen', x, y }); return; }
  if (a.FX == 'dust_train') { efs.push({ tipo: 'po', x, y }); return; } if (a.FX == 'meatpacking_bg') { efs.push({ tipo: 'neblina', x, y }); return; }
  const d = EFE[a.FX]; if (d) efs.push({ tipo: a.FX, tab: TEFE[a.FX], n: d.n, x, y, t: ale(0, 1), prof: a.depth ?? -2, luz: d.luz, dx: d.dx || 0, dy: d.dy || 0, publico: d.publico, fogo: d.fogo, frente: d.frente, giro: a.rotation || 0 });
}
const perto = (o, dx, dy) => Math.abs(S.x - o.x) < dx + S.r && Math.abs(S.y + 80 - o.y) < dy + 40;
function muda(o, n, dura = 0, some) { o.est = o.an = n; o.t = 0; o.dura = dura; o.some = some; if (some && o.def.som) Som.toca(o.def.som, .6); }
function janela(o) { if (o.est == 'idle' && perto(o, 90, 400)) { muda(o, 'shatter'); if (o.tipo == 'window2') Som.toca('vidro', .8); tremor = .2; } }
function pegaArma(o, k) {
  if (!perto(o, 70, 120) || S.est == 'morto') return; o.fora = true; Som.toca('pega', .8); ganhaArma(k); Rot.avisa(EV.pega);
}
function explosao(x, y, g) {   // 350x350, fere os dois lados
  fx.push({ boom: true, x, y, t: 0, dura: 1.5 }); Som.toca(um(['explode1', 'explode2', 'explode3']), .7); tremor = Math.max(tremor, .4); const R = 175;
  for (const e of [...ini]) if (e.est != 'morto' && Math.abs(e.x - x) < R + e.r && y + R > e.y && y - R < e.y + e.alt) fere(e, { dano: g.dano, forte: true, tag: 'granada', granada: true, foguete: g.foguete, dir: Math.sign(e.x - x) || 1 });
  for (const o of objs) if (!o.fora && !o.some && o.def.bate && o.def.golpe && Math.abs(o.x - x) < R && Math.abs(o.y + (o.def.meio ?? 50) - y) < R && !(o.def.livre && g.foguete)) setTimeout0(() => { if (!o.fora && !o.some) o.def.bate(o, Math.sign(o.x - x) || 1); });
  porJog(() => { if (Math.abs(S.x - x) < R + S.r && y + R > S.y && y - R < S.y + S.alt) fereShank(g.dano, Math.sign(S.x - x) || -S.dir, g.tag || 'fallback', g.ang, g.vel); });
}
let depois = []; const setTimeout0 = f => depois.push(f);   // reações em cadeia saem no passo seguinte
const alvoObj = o => !o.fora && !o.some && !!o.def.bate;
function bateObjetos(g) {   // golpes corpo a corpo
  if (!g.alc) return; for (const o of objs) if (alvoObj(o) && o.def.golpe) { const f = (o.x - S.x) * S.dir, m = o.y + (o.def.meio ?? o.def.h / 2); if (f > -50 && f < g.alc + o.def.w / 2 && Math.abs(m - S.y - 80) < 110 + o.def.h / 2) o.def.bate(o, S.dir); }
}
function passoObjetos(dt) {
  const L = depois; depois = []; for (const f of L) f();
  for (const o of objs) { o.t += dt; if (o.def.passo) { vezDe(jogPerto(o)); o.def.passo(o, dt); } if (o.some && o.t * 30 >= o.dura) o.fora = true; } objs = objs.filter(o => !o.fora); vezDe(lider());
  for (const e of efs) if (e.t !== undefined) e.t += dt;
}
function passoMissil(o, dt) {
  if (!o.desce) { o.x += o.vx * dt; o.y += o.vy * dt; if (o.t > 5) { o.fora = true; if (o.dono?.hp > 0) Rot.evento('OnMissile' + (1 + Math.random() * 6 | 0) + 'Spawn'); } return; }
  o.x += o.vx * dt; o.y += o.vy * dt; fx.push({ fumo: true, x: o.x, y: o.y + 30, t: 0, dura: .5 });
  if (chaoAbaixo(o.x, o.y + 60) >= o.y - 20 || Math.abs(S.x - o.x) < 30 + S.r && o.y < S.y + S.alt && o.y > S.y || o.y < -200) { o.fora = true; explosao(o.x, o.y, MISSIL); }
}
function passoGranadaInimiga(o, dt) {
  const j = o.tipo == 'grenade_jeep'; o.r = 14; o.alt = 28; o.vy = Math.max(o.vy - GRANADA.grav * dt, -1700); const vx = o.vx, vy = o.vy, c0 = o.chao; move(o, dt);
  const toca = Math.abs(S.x - o.x) < 25 + S.r && o.y < S.y + S.alt && o.y + 28 > S.y; if (j) { if (o.chao || o.parede || toca && o.t > .1 || o.y < -300) { o.fora = true; explosao(o.x, o.y + 14, GRJIPE); } return; }
  if (o.parede) o.vx = -vx * .75; if (o.chao && vy < -MPS) { o.vy = -vy * .5; o.vx *= .75; if (o.vy > MPS) { o.chao = false; o.y += 1; } Som.toca(um(['quica1', 'quica2']), .3); } else if (o.chao) o.vx *= Math.max(0, 1 - 3 * dt);
  if (o.t > 2 || toca && o.t > .15) { o.fora = true; explosao(o.x, o.y + 14, GRINI); }
}

// ---------- desenho ----------
function pintaObjetos(atras) {   // atras: 1 atrás do cenário de jogo, 0 à altura das personagens, 2 à frente de tudo
  for (const o of objs) { if ((o.def.frente ? 2 : +!!o.def.atras) != +atras || o.espera || !o.tab || Math.abs(o.x - vis.x - VW / 2) > VW / 2 + 500 || Math.abs(o.y - vis.y - VH / 2) > VH / 2 + 700) continue; const a = o.tab.n[o.an]; if (!a) continue; let q = o.t * a.fps | 0; q = o.some || o.dura || o.fica ? Math.min(q, a.c.length - 1) : o.est == 'shatter' ? Math.min(q, a.c.length - 1) : q % a.c.length; if (o.def.frente) { vulto(o.tab, a, q, o.x, o.y + o.def.dy, o.dir, .75); continue; } const z = o.def.esc * K;
    let m = [z * o.dir, 0, tx(o.x) * K, 0, z, ty(o.y + (o.def.dy || 0)) * K]; if (o.tipo == 'guidedmissile' || o.tipo == 'rocket') { const r = Math.hypot(o.vx, o.vy) || 1, c = o.vx / r * z, s = -o.vy / r * z; m = [c, -s, tx(o.x) * K, s, c, ty(o.y) * K]; } desenhaAnim(cx, o.tab, a, q, m); }
  base();
}
let folhaV = null;
function vulto(tab, a, q, x, y, dir, escuro) {   // silhuetas do público: desenhadas à parte e escurecidas
  folhaV ||= Object.assign(document.createElement('canvas'), { width: 420, height: 360 }).getContext('2d'); const c = folhaV; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 420, 360);
  const frente = escuro > .6, ox = frente ? 200 : 20, oy = frente ? 220 : 20; desenhaAnim(c, tab, a, q, [1, 0, ox, 0, 1, oy]); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(12,6,3,${escuro})`; c.fillRect(0, 0, 420, 360);
  cx.setTransform(dir * K, 0, 0, K, tx(x) * K, ty(y) * K); cx.drawImage(c.canvas, -ox, -oy); base();
}
function pintaEfeitos(atras) {
  for (const e of efs) if (e.tab && !e.luz && (e.prof < -4) == atras && Math.abs(e.x - vis.x - VW / 2) < VW / 2 + 500) { const a = e.tab.n[e.n]; if (e.publico) { cx.save(); base(); cx.beginPath(); cx.rect(0, 0, VW, ty(664)); cx.clip(); vulto(e.tab, a, (e.t * a.fps | 0) % a.c.length, e.x + e.dx, e.y + e.dy, 1, .5); cx.restore(); continue; } if (e.frente) continue; const kf = e.fogo || 1; if (e.tipo == 'fire' || e.fogo) cx.globalCompositeOperation = 'lighter'; desenhaAnim(cx, e.tab, a, (e.t * a.fps | 0) % a.c.length, [K * kf, 0, tx(e.x + (e.dx || 0)) * K, 0, K * kf, ty(e.y + (e.dy || 0)) * K]); cx.globalCompositeOperation = 'source-over'; } base();   // o público fica atrás do palco
}
let feixe = null;
function pintaLuzes() {   // holofotes da jaula: feixe amarelo somado à imagem, apontado 55 graus para baixo
  for (const e of efs) if (e.luz && e.tab && Math.abs(e.x - vis.x - VW / 2) < VW + 900) {
    if (!feixe) { feixe = document.createElement('canvas').getContext('2d'); feixe.canvas.width = 360; feixe.canvas.height = 360; } feixe.setTransform(1, 0, 0, 1, 0, 0); feixe.globalCompositeOperation = 'source-over'; feixe.clearRect(0, 0, 360, 360);
    for (const n of ['spotlight', 'spotlight_core']) { const a = e.tab.n[n]; desenhaAnim(feixe, e.tab, a, (e.t * a.fps | 0) % a.c.length, [1, 0, 10, 0, 1, 150]); } feixe.setTransform(1, 0, 0, 1, 0, 0); feixe.globalCompositeOperation = 'source-atop'; feixe.fillStyle = 'rgba(252,239,130,.75)'; feixe.fillRect(0, 0, 360, 360);
    const g = e.giro ? e.giro * 1.0 + .7 : .95, z = 1.6 * K, c = Math.cos(g) * z, s = Math.sin(g) * z; cx.setTransform(c, s, -s, c, tx(e.x) * K, ty(e.y) * K); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = .6; cx.drawImage(feixe.canvas, -10, -150); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; }
  base();
}
function pintaItens() {   // garrafas e granadas, com o botão de apanhar por cima
  const L = [...vidas.map(v => [v, VIDA]), ...caixas.map(c => [c, ITEM])], z = PADRAO * K;
  for (const [v, t] of L) if (t && Math.abs(v.x - vis.x - VW / 2) < VW) {
    const a = t.n.idle; desenhaAnim(cx, t, a, (T * a.fps | 0) % a.c.length, [z, 0, tx(v.x) * K, 0, z, ty(v.y + 24) * K]);
    if (BOTAO) { const b = BOTAO.n.PressButton, k = .33 * K; desenhaAnim(cx, BOTAO, b, (T * b.fps | 0) % b.c.length, [k, 0, tx(v.x) * K, 0, k, ty(v.y + 118) * K]); }
  } base();
}
function apanha() {   // ataque junto a uma garrafa ou caixa de granadas (sonda de 300x64 à frente do Shank)
  const perto = o => Math.abs(o.x - S.x - S.dir * 100) < 166 && Math.abs(o.y - S.y) < 60, v = !(S.cura?.t > 0) && vidas.find(perto), c = !v && caixas.find(perto); if (!v && !c) return false;
  S.vx = 0; S.est = 'bebe'; S.fila = []; if (v) { vidas = vidas.filter(o => o != v); S.cura = { t: .5 }; S.quebra = false; toca('health_slam'); Som.toca('shank1', .4); } else { caixas = caixas.filter(o => o != c); S.granadas = Math.min(MAXG, S.granadas + 3); Som.toca('pega', .7); toca('crouch_start'); }
  return true;
}
function passoBebe() {
  const saude = S.an == 'health_slam', q = S.t * 30; S.vx = 0; if (saude && q >= 32 && !S.quebra) { S.quebra = true; Som.toca('vidro', .4); }
  if (q >= (saude ? 46 : 10) || q >= 5 && (eixo || ['pulo', 'rolar', 'agarrar', 'faca', 'serra', 'tiro', 'granada'].some(k => apertos[k] > 0))) { S.est = 'livre'; toca('idle'); }
}
// o que o script da 1a põe em cena (mesas, vasos, caixas, pássaros, público)
const poe = (proptype, x, y, m = {}) => ({ proptype, offset: [x, y], PlaceOnGround: true, depth: -1, facing: 0, ...m }), ave = (x, y) => poe('bird', x, y, { PlaceOnGround: false });
NIVEL1A.objetos = {
  props: [poe('table_2chairsb', 1280, 522), poe('table_4chairs', 2106, 526), poe('table_4chairs', 3771, 502), poe('table_3chairs', 4371, 506), poe('door_bar', 5006, 374), poe('diablo_crate', 10273, 283), poe('diablo_crate', 25311, 2214), poe('diablo_crate', 41362, 558), poe('diablo_crate', 41087, 555),
    ...[14107, 14342, 14616].map(x => poe('rat', x, 1103)), poe('rat', 17137, 981), poe('rat', 16840, 973), poe('window', 19858, 1830), poe('vase', 21254, 1874), poe('vase', 20602, 1864),
    ave(9888, 928), ave(9664, 1248), ave(9048, 1216), ave(9152, 992), ave(9536, 1024), ave(19300, 2312), ave(19316, 2612), ave(19360, 2472), ave(19372, 1920), ave(19512, 2612), ave(19604, 2520),
    ...[[46034, 482], [47052, 476, 1], [46364, 484], [45734, 520]].map(([x, y, f]) => poe('civilian_crowd_fg', x, y, { PlaceOnGround: false, facing: f || 0 }))],
  efeitos: [...[[45996, 636], [45860, 614], [46422, 630], [46252, 630]].map(p => ({ FX: 'med_civilian_crowd_bg', Position: p, depth: -2 })), { FX: 'spotlights', Position: [45779, 1195] }, { FX: 'spotlights', Position: [47278, 1225], rotation: Math.PI / 2 }, { FX: 'pollen', Position: [9208, 468] }, { FX: 'pollen', Position: [5680, 444] }],
};
// dicas da 1a, nos pontos em que o original as mostra
const DICAS1A = [[900, 'Ataque com as facas (J), a serra (K) e as pistolas (L)'], [2900, 'Faça combos alternando facas, serra e pistolas'], [3900, 'Agarre o inimigo (O) e ataque com qualquer arma'], [6710, 'Suba paredes: pule contra elas e segure a direção'], [9300, 'No ar, agarre (O) para dar o bote no inimigo'], [20650, 'Segure Rolar (I) parado para defender e contra-atacar'], [24100, 'Jogue granadas (U)'], [25900, 'Corra pelas paredes de fundo: pule e segure a direção']];
function dicas1a() { const d = DICAS1A.findLast(d => S.x > d[0]); if (d && S.x < d[0] + 900 && !vistas.has(d[0])) { vistas.add(d[0]); dica(document.body.classList.contains('com-toque') ? d[1].replace(/ \([A-Z]\)/g, '') : d[1], 6); } }
function pintaEfeitosFrente() { pintaFogoFrente();   // névoa fria do frigorífico (meatpacking_bg)
  for (const e of efs) if (e.tipo == 'neblina') for (let i = 0; i < 3; i++) { const x = tx(e.x + (i - 1) * 420 + 90 * Math.sin(T * .3 + i * 2 + e.x)), y = ty(e.y + 40 * Math.sin(T * .2 + i)); if (x < -400 || x > VW + 400 || y < -400 || y > VH + 400) continue; const g = cx.createRadialGradient(x, y, 0, x, y, 360); g.addColorStop(0, 'rgba(190,215,230,.09)'); g.addColorStop(1, 'rgba(190,215,230,0)'); cx.fillStyle = g; cx.fillRect(x - 360, y - 360, 720, 720); }
}
function pintaClima() {   // pólen, neve e poeira: partículas leves presas à câmera
  const t = efs.find(e => ['neve', 'polen', 'po'].includes(e.tipo) && Math.abs(e.x - S.x) < 3500); if (!t) return; const trem = NIVEL.nome.includes('train'), neva = t.tipo == 'neve'; neve ||= Array.from({ length: 46 }, () => [Math.random(), Math.random(), .4 + Math.random()]);
  cx.fillStyle = neva ? '#e9f1ff' : '#e6d9a8'; for (const [a, b, v] of neve) { const x = (((a * 1400 - T * (trem ? 900 : 26) * v - cam.x * .35 * v) % 1400) + 1400) % 1400 - 60, y = (((b * 800 + T * (neva ? 46 : 14) * v + cam.y * .35 * v) % 800) + 800) % 800 - 40; cx.globalAlpha = .25 + .3 * (v - .4); cx.fillRect(x, y, trem ? 16 * v : 2.4 * v + 1, 2.4 * v); } cx.globalAlpha = 1;
}
