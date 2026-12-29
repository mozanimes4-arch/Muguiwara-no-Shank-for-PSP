'use strict';
// Faz o papel do navegador: tela, som, filmes, relogios, comandos e gravacao. Traduzido junto com o jogo; N_... sao funcoes em C.
const NIVEIS = N_dados('NIVEIS'), NIVEL1A = N_dados('NIVEL1A'), HUDO = N_dados('HUDO'), MENUD = N_dados('MENUD'), ELENCO = N_dados('ELENCO'), GRAFO_I = N_dados('GRAFO_I'), GRAFO_D = N_dados('GRAFO_D'), PARTITURA2 = N_dados('PARTITURA2'), SOMEV = N_dados('SOMEV');
const cx0 = { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineJoin: '', lineCap: '', textAlign: 'start', font: '', imageSmoothingEnabled: true,
  save: N_save, restore: N_restore, setTransform: N_setTransform, transform: N_transform, translate: N_translate, rotate: N_rotate, scale: N_scale, fillRect: N_fillRect, strokeRect: N_strokeRect, drawImage: N_drawImage, beginPath: N_beginPath, moveTo: N_moveTo, lineTo: N_lineTo, quadraticCurveTo: N_quadraticCurveTo, arc: N_arc, ellipse: N_ellipse, rect: N_rect, fill: N_fill, stroke: N_stroke, clip: N_clip, fillText: N_fillText, measureText: N_measureText, strokeText: N_strokeText,
  createRadialGradient(x0, y0, r0, x, y, r) { const c = []; return { radial: 1, x, y, r0, r, c, addColorStop(k, cor) { c.push(k, cor); } }; } };
N_cx(cx0);
const classes = { contains(c) { return false; }, add(c) {}, remove(c) {}, toggle(c, v) {} }, elems = {};
const papelDiv = { scrollTop: 0 };
const novoElem = id => ({ id, hidden: false, textContent: '', width: 480, height: 270, style: {}, classList: classes, getContext(t) { return cx0; }, querySelector(q) { return papelDiv; } });
const document = { hidden: false, body: { classList: classes }, getElementById(i) { return elems[i] ||= i == 'cena' ? novoVideo() : novoElem(i); }, querySelectorAll(q) { return []; } };
const innerWidth = 480, innerHeight = 270, devicePixelRatio = 1;
// ---------- som ----------
const tocando = [];
function novoAudio(src) {   // currentTime 0 = do comeco; 1 = a meio
  return { src: src.slice(5, -4), loop: false, volume: 1, paused: true, ended: false, onended: null, preload: '', currentTime: 0, can: -1, v0: 0,
    play() { if (!this.paused && this.currentTime) return this; if (this.can >= 0 && this.currentTime && !this.ended) N_som_pausa(this.can, false); else { if (this.can >= 0) N_som_para(this.can); this.can = N_som_toca(this.src, this.volume, this.loop); } this.paused = this.ended = false; this.currentTime = 1; if (!tocando.includes(this)) tocando.push(this); return this; },
    pause() { if (this.paused) return; this.paused = true; if (this.can >= 0) N_som_pausa(this.can, true); } };
}
function passaSons() { for (let i = tocando.length - 1; i >= 0; i--) { const a = tocando[i]; if (a.paused) { if (a.src.startsWith('musica') || a.src.startsWith('amb') || a.v0) continue; N_som_para(a.can); a.can = -1; a.currentTime = 0; tocando.splice(i, 1); continue; } if (N_som_estado(a.can, a.volume, a.loop)) continue; if (a.loop) { if (nQua % 30 == 0) a.can = N_som_toca(a.src, a.volume, true); continue; } a.can = -1; a.paused = a.ended = true; a.currentTime = 0; tocando.splice(i, 1); const f = a.onended; if (f) f.call(a); } }
function soltaSons() { for (const a of tocando) if (a.paused) { N_som_para(a.can); a.can = -1; a.currentTime = 0; } for (let i = tocando.length - 1; i >= 0; i--) if (tocando[i].paused) tocando.splice(i, 1); }
// ---------- filmes ----------
const videos = [];
function novoVideo() {
  const v = { video: true, src: '', hidden: true, preload: '', currentTime: 0, paused: true, ended: false, readyState: 0, onended: null, onerror: null, onclick: null, vaga: -1, tocado: '', getAttribute(n) { return this.src; },
    play() { if (this.vaga < 0 || this.tocado != this.src || !this.currentTime) { if (this.vaga >= 0) N_filme_fecha(this.vaga); for (const o of videos) if (o != this && o.vaga >= 0 && (o.paused || this == elems.cena)) { N_filme_fecha(o.vaga); o.vaga = -1; o.currentTime = 0; o.paused = true; } this.vaga = N_filme_abre(this.src.slice(6, -4)); this.tocado = this.src; this.readyState = 0; } else N_filme_pausa(this.vaga, false); this.paused = this.ended = false; this.currentTime = 1; return this; },
    pause() { this.paused = true; if (this.vaga >= 0) N_filme_pausa(this.vaga, true); } };
  videos.push(v); return v;
}
function passaVideos() { for (const v of videos) { if (v.vaga == -2) { v.vaga = -1; v.paused = true; if (v.onerror) v.onerror(); continue; } if (v.vaga < 0) continue; if (v.paused) { if (v.hidden && v == elems.cena) { N_filme_fecha(v.vaga); v.vaga = -1; v.currentTime = 0; } continue; } const e = N_filme_estado(v.vaga); if (e) v.readyState = 4; if (e == 2) { v.paused = v.ended = true; N_filme_fecha(v.vaga); v.vaga = -1; v.currentTime = 0; v.readyState = 0; if (v.onended) v.onended(); } } }
// ---------- relogios ----------
let relogios = [], nRel = 0, rafF = null, nQua = 0;
const setInterval = (f, ms) => { relogios.push({ id: ++nRel, f, ms, t: performance.now() + ms, q: nQua, vezes: true }); return nRel; }, setTimeout = (f, ms = 0) => { relogios.push({ id: ++nRel, f, ms, t: performance.now() + ms, q: nQua, vezes: false }); return nRel; };
const clearInterval = id => { relogios = relogios.filter(r => r.id != id); }, requestAnimationFrame = f => { rafF = f; };
function passaRelogios() { const t = performance.now(); for (const r of relogios.slice()) if (t >= r.t && nQua > r.q && relogios.includes(r)) { if (r.vezes) r.t = t + r.ms; else clearInterval(r.id); r.f(); } }
const addEventListener = (n, f, c) => {}, removeEventListener = (n, f) => {};
// ---------- comandos ----------
const PBOT = Array.from({ length: 16 }, () => ({ pressed: false })), PAD = { axes: [0, 0], buttons: PBOT }, PADS = [PAD];
const navigator = { getGamepads() { return PADS; } };
function leBotoes() { const b = N_botoes(PAD.axes); for (let i = 0; i < 16; i++) PBOT[i].pressed = (b >> i & 1) == 1; }
// ---------- gravacao ----------
const localStorage = { shankSalvo: N_guardado('shankSalvo'), shankSlot: N_guardado('shankSlot'), removeItem(k) { delete this[k]; } }, sessionStorage = {};
const gravaNo = (k, v) => { localStorage[k] = v; N_guarda(k, String(v)); };
const P2 = d => d, hash = s => s.toLowerCase(), hash0 = s => s;
let nPecas = 0, semEspera = false;
// texto das paginas de ajuda, com os botoes deste console
const AJUDA_T = N_dados('AJUDA');
function quadroConsole() {   // chamado uma vez por quadro
  nQua++; leBotoes(); passaRelogios(); passaSons(); passaVideos(); const f = rafF; rafF = null; if (f) f(performance.now()); const v = elems.cena; if (!v.hidden) N_filme_tela(v.vaga);
}
