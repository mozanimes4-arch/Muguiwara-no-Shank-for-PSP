'use strict';
// Shank em HTML: fases 1a, 1b e 1c. Unidades do jogo original: 96 = 1 metro, eixo y para cima; a tela mostra 1280x720 unidades.
const $ = i => document.getElementById(i), tela = $('tela'); let cx = tela.getContext('2d', { alpha: false });   // cx muda só enquanto uma barra do HUD é preparada
let VW = 1280, VH = 720, Z = 1;   // Z: zoom da câmera; durante o desenho do mundo VW e VH valem o que cabe na tela
const MPS = 96, GRAV = 9.8 * MPS * 3, EST = '../estudo/';
const ale = (a, b) => a + Math.random() * (b - a), um = L => L[Math.random() * L.length | 0], lim = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- personagens: peças e animações convertidas em estudo/personagens ----------
const G = {}, pedidos = {};
function P(n, d) { G[n] = d; }   // chamado pelos ficheiros de dados
function carrega(n) {   // um arquivo que falha é pedido de novo até três vezes
  return pedidos[n] ||= (async () => { for (let v = 0; ; v++) try { return await busca(n); } catch (e) { if (v == 3) { delete pedidos[n]; throw e; } await new Promise(r => setTimeout(r, 250 << v)); } })();
}
function busca(n) {
  return new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = EST + 'personagens/' + (n[0] == 'p' ? 'pecas/' : 'anims/') + encodeURIComponent(n.slice(2)) + '.js';
    s.onerror = () => { s.remove(); no(Error(n)); };
    s.onload = async () => {
      const d = G[n]; s.remove();
      if (n[0] == 'p') { d.img = await Promise.all(d.im.map(async u => { const i = new Image(); i.src = u; await i.decode(); return i; })); d.im = null; }
      else for (const a of d) {
        const b = Uint8Array.from(atob(a.b), c => c.charCodeAt(0)).buffer, N = a.c.reduce((x, y) => x + y, 0);
        a.M = new Float32Array(b, 0, N * 6); a.f = new Uint16Array(b, N * 24, N); a.y = new Uint16Array(b, N * 26, N); a.b = null;
        let o = 0; a.o = a.c.map(c => (o += c) - c); a.dur = a.c.length / (a.fps || 30);
      }
      ok(d);
    };
    document.head.append(s);
  });
}
const hash = s => { let h = 0; for (const c of s.toLowerCase()) h = (c.charCodeAt(0) + (h << 6) + (h << 16) - h) >>> 0; return h; };
const mul = (p, q) => [p[0]*q[0]+p[1]*q[3], p[0]*q[1]+p[1]*q[4], p[0]*q[2]+p[1]*q[5]+p[2], p[3]*q[0]+p[4]*q[3], p[3]*q[1]+p[4]*q[4], p[3]*q[2]+p[4]*q[5]+p[5]];
// tabela de um personagem: a última fonte da lista ganha, como no jogo
// estas fontes de peças trazem dentro pequenas animações: cabeça (hed), mochila (backpack), cabelo, colar...
const COM_ANINHADAS = /^(swipe_source|weapon_source|shank_source2?|med_thug_.*|lrg_thug_.*|med_security_.*|lrg_security_.*|lrg_luchador_.*|lrg_soldier_source|dog_(black|brown|gray|lightbrown)|butcher_source|mp_window_source|meatgrinderfx_source|fakebutcher_source|(med|lrg)_(mob|club|swat)_.*|lrg_viper_.*|med_viper_(blackguy.*|blackundershirt|brnfrojeanvest|goatee|tupac)|girl_(bo_source|mob_.*|civilian_.*|viper_.*)|(cassandra|cesar|gimp|toro)_source|gimp_teddybear_3|priest|fatbiker_source|skinnybiker_source|maskedbutcher_source|swat_boss_source|bodyguard_source|falcone_source|shank_multiplayer_source|(med|lrg)_biker_.*|priest_basic|toro_basic|weapon_ak47_carbiner_source)$/;
async function tabela(pecas, anims) {
  const dentro = pecas.filter(f => COM_ANINHADAS.test(f));
  const t = { s: new Map(), a: new Map(), n: {} };
  await Promise.all([...pecas.map(f => carrega('p:' + f)), ...[...dentro, ...anims].map(f => carrega('a:' + f))]);
  for (const f of pecas) for (const [, h, q] of G['p:' + f].sim) t.s.set(h, { q: q.map(r => r && r[0] ? { t: r[0], m: mul(r.slice(1), [1/r[0][3], 0, -.5, 0, -1/r[0][4], .5]) } : null), img: G['p:' + f].img });
  for (const f of dentro) for (const a of G['a:' + f]) t.a.set(hash(a.n), a);
  for (const f of anims) for (const a of G['a:' + f]) { t.a.set(hash(a.n), a); t.n[a.n] = a; }
  return t;
}
let nPecas = 0;
let refemD = null, engates = null; const H_AGARRA = hash('grapple_0');   // peça invisível das animações do Shank que marca onde fica o inimigo agarrado
function desenhaAnim(c, tab, a, q, m, fundo = 0) {
  if (!a || !a.c.length || fundo > 5) return;
  q = Math.min(q, a.c.length - 1);
  for (let k = a.o[q], e = k + a.c[q]; k < e; k++) {
    const h = a.s[a.y[k]], n = mul(m, a.M.subarray(k * 6, k * 6 + 6)), sub = tab.a.get(h);
    if (sub && sub !== a) { desenhaAnim(c, tab, sub, a.f[k], n, fundo + 1); continue; }
    if (refemD && h == H_AGARRA && !fundo) { const r = refemD; refemD = null; r(n); continue; }
    if (engates && !fundo && engates.has(h)) { engates.get(h)(n); continue; }
    const s = tab.s.get(h); if (!s) continue;
    const r = s.q[Math.min(a.f[k], s.q.length - 1)]; if (!r) continue;
    const alfa = a.k[k] ? Math.min(1, parseInt(a.k[k].slice(6, 8), 16) / 100) : 1; if (!alfa) continue;
    const z = mul(n, r.m), t = r.t; if (Math.abs(z[2]) > 9000 || Math.abs(z[5]) > 9000) continue;
    c.setTransform(z[0], z[3], z[1], z[4], z[2], z[5]);
    if (alfa < 1) c.globalAlpha = alfa;
    c.drawImage(s.img[t[0]], t[1], t[2], t[3], t[4], 0, 0, t[3], t[4]); nPecas++;
    if (alfa < 1) c.globalAlpha = 1;
  }
}

let FOGOD = null, TS, JUNTOS, SANGUE, FOGO, BALA, GRA, BOOM, ITEM;   // tabela do Shank e do sangue

// ---------- som ----------
const Som = {
  ac: null, b: {}, musica: null, vol: 1, base: {}, n: {},
  async prepara() {   // elementos <audio>: funcionam mesmo abrindo o ficheiro direto do disco
    for (const n of 'faca1 faca2 serra1 serra2 serra_hit1 serra_hit2 tiro corte1 corte2 soco rolar salto2 salto cair parede cao cao_dor mordida chefe_dor chefe_grito grande_morte morte1 morte2 shank1 shank2 dor1 dor2 granada_joga quica1 quica2 quica3 pega arma agarra agarra_fim soco2 explode1 explode2 explode3 golpe bloqueio contra esquiva rosna grande_grito doze_arma doze_recarga machete1 machete2 machete_hit mini_sobe mini_desce mini_tiro lanca_arma lanca_tiro foguete_tiro foguete_voa caixa_quebra vidro moedor passo_parede1 passo_parede2 barra barra_pula poste poste_troca escorrega corrente1 corrente2 corrente_carne carne_cai corrente_gira enforca1 enforca2 engasga preso1 acou_golpe acou_rosna acou_ri acou_grito shank_moido medio_moido escudo caixa_barril morcegos desaba treme_chao espada1 espada2 espada3 espada_hit uzi_tiro uzi_arma uzi_recarga punho1 punho2 punho_hit1 punho_hit2 punho_joia chamas_liga moca_dor1 moca_dor2 moca_morte escorrega_pedra'.split(' '))
      this.b[n] = Array.from({ length: 4 }, () => { const a = new Audio('sons/' + n + '.ogg'); a.preload = 'auto'; return a; });
  },
  toca(n, v = .6) { if (COOP && S == J2 && /^shank[12]$/.test(n)) this.garante(n = um(['falcone_dor1', 'falcone_dor2', 'falcone_dor3', 'falcone_dor4', 'falcone_grito1', 'falcone_grito2'])); const L = this.b[n]; if (!L) return; const i = this.n[n] = ((this.n[n] || 0) + 1) % L.length, a = L[i]; a.volume = v * this.vol; a.currentTime = 0; a.play().catch(() => {}); },
  ambiente(n) { if (this.nAmb == n) return; this.nAmb = n; this.amb?.pause(); this.amb = null; if (n) { const a = this.amb = new Audio('sons/' + n + '.ogg'); a.loop = true; a.volume = .25; a.play().catch(() => {}); } },
  cala() { this.musica?.pause(); this.amb?.pause(); }, volta() { this.musica?.play().catch(() => {}); this.amb?.play().catch(() => {}); }
};

// ---------- entrada: teclado, controle e toque ----------
const TECLAS = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ArrowUp: 'cima', ArrowDown: 'baixo', KeyS: 'baixo', KeyW: 'pulo', Space: 'pulo', KeyJ: 'faca', KeyZ: 'faca', KeyK: 'serra', KeyX: 'serra', KeyL: 'tiro', KeyC: 'tiro', KeyU: 'granada', KeyV: 'granada', KeyO: 'agarrar', KeyB: 'agarrar', ShiftLeft: 'rolar', ShiftRight: 'rolar', KeyI: 'rolar', KeyP: 'pausa', Escape: 'pausa', KeyQ: 'trocaP', KeyE: 'trocaT' };
const tec = {}, toq = {}, ctl = {}; let I = {}, antes = {}, eixo = 0, eixoT = 0;
let apertos = {};   // guarda o toque por 0,15 s para não perder botões
addEventListener('keydown', e => { const b = TECLAS[e.code]; if (b && !(Menu.vivo() && Menu.aberto())) { e.preventDefault(); if (!e.repeat) apertos[b] = .15; tec[b] = true; } });
addEventListener('keyup', e => { const b = TECLAS[e.code]; if (b) tec[b] = false; });
addEventListener('blur', () => { for (const k in tec) tec[k] = false; });
function leEntrada(dt) {
  for (const k in ctl) ctl[k] = false;
  let ex = 0; const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (g) { const b = i => g.buttons[i]?.pressed; ex = Math.abs(g.axes[0]) > .3 ? g.axes[0] : 0; Object.assign(ctl, { pulo: b(0), rolar: b(1), agarrar: b(4), faca: b(2), serra: b(3), tiro: b(7) || b(5), granada: b(6), pausa: b(9), trocaP: b(10), trocaT: b(11), esq: b(14), dir: b(15), cima: b(12) || g.axes[1] < -.6, baixo: b(13) || g.axes[1] > .6 }); }
  antes = I; I = {};
  for (const k in apertos) apertos[k] -= dt;
  for (const k of ['esq', 'dir', 'cima', 'baixo', 'pulo', 'faca', 'serra', 'tiro', 'granada', 'agarrar', 'rolar', 'pausa', 'trocaP', 'trocaT']) { I[k] = !!(tec[k] || toq[k] || ctl[k]); if (I[k] && !antes[k] && !tec[k]) apertos[k] = .15; }
  eixo = I.esq == I.dir ? (Math.abs(ex) > Math.abs(eixoT) ? ex : eixoT) : I.esq ? -1 : 1;
}
const apertou = b => { if (apertos[b] > 0) { apertos[b] = 0; return true; } return false; };
if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('com-toque'); }
{
  const d = $('dir'), bola = d.firstChild; let id = null;
  const mv = e => { if (e.pointerId !== id) return; const r = d.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; eixoT = Math.abs(x) > .25 ? Math.sign(x) : 0; toq.cima = y < -.6; toq.baixo = y > .6; bola.style.transform = `translate(${lim(x, -1, 1) * 38}px,${lim(y, -1, 1) * 38}px)`; };
  d.onpointerdown = e => { id = e.pointerId; d.setPointerCapture(id); mv(e); }; d.onpointermove = mv;
  d.onpointerup = d.onpointercancel = () => { id = null; eixoT = 0; toq.cima = toq.baixo = false; bola.style.transform = ''; };
  for (const b of document.querySelectorAll('#toque button')) { const k = b.dataset.b; b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); toq[k] = true; b.classList.add('on'); }; b.onpointerup = b.onpointercancel = () => { toq[k] = false; b.classList.remove('on'); }; }
}

// ---------- colisões reais da fase (contornos no sentido horário) ----------
const chaos = [], tetos = [], parD = [], parE = [];   // parD: trava quem vai para a direita; parE: para a esquerda
let NIVEL = null;
function montaColisoes() {
  for (const L of [chaos, tetos, parD, parE]) L.length = 0;
  for (const [x1, y1, x2, y2, tag] of NIVEL.segs) {
  const nc = tag & 1, dx = x2 - x1, dy = y2 - y1;
  if (Math.abs(dx) >= Math.abs(dy)) (dx > 0 ? chaos : tetos).push(dx > 0 ? { x1, y1, x2, y2, tag } : { x1: x2, y1: y2, x2: x1, y2: y1 });
  else (dy > 0 ? parD : parE).push({ x: x1, a: Math.min(y1, y2), b: Math.max(y1, y2), nc, s: dy > 0 ? 1 : -1 });
  }
}
const altura = (c, x) => c.y1 + (c.y2 - c.y1) * lim((x - c.x1) / (c.x2 - c.x1), 0, 1);
function chaoAbaixo(x, y) { let m = -1e9; for (const c of chaos) if (x >= c.x1 && x <= c.x2) { const h = altura(c, x); if (h <= y + 30 && h > m) m = h; } return m; }
function move(o, dt) {   // o: x, y (pés), vx, vy, r (meia largura), alt, chao
  let nx = o.x + o.vx * dt; o.parede = null; const y0 = o.y + 26, y1 = o.y + o.alt;
  if (!o.fantasma) {
    for (const w of parD) if (nx + o.r > w.x && o.x < w.x + 24 && w.b > y0 && w.a < y1) { nx = Math.min(nx, o.x + o.r > w.x + 1 ? Math.max(w.x - o.r, o.x - 9) : w.x - o.r); o.parede = w; }
    for (const w of parE) if (nx - o.r < w.x && o.x > w.x - 24 && w.b > y0 && w.a < y1) { nx = Math.max(nx, o.x - o.r < w.x - 1 ? Math.min(w.x + o.r, o.x + 9) : w.x + o.r); o.parede = w; }
  }
  o.x = nx;
  let ny = o.y + o.vy * dt;
  if (o.vy > 0 && !o.fantasma) for (const c of tetos) if (o.x > c.x1 && o.x < c.x2) { const h = altura(c, o.x); if (y1 <= h + 12 && ny + o.alt > h) { ny = h - o.alt; o.vy = 0; } }
  const estava = o.chao; o.chao = false;
  if (o.vy <= 0) {
    let m = -1e9;
    for (const c of chaos) if (o.x > c.x1 - o.r * .6 && o.x < c.x2 + o.r * .6) { const h = altura(c, o.x); if (o.y >= h - 26 && ny <= h + (estava ? 34 : 0) && h > m) { m = h; o.solo = c; } }
    if (m > -1e9) { ny = m; o.vy = 0; o.chao = true; o.fantasma = false; }
  }
  o.y = ny;
}

// ---------- estado ----------
let S = { x: 900, y: 192, vx: 0, vy: 0, r: 32, alt: 160, dir: 1, chao: true }; J1 = S; JOGS = [S];   // na coop, S é quem tem a vez (coop.js)
let ini = [], fx = [], balas = [], vidas = [], granadas = [], caixas = [], cam = { x: 0, y: 0 }, para = 0, tremor = 0, trava = null, rodando = false, pausa = false, T = 0, fim = 0, ondas, hits = 0, hitsT = 0, vezGrupo = 0, vezTiro = 0, semCena = false, pede = '', porta = 0, quadro = null, vistas = new Set(), aviso = '', avisoT = 0, faseChefe = false, volta = { x: 900, y: 192 };
const HP = 200;   // SHANK_HEALTH
function reinicia(ponto = 0) {
  const levava = S.granadas || 0;
  Tela.zera();  S.armas ||= {}; S.armaP ||= 'serra'; S.armaT ||= 'pistola'; if (!S.armas.machete) S.armaP = 'serra'; if (!S.armas[S.armaP]) S.armaP = 'serra'; if (!S.armas[S.armaT]) S.armaT = 'pistola'; calaRoteiro(); Object.assign(S, { longo: 0, solta: 0, solo: null, semControle: false, area: null, cabo: null }); Rot.zera(); Rot.ativo = false; Z = 1; objs = []; efs = []; dicaT = 0; S.cura = null; tremor = 0; para = 0; avisoT = 0; porta = 0;
  if (NIVEL.acoes) { for (const p of JOGS) Object.assign(p, { vx: 0, vy: 0, chao: true, hp: HP, est: 'livre', an: 'idle', t: 0, inv: 0, pulos: 0, fila: null, mortes: 0, corr: 0, ta: 0, d: null, g: null, c: null, cura: null, cabo: null, anda: null, solo: null, solta: 0, longo: 0, carregando: null, semControle: false, caoLivre: 0, semG: 0, granadas: Math.max(p.granadas || 0, 3) }); vezGrupo = vezTiro = 0; ini = []; fx = []; balas = []; vidas = []; granadas = []; caixas = []; ondas = []; trava = null; faseChefe = false; fim = 0; pede = ''; vistas.clear(); fechaQuadro(); hits = 0; return Rot.comeca(ponto); }
  Object.assign(S, { x: 900, y: 192, vx: 0, vy: 0, dir: 1, chao: true, hp: HP, est: 'livre', an: 'idle', t: 0, inv: 0, pulos: 0, fila: null, mortes: 0, corr: 0, ta: 0, d: null, g: null, caoLivre: 0 }); vezGrupo = vezTiro = 0;
  ini = []; fx = []; balas = []; vidas = NIVEL.vidas.map(([x, y]) => ({ x, y: Math.max(chaoAbaixo(x, y + 60), y - 60) })); S.semG = 0; granadas = []; caixas = NIVEL.granadas.map(([x, y]) => ({ x, y: Math.max(chaoAbaixo(x, y + 60), y - 60) })); S.granadas = 0; for (const a of NIVEL.objetos.props) criaObjeto(a); for (const a of NIVEL.objetos.efeitos) criaEfeito(a); trava = null; faseChefe = false; fim = 0; pede = ''; porta = 0; vistas.clear(); fechaQuadro(); hits = 0; volta = { x: 900, y: 192 };
  const m = new Map(); ondas = [];
  for (const e of NIVEL.inimigos) {
    if (/boss/.test(e.t)) continue;
    const r = e.r || [e.x - 1000, e.y - 700, 2000, 1400], k = e.r ? r[0] : 'solo' + e.x; if (!m.has(k)) { m.set(k, { r, L: [], lim: e.r && NIVEL.limites[Object.keys(NIVEL.limites).find(l => Math.abs(l - r[0]) < 10)] }); ondas.push(m.get(k)); } m.get(k).L.push(e);
  }
  Rot.idx = ponto; if (ponto >= BOSS_1A) { porta = 1; S.granadas = Math.max(levava, 3); } else if (ponto) chega1a(ponto, levava);
  Rot.cams = NIVEL.cams.filter(q => S.x > q.r[0] && S.x < q.r[0] + q.r[2] && S.y + PES > q.r[1] && S.y + PES < q.r[1] + q.r[3]).map(q => q.c); Rot.salta = true; Rot.camera(0); Som.ambiente(''); Musica.toca(PISTAS_1A.findLast(q => S.x > q[0])?.[1] || '1-A_Ambient');
}
function chega1a(p, levava) {   // volta num ponto do meio da 1a: o que ficou para trás já passou
  const [x, y] = PONTOS_1A[p]; Object.assign(S, { x, y: Math.max(chaoAbaixo(x, y + 80), y - 200), granadas: Math.max(levava, 3) }); volta = { x: S.x, y: S.y }; toca('idle');
  for (const o of ondas) if (Math.max(...o.L.map(e => e.x)) < x) o.ok = true; for (const [q, n] of PISTAS_1A) if (x > q) vistas.add(n); for (const [q] of DICAS1A) if (x > q) vistas.add(q); if (x > 5660) vistas.add('1a_03');
}
const toca = (n, t = 0) => { if (TS.n[n]) { S.an = n; S.t = t; } };
const animS = () => TS.n[S.an];
const mostra = (t, s = 2.5) => { aviso = t; avisoT = s; };
setTimeout(() => ['dica', 'bordas', 'fraco', 'golpe'].forEach(n => imagemTela(n))); let textoDica = '', dicaT = 0, dicaD = 0; const dica = (t, s = 5) => { textoDica = t; dicaT = dicaD = s; };
function pintaDica() {   // faixa vermelha das dicas (tutorialhint)
  if (dicaT <= 0) return; const im = imagemTela('dica'), k = Math.min(1, dicaT * 3, (dicaD - dicaT) * 5), W = 780, X = 90; cx.globalAlpha = k; if (im.complete && im.naturalWidth) cx.drawImage(im, X, 222, W, 126);
  cx.font = '800 25px "Arial Narrow","Segoe UI",sans-serif'; cx.textAlign = 'left'; const P = textoDica.toUpperCase().split(' '), L = ['']; for (const p of P) { if (cx.measureText(L.at(-1) + p).width > (L.length > 1 ? 560 : 500)) L.push(''); L[L.length - 1] += p + ' '; }
  const y = L.length > 1 ? 270 : 286; cx.shadowColor = '#300'; cx.shadowBlur = 3; cx.fillStyle = '#ffe14a'; cx.fillText('DICA:', X + 84, y); cx.fillStyle = '#fff'; L.forEach((l, i) => cx.fillText(l, X + 164, y + i * 30)); cx.shadowBlur = 0; cx.globalAlpha = 1; cx.textAlign = 'left';
}

// ---------- Shank ----------
const COMBO = {
  // danos de constants.lua: faca 2,5; motosserra 4 por toque (cerca de 5 por serrada)
  faca: [golpe(['knife_attack1'], 0, 190, 2.5, { em: .28, av: 260 }), golpe(['knife_attack2'], 0, 190, 2.5, { em: .28, av: 260 }), golpe(['knife_attack3'], 0, 200, 2.5, { em: .28, av: 300 }), golpe(['knife_combo_end'], 0, 220, 5, { em: .33, av: 360, forte: true, tag: 'knockback' })],
  serra: [golpe(['saw_attack1_pre', 'saw_attack1', 'saw_attack1_pst'], 1, 230, 20, { em: .3, av: 180, tag: 'serra' }), golpe(['saw_attack2_pre', 'saw_attack2', 'saw_attack2_pst'], 1, 230, 20, { em: .25, av: 180, tag: 'falldown' }), golpe(['saw_uppercut_pre', 'saw_uppercut', 'saw_uppercut_pst'], 1, 230, 4, { em: .2, av: 150, forte: true, tag: 'popup' })],
  arFaca: [golpe(['knife_air_attack1'], 0, 200, 2.5, { em: .25 }), golpe(['knife_air_attack2'], 0, 200, 2.5, { em: .25 }), golpe(['knife_air_attack3'], 0, 210, 2.5, { em: .25, forte: true, tag: 'stagger' })],
  arSerra: [golpe(['saw_air_attack_pre', 'saw_air_attack'], 1, 230, 16, { em: .2, forte: true, tag: 'fallback' })],
  // attacks_grenade.lua: quadro em que solta, posição e velocidade (m/s, graus)
  granada: [golpe(['throw', 'throw_pst'], 0, 0, 0, { em: 10 / 15, solta: [160, 150, 10, 30] })], granadaCima: [golpe(['throw_up', 'throw_up_pst'], 0, 0, 0, { em: 7 / 14, solta: [100, 250, 13, 75] })],
  granadaCorre: [golpe(['grenade_atk3'], 0, 0, 0, { em: 7 / 11, corre: true, solta: [160, 150, 16, 10] })], arGranada: [golpe(['grenade_air_atk'], 0, 0, 0, { em: 7 / 20, solta: [160, 120, 16, 10] })]
};
function ataca(k, passo = 0, sub = 0) { k = pesada(k); if (!passo && !sub) k = varianteP(k); const g = COMBO[k][passo]; S.est = 'ataque'; S.g = { k, passo, sub, feito: false, prox: null, rep: S.g && sub ? S.g.rep + 1 : 0 }; toca(g.anims[sub]); if (g.solta) Som.toca('granada_joga', .6); else Som.toca(somArma(k) || /achete/.test(k) && um(['machete1', 'machete2']) || (/^granada/.test(k) ? '' : /aca/.test(k) ? um(['faca1', 'faca2']) : um(['serra1', 'serra2'])), .5); }
// ---------- pistolas (attacks_pistols.lua) ----------
// cada tiro: [quadro, x e y do cano a partir da cabeça]; a mira parte da cabeça, com ângulo e abertura próprios
const PISTOLA = { dano: 2.5, alcance: 2560, arco: 15, pente: 5 };
const MODOS = {
  frente: { pre: ['pistol_pre1', 13, 9, [[5, 160, 25], [9, 160, -10]]], fogo: ['pistol_attack1', 9, 8, [[0, 160, 25], [4, 160, -10]]], recarga: ['pistol_reload1', 27, 18, []], ve: 0, mira: 0, dy: 0 },
  cima: { pre: ['pistol_pre2', 13, 10, [[5, 130, 85], [9, 160, 55]]], fogo: ['pistol_attack2', 9, 9, [[0, 140, 95], [4, 160, 55]]], recarga: ['pistol_reload2', 24, 18, []], ve: 30, mira: 35, dy: -40, arco: 30 },
  baixo: { pre: ['pistol_pre4', 16, 10, [[6, 140, -100], [9, 130, -130]]], fogo: ['pistol_attack4', 9, 8, [[0, 140, -100], [4, 130, -130]]], recarga: ['pistol_reload4', 26, 18, []], ve: -45, mira: -37.5, dy: -20, chao: true },
  lados: { pre: ['pistol_pre3', 9, 8, [[7, -130, -32], [7, 140, -7]]], fogo: ['pistol_attack3', 9, 6, [[0, -130, -32], [0, 140, -7]]], recarga: ['pistol_reload3', 23, 18, []], ve: 0, mira: 0, dy: -15 },
  corre: { pre: ['pistol_dive2', 14, 13, [[9, 200, -35]]], fogo: ['pistol_dive2', 14, 13, [[9, 200, -35]]], recarga: ['pistol_reload1', 27, 18, []], ve: 0, mira: 0, dy: -35 },
  ar: { pre: ['pistol_air_pre1', 9, 99, []], fogo: ['pistol_air_attack1', 8, 8, [[0, 140, -60], [4, 125, -85]]], recarga: ['pistol_air_reload', 12, 99, []], ve: -45, mira: -45, dy: -20, chao: true }
};
function osso(nome) {   // posição atual de uma peça do Shank no mundo
  const a = animS(), q = Math.min(S.t * a.fps | 0, a.c.length - 1), h = hash(nome);
  for (let k = a.o[q], e = k + a.c[q]; k < e; k++) if (a.s[a.y[k]] == h) return { x: S.x + S.dir * a.M[k * 6 + 2], y: S.y + PES - a.M[k * 6 + 5] };
  return { x: S.x, y: S.y + 200 };
}
function atira(modo, fase = 'pre') {
  if (S.armaT == 'doze' && fase == 'pre') return atiraDoze();
  if (!modo) modo = !S.chao ? 'ar' : I.cima ? 'cima' : I.baixo ? 'baixo' : eixo && Math.sign(eixo) != S.dir ? 'lados' : eixo ? 'corre' : 'frente';
  const pente = fase == 'pre' ? (modo == 'ar' ? 0 : 1) : fase == 'fogo' ? (S.g.pente || 0) + 1 : 0;
  S.est = 'atira'; S.g = { modo, fase, n: 0, pente, prox: null, feito: true }; toca(MODOS[modo][fase][0]);
  if (fase == 'pre') Som.toca('arma', .35); else if (fase == 'recarga') Som.toca('pega', .5);
  if (modo == 'ar' && fase != 'recarga') { const [v, a] = fase == 'pre' ? [4, 105] : [.35 * 11.5, 100]; S.vx = S.dir * v * MPS * Math.cos(a * Math.PI / 180); S.vy = v * MPS * Math.sin(a * Math.PI / 180); }   // o coice segura o Shank no ar
}
function passoBala(b, dt) {
  const x0 = b.x, y0 = b.y, s = Math.sign(b.vx); b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
  porJog(() => { if (b.t < 9 && (b.x - S.x) * s > -45 && (x0 - S.x) * s < 45 && b.y > S.y && b.y < S.y + 200 && S.est != 'rolar' && fereShank(b.d * porDif(1, 1.5), s, '', undefined, undefined, 'bala')) b.t = 9; });
  for (const w of s > 0 ? parD : parE) if ((w.x - x0) * s >= 0 && (w.x - b.x) * s <= 0 && b.y > w.a && b.y < w.b) b.t = 9;
  if (b.vy < 0 && chaoAbaixo(b.x, y0) > b.y) b.t = 9;
}
function clarao(x, y, dir, ang) { fx.push({ fogo: true, x, y, dir, ang: ang * Math.PI / 180, t: 0, dura: .55 }); }
function dispara(M, [, dx, dy]) {
  const c = osso('hed'), tras = dx < 0, dir = tras ? -S.dir : S.dir, tg = Math.tan(M.mira * Math.PI / 180), ab = Math.tan((M.arco || PISTOLA.arco) * Math.PI / 180), oy = c.y + M.dy;
  clarao(c.x + S.dir * dx, c.y + dy, dir, M.ve); Som.toca('tiro', .45);
  let max = PISTOLA.alcance; for (const w of dir > 0 ? parD : parE) { const l = (w.x - S.x) * dir, y = oy + tg * l; if (l > 0 && l < max && y > w.a && y < w.b) max = l; }   // parede segura a bala
  let alvo = null, perto = max;
  for (const e of ini) {
    if (e.est == 'morto' || e.est == 'agarrado' || e.est == 'chao' && !M.chao) continue; const l = (e.x - S.x) * dir; if (l < -20 || l - e.r > perto) continue;
    const k = Math.max(l, 0), y = oy + tg * k, f = ab * k + 12; if (y - f < e.y + e.alt + 45 && y + f > e.y) { perto = l - e.r; alvo = e; alvo.yTiro = lim(y, e.y + 30, e.y + e.alt * .85); }
  }
  let caixa = null; for (const o of objs) if (alvoObj(o) && o.def.tiro) { const l = (o.x - S.x) * dir, k = Math.max(l, 0), y = oy + tg * k, f = ab * k + 12, m = o.y + (o.def.meio ?? o.def.h / 2); if (l > -20 && l - o.def.w / 2 < perto && y - f < m + o.def.h / 2 && y + f > m - o.def.h / 2) { perto = l - o.def.w / 2; caixa = o; } }
  if (caixa) return caixa.def.bate(caixa, dir);
  if (alvo) fere(alvo, { dano: PISTOLA.dano, tiro: true, dir, y: alvo.yTiro });
}
function passoAtira(ex) {
  if (S.g.doze) return passoDoze(ex);
  const q = S.g, M = MODOS[q.modo], [, dura, ramo, tiros] = M[q.fase], f = S.t * 30, ar = q.modo == 'ar';
  if (ar && S.chao) { S.est = 'livre'; S.vx = 0; toca('land'); return; }
  if (!ar && !S.chao) { S.est = 'livre'; toca('fall'); return; }
  while (q.n < tiros.length && f >= tiros[q.n][0]) dispara(M, tiros[q.n++]);
  for (const k of ['faca', 'serra', 'tiro', 'granada']) if (apertou(k)) q.prox = k;
  if (!ar) S.vx = q.modo == 'corre' && q.fase != 'recarga' ? (f < 5 ? S.vx : S.dir * 307) : 0;
  const fim1 = f >= dura; if (q.n < tiros.length || (f < ramo && !fim1)) return;
  if (!ar && apertou('rolar')) return rola(ex);
  if (!ar && apertou('pulo')) { S.est = 'livre'; S.pulos = 0; pula(); return toca('jump'); }
  if (q.prox == 'granada') { q.prox = null; S.est = 'livre'; jogaGranada(); if (S.est != 'livre') return; S.est = 'atira'; }
  if (q.prox && q.prox != 'tiro') { if (ex) S.dir = Math.sign(ex); return ataca(ar ? (q.prox == 'faca' ? 'arFaca' : 'arSerra') : q.prox); }
  if (q.fase != 'recarga' && q.pente > PISTOLA.pente && (q.prox || !fim1 || ar)) return atira(q.modo, 'recarga');
  if (q.prox == 'tiro' && (q.fase != 'pre' || fim1)) {
    if (ar) { if (ex) S.dir = Math.sign(ex); return atira('ar', 'fogo'); }
    const m = I.cima ? 'cima' : ex && Math.sign(ex) != S.dir ? 'lados' : I.baixo ? 'baixo' : ex ? 'corre' : 'frente'; return atira(m, q.fase == 'recarga' ? 'pre' : 'fogo');
  }
  if (fim1) { if (ar && q.fase == 'pre') return atira('ar', 'fogo'); S.est = 'livre'; toca(ar ? 'fall' : q.fase == 'recarga' ? 'idle' : 'pistol_out2'); }
}
// ---------- agarrões (grapples*.lua e *_grappled.lua) ----------
// anim: Shank e inimigo; dura e ramo (quando aceita outro comando) em quadros; inv: quadros em que o Shank não pode ser ferido; ev: [quadro, ação]
const FACA_AG = 2.5;   // BASE_KNIFE_DAMAGE
const AGARRA = {
  pega: { s: 'grapple', e: 'grappled', dura: 10, ramo: 7, ev: [] },
  espera: { s: 'grapple_idle', e: 'grappled_idle', dura: 24, ramo: 0, ev: [] },
  faca: { s: 'grapple_knife', e: 'grappled_knife', dura: 19, ramo: 13, ev: [[6, e => { Som.toca(um(['faca1', 'faca2']), .5); machuca(e, FACA_AG, 'corte'); }]] },
  facaFim: { s: 'grapple_knife_finish', e: 'grappled_knife_finish', dura: 34, ramo: 24, inv: 15, ev: [[8, e => machuca(e, FACA_AG * .5, 'corte')], [15, e => { machuca(e, FACA_AG * 1.5, 'corte', true); larga(e, 98, 9, 'knock_up'); }]] },
  facaGrande: { s: 'grapple_knife_finish_lrg', e: 'grappled_knife_finish_lrg', dura: 25, ramo: 20, inv: 9, ev: [[8, e => { machuca(e, FACA_AG * 1.5, 'corte', true); larga(e, 130, 7); }]] },
  facaCima: { s: 'grapple_knife_uppercut', e: 'grappled_knife_uppercut', dura: 17, ramo: 16, inv: 6, ev: [[6, e => { machuca(e, FACA_AG, 'corte', true); larga(e, 98, e.k.grande ? 9 : 15, 'knock_up'); }]] },
  serra: { s: 'grapple_saw_finish', e: 'grappled_saw_finish', dura: 35, ramo: 35, inv: 25, ev: [[6, () => Som.toca('serra1', .6)], [10, e => { machuca(e, 16, 'serra', true); tremor = .3; }], [16, e => sangueDe(e, true)], [21, e => sangueDe(e, true)], [25, e => { machuca(e, 8, 'soco', true); larga(e, 160, e.k.grande ? 7 : 15); }]] },
  serraCima: { s: 'grapple_saw_uppercut', e: 'grappled_saw_uppercut', dura: 26, ramo: 25, inv: 11, ev: [[5, () => Som.toca('serra2', .6)], [11, e => { machuca(e, 4, 'serra', true); larga(e, 98, e.k.grande ? 9 : 15, 'knock_up'); }]] },
  tiro: { s: 'grapple_gun_finish', e: 'grappled_gun_finish', dura: 64, ramo: 56, ev: [[13, e => machuca(e, 5, 'soco')], [37, e => { const c = osso('hed'); clarao(c.x + S.dir * 170, c.y - 10, S.dir, 0); clarao(c.x + S.dir * 150, c.y - 30, S.dir, 0); Som.toca('tiro', .6); machuca(e, 20, 'tiro', true); larga(e, 160, 8); }]] },
  granada: { s: 'grapple_grenade_finish', e: 'grappled_grenade_finish', dura: 50, ramo: 50, inv: 41, ev: [[25, () => { S.granadas--; Som.toca('granada_joga', .5); }], [40, e => {
    fx.push({ boom: true, x: e.x, y: e.y + 110, t: 0, dura: 1.5 }); Som.toca(um(['explode1', 'explode2', 'explode3']), .8); machuca(e, GRANADA.dano, 'soco', true); larga(e, 160, e.k.grande ? 12 : 15); tremor = .5;
    for (const o of [...ini]) if (o != e && o.est != 'morto' && Math.abs(o.x - e.x) < 150 + o.r && Math.abs(o.y - e.y) < 200) fere(o, { dano: 1, forte: true, tag: 'granada', granada: true, dir: Math.sign(o.x - e.x) || S.dir }); }]] },
  joga: { s: 'grapple_throw_reverse', e: 'grappled_throw_reverse', dura: 24, ramo: 19, inv: 11, ev: [[3, () => Som.toca('shank2', .5)], [11, e => arremessa(e, 170)]] },
  jogaTras: { s: 'grapple_throw', e: 'grappled_throw', dura: 24, ramo: 19, inv: 10, vira: true, ev: [[3, () => Som.toca('shank2', .5)], [10, e => arremessa(e, 170)]] },
  puloPre: { s: 'grapple_jump_pre', e: 'grappled_jump_pre', dura: 6, ramo: 99, inv: 99, ev: [], segue: 'pulo' },
  pulo: { s: 'grapple_jump', e: 'grappled_jump', dura: 8, ramo: 99, inv: 99, ar: true, ev: [[1, () => { S.chao = false; S.y += 1; S.vy = 40 * MPS; Som.toca('salto', .4); }], [2, () => { S.vy = 6 * MPS; }]], segue: 'puloJoga' },
  puloJoga: { s: 'grapple_jump_throw', e: 'grappled_jump_throw', dura: 18, ramo: 10, inv: 99, ar: true, ev: [[7, e => arremessa(e, 210)]] },
  // contra-ataque: aperte Rolar na hora certa e responda com qualquer arma (guard.lua: parry_reversal; grapples_knife.lua: parry_knife)
  contra: { s: 'parry_reversal', e: 'grappled_parry_reversal', dura: 32, ramo: 4, inv: 99, ev: [], escolhe: q => q.prox == 'faca' ? 'contraFaca' : q.prox == 'serra' ? (I.baixo ? 'serraCima' : 'serra') : q.prox == 'tiro' ? 'tiro' : q.prox == 'granada' && S.granadas > 0 ? 'granada' : null, livra: true },
  // aparar em guarda (guard.lua: parry): o atacante fica preso 21 quadros e responde-se a partir do 7
  apara: { s: 'parry', e: 'grappled_parried', dura: 21, ramo: 7, inv: 99, ev: [], escolhe: q => AGARRA.contra.escolhe(q), livra: true },
  contraFaca: { s: 'parry_knife', e: 'grappled_parried', dura: 20, ramo: 14, inv: 8, ev: [[8, e => { machuca(e, 10, 'corte', true); I.baixo ? larga(e, 98, 15, 'knock_up') : larga(e, 160, 6); }]] },
  fuga: { s: 'grapple_break', e: 'grappled_break', dura: 13, ramo: 99, inv: 99, ev: [[5, () => { Som.toca('agarra_fim', .7); Som.toca('soco2', .5); tremor = .12; }]] },
  fugaGrande: { s: 'lrg_grappled_break', e: 'lrg_grappled_break', dura: 18, ramo: 99, inv: 99, ancora: true, ev: [[8, () => { Som.toca('agarra_fim', .7); Som.toca('soco2', .6); }], [10, e => { e.est = 'livre'; e.dir = -S.dir; e.cd = .8; e.x = S.x + S.dir * 98.7; const D = -S.dir; S.dir = -D; S.est = 'dor'; S.d = null; S.vx = D * 12 * MPS * .94; S.vy = 12 * MPS * .34; S.chao = false; S.fila = ['getup']; toca('knockback_hit'); }]] },

  // fúria em pé: apertar a faca sem parar
  furia: { s: 'grapple_rage', e: 'grappled_rage', dura: 41, ramo: 99, deitado: true, ev: [[1, () => Som.toca('shank2', .6)], [11, e => machuca(e, FACA_AG * 1.5, 'corte')], [36, e => { machuca(e, 12, 'soco', true); tremor = .3; areaFuria(-150, 100, 260, 150); }]], fim: q => q.prox != 'faca' ? 'furiaFim' : eixo * S.dir > 0 ? 'furiaJoga' : 'furiaGolpe' },
  furiaGolpe: { s: 'grapple_rage_atk', e: 'grappled_rage_atk', dura: 22, ramo: 14, deitado: true, viraFim: true, ev: [[13, e => { machuca(e, FACA_AG, 'soco', true); tremor = .3; areaFuria(150, 60, 280, 180); }]], escolhe: q => q.prox != 'faca' ? null : eixo || q.golpes > 6 ? 'furiaJoga' : 'furiaGolpe', fim: () => 'furiaFim' },
  furiaJoga: { s: 'grapple_rage_pst', e: 'grappled_rage_pst', dura: 27, ramo: 22, inv: 11, deitado: true, ev: [[1, () => Som.toca('shank2', .5)], [10, () => areaFuria(150, 100, 200, 200)], [11, e => arremessa(e, 170)]] },
  furiaFim: { s: 'coop_catch_slam_pst', dura: 14, ramo: 8, larga: true, ev: [] },

  // no chão, depois do bote (grapples.lua, grapples_knife.lua, grapples_saw.lua, grapples_pistols.lua e grapples_grenade.lua)
  gPega: { s: 'air_grapple', e: 'air_grappled', dura: 21, ramo: 14, inv: 99, chao: true, ev: [[3, e => machuca(e, 1, 'corte')], [8, () => { Som.toca('soco2', .5); tremor = Math.max(tremor, .15); }]], fim: () => 'gEspera' },
  gEspera: { s: 'grd_grapple_idle', e: 'grd_grappled_idle', dura: 39, ramo: 0, chao: true, ev: [], escolhe: (q, ex) => q.prox == 'faca' ? null : q.refem.hp <= 0 ? (ex * S.dir < 0 ? 'gSai' : 'gSaiFrente') : q.tempo > 4 ? 'gFuga' : null, fim: () => 'gEspera' },   // GRAPPLE_GROUND_BREAK_TIME = 4
  gFaca: { s: 'grd_grapple_knife', e: 'grd_grappled_knife', dura: 21, ramo: 12, chao: true, ev: [[6, e => { Som.toca(um(['faca1', 'faca2']), .5); machuca(e, FACA_AG, 'corte'); }]], fim: q => q.refem.hp <= 0 ? 'gFim' : 'gEspera' },
  gFim: { s: 'grd_grapple_knife2', e: 'grd_grappled_knife2', dura: 18, ramo: 99, inv: 10, chao: true, ev: [[7, () => Som.toca('faca2', .5)], [10, e => { machuca(e, FACA_AG * 1.5, 'corte', true); larga(e, 160, 4); }]] },
  gFuriaPre: { s: 'grd_grapple_knife_rage_pre', e: 'grd_grappled_knife_rage_pre', dura: 10, ramo: 99, chao: true, ev: [[1, () => Som.toca('shank2', .6)], [6, e => machuca(e, FACA_AG * 1.5, 'corte')]], fim: q => q.refem.hp <= 0 ? 'gFim' : q.prox == 'faca' ? 'gFuria' : 'gEspera' },
  gFuria: { s: 'grd_grapple_knife_rage', e: 'grd_grappled_knife_rage', dura: 10, ramo: 99, chao: true, ev: [[8, e => { machuca(e, 10, 'soco', true); }]], fim: q => q.prox == 'faca' ? 'gFuria2' : 'gEspera' },
  gFuria2: { s: 'grd_grapple_knife_rage2', e: 'grd_grappled_knife_rage2', dura: 14, ramo: 99, chao: true, ev: [[11, e => { machuca(e, 10, 'soco', true); }]], fim: q => q.refem.hp <= 0 ? 'gFim' : q.prox == 'faca' ? 'gFuria2' : 'gEspera' },
  gSerra: { s: 'grd_grapple_saw', e: 'grd_grappled_saw', dura: 45, ramo: 99, inv: 99, chao: true, ev: [[6, () => Som.toca('serra1', .6)], ...[18, 20, 22, 24, 26, 28, 30, 32].map(f => [f, e => { machuca(e, 3, f % 8 == 2 ? 'serra' : ''); tremor = .15; }])], fim: (q, ex) => saiChao(ex) },
  gTiroPre: { s: 'grd_grapple_shoot_pre', e: 'grd_grappled_shoot_pre', dura: 10, ramo: 99, chao: true, ev: [[0, () => { S.g.tiros = 0; Som.toca('arma', .35); }]], fim: () => 'gTiro' },
  gTiro: { s: 'grd_grapple_shoot', e: 'grd_grappled_shoot', dura: 20, ramo: 5, chao: true, ev: [[0, () => { S.g.tiros++; dispara(MIRA_CHAO, [0, 110, 15]); }]], escolhe: (q, ex) => q.tiros > PISTOLA.pente ? 'gRecarga' : q.prox == 'tiro' ? (ex * S.dir < 0 ? 'gTiroTPre' : 'gTiro') : null, fim: () => 'gTiroPos' },
  gRecarga: { s: 'grd_grapple_reload', e: 'grd_grappled_reload', dura: 16, ramo: 99, chao: true, ev: [[1, () => { S.g.tiros = 0; Som.toca('pega', .5); }]], fim: (q, ex) => q.prox == 'tiro' ? (ex * S.dir < 0 ? 'gTiroTPre' : 'gTiro') : 'gTiroPos' },
  gTiroPos: { s: 'grd_grapple_shoot_pst', e: 'grd_grappled_shoot_pst', dura: 13, ramo: 8, chao: true, ev: [], fim: () => 'gEspera' },
  gTiroTPre: { s: 'grd_grapple_shoot_bk_pre', e: 'grd_grappled_shoot_bk_pre', dura: 10, ramo: 99, chao: true, ev: [[0, () => { S.g.tiros = 0; Som.toca('arma', .35); }]], fim: () => 'gTiroT' },
  gTiroT: { s: 'grd_grapple_shoot_bk', e: 'grd_grappled_shoot_bk', dura: 20, ramo: 5, chao: true, ev: [[0, () => { S.g.tiros++; dispara(MIRA_CHAO, [0, -170, 5]); }]], escolhe: (q, ex) => q.tiros > PISTOLA.pente ? 'gRecargaT' : q.prox == 'tiro' ? (ex * S.dir > 0 ? 'gTiroPre' : 'gTiroT') : null, fim: () => 'gTiroTPos' },
  gRecargaT: { s: 'grd_grapple_reload_bk', e: 'grd_grappled_reload_bk', dura: 16, ramo: 99, chao: true, ev: [[1, () => { S.g.tiros = 0; Som.toca('pega', .5); }]], fim: (q, ex) => q.prox == 'tiro' ? (ex * S.dir < 0 ? 'gTiroT' : 'gTiroPre') : 'gTiroTPos' },
  gTiroTPos: { s: 'grd_grapple_shoot_bk_pst', e: 'grd_grappled_shoot_bk_pst', dura: 13, ramo: 8, chao: true, ev: [], fim: () => 'gEspera' },
  gGranada: { s: 'grd_grapple_grenade', e: 'grd_grappled_idle', dura: 21, ramo: 16, chao: true, ev: [[2, () => Som.toca('granada_joga', .6)], [9, () => { const m = osso('hdr'); soltaGranada({ solta: [(m.x - S.x) * S.dir + 160, m.y - S.y, 10, 30] }); }]], fim: () => 'gEspera' },
  gGranadaT: { s: 'grd_grapple_grenade_bk', e: 'grd_grappled_idle', dura: 24, ramo: 18, chao: true, ev: [[2, () => Som.toca('granada_joga', .6)], [9, () => { const m = osso('hdr'); soltaGranada({ solta: [(m.x - S.x) * S.dir - 100, m.y - S.y + 40, 10, 150] }); }]], fim: () => 'gEspera' },
  gSai: { s: 'grd_grapple_pst', dura: 25, ramo: 19, larga: true, vel: [[3, -9], [7, -7], [9, -4], [12, 0]], ev: [[0, () => Som.toca('rolar', .5)]] },
  gSaiFrente: { s: 'grd_grapple_pst2', dura: 18, ramo: 14, larga: true, vel: [[0, 9], [7, 7], [17, 4]], ev: [[0, () => Som.toca('rolar', .5)]] },
  gFuga: { s: 'grd_grapple_buck', dura: 28, ramo: 28, vel: [[13, -9], [18, -7], [21, -4], [24, 0]], ev: [[0, e => { S.g.refem = null; e.est = 'dor'; e.dir = -S.dir; e.vx = 0; e.chao = true; e.an = 'grd_grappled_buck'; e.t = 0; Som.toca('agarra_fim', .7); }], [6, () => { tremor = .12; }]] },
  gGrande: { s: 'lrg_grappled_air', e: 'lrg_grappled_air', dura: 29, ramo: 99, inv: 99, fixa: true, ev: [[1, () => Som.toca('agarra', .7)], [18.5, e => { Som.toca('soco2', .7); Som.toca('agarra_fim', .6); tremor = .2; S.g.refem = null; e.est = 'dor'; e.dir = -S.dir; e.cd = .8; e.an = 'lrg_grappled_air'; e.t = 18.5 / 30; voaShank(-S.dir, 12, 160); }]] },   // os grandes seguram o bote e jogam o Shank

  // inimigo pego no ar e cravado no chão (airgrapples.lua)
  aPega: { s: 'air_grapple_grab', e: 'thrown', dura: 8, ramo: 99, inv: 99, ar: true, maos: true, cai: 'aBate', ev: [], segue: 'aCai' },
  aCai: { s: 'air_grapple_grab_fall_loop', e: 'thrown', dura: 4, ramo: 99, inv: 99, ar: true, maos: true, cai: 'aBate', ev: [], segue: 'aCai' },
  aBate: { s: 'air_grapple_smash', e: 'thrown', dura: 18, ramo: 14, inv: 6, maos: true, ev: [[6, e => { machuca(e, 20, 'soco', true); tremor = .35; larga(e, 160, 4); }]] },

  // chefe (toro_states.lua e grappleresponses_toro.lua): os dois personagens vêm na mesma animação, com origem no chefe
  cSobe: { s: 'tor_grapple_climb', dura: 47, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [29, e => { Som.toca('corte1', .7); sangue(e.x, e.y + 330, e.dir, false); }]], segue: 'cSerra' },
  cSobeT: { s: 'tor_grapple_climb_bk', dura: 43, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)]], segue: 'cSerra' },
  cSerra: { s: 'tor_grapple_saw', dura: 46, ramo: 99, inv: 99, chefe: true, ev: [[3, () => { Som.toca('shank2', .6); Som.toca('serra1', .7); }], ...[14, 16, 18, 20, 22].map(f => [f, e => serraChefe(e, f)]), [45, e => {
    const D = e.dir, x = livreX(e.x, e.x + D * 226, e.y, S.r); soltaChefe(e, 'grapple_knife_pst'); Object.assign(S, { x, y: e.y + 270, dir: D, vx: D * 15 * MPS * .766, vy: 15 * MPS * .643, chao: false, est: 'livre', pulos: 0, inv: .4 }); toca('jump_long'); }]] },
  cFim: { s: 'tor_grapple_saw_finish', dura: 1e9, ramo: 1e9, inv: 1e9, chefe: true, ev: [[1, () => Som.toca('serra2', .8)], ...[10, 13, 16, 19, 22].map(f => [f, e => { sangue(e.x + e.dir * 60, e.y + 320, f % 2 ? 1 : -1, true); Som.toca('serra_hit2', .7); tremor = .25; }]), [27, () => { fim = .01; Som.toca('grande_morte'); }]] },
  cFalha: { s: 'tor_grapple_attempt', dura: 32, ramo: 99, inv: 99, chefe: true, ev: [[18, () => Som.toca('agarra', .7)], [29, () => Som.toca('chefe_grito', .5)], [31, e => { soltaChefe(e, 'grapple_throw_pst'); lancaShank(e, 160, 20, 248, 10, 0); }]] },
  cReversao: { s: 'tor_grapple_reversal', dura: 27, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [24, () => Som.toca('chefe_grito', .5)], [26, e => { soltaChefe(e, 'grapple_reversal_pst'); lancaShank(e, 160, 15, 190, 220, 0); }]] },
  cJoga: { s: 'tor_throw', dura: 36, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [12, () => Som.toca('chefe_grito', .5)], [15, e => { const t = S.t; soltaChefe(e, 'tor_throw', t); lancaShank(e, 20, -15, 190, 60, 15); }]] },
  cBate: { s: 'tor_grapple_charge_hit', dura: 49, ramo: 99, inv: 99, chefe: true, ev: [[1, () => Som.toca('agarra', .7)], [24, () => Som.toca('chefe_grito', .5)], [31, () => { Som.toca('parede', .9); tremor = .5; }], [33, e => { const t = S.t; soltaChefe(e, 'tor_grapple_charge_hit', t); lancaShank(e, 160, 20, 232, 5, 15); }]] }
};
const MIRA_CHAO = { mira: 0, ve: 0, dy: 0 }; let toques = [];
const ritmo = () => toques.filter(t => T - t < 1).length;   // DEFAULT_TRANSITION_MASH_RATE: 3 toques por segundo já é fúria
const H_BACIA = hash('med_plv'), H_REFEM = [-1, 0, 98.7, 0, 1, 11];
function refemM() {   // encaixe do inimigo no quadro atual, em relação ao Shank
  if (S.est == 'agarra' && AGARRA[S.g.m].maos && !S.g.refem?.k.cao) {   // airgrapples já traz o inimigo desenhado (peças med_): a bacia dele dá a posição exata
    const a = animS(); for (let q = Math.min(S.t * a.fps | 0, a.c.length - 1); q >= 0; q--) for (let k = a.o[q], e = k + a.c[q]; k < e; k++) if (a.s[a.y[k]] == H_BACIA) return [1, 0, a.M[k * 6 + 2], 0, 1, a.M[k * 6 + 5] + 11];
  }
  if (S.est == 'agarra' && AGARRA[S.g.m].maos) { const d = osso('hdr'), e = osso('hdl'); return [1, 0, (d.x + e.x - 2 * S.x) / 2 * S.dir, 0, 1, S.y + PES - (d.y + e.y) / 2]; }   // airgrapples só existe para os médios: o cão vai nas mãos
  const a = animS(), n = a.c.length; for (let q = Math.min(S.t * a.fps | 0, n - 1); q >= 0; q--) for (let k = a.o[q], e = k + a.c[q]; k < e; k++) if (a.s[a.y[k]] == H_AGARRA) return a.M.subarray(k * 6, k * 6 + 6);
  return H_REFEM;
}
function sangueDe(e, forte) { sangue(e.x - S.dir * 20, e.y + e.alt * .65, S.dir, forte); }
function machuca(e, dano, som, forte) {   // fere sem soltar
  e.hp -= dano; e.ferido = T; e.barra = 4; vagaHud(e); hits++; hitsT = 1.6; sangueDe(e, forte); if (som == 'corte' || som == 'serra') sangueChao(e.x, e.y + 60); para = forte ? .06 : .03; tremor = Math.max(tremor, forte ? .15 : .06);
  if (som == 'corte') Som.toca(um(['corte1', 'corte2']), .6); else if (som == 'serra') Som.toca(um(['serra_hit1', 'serra_hit2']), .7); else if (som == 'soco') Som.toca(um(['soco', 'soco2']), .6);
  if (e.hp > 0) Som.toca(e.k.cao ? 'cao_dor' : um(['dor1', 'dor2']), .4);
}
function posRefem(e) { const m = refemM(); e.x = S.x + S.dir * m[2]; e.y = S.y - m[5] + 11; }
function larga(e, ang, v, an) {   // EndGrapple + Jump: 90 graus é para cima, 180 é para longe do Shank
  posRefem(e); let x = e.x; for (const w of S.dir > 0 ? parD : parE) if (w.a < e.y + 80 && w.b > e.y + 20 && (w.x - S.x) * S.dir > -5 && (x + S.dir * e.r - w.x) * S.dir > 0) x = w.x - S.dir * (e.r + 1);   // não solta dentro da parede
  const a = ang * Math.PI / 180; e.x = x; e.y = Math.max(e.y, chaoAbaixo(x, Math.max(e.y, S.y) + 60)); e.dir = -S.dir; e.vx = -S.dir * Math.cos(a) * v * MPS; e.vy = Math.sin(a) * v * MPS; e.chao = false; e.m = null; e.voando = true; e.jogado = null; if (S.g) S.g.refem = null;
  if (e.hp <= 0) { e.est = 'morto'; e.morto = 0; tocaI(e, e.k.grande || e.k.cao ? 'morre' : 'voa'); Som.toca(e.k.cao ? 'cao_dor' : e.k.grande ? 'grande_morte' : um(['morte1', 'morte2'])); }
  else { e.est = 'voa'; tocaI(e, an && e.tab.n[an] ? an : 'voa'); }
}
function arremessa(e, ang) {   // o corpo derruba quem estiver no caminho
  machuca(e, 10, 'soco'); larga(e, ang, 12, 'thrown'); if (e.tab.n.thrown) { e.an = ang > 180 ? 'thrown_air' : 'thrown'; e.t = 0; } e.jogado = new Set([e]);
  for (const o of [...ini]) if (!e.jogado.has(o) && o.est != 'morto' && (o.x - S.x) * S.dir > 60 && (o.x - S.x) * S.dir < 200 + o.r && Math.abs(o.y - S.y) < 170) bateCorpo(e, o, 10);
}
function bateCorpo(e, o, dano) { e.jogado.add(o); const D = Math.sign(e.vx) || S.dir; fere(o, { dano, forte: !o.k.grande, tag: 'fallback', granada: true, dir: D }); Som.toca('soco2', .6); }
function soltaRefem() { const e = S.g?.refem; if (!e || S.est != 'agarra') return; const M = AGARRA[S.g.m]; if (M.maos) return larga(e, 160, 4); if (M.chao || M.deitado) return deita(e); S.g.refem = null; e.x = S.x + S.dir * 98.7; if (e.hp <= 0) return larga(e, 160, 4); e.est = 'dor'; e.dir = -S.dir; e.vx = S.dir * 120; tocaI(e, 'dor'); }
function livreX(x0, x, y, r) { const s = Math.sign(x - x0) || 1; for (const w of s > 0 ? parD : parE) if (w.a < y + 80 && w.b > y + 20 && (w.x - x0) * s > -5 && (x + s * r - w.x) * s > 0) x = w.x - s * (r + 1); return x; }
function deita(e) {   // solta o inimigo caído no chão; ele se levanta sozinho
  posRefem(e); S.g.refem = null; e.x = livreX(S.x, e.x, S.y, e.r); e.y = Math.max(S.y, chaoAbaixo(e.x, S.y + 60)); e.dir = -S.dir; e.vx = e.vy = 0; e.chao = true; e.jogado = null; tocaI(e, 'voa'); e.t = 9;
  if (e.hp <= 0) { e.est = 'morto'; e.morto = 0; Som.toca(um(['morte1', 'morte2'])); } else e.est = 'voa';
}
function areaFuria(dx, dy, w, h) {   // o corpo girado acerta quem estiver em volta
  for (const o of [...ini]) if (o != S.g.refem && o.est != 'morto' && Math.abs(o.x - S.x - S.dir * dx) < w / 2 + o.r && o.y < S.y + PES + dy + h / 2 && o.y + o.alt > S.y + PES + dy - h / 2) fere(o, { dano: 7.5, forte: !o.k.grande, tag: 'knockback', granada: true, dir: Math.sign(o.x - S.x) || S.dir });
}
function saiChao(ex) { if (ex) return ex * S.dir < 0 ? 'gSai' : 'gSaiFrente'; return [-224, 224].every(d => chaoAbaixo(S.x + d, S.y) > S.y - 60) ? 'gSai' : 'gSaiFrente'; }
const agarravel = e => e.k.agarravel ? e.k.agarravel(e) : e.chao && !e.dorme && !(e.k.escudo && e.dir == -S.dir && !['dor', 'ataque'].includes(e.est)) && (e.k.chefe ? e.est != 'agarrado' : e.hp > 0 && ['livre', 'ataque', 'dor', 'defende'].includes(e.est) && !invul(e) && !emEstado(e)?.semGarra);
const pousavel = e => !e.k.cao && (agarravel(e) || e.chao && e.hp > 0 && e.est == 'chao');   // cães têm "nopounce"
function pega(ex) { return I.cima ? bote(ex) : investe(ex); }
function investe(ex) { if (ex) S.dir = Math.sign(ex); else { const c = ini.find(e => e.k.chefe && (e.est == 'tonto' || e.convida == 'AGARRE!') && Math.abs(e.y - S.y) < 60 && Math.abs(e.x - S.x) < 170); if (c) S.dir = Math.sign(c.x - S.x) || S.dir; }   // chefe tonto ao lado: vira-se para ele
  S.est = 'investe'; S.g = null; toca('grapple_leap'); Som.toca('salto', .3); }
function passoInveste(ex) {   // knifelunge e grapple_lunge_pst
  const pos = S.an == 'grapple_lunge_pst', f = S.t * 30; if (!S.chao) { S.est = 'livre'; return toca('fall'); }
  S.vx = S.dir * MPS * (pos ? (f < 3 ? 8 : f < 5 ? 5 : 3) : f < 3 ? Math.abs(S.vx) / MPS : 8);
  if (pos ? f < 5 : f >= 1) { const e = ini.filter(e => agarravel(e) && Math.abs(e.y - S.y) < 60 && (e.x - S.x) * S.dir > (e.convida == 'AGARRE!' ? -40 : 10) && (e.x - S.x) * S.dir < 125 + e.r).sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x))[0]; if (e) return agarra(e); }
  if (apertou('pulo')) { S.est = 'livre'; S.pulos = 0; pula(); return toca('jump'); }
  if (!pos && f >= 9) toca('grapple_lunge_pst'); else if (pos && f >= 10) { S.est = 'livre'; toca(ex ? 'run' : 'idle'); }
}

// ---------- bote (guard.lua: targetedjump; grapples.lua: air_grapple_lunge; airgrapples.lua) ----------
function bote(ex) {   // salto mirado: 60 graus a 15 m/s, ou o arco que chega em cima do inimigo mais próximo
  if (ex) S.dir = Math.sign(ex); const lista = d => ini.filter(e => pousavel(e) && (e.x - S.x) * d > 20 && (e.x - S.x) * d < 900 && Math.abs(e.y - S.y) < 420).sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x))[0];
  let e = lista(S.dir); if (!e && !ex && (e = lista(-S.dir))) S.dir *= -1;
  let vy = 1247, vx = 720; if (e) { vy = Math.max(vy, Math.sqrt(2 * GRAV * (Math.max(e.y - S.y, 0) + 200))); const t = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * GRAV * (e.y + 110 - S.y)))) / GRAV; vx = lim((Math.abs(e.x - S.x) - 40) / t, 0, 1150); }
  S.est = 'bote'; S.g = { fase: 'salto', f: 0, vx, feito: true }; S.vx = S.dir * vx; S.vy = vy; S.chao = false; toca('air_grapple_leap'); Som.toca('salto', .5);
}
const alvoBote = (dx, dy, w, h) => ini.filter(e => pousavel(e) && Math.abs((e.x - S.x) * S.dir - dx) < w / 2 + e.r && e.y < S.y + PES + dy + h / 2 && e.y + e.alt > S.y + PES + dy - h / 2).sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x))[0];
const alvoCaca = () => ini.filter(e => !e.chao && e.hp > 0 && !e.k.chefe && e.tab.n.thrown && !e.jogado && ['voa', 'dor'].includes(e.est) && (e.x - S.x) * S.dir > -60 && (e.x - S.x) * S.dir < 320 && e.y < S.y + 150 && e.y > S.y - 360).sort((a, b) => Math.hypot(a.x - S.x, a.y - S.y) - Math.hypot(b.x - S.x, b.y - S.y))[0];
function mergulha(e) { S.est = 'bote'; S.g = { fase: 'mergulho', alvo: e, feito: true }; toca('air_grapple_lunge'); }
function caca(e) { S.est = 'bote'; S.g = { fase: 'caca', alvo: e, feito: true }; toca('air_grapple_dive'); Som.toca('salto2', .4); }
function agarraNoAr() {   // no ar: pega quem está voando; caindo com o botão seguro, dá o bote em quem está embaixo
  if (!(apertos.agarrar > 0 || I.agarrar)) return false; const novo = apertos.agarrar > 0, v = alvoCaca();
  if (v || novo && I.baixo) { apertos.agarrar = 0; caca(v); return true; }
  const e = S.vy < 0 && alvoBote(80, -100, 240, 120); if (!e) return false; apertos.agarrar = 0; mergulha(e); return true;
}
function passoBote(dt, ex) {
  const q = S.g, f = S.t * 30;
  if (q.fase == 'rola') { S.vx = S.dir * 768; if (!S.chao) { S.est = 'livre'; return toca('fall'); } if (f >= 18 || f >= 8 && (ex * S.dir < 0 || ['pulo', 'faca', 'serra', 'tiro', 'granada', 'agarrar', 'rolar'].some(k => apertos[k] > 0))) { S.est = 'livre'; toca(ex ? 'run' : 'idle'); } return; }
  const pousa = () => { const e = alvoBote(60, 60, 280, 240); if (e) return agarraChao(e); q.fase = 'rola'; S.pulos = 0; toca('land_roll'); Som.toca('rolar', .5); };
  if (q.fase == 'caca') {
    if (S.chao) { S.est = 'livre'; S.pulos = 0; return toca('land'); } if (f >= 12) { S.est = 'livre'; return toca('air_grapple_dive_pst'); }
    const e = q.alvo, a = e && !e.chao && e.hp > 0 ? lim(Math.atan2(e.y + 60 - S.y - PES, Math.max((e.x - S.x) * S.dir, 1)), -1.4, .5) : -.524; S.vx = S.dir * 12 * MPS * Math.cos(a); S.vy = 12 * MPS * Math.sin(a) + GRAV * dt;
    const g = ini.find(e => !e.chao && e.hp > 0 && !e.k.chefe && e.tab.n.thrown && ['voa', 'dor'].includes(e.est) && Math.abs(e.x - S.x - S.dir * 30) < 60 + e.r && e.y < S.y + 170 && e.y + e.alt > S.y + 40);
    if (g) { prende(g); S.vy = 0; Som.toca('agarra', .7); golpeAgarra('aPega'); } return;
  }
  if (q.fase == 'mergulho') {
    const e = q.alvo, r = Math.max(.6, 4 - f) / 30; if (!pousavel(e)) { S.est = 'livre'; return toca('fall'); }
    if (f >= 4 || S.chao && f > 1) return Math.abs(e.x - S.x) < 280 && Math.abs(e.y - S.y) < 260 ? agarraChao(e) : S.chao ? pousa() : (S.est = 'livre', toca('fall'));
    S.vx = lim((e.x - S.dir * 18.7 - S.x) / r, -1900, 1900); S.vy = lim((e.y - S.y) / r, -1600, 600) + GRAV * dt; return;
  }
  q.f += dt * 30; if (S.chao && q.f > 2) return pousa();
  if (S.parede && q.f > 3) { S.est = 'livre'; S.pulos = 0; return toca('fall'); }
  S.vx = S.dir * q.vx; if (S.an == 'air_grapple_leap' && f >= 7) toca('air_grapple_leap_apex'); else if (S.an == 'air_grapple_leap_apex' && f >= 24) toca('air_grapple_leap_pst');
  if (S.vy < 0) { const e = alvoBote(80, -100, 240, 120); if (e) return mergulha(e); }
  if (q.f >= 7 && ['pulo', 'faca', 'serra', 'tiro', 'granada'].some(k => apertos[k] > 0)) { S.est = 'livre'; S.pulos = 0; }   // qualquer golpe aéreo corta o salto
}
function prende(e) { S.vx = 0; S.est = 'agarra'; S.g = { refem: e, golpes: 0, tiros: 0, prox: null, tempo: 0, feito: true }; e.est = 'agarrado'; e.vx = e.vy = 0; e.jogado = null; toques.length = 0; }
function agarraChao(e) {
  if (e.k.pega) return e.k.pega(e, true); if (e.k.chefe) return agarraChefe(e, true); prende(e); S.x = e.x - S.dir * 18.7; S.y = e.y; S.vy = 0; S.chao = true; S.pulos = 0; S.g.fx = e.x; Som.toca('agarra', .7); golpeAgarra(e.k.grande ? 'gGrande' : 'gPega');
}
function proxChao(q, e, ex) {
  const k = q.prox, tras = ex * S.dir < 0; if (!k) return null;
  if (k == 'faca') return e.hp <= 0 || q.golpes > 2 && ritmo() < 3 ? 'gFim' : q.golpes > 2 ? 'gFuriaPre' : 'gFaca';
  if (k == 'serra') return 'gSerra'; if (k == 'tiro') return tras ? 'gTiroTPre' : 'gTiroPre'; if (k == 'pulo') return saiChao(ex);
  if (k == 'granada' && S.granadas > 0) return tras ? 'gGranadaT' : 'gGranada';
  q.prox = null; return null;
}

// ---------- chefe: só pode ser escalado quando está tonto; fora disso ele se solta ----------
function agarraChefe(e, doAr) {
  const tonto = e.est == 'tonto', tras = (S.x - e.x) * e.dir < 0; if (!tonto) e.dir = Math.sign(S.x - e.x) || e.dir;
  poeNoChefe(e); golpeAgarra(tonto ? (tras ? 'cSobeT' : 'cSobe') : doAr ? 'cReversao' : 'cFalha');
}
function poeNoChefe(e) { prende(e); S.x = livreX(e.x, e.x + e.dir * 100, e.y, S.r); S.y = e.y; S.vy = 0; S.chao = true; S.pulos = 0; S.dir = -e.dir; }
function pegaShank(e, m) { e.dir *= -1; poeNoChefe(e); golpeAgarra(m); }   // tor_throw e tor_grapple_charge_hit começam com o chefe virando
const pegavel = parede => !(S.inv > 0) && !['rolar', 'morto', 'agarra', 'preso', 'sobe', 'beiral', 'cabo', parede ? '' : 'parede', 'poste', 'gancho', 'corrida', 'rampa'].includes(S.est) && !S.d && !(S.est == 'bote' && S.g.fase != 'salto' && S.g.fase != 'rola');
function soltaChefe(e, an, t = 0) { S.g.refem = null; if (e.hp <= 0) return tonteia(e); e.est = 'dor'; e.an = an; e.t = t; e.vx = 0; e.cd = 1; }
function serraChefe(e, f) {
  e.hp = Math.max(0, e.hp - porDif(25, 15)); e.barra = 4; vagaHud(e); hits++; hitsT = 1.6; sangue(e.x + e.dir * 40, e.y + 330, f % 4 ? 1 : -1, true); Som.toca(um(['serra_hit1', 'serra_hit2']), .7); if (f == 14) Som.toca('chefe_dor'); tremor = .3;   // GRAPPLE_SAW_DMG = 25, 5 vezes
  if (e.hp <= 0) golpeAgarra('cFim');
}
function voaShank(D, v, ang) { const a = ang * Math.PI / 180; S.dir = -D; doi('voa', 'fall_back'); S.vx = -D * Math.cos(a) * v * MPS; S.vy = Math.sin(a) * Math.abs(v) * MPS; S.chao = false; }
function lancaShank(e, ang, v, dx, dy, dano) {
  const D = e.dir; S.x = livreX(e.x, e.x + D * dx, e.y, S.r); S.y = e.y + dy; voaShank(D, v, ang); Som.toca('soco2', .7); Som.toca(um(['shank1', 'shank2'])); tremor = .3;
  if (dano) { perde(dano * porDif(1, 2.25)); Tela.golpe = .33; hits = 0; sangue(S.x, S.y + 100, D, true); if (S.hp <= 0) morre(); }
}
function tonteia(e) { e.est = 'tonto'; e.tonto = 0; e.vx = 0; e.an = e.hp > 0 ? 'wall_hit' : 'dazed_loop_pre'; e.t = 0; Som.toca('chefe_dor'); mostra(e.hp > 0 ? 'Ele ficou tonto: agarre!' : 'Agarre para acabar com ele!', 2.5); }
function passoTonto(e, dt, acabou) {
  const f = e.t * 30; e.tonto += dt; e.vx = e.an == 'wall_hit' && f >= 3 && f < 10 ? e.dir * (f < 8 ? 6 : 3) * MPS : 0;
  if (acabou) { e.an = e.hp > 0 ? 'wall_hit_loop' : 'dazed_loop'; e.t = 0; }
  if (e.hp > 0 && e.tonto > porDif(3.6, 1.6)) { e.est = 'dor'; e.an = 'wall_hit_pst'; e.t = 0; e.cd = .3; }   // GRAPPLE_OPP_TIME = 3
}
function passoChefe(e, ad, lado, vivo) {
  if (e.t >= e.tab.n[e.an].dur) e.t = 0; e.dir = lado; e.vx = 0; if (!vivo) return tocaI(e, 'parado', true);
  if (e.cd < 0 && S.est != 'agarra') {
    const F = e.fase || 0, i = F == 0 && ad <= 320 ? 0 : F == 1 ? (ad <= 384 ? 1 : 2) : F == 2 && ad <= 768 ? 3 : F == 3 && ad <= 448 ? 4 : -1;
    if (i >= 0) { e.fase = (F + 1) % 4; e.g = e.k.atq[i]; e.sub = 0; e.an = e.g.anims[0]; e.t = 0; e.feito = false; e.corre = 0; e.socou = false; e.est = 'ataque'; if (i == 3) Som.toca('chefe_grito'); return; }
  }
  if (ad > (e.vai ? 192 : 320)) { e.vai = true; e.vx = lado * porDif(5, 6) * MPS; tocaI(e, 'anda', true); } else { e.vai = false; tocaI(e, 'parado', true); }
}

function ataqueChefe(e, dt, a, acabou, dx, dy, vivo) {   // devolve true quando o golpe já tratou do movimento
  const g = e.g, ativo = e.sub == g.i, fr = e.t / a.dur, forca = porDif(1, 2.25); e.vx = 0; if (DIF == 2 && CHEFE_DIFICIL[e.an]) e.t += dt * (CHEFE_DIFICIL[e.an] - 1);
  if (g.chute && ativo) e.vx = e.dir * MPS * (e.t * 30 < 2 ? 4 : e.t * 30 < 8 ? 2 : 0);
  if (g.garra) {   // throw_lunge e tor_grapple_charge
    const q = e.t * 30, f = dx * e.dir, r = g.garra == 'cBate'; if (ativo) e.vx = e.dir * MPS * (r ? (q < 10 ? 12 : q < 14 ? 3 : 0) : q >= 10 && q < 15 ? 8 : 0);
    if (ativo && (acabou || r && e.parede) && vivo && f > 20 && f < 437 && S.y < e.y + 224 && S.y > e.y - 116 && pegavel()) { pegaShank(e, g.garra); return true; }
    if (r && e.sub == 2 && !e.feito) { e.feito = true; Som.toca('chefe_grito', .5); if (vivo && f > -30 && f < 385 && dy < 400) fereShank(g.dano * forca, e.dir, 'fallback'); }
  }
  if (g.carga && ativo) {   // corre até bater na parede, e aí fica tonto
    e.vx = e.dir * 8.5 * MPS; e.corre += dt; if (e.parede && e.parede.s == e.dir) { e.dir *= -1; Som.toca('parede', .9); tremor = .6; tonteia(e); e.vy = Math.max(e.vy - GRAV * dt, -1700); move(e, dt); return true; }
    if (e.t >= a.dur && e.corre < 10) e.t = 0;
  }
  if (ativo && !e.feito && !g.garra && (g.carga || fr >= (g.em ?? .35))) {
    const f = dx * e.dir;
    if (vivo && f > -(g.tras || 40) && f < g.alc && dy > -130 && dy < (g.baixo ? 50 : 130)) { e.feito = true; fereShank(g.dano * forca, e.dir, g.forte ? 'fallback' : ''); }
    else if (!g.carga && fr > (g.ate || .6)) e.feito = true;
    if (g.baixo && !e.socou) { e.socou = true; Som.toca('parede', .9); tremor = .5; }
  }
  if (acabou && !(g.carga && ativo && e.t < a.dur)) { if (g.anims[e.sub + 1]) { e.sub++; e.t = 0; e.an = g.anims[e.sub]; } else { e.est = 'livre'; e.cd = porDif(1, 0); } }
  return false;
}
function agarra(e) {
  if (e.k.pega) return e.k.pega(e, false);
  if (e.k.chefe) return agarraChefe(e, false);
  let x = S.x; for (const w of S.dir > 0 ? parD : parE) if (w.a < S.y + 80 && w.b > S.y + 20 && (w.x - S.x) * S.dir > 0 && (x + S.dir * (100 + e.r) - w.x) * S.dir > 0) x = w.x - S.dir * (100 + e.r);   // abre espaço junto da parede
  S.x = x; prende(e); Som.toca('agarra', .7); golpeAgarra('pega');
}
function golpeAgarra(m) {
  m = GOLPE_NOVO(m); const M = AGARRA[m], q = S.g; if (AGARRA[q.m]?.viraFim) S.dir *= -1; q.m = m; q.n = 0; q.prox = null; if (M.vira) S.dir *= -1; toca(M.s); const e = q.refem;
  if (e) { if (M.e) { e.an = M.e; e.t = 0; } if (M.larga) deita(e); else if (!M.chefe) posRefem(e); }
  if (['faca', 'gFaca', 'furiaGolpe'].includes(m)) { q.golpes++; q.tempo = 0; } else if (m == 'furia') q.golpes = 2;
}
function passoAgarra(dt, ex) {
  const q = S.g, m0 = q.m, M = AGARRA[m0], f = S.t * 30, pronto = ['pega', 'espera', 'faca'].includes(m0); let e = q.refem;
  if (e && e.est != 'agarrado') { S.est = 'livre'; return toca(S.chao ? 'idle' : 'fall'); }   // foi atingido por outra coisa
  if (M.cai && S.chao) return golpeAgarra(M.cai);
  if (M.ar) { if (m0 == 'puloJoga' && f > 2 && f < 10) S.vy = GRAV * dt; } else if (M.vel) { let v = 0; for (const [k, n] of M.vel) if (f >= k) v = n; S.vx = S.dir * v * MPS; } else S.vx = 0;
  while (S.est == 'agarra' && q.m == m0 && q.n < M.ev.length && f >= M.ev[q.n][0]) { const v = M.ev[q.n++]; if (q.refem || v[0] < 7) v[1](q.refem); }
  if (S.est != 'agarra' || q.m != m0) return; e = q.refem;
  if (e) { if (M.fixa) S.x = q.fx - S.dir * refemM()[2]; if (!M.chefe) posRefem(e); if (m0 != 'faca') q.tempo += dt; }
  for (const k of ['faca', 'serra', 'tiro', 'granada', 'pulo', ...(e ? [] : ['rolar', 'agarrar'])]) if (apertou(k)) { q.prox = k; if (k == 'faca') { toques.push(T); if (toques.length > 9) toques.shift(); } }
  if (pronto && e) {
    if (f < M.ramo) return; const tras = ex && Math.sign(ex) != S.dir, k = q.prox, med = !e.k.grande && !e.k.cao;
    if (e.k.cao) return golpeAgarra(tras ? 'jogaTras' : 'joga');   // os cães só podem ser arremessados
    if (k == 'faca') return golpeAgarra(I.baixo ? 'facaCima' : ex ? (e.k.grande ? 'fugaGrande' : tras ? 'jogaTras' : 'joga') : q.golpes > 1 || e.hp <= 0 ? (e.k.grande ? 'facaGrande' : e.hp > 0 && ritmo() >= 3 ? 'furia' : 'facaFim') : 'faca');
    if (k == 'serra') return golpeAgarra(I.baixo ? 'serraCima' : 'serra');
    if (k == 'tiro') return golpeAgarra('tiro');
    if (k == 'granada' && S.granadas > 0) return golpeAgarra('granada');
    if (k == 'pulo' && med) return golpeAgarra('puloPre');
    q.prox = null; if (e.hp > 0 && q.tempo > 2) return golpeAgarra(e.k.grande ? 'fugaGrande' : 'fuga');   // GRAPPLE_BREAK_TIME
    if (f >= M.dura) golpeAgarra('espera'); return;
  }
  if (e && f >= M.ramo) { const n = M.escolhe?.(q, ex) || M.chao && proxChao(q, e, ex); if (n) return golpeAgarra(n); }
  if (M.ar && !e && S.chao) { S.est = 'livre'; S.pulos = 0; return toca('land'); }
  if (!e && f >= M.ramo && q.prox) {
    const k = q.prox; S.est = 'livre'; if (ex) S.dir = Math.sign(ex); S.pulos = 0;
    if (S.est == 'livre' && M.fimProprio) return M.fimProprio(k, ex);
    if (!S.chao) return k == 'pulo' ? (pula(11.5 * MPS, 'salto2'), S.pulos = 1, toca('dbl_jump')) : k == 'tiro' ? atira('ar') : k == 'granada' ? (toca('fall'), jogaGranada()) : k == 'faca' ? ataca('arFaca') : k == 'serra' ? ataca('arSerra') : toca('fall');
    return k == 'pulo' ? (pula(), toca('jump')) : k == 'rolar' ? rola(ex) : k == 'agarrar' ? pega(ex) : k == 'tiro' ? atira() : k == 'granada' ? (toca('idle'), jogaGranada()) : ataca(k);
  }
  if (f < M.dura) return; if (M.segue) { if (M.segue == 'puloJoga' && ex) S.dir = Math.sign(ex); return golpeAgarra(M.segue); }
  if (e && M.livra) { S.g.refem = null; S.est = 'livre'; S.pulos = 0; toca('idle'); e.dir = -S.dir; e.x = livreX(S.x, S.x + S.dir * 98.7, S.y, e.r); return vai(e, 'tropeca'); }
  if (e && M.fim) return golpeAgarra(M.fim(q, ex));
  if (e) { S.g.refem = null; e.est = 'livre'; e.dir = -S.dir; e.cd = .5; e.x = S.x + S.dir * 98.7; S.est = 'dor'; S.d = null; S.fila = []; S.vx = -S.dir * 160; return toca('impact1'); }   // o inimigo escapou
  S.est = 'livre'; S.pulos = 0; toca(S.chao ? 'idle' : 'fall');
}
// ---------- granadas (props/grenade.lua e grenade_stategraph.lua) ----------
const MAXG = 5, GRANADA = { dano: 50, raio: 175, vida: 2, grav: 9.8 * MPS * 2, chao: .5, lado: .75, parede: .75 };
function jogaGranada() {
  if (S.granadas < 1) { if (T > (S.semG || 0)) { S.semG = T + 1; Som.toca('quica1', .5); } return; }
  ataca(!S.chao ? 'arGranada' : I.cima ? 'granadaCima' : eixo && Math.abs(S.vx) > 300 ? 'granadaCorre' : 'granada');
}
function soltaGranada(g) {
  if (S.granadas < 1) return; const [dx, dy, v, ang] = g.solta, a = ang * Math.PI / 180; S.granadas--;
  let x = S.x + S.dir * dx; const D = dx < 0 ? -S.dir : S.dir; for (const w of D > 0 ? parD : parE) if (w.a < S.y + dy && w.b > S.y + dy && (w.x - S.x) * D > 0 && (x - w.x) * D > -20) x = w.x - D * 20;   // não nasce dentro da parede
  granadas.push({ x, y: S.y + dy, vx: S.dir * v * MPS * Math.cos(a), vy: v * MPS * Math.sin(a), r: 16, alt: 32, chao: false, t: 0, dir: S.dir });
}
function passoGranada(o, dt) {
  o.t += dt; if (!o.chao) o.vy = Math.max(o.vy - GRANADA.grav * dt, -1700); const vx = o.vx, vy = o.vy; move(o, dt);
  if (o.parede && Math.abs(vx) > 1) { o.vx = -vx * GRANADA.parede; Som.toca(um(['quica1', 'quica2', 'quica3']), .4); }
  if (o.chao && vy < -MPS) { o.vy = -vy * GRANADA.chao; o.vx *= GRANADA.lado; if (o.vy > MPS) { o.chao = false; o.y += 1; } else o.vy = 0; Som.toca(um(['quica1', 'quica2', 'quica3']), .4); }
  else if (o.chao) o.vx *= Math.max(0, 1 - 3 * dt);
  if (naFatal(o)) o.fora = true;
  else if (o.t >= GRANADA.vida || ini.some(e => e.hp > 0 && Math.abs(e.x - o.x) < 25 + e.r && o.y + 41 > e.y && o.y - 9 < e.y + e.alt)) explode(o);
}
function explode(o) {
  o.fora = true; const y = o.y + 16, R = GRANADA.raio; fx.push({ boom: true, x: o.x, y, t: 0, dura: 1.5 }); Som.toca(um(['explode1', 'explode2', 'explode3']), .8);
  for (const e of [...ini]) if (e.est != 'morto' && Math.abs(e.x - o.x) < R + e.r && y + R > e.y && y - R < e.y + e.alt) fere(e, { dano: GRANADA.dano, forte: true, tag: 'granada', granada: true, dir: Math.sign(e.x - o.x) || o.dir });
  for (const q of objs) if (alvoObj(q) && Math.abs(q.x - o.x) < R + q.def.w / 2 && Math.abs(q.y + (q.def.meio ?? q.def.h / 2) - y) < R + q.def.h / 2) setTimeout0(() => { if (alvoObj(q)) q.def.bate(q, Math.sign(q.x - o.x) || 1); });
  tremor = Math.max(tremor, .5); Tela.cinza = .5; mancha('grenades_ground', o.x, y);
}
function acertaInimigos(g) {
  if (g.solta) return soltaGranada(g);
  let L = ini.filter(e => { const dx = (e.x - S.x) * S.dir; return e.est != 'morto' && e.est != 'chao' && dx > -50 && dx < g.alc + e.r && Math.abs(e.y + e.alt / 2 - S.y - 80) < 170; });
  for (const e of L) fere(e, g); bateObjetos(g);
  if (g.roda) for (const e of [...ini]) if (e.est != 'morto' && e.est != 'chao' && !L.includes(e) && (e.x - S.x) * -S.dir > 0 && (e.x - S.x) * -S.dir < g.alc * .8 + e.r && Math.abs(e.y + e.alt / 2 - S.y - 80) < 170) fere(e, { ...g, dir: -S.dir });   // o giro da machete também pega quem está atrás
}
function fere(e, g) {
  const D = g.dir || S.dir, tag = g.tag || (g.tiro ? 'tiro' : ''); if (e.est == 'morto' || !e.k.chefe && invul(e)) return;
  if (e.dorme) { acorda(e); e.dir = -D || e.dir; } if (e.k.recebe) return e.k.recebe(e, g, D);
  if (!g.granada && !e.k.chefe && (e.est == 'defende' || e.k.escudo && e.est == 'livre') && e.dir == -D) { Som.toca('bloqueio', .6); vai(e, 'bloqueou'); para = g.tiro ? 0 : .04; return; }   // bloqueado: nenhum dano
  e.ferido = T; if (/erra/.test(S.g?.k) && !g.tiro && !g.granada || g.forte && !g.granada) sangueChao(e.x, e.y + 60); e.hp -= g.dano * (g.tiro ? e.k.multT || 1 : tag == 'granada' ? e.k.multG || 1 : 1); e.barra = 4; vagaHud(e); hits++; hitsT = 1.6;
  if (!g.tiro && !g.granada && !g.doze) Som.toca(somArma(S.g?.k, true) || /achete/.test(S.g?.k) ? 'machete_hit' : /erra/.test(S.g?.k) ? um(['serra_hit1', 'serra_hit2']) : um(['corte1', 'corte2']), .6);
  sangue(e.x - (g.tiro ? D * e.r * .5 : 0), g.y ?? e.y + e.alt * .6, D, g.forte || e.hp <= 0); if (!g.tiro) { para = g.forte ? .09 : .05; tremor = Math.max(tremor, g.forte ? .2 : .08); }
  if (e.k.chefe) {   // no original ele só morre na motosserra: fica tonto até ser agarrado
    if (e.hp <= 0) { e.hp = 0; if (!['agarrado', 'tonto'].includes(e.est)) tonteia(e); }
    else if (g.granada && !['agarrado', 'tonto'].includes(e.est)) { e.est = 'dor'; tocaI(e, 'dor'); Som.toca('chefe_dor'); }   // só a granada interrompe o chefe
    return;
  }
  if (e.est == 'segura') { if (e.hp > 0) return; const s = S, h = donoDe(e); if (h) { vezDe(h); S.g = null; S.est = 'livre'; S.inv = .3; toca('idle'); vezDe(s); } }
  if (e.hp <= 0) {
    const cai = !e.chao || ['granada', 'popup', 'fallback', 'popback'].includes(tag) && e.est != 'chao', deitado = e.est == 'chao';
    if (cai) reage(e, tag, D); else if (!deitado) { e.vx = D * 230; tocaI(e, g.tiro ? 'morreTiro' : 'morre'); } e.m = null; e.est = 'morto'; e.morto = 0; e.voando = !e.chao;
    Som.toca(e.k.cao ? 'cao_dor' : e.k.moca ? 'moca_morte' : e.k.grande ? 'grande_morte' : um(['morte1', 'morte2'])); return;
  }
  if (!emEstado(e)?.abs) reage(e, tag, D);   // AbsorbHitEvents: sente o dano e continua o golpe
  Som.toca(e.k.cao ? 'cao_dor' : e.k.moca ? um(['moca_dor1', 'moca_dor2']) : um(['dor1', 'dor2']), .4);
}
// ---------- reações do Shank (shank/events.lua e hitresponse.lua) ----------
// a: animação; v: [quadro, m/s para trás]; livre: quadro em que volta a obedecer
const DOI = {
  '': { a: () => um(['impact1', 'impact2']), livre: 8 }, gut_hit: { a: () => 'impact3', v: [[0, 4], [16, 0]], livre: 16 }, stagger: { a: () => 'stumble_hit', v: [[2, 4], [10, 0]], livre: 18 },
  knockback: { a: () => 'knockback_hit', v: [[0, 8], [6, 6], [11, 3], [20, 0]], livre: 18 }, knockup: { a: () => 'uppercut_hit', v: [[0, 4], [6, 0]], livre: 16 }, chama: { a: () => 'torched', v: [[0, 1]], livre: 28 }, chutaCao: { a: () => 'grappled_dog_kickup_shank', v: [[1, 6], [10, 0]], livre: 20 }
};
const VOA = { popup: [98, 15], popback: [160, 10], fallback: [160, 10], fallback_invincible: [160, 10] }, VOA_AR = { knockback: [160, 9], knockup: [110, 15], popup: [98, 15] };
function doi(tag, an) { const D = DOI[tag] || DOI['']; S.est = 'dor'; S.fila = []; S.d = { ar: tag == 'voa', v: D.v, livre: D.livre, t: 0 }; toca(tag == 'voa' ? an : D.a()); }
function passoDor(dt, ex) {
  const d = S.d, f = S.t * 30, quer = ['pulo', 'faca', 'serra', 'tiro', 'granada', 'agarrar', 'rolar'].some(k => apertos[k] > 0), livra = an => { S.d = null; S.est = 'livre'; if (an) toca(an); }; d.t += dt * 30;
  if (d.ar) {   // voando
    if (S.chao && d.t > 2) { d.ar = false; d.chao = 1; S.vx = 0; S.inv = Math.max(S.inv, 16 / 30); return toca('fall_down'); }
    const p = S.parede; if (p && !d.bateu && Math.abs(d.vx || 0) > 5 * MPS) { d.bateu = true; perde(10); S.vx = 0; S.vy = Math.min(S.vy, 0); Som.toca('parede', .8); tremor = .3; if (S.hp <= 0) return morre(); return toca('wall_hit'); }   // bater na parede custa 10 de vida
    d.vx = S.vx; if (d.t > 26 && quer) { S.inv = Math.max(S.inv, .3); S.pulos = 0; livra('recover'); } return;
  }
  if (d.chao) {   // caído: 16 quadros sem poder ser ferido, 36 no chão e levanta
    S.vx = 0; if (d.chao == 1 && f >= 52) { d.chao = 2; S.inv = Math.max(S.inv, .5); return toca('getup'); }
    if (d.chao == 2 && (f >= 23 || f >= 10 && (quer || ex))) livra(ex ? null : 'idle'); return;
  }
  if (!S.chao) { if (f >= d.livre) livra('fall'); return; }
  if (/^torched/.test(S.an)) { S.vx = 0; if (S.t >= animS().dur) { if (S.an == 'torched_pst') return livra('idle'); toca(S.an == 'torched' ? 'torched_loop' : 'torched_pst'); } return; }   // fire_hit: em chamas, sem controle
  let v = 0; if (d.v) for (const [k, n] of d.v) if (f >= k) v = n; S.vx = -S.dir * v * MPS;
  if (f >= d.livre && (quer || ex) || S.t >= animS().dur) livra(ex ? null : 'idle');
}
// guarda: segurar Rolar parado. Balas são travadas, golpes de inimigos médios são aparados, os dos grandes desequilibram; chefes e explosões passam
function guarda() { S.est = 'guarda'; S.fila = []; toca('guard'); }
function passoGuarda(ex) {
  const q = S.t * 30, bateu = S.an == 'guard_block'; S.vx *= .86; if (bateu && q < 6) return;
  if (['pulo', 'faca', 'serra', 'tiro', 'granada', 'agarrar'].some(k => apertos[k] > 0)) { S.est = 'livre'; return; }
  if (!I.rolar) { S.est = 'livre'; return toca('guard_out'); } if (ex) return rola(ex);
  if (bateu || S.an == 'guard' && q >= 7) toca('guard_idle');
}
function defende(dir, e) {
  if (!e || e.k?.chefe) return false; Som.toca('bloqueio', .6);
  if (e == 'bala' || e.k.cao || !e.k.grande && !e.tab.n.grappled_parried) { S.vx = dir * (e == 'bala' ? 2 : 5) * MPS; toca('guard_block'); return true; }
  if (e.k.grande) { S.dir = -dir; doi('stagger'); return true; }
  S.dir = -dir; S.g = null; prende(e); e.dir = dir; Som.toca('contra', .8); golpeAgarra('apara'); return true;
}
function fereShank(dano, dir, tag = '', ang, vel, quem) {
  if (S.inv > 0 || ['rolar', 'morto', 'sobe', 'beiral', 'preso'].includes(S.est) || fim) return false;
  if (S.est == 'guarda' && defende(dir, quem)) return true;
  if (S.est == 'bote' && (['mergulho', 'caca'].includes(S.g.fase) || S.g.f < 7)) return false;
  if (S.est == 'agarra') { if (S.t * 30 < (AGARRA[S.g.m].inv || 0)) return false; soltaRefem(); }
  if (S.est == 'ataque' && !S.g.feito) { const g = COMBO[S.g.k][S.g.passo]; if (g.solta) soltaGranada(g); }   // no original a granada sai mesmo que o golpe seja interrompido
  const forte = !!VOA[tag] || tag == 'knockback' || tag == 'knockup';
  if (dano) { perde(dano); Tela.golpe = .33; tremor = forte ? .25 : .12; para = .04; hits = 0; Som.toca('soco'); Som.toca(um(['shank1', 'shank2'])); sangue(S.x, S.y + 100, dir, forte); if (S.hp <= 0) return morre(); }
  if (S.est == 'dor' && S.d?.chao == 1) return true;   // já está no chão
  S.dir = -dir; const lanca = S.chao ? VOA[tag] : VOA[tag] && ang ? [ang, vel] : VOA_AR[tag] || [140, 10];
  if (lanca) { const a = (ang ?? lanca[0]) * Math.PI / 180, v = vel ?? lanca[1]; doi('voa', tag == 'popup' ? um(['fall_up', 'fall_up2']) : 'fall_back'); S.vx = -dir * Math.cos(a) * v * MPS; S.vy = Math.sin(a) * v * MPS; S.chao = false; if (tag == 'fallback_invincible') S.inv = .8; }
  else doi(tag);
  return true;
}
function morre() { S.d = null; S.hp = 0; S.est = 'morto'; S.vx = 0; S.mortes++; toca('death'); S.espera = 1.8; return true; }
function cai() { perde(40); Tela.golpe = .33; Som.toca(Rot.ativo && Rot.moedor(S) ? 'shank_moido' : 'shank2'); if (Rot.ativo && Rot.moedor(S)) { Som.toca('moedor', .7); for (let i = 0; i < 4; i++) sangue(S.x + ale(-60, 60), S.y + ale(40, 160), um([-1, 1]), true); } tremor = .3; if (S.hp <= 0) { if (S.est != "morto") S.mortes++; return Rot.recomeca(); } Object.assign(S, { x: volta.x, y: volta.y, vx: 0, vy: 0, est: 'livre', d: null, g: null, inv: 1.5, chao: true }); toca('getup'); mostra('Você caiu'); }
function pula(v = 11.5 * MPS, som = 'salto') { S.vy = v; S.chao = false; Som.toca(som, .4); }

function passoShank(dt) {
  S.t += dt; if (S.inv > 0) S.inv -= dt; if (S.ta > 0) S.ta -= dt;
  let a = animS(), acabou = S.t >= a.dur, ex = eixo; const ar = !S.chao;
  if (COOP && S.est == 'morto') return passoCaido(dt); if (fim || S.semControle) { ex = 0; for (const k in apertos) apertos[k] = 0; for (const k in I) I[k] = false; } if (apertou('trocaP')) trocaArma('P'); if (apertou('trocaT')) trocaArma('T'); if (S.chao) S.longo = 0;
  if (S.est == 'morto') { S.vx = 0; S.vy -= GRAV * dt; move(S, dt); S.espera -= dt; if (S.espera < 0) return Rot.recomeca(); return; }
  if (S.anda) return passeia(dt);
  if (S.est == 'preso') { if (!S.g || S.g.e.est != 'segura') { S.est = 'livre'; toca('idle'); } else { S.vx = S.vy = 0; return; } }   // quem manda é passoPreso
  if (S.est == 'sobe') {   // subir a beirada
    const k = Math.min(1, S.t / .3); S.x = S.de.x + (S.para.x - S.de.x) * k * k; S.y = S.de.y + (S.para.y - S.de.y) * Math.min(1, k * 1.5);
    if (k >= 1) { S.est = 'livre'; S.chao = true; S.vy = 0; S.pulos = 0; toca('idle'); } return;
  }
  if (S.est == 'beiral') {
    const k = Math.min(.9999, S.t / .6) * 3, i = k | 0, f = k - i, A = S.rota[i], B = S.rota[i + 1]; S.x = A[0] + (B[0] - A[0]) * f; S.y = A[1] + (B[1] - A[1]) * f;
    if (S.t >= .6) { [S.x, S.y] = S.rota[3]; S.est = 'livre'; S.chao = true; S.pulos = 0; toca('idle'); } return;
  }
  if (S.est == 'carga' || S.carregando) { if (passoCarga(dt, ex)) return; } if (COOP && S.est == 'livre' && !S.semControle && (S.chao ? cruzaJ() || ['faca', 'serra', 'agarrar'].some(k => apertos[k] > 0 && (k == 'faca' && reanima() || dupla(k)) && (apertos[k] = 0, true)) : apertos.pulo > 0 && S.pulos < 2 && pulaNoParceiro() && (apertos.pulo = 0, true)));
  if (passoMov(dt, ex)) return;
  if (S.solta > 0) S.solta -= dt;
  if (S.est == 'parede') {
    const w = S.par; S.vx = 0; S.dir = w.s; const contra = ex * w.s > .2;
    if (apertou('agarrar')) { S.dir = -w.s; S.x -= w.s * 3; S.pulos = 0; S.solta = .2; return bote(-w.s); }
    if (apertou('pulo')) { S.est = 'livre'; S.folego = .55; Som.toca('parede', .5); if (contra || I.cima) { pula(14.5 * MPS, 'salto'); S.solta = .2; toca('wall_climb_jump'); } else { S.dir = -w.s; S.vx = S.dir * 620; S.presoT = .22; pula(11.3 * MPS); toca('wall_jump'); } S.pulos = 0; }
    else {
      if (S.folego > 0 && (contra || I.cima)) { S.folego -= dt; S.vy = 720; if (S.an != 'wall_run') toca('wall_run'); } else { S.folego = 0; S.vy = I.baixo ? -768 : -240; if (S.an != 'wall_slide_idle') toca('wall_slide_idle'); }
      S.x = w.x - w.s * (S.r + .5); const o = { ...S, vx: w.s * 120 }; move(o, dt); S.y = o.y; S.vy = o.vy;
      if (o.chao) { S.chao = true; S.est = 'livre'; S.vy = 0; toca('land'); }
      else if (contra && contornaBeiral(w)) return;
      else if (!agarraBeira(w) && (!o.parede || ex * w.s < -.4)) { S.est = 'livre'; S.pulos = 1; toca('fall'); if (!o.parede && S.vy > 0) S.vy = 600; }
    }
    return;
  }
  if (S.est == 'dor' && S.d) passoDor(dt, ex);
  else if (S.est == 'dor') { if (S.chao) S.vx *= Math.max(0, 1 - 5 * dt); if (acabou) { if (S.fila.length && S.chao) toca(S.fila.shift()); else if (!S.fila.length) { S.est = 'livre'; S.inv = .5; toca(S.chao ? 'idle' : 'fall'); } } }
  else if (S.est == 'rolar') { S.vx = S.dir * 768; if (acabou) { S.est = 'livre'; toca('idle'); } }
  else if (S.est == 'bebe') passoBebe(); else if (S.est == 'guarda') passoGuarda(ex);
  else if (S.est == 'atira') passoAtira(ex);
  else if (S.est == 'investe') passoInveste(ex);
  else if (S.est == 'bote') passoBote(dt, ex);
  else if (S.est == 'coop') passoDupla(dt, ex);
  else if (S.est == 'agarra') passoAgarra(dt, ex);
  else if (S.est == 'ataque') {
    const q = S.g, L = COMBO[q.k], g = L[q.passo], fr = S.t / a.dur, noAr = q.k.startsWith('ar');
    for (const k of ['faca', 'serra', 'tiro', 'granada']) if (apertou(k)) q.prox = k;
    if (!q.feito && q.sub == g.i && fr >= g.em) { q.feito = true; acertaInimigos(g); }
    if (S.chao) S.vx = g.corre ? S.dir * 768 : g.av && q.sub == g.i && fr < .4 ? S.dir * g.av : 0; else S.vx += (ex * 500 - S.vx) * Math.min(1, dt * 5);
    if (noAr && S.vy < 0 && !g.solta) S.vy = Math.max(S.vy, -260);
    const livre = q.feito && (q.sub > g.i || fr >= .5);
    if (livre && q.prox == 'faca' && S.chao && S.hp < .7 * HP && vidas.length && apanha()) return;
    if (livre && apertou('rolar') && S.chao) rola(ex); else if (livre && S.chao && apertou('agarrar')) pega(ex); else if (livre && !S.chao && agarraNoAr());
    else if (livre && S.chao && apertou('pulo')) { S.est = 'livre'; pula(); toca('jump'); }
    else if (livre && q.prox) {
      let p = pesada(noAr ? 'ar' + q.prox[0].toUpperCase() + q.prox.slice(1) : q.prox); if (GOLPES_P[p] && q.k == p + 'Corre' && ex) p = q.k; if (ex) S.dir = Math.sign(ex);
      if (q.prox == 'granada') { q.prox = null; jogaGranada(); }
      else if (q.prox == 'tiro') atira(); else if (p == q.k && q.passo + 1 < L.length) ataca(p, q.passo + 1); else if (p != q.k || !noAr) ataca(p); else q.prox = null;
    } else if (acabou || (noAr && S.chao)) { if (!(noAr && S.chao) && g.anims[q.sub + 1]) { q.sub++; toca(g.anims[q.sub]); } else { S.est = 'livre'; toca(S.chao ? 'idle' : 'fall'); } }
  } else {   // livre
    if (S.presoT > 0) { S.presoT -= dt; ex = 0; } else if (ex) S.dir = Math.sign(ex);
    S.corr = Math.abs(ex) > .7 && S.chao ? S.corr + dt : ar ? S.corr : 0;
    const v = !S.chao && S.longo && Math.abs(S.vx) > 1 && ex * S.vx >= 0 ? Math.sign(S.vx) * S.longo : ex * (S.corr > .45 ? 768 : 576); if (!(S.presoT > 0)) S.vx += (v - S.vx) * Math.min(1, dt * (S.chao ? 16 : 9));
    if (S.chao) {
      if (I.baixo && S.solo?.tag & 8 && apertou('pulo')) { S.y -= 40; S.chao = false; S.solta = .3; toca('fall'); }
      else if (apertou('pulo')) { S.pulos = 0; S.folego = .55; pula(); toca('jump'); }
      else if (apertou('rolar')) rola(ex); else if (I.rolar && !ex) guarda(); else if (apertou('agarrar')) pega(ex);
      else if (apertou('faca')) { if (!apanha()) ataca('faca'); } else if (apertou('serra')) ataca('serra'); else if (apertou('tiro')) atira(); else if (apertou('granada')) jogaGranada();
      else if (Math.abs(S.vx) > 60 && !(S.parede && S.parede.s == Math.sign(S.vx))) { const n = Math.abs(S.vx) > 660 ? 'sprint' : 'run'; if (S.an != n) toca(n); }
      else if (!(S.an == 'idle' || (['land', 'getup', 'pistol_out2', 'guard_out'].includes(S.an) && !acabou))) toca('idle');
    } else {
      if (agarraNoAr());
      else if (apertou('pulo') && S.pulos < 1) { S.pulos++; pula(11.5 * MPS, 'salto2'); toca('dbl_jump'); }
      else if (apertou('faca')) ataca('arFaca'); else if (apertou('serra')) ataca('arSerra'); else if (apertou('tiro')) atira('ar'); else if (apertou('granada')) jogaGranada();
      else if (S.vy > 0 && !I.pulo && S.vy > 520 && S.pulos == 0 && S.an == 'jump') S.vy = 520;
      if (S.est == 'livre') {
        if (acabou && S.an == 'jump') toca('jump_apex'); else if (S.vy < -350 && !['fall', 'dbl_jump'].includes(S.an) && !(S.an == 'recover' && !acabou)) toca('fall'); else if (acabou && S.an == 'dbl_jump') toca('fall');
        const w = S.parede;
        if (w && !(S.solta > 0) && ex * w.s > .2) { if (!agarraBeira(w) && !w.nc && w.b > S.y + 120 && w.a < S.y + 60) { S.est = 'parede'; S.par = w; S.longo = 0; toca('wall_run'); return; } }
        if (!(S.solta > 0) && prendeMov(ex)) return;
      }
    }
  }
  if (S.est == 'sobe' || S.est == 'beiral') return;
  S.vy = Math.max(S.vy - GRAV * dt, -1700); move(S, dt);
  if (ar && S.chao) { S.pulos = 0; S.folego = .55; Som.toca('cair', .4); if (S.est == 'livre') toca(Math.abs(S.vx) > 100 ? 'run' : 'land'); }
  if (!S.chao && S.est == 'livre' && (S.an == 'run' || S.an == 'sprint')) toca('fall');
}
function rola(ex) {   // esquiva do original: deslize para a frente ou para trás; sem direção, guarda
  if (!ex && S.chao) return guarda(); const tras = ex * S.dir < 0; if (ex) S.dir = Math.sign(ex); S.est = 'rolar'; Som.toca('rolar', .5); toca(tras ? 'guard_deak_bk' : 'guard_deak_frwd');
}
function agarraBeira(w) {   // topo da parede ao alcance das mãos e com chão por cima
  const d = w.b - S.y; if (w.nc || d < 20 || d > 175 || S.vy > 900) return false;
  const c = chaos.find(c => Math.abs(altura(c, w.x) - w.b) < 4 && w.x + w.s * 20 > c.x1 && w.x + w.s * 20 < c.x2); if (!c) return false;
  S.est = 'sobe'; S.dir = w.s; S.de = { x: S.x, y: S.y }; S.para = { x: w.x + w.s * 36, y: w.b }; S.vx = S.vy = 0; toca('climb'); return true;
}

function contornaBeiral(w) {   // teto curto por cima da parede: sai por fora e sobe para a borda
  const topo = S.y + S.alt, t = tetos.find(t => topo > t.y1 - 40 && topo <= t.y1 + 12 && S.x > t.x1 && S.x < t.x2 && t.x2 - t.x1 < 260); if (!t) return false;
  const b = (w.s > 0 ? parD : parE).find(b => (w.x - b.x) * w.s > 0 && (w.x - b.x) * w.s < 260 && Math.abs(b.a - t.y1) < 20 && !b.nc && chaos.some(c => Math.abs(altura(c, b.x) - b.b) < 6 && b.x + w.s * 36 > c.x1 && b.x + w.s * 36 < c.x2)); if (!b) return false;
  S.est = 'beiral'; S.dir = w.s; S.vx = S.vy = 0; const f = b.x - w.s * (S.r + 8); S.rota = [[S.x, S.y], [f, S.y], [f, b.b - 60], [b.x + w.s * 36, b.b]]; toca('platform_up'); return true;
}

// ---------- inimigos ----------
// golpes, defesa e movimento: inimigos.js
const naFatal = o => Rot.ativo ? Rot.fatal(o) : o.y < -900 || NIVEL.fatal.some(f => o.x > f[0] && o.x < f[2] && o.y > f[1] && o.y < f[3]);

// ---------- efeitos ----------
function sangue(x, y, dir, forte) { if (fx.length > 40) fx.shift(); fx.push({ s: um(forte ? ['BSpray1', 'Bspray2'] : ['BSpray5', 'BSpray6', 'BSwipe']), x, y, dir, t: 0 }); }

// ---------- regras da fase ----------
const CAM_CHEFE = { Type: 'PushBossCamera', maxzoom: 1 };
function passo(dt) { passo0(dt); vezDe(J1); }
function passo0(dt) {
  T += dt; Tela.passa(dt); if (avisoT > 0) avisoT -= dt; if (dicaT > 0) dicaT -= dt; if (tremor > 0) tremor -= dt; if (hitsT > 0 && (hitsT -= dt) <= 0) hits = 0;
  if (combo.n) { const r = HUDO.sprites[134].rot, s = combo.q >= r.out; combo.q += dt * 30; if (!s) combo.q = Math.min(combo.q, r.out - 1); else if (combo.q >= 21) combo.n = 0; }
  for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < (f.dura || .4));
  if (para > 0) { para -= dt; return; }
  if (Rot.ativo && Rot.lento) { Rot.acumL = (Rot.acumL || 0) + 1; if (Rot.acumL % 2) return; }
  if (Rot.ativo && Rot.sim < 1) { if ((Rot.simT -= dt) < 0) Rot.sim = 1; else if ((Rot.simA = (Rot.simA || 0) + Rot.sim) < 1) return; else Rot.simA -= 1; }   // SetSimSpeed   // nearDeathStart: câmera lenta à beira do moedor
  vezGrupo -= dt; vezTiro -= dt; passoJogs(dt); if (COOP && Rot.recomecou) { Rot.recomecou = false; return; } for (const e of ini) { vezDe(alvoDe(e)); passoInimigo(e, dt); } vezDe(lider()); for (const o of granadas) passoGranada(o, dt); granadas = granadas.filter(o => !o.fora); passoObjetos(dt); passoFogo(dt); if (Rot.ativo) { Chuva.passo(dt); Rot.passo(dt); } ini = ini.filter(e => !e.fora);
  if (!COOP && S.cura?.t > 0) { S.cura.t -= dt; if (S.hp > 0) S.hp = Math.min(HP, S.hp + .3 * HP * dt / .5); } if (faseAtual == '1a') dicas1a();   // garrafa: 30% da vida em meio segundo
  for (const b of balas) passoBala(b, dt); balas = balas.filter(b => b.t < 1);
  if (!COOP && naFatal(S)) cai();
  if (!COOP && S.chao && S.est == 'livre' && chaoAbaixo(S.x - 60, S.y) > S.y - 30 && chaoAbaixo(S.x + 60, S.y) > S.y - 30) volta = { x: S.x, y: S.y };
  if (Rot.ativo) { if (Rot.acabou) { rodando = false; Rot.acabou = false; proximaFase(); return; } return Rot.camera(dt); }
  for (const o of ondas) if (!o.ok && S.x > o.r[0] - 20 && S.x < o.r[0] + o.r[2] + 20 && S.y + 160 > o.r[1] && S.y < o.r[1] + o.r[3]) {
    o.ok = true; if (Math.abs(o.r[0] - 36161) < 10) pede = '1a_04';   // StartActions da primeira leva
    for (const e of o.L) cria(tipoDe(e.t), e.x, e.y, e.t).onda = o;
    if (o.lim) { trava = { a: Math.min(o.lim[0], S.x - 100), b: Math.max(o.lim[1], S.x + 100), onda: o }; }
  }
  if (trava) { S.x = lim(S.x, trava.a + 40, trava.b - 40); if (trava.onda && !ini.some(e => e.onda == trava.onda && e.hp > 0)) { trava = null; mostra('Siga em frente'); } }
  if (!vistas.has('1a_03') && S.x > 5488 - S.r && S.x < 5660 + S.r && S.y < 1070) { vistas.add('1a_03'); pede = '1a_03'; }   // seção "Front of Bar"
  for (const [x, n] of PISTAS_1A) if (!vistas.has(n) && S.x > x) { vistas.add(n); Musica.toca(n); }
  if (!faseChefe) for (let j = BOSS_1A - 1; j > Rot.idx; j--) { const [, , a, b, w, h] = PONTOS_1A[j]; if (S.x > a - S.r && S.x < a + w + S.r && S.y + 160 > b && S.y < b + h) { Rot.idx = j; salvaPonto(j); break; } }
  if (!faseChefe && !porta && S.x > 41546 && S.y > 224) porta = dt;   // 1a-06_animatic: a tela escurece por 1 s e entra o filme
  if (porta && !faseChefe && (porta += dt) > 1) {   // elratonIntroOver: Shank e o chefe já aparecem no ringue
    soltaRefem(); faseChefe = true; if (Rot.idx != BOSS_1A) { Rot.idx = BOSS_1A; salvaPonto(BOSS_1A); } ini = []; balas = []; granadas = []; Object.assign(S, { x: 46351, y: 640, vx: 0, vy: 0, est: 'livre', d: null, g: null, dir: 1 }); toca('idle'); volta = { x: 46351, y: 640 }; trava = { a: 45760, b: 47296 };
    cria('chefe', 47150, 640).cd = 1.5; Rot.salta = true; porta = 0; if (!Rot.denovo) pede = '1a_06'; mostra('O falso Açougueiro', 3);
  }
  if (fim) { fim += dt; if (fim > 3.5) { rodando = false; concluida(); } }   // só chega aqui se o vídeo não abrir
  for (const q of NIVEL.cams) { const d = S.x > q.r[0] && S.x < q.r[0] + q.r[2] && S.y + PES > q.r[1] && S.y + PES < q.r[1] + q.r[3], i = Rot.cams.indexOf(q.c); if (d && i < 0) Rot.cams.push(q.c); else if (!d && i >= 0) Rot.cams.splice(i, 1); }
  if (faseChefe && Rot.cams.at(-1) != CAM_CHEFE) Rot.cams = [CAM_CHEFE]; Rot.camera(dt);
}

const PISTAS_1A = [[9145, '1-A_Calm'], [18706, '1-A_Build'], [39908, '1-A_Climax']];   // MusicCue das seções After Bar, Pre Bridge e Boss

// ---------- cenário: blocos carregados só perto da câmera ----------
const BL = 2048, blocos = []; let nBlocos = 0;
function montaCenario() { for (const b of blocos) b.img = null; blocos.length = 0; for (const c of NIVEL.camadas) c.B = c.b.map(([i, j]) => { const b = { c, x: c.x0 + i * BL * c.ex, y: c.topo - j * BL * c.ey, w: Math.min(BL, c.w - i * BL), h: Math.min(BL, c.h - j * BL), url: `${EST}camadas/${NIVEL.nome}/blocos/${c.nome}_${i}_${j}.webp`, img: null, pronto: false }; blocos.push(b); return b; }); FRENTE = NIVEL.acoes ? 0 : 2; let ceu = true; for (const c of NIVEL.camadas) { if (c.id < 0 && c.rx == 1 || c.id > 0) ceu = false; c.ceu = ceu; } }
// Câmera em perspectiva, como no original (medida no vídeo): com zoom 0,8 fica a 800 unidades do plano do jogo; aproximar é andar em profundidade.
// Camadas com largura própria já vêm compensadas para o zoom 0,8. Cada uma desliza conforme a fração do percurso da câmera na fase.
function lente(c, vx, vy, z = Z) {
  const [lw, lh, p] = c.prof, LW = NIVEL.larg, LH = NIVEL.alto; let sx = z, sy = z;
  if (p) { sx = 640 / (640 / z + p) * (LW + 2 * p) / lw; sy = 360 / (360 / z + p) * (LH + 2 * p) / lh; }   // cada camada é esticada para cobrir justo o percurso da câmera na sua profundidade (conferido na lua e no céu da 2a e na malha de todas as fases)
  return { sx, sy, l: vx / (LW - 1280 / z) * (lw - 1280 / sx), b: vy / (LH - 720 / z) * (lh - 720 / sy) };
}
function cuidaBlocos() {
  for (const c of NIVEL.camadas) c.lente = lente(c, cam.x, cam.y);
  for (const b of blocos) {
    const q = b.c.lente, x = q.sx * (b.x - q.l), w = b.w * b.c.ex * q.sx, y = 720 - q.sy * (b.y - q.b), h = b.h * b.c.ey * q.sy, gira = !!b.c.periodo, perto = gira || x < 1280 + 1300 && x + w > -1300 && y < 720 + 1500 && y + h > -1500, longe = !gira && (x > 1280 + 2600 || x + w < -2600 || y > 720 + 2800 || y + h < -2800);
    if (perto && !b.img) { const i = b.img = new Image(); i.src = b.url; i.decode().then(() => { if (b.img == i) { b.q = 1; b.img = tingeBloco(b, i); b.pronto = true; } }).catch(() => { if (b.img == i) console.error('bloco não abriu', b.url); }); }
    else if (longe && b.img) { b.img = null; b.pronto = false; }
  }
}
// cor e transparência por região (fim do .slev): [contraste, brilho, saturação, alfa, r, g, b, brilho que a camada espalha]
const NEUTRO = [1, 1, 1, 1, 1, 1, 1, 0];
function tomDa(id, x = cam.x + 640 / Z, y = cam.y + 360 / Z) {
  let v = NEUTRO;
  for (const t of NIVEL.tons || []) if (t.c == id) { const [a, b, c, d] = t.f, [e, f, g, h] = t.d, r = (x, i, o) => i == o ? 1 : lim((x - o) / (i - o), 0, 1); if (x < a || x > c || y < b || y > d) continue; const w = Math.min(r(x, e, a), r(x, g, c)) * Math.min(r(y, f, b), r(y, h, d)); v = v.map((q, i) => q * (1 - w) + (i == 7 ? 1 : q) * t.v[i] * w); }
  return v;
}
const neutro = v => v[0] > .99 && Math.abs(v[2] - 1) < .02 && [4, 5, 6].every(i => Math.abs(v[i] * v[1] - 1) < .01), temFiltro = 'filter' in CanvasRenderingContext2D.prototype;
function aplicaTom(v, semSat) {   // tudo o que já está em cx: contraste (mistura com cinza médio), brilho e cor (multiplica até 1, clareia acima), saturação
  if (neutro(v)) return; const k = v[0], s = v[2], m = [4, 5, 6].map(i => v[i] * v[1]), t = cx.canvas, W = t.width, H = t.height, cor = f => `rgb(${m.map(x => Math.round(255 * f(x)))})`;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (k < .99) { cx.fillStyle = `rgba(128,128,128,${1 - k})`; cx.fillRect(0, 0, W, H); }
  if (m.some(x => x < .99)) { cx.globalCompositeOperation = 'multiply'; cx.fillStyle = cor(x => Math.min(1, x)); cx.fillRect(0, 0, W, H); }
  if (m.some(x => x > 1.01)) { cx.globalCompositeOperation = 'color-dodge'; cx.fillStyle = cor(x => x > 1 ? 1 - 1 / x : 0); cx.fillRect(0, 0, W, H); }
  if (!semSat && s < .99) { cx.globalCompositeOperation = 'saturation'; cx.globalAlpha = 1 - s; cx.fillStyle = '#808080'; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
  if (!semSat && s > 1.01 && temFiltro) { cx.globalCompositeOperation = 'copy'; cx.filter = `saturate(${s})`; cx.drawImage(t, 0, 0); cx.filter = 'none'; }
  cx.globalCompositeOperation = 'source-over'; base();
}
// Cada camada tem o seu tom, pintado uma vez ao carregar o bloco; o céu recebe o seu ao ser desenhado e os personagens (camada 101) são pintados à parte.
function tingeBloco(b, i) {
  const c = b.c, sx = c.ex, y = b.y - b.h * c.ey / 2, N = 16, v = 1280 / lente(c, 0, 0, .8).sx, lw = c.prof[0], meio = x => lw - v < 100 ? cam.x + 640 / Z : (x - v / 2) / (lw - v) * (NIVEL.larg - 1600) + 800;
  const L = Array.from({ length: N + 1 }, (_, j) => { const v = tomDa(c.id, meio(b.x + b.w * sx * j / N), y); return { k: Math.min(1, v[0]), s: v[2], m: [4, 5, 6].map(q => v[q] * v[1]) }; });
  const q = 1, cor = !c.ceu, tem = f => cor && L.some(f), K1 = tem(o => o.k < .99), S1 = tem(o => o.s < .99), S2 = temFiltro && tem(o => o.s > 1.01), M1 = tem(o => o.m.some(x => x < .99)), D1 = tem(o => o.m.some(x => x > 1.01));
  if (q == 1 && !K1 && !S1 && !S2 && !M1 && !D1) return i;
  const t = document.createElement('canvas'), W = t.width = Math.max(1, Math.round(b.w * q)), H = t.height = Math.max(1, Math.round(b.h * q)), g = t.getContext('2d'); b.q = q;
  if (S2) for (let j = 0, a = 0; j < N; j++) { const s = Math.max(1, (L[j].s + L[j + 1].s) / 2), r = j < N - 1 ? Math.max(1, (L[j + 1].s + L[j + 2].s) / 2) : 0; if (Math.abs(r - s) < .005) continue; const x = Math.round(W * a / N), e = Math.round(W * (j + 1) / N) - x; g.filter = s > 1.005 ? `saturate(${s})` : 'none'; g.drawImage(i, x / q, 0, e / q, b.h, x, 0, e, H); a = j + 1; } else g.drawImage(i, 0, 0, b.w, b.h, 0, 0, W, H);
  g.filter = 'none'; if (K1 || S1 || M1 || D1) {
    const faz = (op, f) => { const G = g.createLinearGradient(0, 0, W, 0); L.forEach((o, j) => G.addColorStop(j / N, f(o))); g.globalCompositeOperation = op; g.fillStyle = G; g.fillRect(0, 0, W, H); }, rgb = (o, f) => `rgb(${o.m.map(x => Math.round(255 * f(x)))})`;
    if (K1) faz('source-atop', o => `rgba(128,128,128,${1 - o.k})`); if (M1) faz('multiply', o => rgb(o, x => Math.min(1, x))); if (D1) faz('color-dodge', o => rgb(o, x => x > 1 ? 1 - 1 / x : 0)); if (S1) faz('saturation', o => `rgba(128,128,128,${Math.max(0, 1 - o.s)})`);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(i, 0, 0, b.w, b.h, 0, 0, W, H);
  }
  return t;
}
const APARTE = [0, 0].map(() => document.createElement('canvas').getContext('2d')); let telaP = null;
function abreAparte(v = tomDa(101)) {   // o que tem tom próprio e fica por cima de outras coisas
  if (neutro(v)) return;
  const g = APARTE[0], c = g.canvas; if (c.width != tela.width || c.height != tela.height) for (const q of APARTE) { q.canvas.width = tela.width; q.canvas.height = tela.height; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); telaP = cx; cx = g; base();
}
function fechaAparte(v = tomDa(101)) {
  if (!telaP) return; const forte = v[2] > 1.01 && temFiltro, g = APARTE[1], a = APARTE[0].canvas; cx = g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; if (forte) g.filter = `saturate(${v[2]})`; g.drawImage(a, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  aplicaTom(v, forte); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(a, 0, 0); g.globalCompositeOperation = 'source-over';
  cx = telaP; telaP = null; cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(g.canvas, 0, 0); base();
}
// O céu dos ficheiros da 1a não traz o sol que se vê no jogo publicado: desenhado aqui, no mesmo lugar e tamanho.
const lugarSol = () => { const X = vis.x + 640 / Z, q = lim((X - 8192) / 14261, 0, 1); return [632 - 54.5 * q - Math.max(0, X - 22453) * .0017, 172 + 58 * q]; };   // medido no vídeo em três pontos da fase
function clarao1a() {   // a luz do sol apaga a cidade mais distante
  const [x, y] = lugarSol(), d = cx.createRadialGradient(x, y, 60, x, y, 210); d.addColorStop(0, 'rgba(255,225,140,.6)'); d.addColorStop(1, 'rgba(255,190,80,0)'); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = d; cx.fillRect(0, 0, 1280, 420); cx.globalCompositeOperation = 'source-over';
}
function pintaSol() {
  cx.globalCompositeOperation = 'multiply'; cx.fillStyle = 'rgb(255,208,165)'; cx.fillRect(0, 0, 1280, 720); cx.globalCompositeOperation = 'source-over'; const [x, y] = lugarSol(), k = 1 + .12 * lim((y - 172) / 58, 0, 1), d = cx.createRadialGradient(x, y, 80, x, y, 520); d.addColorStop(0, 'rgba(255,150,40,.5)'); d.addColorStop(.3, 'rgba(255,120,10,.3)'); d.addColorStop(1, 'rgba(255,100,0,0)');
  cx.globalCompositeOperation = 'lighter'; cx.fillStyle = d; cx.fillRect(0, 0, 1280, 720); cx.globalCompositeOperation = 'source-over';
  const s = cx.createRadialGradient(x, y, 0, x, y, 124 * k); s.addColorStop(0, '#fffbe6'); s.addColorStop(.7, '#fff7d2'); s.addColorStop(.8, 'rgba(255,246,190,.75)'); s.addColorStop(1, 'rgba(255,225,120,0)'); cx.fillStyle = s; cx.fillRect(x - 170, y - 170, 340, 340);
}
function desenhaCamadas(frente) {
  if (!frente) Brilho.comeca();
  const K0 = K / Z; cx.setTransform(K0, 0, 0, K0, 0, 0); let g = null, chave = '', primeiro = true; const fecha = () => { if (g) { if (primeiro) aplicaTom(g); else fechaAparte(g); primeiro = false; cx.setTransform(K0, 0, 0, K0, 0, 0); } g = null; };
  for (const c of NIVEL.camadas) if ((c.id > FRENTE) == frente) { if (c.ceu || g) { const v = c.ceu ? tomDa(c.id) : null, k = v ? neutro(v) ? 'n' : v.slice(0, 7).map(q => q.toFixed(2)).join() : ''; if (k != chave) { fecha(); chave = k; if (k) { g = v; if (!primeiro) { abreAparte(v); cx.setTransform(K0, 0, 0, K0, 0, 0); } } } }   // céu: camadas seguidas com o mesmo tom são tingidas juntas
    const alfa = c.id > 0 ? tomDa(c.id)[3] : 1; if (alfa < .01) continue; cx.globalAlpha = alfa; const q = lente(c, vis.x, vis.y); if (Brilho.ligado) Brilho.camada(c, q, alfa); for (const b of c.B) {
    if (!b.pronto) continue; const w = b.w * c.ex * q.sx, h = b.h * c.ey * q.sy, y = 720 - q.sy * (b.y - q.b), P = (c.periodo || 0) * q.sx; let x = q.sx * (b.x - q.l); if (y > 720 || y + h < 0) continue;
    if (P) { x = (x - T * (c.vel || 0) * q.sx) % P; if (x > 0) x -= P; for (; x < 1280; x += P) if (x + w > 0) { cx.drawImage(b.img, x, y, w + 1, h); nBlocos++; } continue; }   // LoopLayer: repete sem fim
    if (x > 1280 || x + w < 0) continue;
    // só a parte visível do bloco: menos trabalho para a GPU dos portáteis
    const ex = c.ex * q.sx, ey = c.ey * q.sy, a = Math.max(0, -x / ex | 0), d = Math.min(b.w, Math.ceil((1280 - x) / ex) + 1), e = Math.max(0, -y / ey | 0), f = Math.min(b.h, Math.ceil((720 - y) / ey) + 1);
    if (d > a && f > e) { cx.drawImage(b.img, a * b.q, e * b.q, (d - a) * b.q, (f - e) * b.q, x + a * ex, y + e * ey, (d - a) * ex, (f - e) * ey); nBlocos++; }
  } if (faseAtual == '1a') { if (c.id == -10) pintaSol(); if (c.id == -8) clarao1a(); } }
  cx.globalAlpha = 1; fecha();
  base();
}
// ---------- marcas no chão (SpawnSplat) e corpos ----------
let manchas = [], corpos = [];
const MANCHA = {}, SANGUE_CHAO = [1, 2, 3, 4].map(n => 'blood_ground_' + n), imagemTela = n => MANCHA[n] ||= Object.assign(new Image(), { src: 'cenas/tela/' + n + '.webp' });
for (const n of [...SANGUE_CHAO, 'grenades_ground', 'smashed_ground1', 'smashed_ground2', 'bordas', 'fraco', 'golpe']) imagemTela(n);
function mancha(n, x, y) { const c = chaoAbaixo(x, y); if (c < y - 260) return; if (manchas.length >= 60) manchas.shift(); manchas.push({ i: imagemTela(n), x, y: c, z: ale(.9, 1.1), g: ale(-.07, .07), e: um([-1, 1]) }); }
const sangueChao = (x, y, dx = 0) => mancha(um(SANGUE_CHAO), x + dx + ale(-15, 15), y);
function deixaCorpo(e) { const a = e.tab.n[e.an]; if (!a || !e.chao || e.k.pinta) return; if (corpos.length >= 12) corpos.shift(); corpos.push({ e, a, x: e.x, y: e.y, t: 0 }); }
function pintaManchas() {
  for (const m of manchas) { const x = tx(m.x), y = ty(m.y); if (x < -250 || x > VW + 250 || y < -80 || y > VH + 80 || !m.i.naturalWidth) continue; const w = m.i.naturalWidth, h = m.i.naturalHeight; cx.save(); cx.translate(x, y + 2); cx.rotate(m.g); cx.scale(m.z * m.e, m.z); cx.drawImage(m.i, -w / 2, -h / 2); cx.restore(); }
  for (const c of corpos) { if (Math.abs(c.x - vis.x - VW / 2) > VW) continue; const e = c.e, m = [(DIREITA.test(e.an) ? e.dir : -e.dir) * K, 0, tx(c.x) * K, 0, K, (ty(c.y) - (e.k.cao ? 80 : 91)) * K]; desenhaAnim(cx, e.tab, c.a, c.a.c.length - 1, m); base(); }
}
// redflash (tints.lua): vermelho somado à figura, sobe em 0,05 s e some em 0,2 s
const FIG = document.createElement('canvas').getContext('2d');
function piscaVermelho(tab, a, q, m, t) {
  const A = .5 * (t < .05 ? t / .05 : (.2 - t) / .15); if (A <= .02) return; const L = 900 * K | 0, H = 800 * K | 0, c = FIG.canvas; if (c.width != L || c.height != H) { c.width = L; c.height = H; }
  const ox = m[2] - L / 2, oy = m[5] - H * .55, n = [...m]; n[2] -= ox; n[5] -= oy; FIG.setTransform(1, 0, 0, 1, 0, 0); FIG.globalCompositeOperation = 'source-over'; FIG.clearRect(0, 0, L, H); desenhaAnim(FIG, tab, a, q, n);
  FIG.setTransform(1, 0, 0, 1, 0, 0); FIG.globalCompositeOperation = 'source-in'; FIG.fillStyle = '#ff1010'; FIG.fillRect(0, 0, L, H);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = A; cx.drawImage(c, ox, oy); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; base();
}
// ---------- efeitos de tela inteira: brilho (bloom), bordas, clarão do golpe, vida baixa e morte ----------
// Cada camada espalha um tanto da sua luz (céu do frigorífico: 1); o que está à frente dela tapa. Feito em 320x180.
const Brilho = {
  g: document.createElement('canvas').getContext('2d'), ligado: false,
  comeca() {
    this.ligado = NIVEL.camadas.some(c => (c.b0 = tomDa(c.id)[7]) > .02); if (!this.ligado) return; const g = this.g, t = g.canvas; if (t.width != 320) { t.width = 320; t.height = 180; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 320, 180); g.fillStyle = '#000'; g.setTransform(.25, 0, 0, .25, 0, 0); this.tem = false;
  },
  camada(c, q, alfa) {
    const g = this.g, d = Math.min(1, c.b0), P = (c.periodo || 0) * q.sx; if (!this.tem && d <= .02) return;
    for (const b of c.B) { if (!b.pronto) continue; const w = b.w * c.ex * q.sx, h = b.h * c.ey * q.sy, y = 720 - q.sy * (b.y - q.b); let x = q.sx * (b.x - q.l); if (y > 720 || y + h < 0) continue; if (P) { x = (x - T * (c.vel || 0) * q.sx) % P; if (x > 0) x -= P; }
      do { if (x < 1280 && x + w > 0) { if (this.tem) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = alfa; g.drawImage(b.img, x, y, w, h); } if (d > .02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = d * alfa; g.drawImage(b.img, x, y, w, h); if (c.b0 > 1.5) g.drawImage(b.img, x, y, w, h); this.tem = true; } } x += P; } while (P && x < 1280);
    }
  },
  figura(tab, a, q, m) { if (!this.ligado || !this.tem) return; const g = this.g, k = 320 / tela.width; g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; const n = nPecas; desenhaAnim(g, tab, a, q, [m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k, m[5] * k]); nPecas = n; g.setTransform(.25, 0, 0, .25, 0, 0); },
  soma() {
    if (!this.ligado || !this.tem) return; const b = LUZ[1], a = LUZ[0]; Tela.tamanhos(); b.globalCompositeOperation = 'source-over'; b.fillStyle = '#000'; b.fillRect(0, 0, 80, 45); b.drawImage(this.g.canvas, 0, 0, 80, 45); b.globalCompositeOperation = 'color-burn'; b.fillStyle = '#999'; b.fillRect(0, 0, 80, 45); Tela.clareia(b); a.globalCompositeOperation = 'copy'; a.drawImage(b.canvas, 0, 0, 320, 180);
    cx.save(); cx.globalAlpha = .6; cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = true; cx.globalCompositeOperation = 'lighter'; cx.drawImage(a.canvas, 0, 0, tela.width, tela.height); cx.restore();
  }
};
const LUZ = [0, 0].map(() => document.createElement('canvas').getContext('2d'));
const Tela = {
  golpe: 0, cinza: 0, tiro: 0, forca: .8, limiar: .5,   // medidos no vídeo do jogo original
 
  zera() { this.golpe = this.cinza = this.tiro = 0; manchas = []; corpos = []; },
  passa(dt) { if (fx.some(f => f.fogo && f.t < .1)) this.tiro = .1; for (const k of ['golpe', 'cinza', 'tiro']) if (this[k] > 0) this[k] -= dt; },
  semCor(a) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'saturation'; cx.globalAlpha = a; cx.fillStyle = '#808080'; cx.fillRect(0, 0, tela.width, tela.height); cx.restore(); },
  clareia(b) { b.globalCompositeOperation = 'saturation'; b.globalAlpha = .7; b.fillStyle = '#808080'; b.fillRect(0, 0, 80, 45); b.globalAlpha = 1; },   // o halo é quase branco
  tamanhos() { const [a, b] = LUZ; if (a.canvas.width != 320) { a.canvas.width = 320; a.canvas.height = 180; b.canvas.width = 80; b.canvas.height = 45; for (const g of LUZ) g.imageSmoothingQuality = 'medium'; } },
  brilho() {   // o que passa do limiar reduz, corta com color-burn, desfoca ao ampliar e soma
    this.tamanhos();
    const [a, b] = LUZ, lim0 = this.cinza > 0 ? .3 : this.tiro > 0 ? .4 : this.limiar, c = Math.round(255 * (1 - lim0));
    a.globalCompositeOperation = 'copy'; a.drawImage(tela, 0, 0, 320, 180); a.globalCompositeOperation = 'color-burn'; a.fillStyle = `rgb(${c},${c},${c})`; a.fillRect(0, 0, 320, 180);
    b.globalCompositeOperation = 'copy'; b.drawImage(a.canvas, 0, 0, 80, 45); this.clareia(b); a.globalCompositeOperation = 'copy'; a.drawImage(b.canvas, 0, 0, 320, 180);
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = true; cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = this.forca * (1 - lim0); cx.drawImage(a.canvas, 0, 0, tela.width, tela.height); cx.restore();
  },
  moldura(n, a) { const i = MANCHA[n]; if (!i.naturalWidth || a <= .01) return; cx.globalAlpha = Math.min(1, a); cx.drawImage(i, 0, 0, 1280, 720); cx.globalAlpha = 1; },
  vermelho(a) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = `rgba(255,40,0,${a})`; cx.fillRect(0, 0, 1280, 720); cx.globalCompositeOperation = 'source-over'; },
  pinta() {
    Brilho.soma(); this.brilho(); const morto = S.est == 'morto' ? Math.min(1, S.t / 2) : 0, vida = S.hp / HP;
    if (morto) { this.semCor(morto); cx.globalCompositeOperation = 'color-dodge'; cx.fillStyle = `rgb(${128 * morto | 0},0,0)`; cx.fillRect(0, 0, 1280, 720); cx.globalCompositeOperation = 'source-over'; } else if (Rot.ativo && Rot.lento) this.semCor(.5);
    this.moldura('bordas', 1); if (!fim && vida < .3) this.moldura('fraco', (.75 + .25 * Math.sin(T * 6)) * lim((.3 - vida) / .12, .35, 1));
    if (this.branco > 0) { cx.fillStyle = `rgba(255,255,255,${Math.min(1, this.branco)})`; cx.fillRect(0, 0, 1280, 720); this.branco -= .02; }
    if (this.golpe > 0) { const q = lim(this.golpe / .33, 0, 1); this.vermelho(.38 * q); this.moldura('golpe', q); }
  }
};
const PES = 94;   // a origem das animações fica no quadril, esta distância acima dos pés
let FRENTE = 2, vis = { x: 0, y: 0 }, K = 1;   // camadas com id maior que FRENTE passam à frente dos personagens
const DEPURA = new URLSearchParams(location.search).has('depurar'); let fps = 60;
const base = () => cx.setTransform(K, 0, 0, K, 0, 0), tx = x => x - vis.x, ty = y => VH - (y - vis.y);
function sombra(o) { const c = chaoAbaixo(o.x, o.y); if (c < o.y - 500) return; const k = 1 - (o.y - c) / 500; cx.fillStyle = `rgba(0,0,0,${.4 * k})`; cx.beginPath(); cx.ellipse(tx(o.x), ty(c), o.r * 1.9 * k, 9 * k, 0, 0, 7); cx.fill(); }
const junto = e => { const M = e.tab.junto ||= new Map(); if (!M.has(TS)) M.set(TS, { s: new Map([...e.tab.s, ...TS.s]), a: new Map([...e.tab.a, ...TS.a]), n: e.tab.n }); return M.get(TS); };   // Shank e inimigo na mesma animação
const DIREITA = /^(tor_|cas_|gimp_|ang_|ces_|but_|mbut_|bg_|fat_|fatty_|skin_|skinny_|swat_grapple|swat_beats|grd_grappled|lrg_|grappled_dog|med_grappled)/;   // a arte dos inimigos olha para a esquerda, menos a dos agarrões
function desenhaJog() {   // a figura de quem tem a vez, com o inimigo que estiver segurando
  const pres = S.est == 'agarra' && S.g.refem;
  const JT = pres && (pres.k.junta ? junto(pres) : JUNTOS);
  if (pres && AGARRA[S.g.m].chefe) desenhaAnim(cx, JT, JT.n[AGARRA[S.g.m].s], S.t * 30 | 0, [pres.dir * K, 0, tx(pres.x) * K, 0, K, (ty(pres.y) - 91) * K]);
  else if (pres && AGARRA[S.g.m].maos && !pres.k.cao) { const a = animS(); desenhaAnim(cx, junto(pres), a, Math.min(S.t * a.fps | 0, a.c.length - 1), [S.dir * K, 0, tx(S.x) * K, 0, K, (ty(S.y) - PES) * K]); }   // airgrapples.lua: os dois na mesma animação
  else if (pres) {   // o inimigo agarrado entra entre os braços do Shank
    const e = pres, b = e.tab.n[e.an] || e.tab.n.grappled_idle, anc = AGARRA[S.g.m].ancora, pinta = n => desenhaAnim(cx, e.tab, b, Math.min(S.t * b.fps | 0, b.c.length - 1), n), m = [S.dir * K, 0, tx(S.x) * K, 0, K, (ty(S.y) - PES) * K];
    if (anc) { m[0] = -m[0]; m[2] = tx(S.x + S.dir * 98.7) * K; pinta(m); base(); desenhaAnim(cx, TS, animS(), Math.min(S.t * 30 | 0, animS().c.length - 1), m); }
    else { refemD = pinta; const a = animS(), q = Math.min(S.t * a.fps | 0, a.c.length - 1); let tem = false; for (let k = a.o[q]; k < a.o[q] + a.c[q]; k++) tem ||= a.s[a.y[k]] == H_AGARRA; if (!tem) { refemD = null; pinta(mul(m, refemM())); } desenhaAnim(cx, TS, a, q, m); refemD = null; }
  } else if (S.est != 'preso' && !(S.inv > 0 && S.est != 'dor' && (T * 14 | 0) % 2)) { const a = animS(), n = a.c.length, solta = ['bebe', 'ataque', 'atira', 'carga', 'agarra', 'investe', 'bote', 'dor', 'morto', 'rolar', 'sobe', 'beiral', 'coop'].includes(S.est) && !/^(getup_hurt_loop|coop_rollby_low)$/.test(S.an) || /^(jump|dbl|land|fall|getup|recover|pistol|wall_.*jump|pole_swing|pole_hang$|pole_hang_[jt]|shimmy_jump|slide_[jf])/.test(S.an), q = S.t * a.fps | 0, m = [S.dir * K, 0, tx(S.x) * K, 0, K, (ty(S.y) - PES) * K], w = solta ? Math.min(q, n - 1) : q % n; desenhaAnim(cx, TS, a, w, m); Brilho.figura(TS, a, w, m); }
}
function desenha() {
  nPecas = nBlocos = 0; const K0 = K; base(); cx.fillStyle = '#0d0a0c'; cx.fillRect(0, 0, VW, VH); K *= Z; VW = 1280 / Z; VH = 720 / Z;
  const tr = tremor > 0 ? 40 * tremor : Rot.ativo && Rot.treme ? 2 : 0; vis = { x: cam.x + ale(-tr, tr), y: cam.y + ale(-tr, tr) };
  desenhaCamadas(false); if (Tela.cinza > 0) Tela.semCor(Math.min(1, Tela.cinza / .3)); abreAparte(); pintaManchas();
  pintaEfeitos(true); pintaObjetos(true); pintaEfeitos(false);
  pintaItens();
  pintaObjetos(false); for (const e of ini) if (!e.k.pinta) sombra(e); for (const p of JOGS) sombra(p);
  for (const e of ini) {
    if (Math.abs(e.x - vis.x - VW / 2) > VW || e.est == 'agarrado') continue; if (e.k.pinta) { e.k.pinta(e); base(); continue; } const a = e.tab.n[e.an], q = e.t * a.fps | 0;
    cx.globalAlpha = 1; 
    const cao = e.k.cao && !/grappled_dog/.test(e.an), m = [(DIREITA.test(e.an) ? e.dir : -e.dir) * K, 0, tx(e.x) * K, 0, K, (ty(e.y) - (cao ? 80 : 91)) * K];
    const dono = e.est == 'segura' && donoDe(e); if (dono) vezDe(dono); desenhaAnim(cx, dono ? junto(e) : e.tab, a, Math.min(q, a.c.length - 1), m); vezDe(J1);
    Brilho.figura(e.tab, a, Math.min(q, a.c.length - 1), m); if (T - e.ferido < .2) piscaVermelho(e.tab, a, Math.min(q, a.c.length - 1), m, T - e.ferido);
    if (emEstado(e)?.brilha && (e.t * 15 | 0) % 2 == 0) { base(); cx.globalCompositeOperation = 'lighter'; desenhaAnim(cx, e.tab, a, Math.min(q, a.c.length - 1), m); base(); cx.globalCompositeOperation = 'source-over'; }   // special_attack_flash: aviso de golpe especial
  }
  for (const p of COOP ? [J2, J1] : [S]) { vezDe(p); desenhaJog(); base(); } vezDe(J1);
  for (const e of ini) if ((e.est == 'tonto' || e.convida) && (T * 3 | 0) % 3) { base(); const x = tx(e.x), y = ty(e.y + 400); cx.font = '900 26px Impact, "Arial Black", sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.fillStyle = '#f5c21b'; const m = typeof e.convida == 'string' ? e.convida : 'AGARRE!'; cx.strokeText(m, x, y); cx.fillText(m, x, y); cx.textAlign = 'start'; }   // no original aparece o botão sobre a cabeça dele
  if (COOP) pedeAjuda();
  for (const o of granadas) { const a = o.chao ? GRA.n.ground : GRA.n.air, z = .75 * K; desenhaAnim(cx, GRA, a, (o.t * a.fps | 0) % a.c.length, [z * o.dir, 0, tx(o.x) * K, 0, z, ty(o.y + 16) * K]); }
  for (const f of fx) if (f.boom) { const a = BOOM.n.grenadeexplosion, b = GRA.n.explode, q = f.t * 30 | 0; if (q < b.c.length) desenhaAnim(cx, GRA, b, q, [.75 * K, 0, tx(f.x) * K, 0, .75 * K, ty(f.y) * K]); if (q < a.c.length) desenhaAnim(cx, BOOM, a, q, [K, 0, tx(f.x) * K, 0, K, ty(f.y + 40) * K]); }
  base();
  for (const f of fx) if (f.boom) continue; else if (f.chama) pintaChama(f); else if (f.fogo2 || f.fumo) { cx.globalAlpha = 1 - f.t / f.dura; cx.fillStyle = f.fumo ? '#8a8680' : '#ffc84a'; cx.beginPath(); const r = f.fumo ? 10 + 40 * f.t : 3; cx.arc(tx(f.x - (f.fumo ? 0 : S.dir * f.t * 300)), ty(f.y + (f.fumo ? 40 : 160) * f.t), r, 0, 7); cx.fill(); cx.globalAlpha = 1; } else if (f.fogo) { const F = f.doze && FOGOD || FOGO, a = F.n.shotcomp, q = f.t * 30 | 0, c = Math.cos(f.ang) * K, s = Math.sin(f.ang) * K; if (q < a.c.length) desenhaAnim(cx, F, a, q, [f.dir * c, f.dir * s, tx(f.x) * K, -s, c, ty(f.y) * K]); base(); }
    else { const s = SANGUE[f.s], r = s && s.q[Math.min(f.t * 30 | 0, s.q.length)]; if (r) { const z = mul([f.dir * K, 0, tx(f.x) * K, 0, K, ty(f.y) * K], r.m), t = r.t; cx.setTransform(z[0], z[3], z[1], z[4], z[2], z[5]); cx.drawImage(s.img[t[0]], t[1], t[2], t[3], t[4], 0, 0, t[3], t[4]); base(); } }
  for (const b of balas) { const r = Math.hypot(b.vx, b.vy), c = b.vx / r * K * .75, s = -b.vy / r * K * .75; desenhaAnim(cx, BALA, BALA.n.idle, 0, [c, s, tx(b.x) * K, -s, c, ty(b.y) * K]); base(); }
  if (Rot.ativo) pintaRoteiro(); fechaAparte(); if (DEPURA) depura(); if (faseAtual == '1a') pintaLuzes(); desenhaCamadas(true); pintaObjetos(2); if (Rot.ativo) pintaEfeitosFrente(); K = K0; VW = 1280; VH = 720; base(); Tela.pinta(); if (Rot.ativo) { pintaClima(); pintaFaixas(); }
  pintaDuplo(); if (quadro?.readyState > 1) cx.drawImage(quadro, .55 * VW, .08 * VH, .4 * VW, .288 * VH); if (!(Rot.ativo && Rot.faixaK > .5)) hud();   // PictureInPicture: { 0.55, 0.08, 0.4, 0.4 * 0.72 }
  if (porta) { cx.fillStyle = `rgba(0,0,0,${Math.min(1, porta)})`; cx.fillRect(0, 0, VW, VH); }
  if (DEPURA) { cx.fillStyle = '#fff'; cx.textAlign = 'left'; cx.font = '600 16px monospace'; cx.fillText(`${fps.toFixed(0)} fps  x ${S.x | 0} y ${S.y | 0}  ${S.est}/${S.an}  peças ${nPecas} blocos ${nBlocos} inimigos ${ini.length} zoom ${Z.toFixed(2)}`, 34, VH - 12); }
}
// ---------- HUD original (hud.js, extraído de gamescreen.gfx por gerar_hud.py) ----------
const NOMES = {   // Viz.HudNames de base.lua, base_dog.lua, base_large.lua e boss_fake_butcher.lua
  medio: 'Migel,Ramone,Mano,Jordan,Marco,Tony,Jimbo,Brock,Roque,Wallace,Franco,Slim,Terre,Sal'.split(','), cao: 'Atlas,Thrasher,Dover,Tank,Maxwell,Diablo,Calvin,Nate,Dre'.split(','),
  grande: 'Nino,Doza,Flex,Jeffe,Big,Jose,Jimmy,Big Boy,Pipes,Neil'.split(','), chefe: ['The Butcher']
};
const nomeDe = k => k.nome || um(k.nomes || NOMES[k.chefe ? 'chefe' : k.cao ? 'cao' : k.grande ? 'grande' : 'medio']);
const cam2d = new Map(), P2 = d => { let p = cam2d.get(d); if (!p) cam2d.set(d, p = new Path2D(d)); return p; };
const HIMG = {}; let combo = { n: 0, q: 0 };
const carregaHud = () => Promise.all([...Object.entries(HUDO.imgs), ...Object.entries(HUDO.retratos)].map(([k, u]) => { const i = HIMG[k] = new Image(); i.src = u; return i.decode(); })).then(() => {
  // as texturas de papel são cinzentas e usam mistura "multiply": preto com transparência a*(1-cinza) dá a mesma conta e pode ser guardado
  for (const s of Object.values(HUDO.sprites)) for (const o of s.q[0]) if (o.mult) for (const p of HUDO.sprites[o.id].q[0]) for (const f of HUDO.formas[p.id]) if (f.i && !HIMG['m' + f.i]) {
    const i = HIMG[f.i], c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const D = g.getImageData(0, 0, c.width, c.height), a = D.data;
    for (let k = 0; k < a.length; k += 4) { a[k + 3] *= 1 - (a[k] + a[k + 1] + a[k + 2]) / 765; a[k] = a[k + 1] = a[k + 2] = 0; } g.putImageData(D, 0, 0); HIMG['m' + f.i] = c;
  }
});
let trocaImg = null;   // coop: retrato no lugar do Shank da campanha
function formaHud(id, mult) {
  for (const f of HUDO.formas[id]) {
    const p = P2(f.d);
    if (f.i) { cx.save(); cx.clip(p, 'evenodd'); const m = f.m; cx.transform(m[0] / 20, m[1] / 20, m[2] / 20, m[3] / 20, m[4], m[5]); const I0 = HIMG[mult ? 'm' + f.i : f.i]; cx.drawImage(trocaImg || I0, 0, 0, I0.width, I0.height); cx.restore(); }
    else if (f.l) { cx.strokeStyle = '#' + f.c; cx.lineWidth = f.l; cx.lineJoin = cx.lineCap = 'round'; cx.stroke(p); }
    else { cx.fillStyle = '#' + f.c; cx.fill(p, 'evenodd'); }
  }
}
function morfoHud(id, r) {   // enchimento da barra: a forma e a cor mudam com a vida
  const m = HUDO.morfos[id], c = i => Math.round(parseInt(m.ca.substr(i, 2), 16) * (1 - r) + parseInt(m.cb.substr(i, 2), 16) * r); cx.fillStyle = `rgb(${c(0)},${c(2)},${c(4)})`; cx.beginPath();
  for (const [a, b] of m.l) { const v = i => a[i] + (b[i] - a[i]) * r; cx.moveTo(v(0), v(1)); for (let i = 0; i < a.length; i += 6) cx.quadraticCurveTo(v(i + 2), v(i + 3), v(i + 4), v(i + 5)); }
  cx.fill('evenodd');
}
function textoHud(id, s, contorno) {
  const t = HUDO.textos[id], F = HUDO.fontes[t.f], z = t.t, L = String(s ?? t.s).split('\n');
  L.forEach((l, n) => {
    const w = [...l].reduce((q, c) => q + (F.g[c] || F.g['?'])[0] * z, 0), livre = t.r[1] - t.r[0] - 4 - w; let x = t.r[0] + 2 + (t.al == 1 ? livre : t.al == 2 ? livre / 2 : 0); const y = t.r[2] + 2 + F.sobe * z + n * ((F.sobe + F.desce) * z + (t.ent || 0));
    for (const c of l) { const g = F.g[c] || F.g['?']; if (g[1]) { cx.save(); cx.translate(x, y); cx.scale(z / 1000, z / 1000); const p = P2(g[1]); if (contorno) { cx.strokeStyle = '#000'; cx.lineWidth = 3000 / z; cx.lineJoin = 'round'; cx.stroke(p); } cx.fillStyle = '#' + t.c; cx.fill(p); cx.restore(); } x += g[0] * z; }
  });
}
function pecaHud(id, q, ov, alfa, mult) {   // ov: valores que o jogo põe nas partes com nome (quadro, texto, imagem ou false para esconder)
  if (HUDO.formas[id]) return formaHud(id, mult); const s = HUDO.sprites[id]; if (!s) return;
  for (const o of s.q[lim(q | 0, 0, s.q.length - 1)]) {
    const v = o.n ? ov[o.n] : undefined, a = alfa * (o.a ?? 1); if (v === false || a <= 0) continue;
    cx.save(); cx.globalAlpha = a; if (o.m) cx.transform(...o.m);
    if (v?.troca) { trocaImg = v.troca; pecaHud(o.id, 0, ov, a, mult); trocaImg = null; } else if (v?.img) cx.drawImage(v.img, 0, 0, 32, 32); else if (HUDO.morfos[o.id]) morfoHud(o.id, o.r || 0); else if (HUDO.textos[o.id]) textoHud(o.id, v, o.contorno); else pecaHud(o.id, typeof v == 'number' ? v : 0, ov, a, mult || o.mult);
    cx.restore();
  }
}
const quadroVida = (f, n = 100) => Math.max(1, Math.round(lim(f, 0, 1) * n)) - 1;   // mesma conta de StatusIndicator.updatePosition
const CAIXA = { 142: [-80, -60, 330, 200], 74: [-200, -34, 290, 68], 151: [-415, -80, 720, 160] }, prontas = {};
function poeHud(id, x, y, ov, vaga = '') {   // cada barra só é redesenhada quando algum valor muda
  const b = CAIXA[id], px = Math.floor((x + b[0]) * K), py = Math.floor((y + b[1]) * K), p = prontas[id + vaga] ||= { c: document.createElement('canvas') }, k = K + JSON.stringify(ov, (n, v) => v instanceof HTMLImageElement ? v.src.slice(-40) : v);
  if (p.k != k) {
    p.k = k; p.c.width = Math.ceil(b[2] * K) + 1; p.c.height = Math.ceil(b[3] * K) + 1; const tela0 = cx; cx = p.c.getContext('2d');
    cx.setTransform(K, 0, 0, K, x * K - px, y * K - py); pecaHud(id, 0, ov, 1); cx = tela0;
  }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(p.c, px, py); base();
}
function vagaHud(e) {   // o original tem três lugares para inimigos; o golpe mais antigo cede o lugar
  if (e.k.chefe) return; const L = ini.filter(i => i != e && i.vaga >= 0 && i.barra > 0); if (e.vaga >= 0 && !L.some(i => i.vaga == e.vaga)) return;
  const livre = [0, 1, 2].find(n => !L.some(i => i.vaga == n)); if (livre !== undefined) { e.vaga = livre; return; } const v = L.reduce((a, b) => a.barra < b.barra ? a : b); e.vaga = v.vaga; v.vaga = -1;
}
const VAGAS = [[1103.6, 71.05], [1103.35, 118.55], [1103.15, 166]];   // HUD (125,05; 66,45) + enemy0..2
function hud() {
  const cb = HUDO.sprites[134].rot;
  if (hits > 1) { if (!combo.n || combo.q >= cb.out) combo.q = cb.in; combo.n = hits; } else if (combo.n && combo.q < cb.out) combo.q = cb.out;
  poeHud(142, 190.1, 86.45, { image: COOP ? { troca: HIMG.j_shank } : undefined, healthBar: quadroVida(S.hp / HP), grenadeTxt: S.granadas, meleeSlot: { serra: 1, machete: 3 }[S.armaP] ?? 0, gunSlot: { pistola: 2, doze: 4 }[S.armaT] ?? 0, specialSlot: false, comboanim: combo.n ? combo.q | 0 : false, comboNum: combo.n });
  const desceV = document.body.classList.contains('com-toque') && ini.some(e => e.k.chefe && !e.semBarra) ? 75 : 0;   // no toque o chefe fica em cima, longe dos botões
  for (const e of ini) if (e.vaga >= 0 && e.barra > 0) {   // Viz.HealthBar: comum = pequena, 2 (cão) = média, 3 (grande) = larga
    const q = quadroVida(e.hp / e.k.hp), n = e.k.cao ? 2 : e.k.grande ? 3 : 1;
    poeHud(74, VAGAS[e.vaga][0], VAGAS[e.vaga][1] + desceV, { smallHealthBar: n == 1 && q, healthBar: n == 2 && q, largeHealthBar: n == 3 && q, profileImg: { img: HIMG[e.k.ret || e.tipo] }, deathImg: e.hp <= 0 && 0, nameTxt: e.nome }, 'abc'[e.vaga]);
  }
  hudJ2(); ini.filter(e => e.k.chefe && !e.semBarra).slice(0, 2).forEach((c, i) => poeHud(151, ...(document.body.classList.contains('com-toque') ? [990, 70 + 70 * i] : [679.7, 633.05 - 78 * i]), { healthBar: quadroVida(c.hp / c.k.hp, 101), profileImg: { img: HIMG[c.k.ret || c.tipo] }, deathImg: c.hp <= 0 && 0, nameTxt: c.nome }, i ? 'b' : ''));
  pintaIcones(); pintaDica(); if (avisoT > 0) { cx.textAlign = 'center'; cx.font = '900 38px "Segoe UI",system-ui,sans-serif'; cx.globalAlpha = Math.min(1, avisoT * 2); cx.lineWidth = 6; cx.strokeStyle = '#120c0b'; cx.strokeText(aviso, VW / 2, 170); cx.fillText(aviso, VW / 2, 170); cx.globalAlpha = 1; }
  if (pausa) Menu.desenha();
}
function depura() {
  cx.lineWidth = 3; for (const [L, cor] of [[chaos, '#3f3'], [tetos, '#f3f']]) { cx.strokeStyle = cor; cx.beginPath(); for (const c of L) { cx.moveTo(tx(c.x1), ty(c.y1)); cx.lineTo(tx(c.x2), ty(c.y2)); } cx.stroke(); }
  for (const w of [...parD, ...parE]) { cx.strokeStyle = w.nc ? '#f33' : '#3cf'; cx.beginPath(); cx.moveTo(tx(w.x), ty(w.a)); cx.lineTo(tx(w.x), ty(w.b)); cx.stroke(); }
  cx.strokeStyle = '#ff0'; for (const r of corridas) cx.strokeRect(tx(r[0]), ty(r[3]), r[2] - r[0], r[3] - r[1]); for (const b of barras) { cx.beginPath(); cx.moveTo(tx(b.x1), ty(b.y1)); cx.lineTo(tx(b.x2), ty(b.y2)); cx.stroke(); } cx.strokeStyle = '#f00'; for (const { r } of Rot.fatais || []) cx.strokeRect(tx(r[0]), ty(r[3]), r[2] - r[0], r[3] - r[1]);
}

// ---------- ciclo principal: física a passo fixo de 1/60 s ----------
let ult = 0, acum = 0; const DT = 1 / 60;
function ajusta() { const w = innerWidth, h = innerHeight, e = Math.min(w / VW, h / VH), d = Math.min(devicePixelRatio || 1, 2); K = Math.min(e * d, 1.5); tela.width = Math.round(VW * K); tela.height = Math.round(VH * K); tela.style.width = VW * e + 'px'; tela.style.height = VH * e + 'px'; }
addEventListener('resize', ajusta); ajusta();
function ciclo(t) {
  requestAnimationFrame(ciclo); const dt = lim((t - ult) / 1000, 0, .1); ult = t; Menu.passo(dt); if (!rodando) return;
  if (dt > 0) fps += (1 / dt - fps) * .05; acum += dt;
  while (acum >= DT) { acum -= DT; leEntrada(DT); if (apertou('pausa')) { pausa = !pausa; if (pausa) Som.cala(); else { Menu.fechaPausa(); Som.volta(); } } if (!pausa) { Teste.passo(); passo(DT); } if (!rodando) return; }
  if (fim && !semCena) return filme('1a_07', falhou => { if (falhou) { semCena = true; volta1(); } else concluida(); });
  if (passoDuplo(dt) && Rot.filme) Rot.filme.pronto = true;
  if (Rot.ativo && Rot.filme?.pronto) { const q = Rot.filme; Som.ambiente(''); return filme(q.n, () => { Rot.depoisDaCena(); if (Rot.acabou) { Rot.acabou = false; return proximaFase(); } volta1(); }, false, 1200); }
  if (pede) { const p = pede; pede = ''; if (p == '1a_06') return filme(p, () => { adianta('1a_07'); volta1(); }, true, 1500); abreQuadro(p); }
  cuidaQuadro(dt);
  cuidaBlocos(); desenha();
}
const concluida = () => proximaFase();
const volta1 = () => { for (const k in apertos) apertos[k] = 0; $('toque').hidden = false; acum = 0; ult = performance.now(); rodando = true; };
// ---------- cenas animadas (data/movies/1a-0N_animatic.lua) ----------
let comMusica = false;
// ---------- fases ----------
const FASES = [['1a', '1a · Arena de luta livre'], ['1b1', '1b · Do outro lado dos trilhos'], ['1b2', '1b · O trem'], ['1c', '1c · Frigorífico'], ['2a', '2a · A chefe Cassandra'], ['2b', '2b · Bordel'], ['2c', '2c · Zona vermelha'], ['3c', '3c · Igreja'], ['4a', '4a · Adega'], ['4c', '4c · A mansão'], ['c1', 'Coop 1 · O chamado'], ['c2', 'Coop 2 · Cassandra'], ['c3', 'Coop 3 · A história do lutador'], ['c4', 'Coop 4 · Solo sagrado'], ['c5', 'Coop 5 · Quarto vago']]; let faseAtual = '', faseEscolhida = '1a';
for (const c of NIVEL1A.camadas) c.prof = NIVEIS['1a'].prof[c.id];
Object.assign(NIVEIS['1a'], NIVEL1A, { segs: NIVEL1A.segs.map(s => NIVEIS['1a'].escorrega.find(e => e.every((v, i) => i > 3 || v == s[i])) || s) });
const tiposDe = N => N.acoes ? [...new Set([...JSON.stringify([N.acoes, N.pontos]).matchAll(/"Attributes":"(\w+)"/g)].flatMap(m => m[1] == 'boss_gimp' ? [m[1], 'med_gimp_slave'] : m[1]).map(n => tipoDe(n)))] : [...new Set(N.inimigos.map(e => tipoDe(e.t)).concat('chefe'))];
function largaPersonagens(N) {   // solta da memória quem só aparecia na fase anterior
  const fica = new Set(tiposDe(N)), usa = objetosDe(N), sai = [], F = d => [...d.p.map(x => 'p:' + x), ...d.p.map(x => 'a:' + x), ...(d.a || []).map(x => 'a:' + x)];
  for (const k in TAB) if (!fica.has(k)) { sai.push(...F(TIPOS[k])); delete TAB[k]; }
  for (const k in TOBJ) if (!usa.o.includes(k)) { sai.push(...F(OBJ[k])); delete TOBJ[k]; } for (const k in TEFE) if (!usa.e.includes(k)) { sai.push(...F(EFE[k])); delete TEFE[k]; }
  const vivo = new Set([...Object.keys(TAB).flatMap(k => F(TIPOS[k])), ...Object.keys(TOBJ).flatMap(k => F(OBJ[k])), ...Object.keys(TEFE).flatMap(k => F(EFE[k]))]); for (const n of sai) if (!vivo.has(n)) { delete G[n]; delete pedidos[n]; }
}
async function preparaFase(f) {
  if (faseAtual != f) { ini = []; objs = []; efs = []; largaPersonagens(NIVEIS[f]); } await preparaCoop(f);
  const N = NIVEIS[f], L = tiposDe(N).filter(k => !TAB[k]); let n = 0; await carregaObjetos(N); for (const k of L) { Menu.aviso = `Carregando personagens (${++n} de ${L.length})…`; TAB[k] = await tabela(TIPOS[k].p, TIPOS[k].a); await TIPOS[k].prepara?.(); }
  faseAtual = f; NIVEL = N; montaColisoes(); montaMovimentos(N); montaCenario();
}
async function abreFase(f, ponto = 0, salvo = null) {
  Menu.carrega(); Menu.aviso = 'Carregando cenário…'; { const i = FASES.findIndex(q => q[0] == f); for (const [n, k] of [[2, 'doze'], [4, 'machete'], [6, 'uzi'], [7, 'corrente'], [9, 'espada']]) if (i >= n && f[0] != 'c') S.armas[k] = true; }   // armas que a campanha já entregou
  try { await preparaFase(f); } catch (e) { Menu.est = 'erro'; Menu.aviso = e.message; console.error(e); return; }
  Rot.inicio = ponto; Rot.denovo = false; reinicia(ponto); if (salvo) { S.granadas = Math.max(S.granadas, salvo.g); S.mortes = salvo.m; } if (Teste.ligado) await Teste.armas(); Salvo.grava(f, ponto, S.mortes); Som.cala(); cuidaBlocos(); const v = ponto ? '' : { '1a': '1a_02', '1c': '1c_01', '2a': '2a_01', '2c': '2c_01', '3c': '3c_01', '4a': '4a_01', c1: '5a_01', c3: '5b_01', c4: '5c_01', c5: '5d_01' }[f], abertura = v && new Promise(ok => filme(v, ok));   // o cenário carrega por trás do vídeo de abertura
  for (let i = 0; i < 200 && blocos.some(b => b.img && !b.pronto); i++) await new Promise(r => setTimeout(r, 50));
  await abertura; desenha(); $('capa').hidden = true; Menu.est = 'jogo'; $('toque').hidden = false; pausa = false; acum = 0; if (f == '1a') adianta('1a_06'); Som.volta(); volta1();
}
function proximaFase() {
  const i = FASES.findIndex(f => f[0] == faseAtual), p = FASES[i + 1]; Som.ambiente(''); fechaQuadro(); if (faseAtual == '4c') return capaFim(1, 'A vingança de Shank terminou. Agora jogue em dupla a história que veio antes dela.', 'Jogar em dupla'); if (!p) return capaFim(0, 'A história de Shank e Falcone terminou. Obrigado por jogar!', 'Jogar a campanha');
  const feita = f => /^c/.test(f) ? 'coop ' + f[1] : f.slice(0, 2);
  faseEscolhida = p[0]; capa(p[1].split(' · ')[1], S.mortes ? `Fase ${feita(FASES[i][0])} concluída. Mortes: ${S.mortes}` : `Fase ${feita(FASES[i][0])} concluída sem nenhuma morte`, 'Continuar');
}
function filme(nome, depois, musica = false, espera = 600) {   // tela cheia, jogo parado. 02 e 07 calam a música; a 06 deixa tocando
  const v = $('cena'), u = 'cenas/' + nome + '.mp4', aperta = () => { let b = false; for (const g of navigator.getGamepads?.() || []) b ||= g?.buttons.some(x => x.pressed); return b; }; let acabou = false, livre = false, id;
  rodando = false; comMusica = musica; fechaQuadro(); if (!musica) Som.cala(); for (const L of Object.values(Som.b)) for (const a of L) a.pause();
  const quando = performance.now(), pode = () => performance.now() - quando > espera;
  const sai = falhou => { if (acabou) return; acabou = true; clearInterval(id); v.pause(); v.hidden = $('pula').hidden = true; removeEventListener('keydown', tecla); v.onended = v.onerror = v.onclick = null; for (const k in apertos) apertos[k] = 0; if (falhou) console.warn('cena não abriu', nome); depois(falhou); };
  const tecla = e => { if (e.repeat || !pode()) return; e.preventDefault(); sai(false); };
  if (v.getAttribute('src') != u) v.src = u; else v.currentTime = 0;
  $('toque').hidden = true; v.hidden = $('pula').hidden = false; v.onended = () => sai(false); v.onerror = () => sai(true); v.onclick = () => pode() && sai(false); addEventListener('keydown', tecla);
  id = setInterval(() => { const p = aperta(); if (!p) livre = true; else if (livre && pode()) sai(false); }, 50); v.play().catch(() => { if (!document.hidden) sai(true); });
}
const adianta = nome => { const v = $('cena'); v.preload = 'auto'; v.src = 'cenas/' + nome + '.mp4'; };   // deixa a próxima cena pronta
const QUADROS = {};
const preparaQuadros = () => { for (const n of ['1a_03', '1a_04', '1b_02']) { const v = QUADROS[n] = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.src = 'cenas/' + n + '.mp4'; } };
function fechaQuadro() { quadro?.pause(); quadro = null; }
function abreQuadro(nome) {   // PictureInPicture: a luta continua e o som do jogo baixa para 40% em 1 s
  fechaQuadro(); const v = quadro = QUADROS[nome] ||= criaQuadro(nome); v.currentTime = 0; v.onended = v.onerror = () => { if (quadro == v) quadro = null; }; v.play().catch(() => {});
}
function cuidaQuadro(dt) {
  if (quadro) { if (pausa) { if (!quadro.paused) quadro.pause(); } else if (quadro.paused && !quadro.ended) quadro.play().catch(e => { if (e.name != 'AbortError') fechaQuadro(); }); }
  const alvo = quadro && !pausa ? .4 : 1; if (Som.vol != alvo) { Som.vol = alvo < Som.vol ? Math.max(alvo, Som.vol - .6 * dt) : Math.min(alvo, Som.vol + .6 * dt); if (Som.musica) Som.musica.volume = .4 * Som.vol; }
}
function capaFim(camp, msg, botao) { const canal = camp ? 'historia' : 'dupla'; Salvo.vence(CAPS.filter(c => Salvo.canal(c.f) == canal).map(Salvo.chave)); Som.cala(); $('toque').hidden = true; if (!Teste.ligado && !Salvo.livre) Salvo.poe(camp ? 'historia' : 'dupla', null); Menu.resultado('Fim', msg, botao); Menu.fim.camp = camp; }   // campanha concluída: abre a outra
function capa(titulo, msg, botao) { Som.cala(); Rot.inicio = 0; Salvo.grava(faseEscolhida, 0, 0); $('toque').hidden = true; Menu.resultado(titulo, msg, botao); }
addEventListener('gamepaddisconnected', () => { if (rodando && !pausa) { pausa = true; Som.cala(); quadro?.pause(); } });   // o controle caiu: espera o jogador
document.addEventListener('visibilitychange', () => {
  const v = $('cena'); if (!v.hidden) { if (document.hidden) { v.pause(); Som.musica?.pause(); } else { v.play().catch(() => {}); if (comMusica) Som.volta(); } }
  else if (document.hidden && rodando) { pausa = true; Som.cala(); quadro?.pause(); }
});
requestAnimationFrame(ciclo);
(async () => {
  try {
    await carregaHud();
    TS = await tabela(['swipe_source', 'weapon_source', 'shank_source2', 'shank_source'], ['shank_basic', 'shank_basic_wall', 'shank_basic_guard', 'shank_knifeattacks', 'shank_sawattacks', 'shank_pistolattacks', 'shank_grenadeattacks', 'shank_grapples_basic', 'shank_grapples_weapons', 'shank_grappled_lrg', 'shank_groundgrapples', 'shank_airgrapples', 'shank_parry', 'shank_grappled_dog', 'shank_grapples_boss_fakebutcher', 'shank_shotgunattacks', 'shank_macheteattacks', 'shank_chainattacks', 'shank_swordattacks', 'shank_uziattacks', 'shank_minigunattacks', 'shank_flamethrowerattacks']);
    Object.assign(AGARRA, GOLPES_NOVOS(), AGARRA_ACOU); Object.assign(COMBO, COMBO_NOVO); ligaArmas(); ligaSom(); FOGOD = await tabela(['shotgunlfire'], ['shotgunlfire']);
    JUNTOS = await tabela(['swipe_source', 'weapon_source', 'fakebutcher_source', 'shank_source2', 'shank_source'], ['shank_grapples_boss_fakebutcher']);
    BALA = await tabela(['bullet'], ['bullet']); FOGO = await tabela(['gunfire3'], ['gunfire3']); GRA = await tabela(['item_grenade'], ['item_grenade']); BOOM = await tabela(['grenadeexplosion3'], ['grenadeexplosion3']); ITEM = await tabela(['grenade_pickup'], ['grenade_pickup']);
    TS0 = TS; Object.assign(AGARRA, AGARRA_COOP); const sg = await tabela(['blood_hit_source'], []); SANGUE = {}; for (const [n, h] of G['p:blood_hit_source'].sim) SANGUE[n] = sg.s.get(h);
    S.armas = {};
    Som.prepara(); preparaQuadros(); Menu.pronto();
  } catch (e) { Menu.aviso = 'Não consegui carregar: ' + e.message; console.error(e); }
})();
