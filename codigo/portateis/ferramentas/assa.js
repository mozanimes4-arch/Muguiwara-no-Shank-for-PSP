// Corre dentro da pagina do jogo web: desenha letras, HUD e imagens com as funcoes do proprio jogo e envia para assa_servidor.js
(async () => {
  const U = 'http://127.0.0.1:8124/', cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
  const manda = async (n, c, m) => { const b = await new Promise(r => c.toBlob(r, 'image/png')); await fetch(U + 'g?n=' + encodeURIComponent(n) + '&m=' + encodeURIComponent(JSON.stringify(m)), { method: 'POST', mode: 'no-cors', body: b }); };
  const limites = g => { const W = g.canvas.width, H = g.canvas.height, D = g.getImageData(0, 0, W, H).data; let a = W, b = H, c = -1, d = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 3) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return c < 0 ? null : [a, b, c + 1, d + 1]; };
  const troca = (g, f) => { const t = cx; cx = g; try { f(); } finally { cx = t; } }; let n = 0;
  // letras: cada sinal desenhado sozinho em branco, arrumado numa folha
  const folha = async (nome, px, sobe, desce, av, pinta) => {
    const A = cv(512, 512), T = cv(px * 4 | 0, px * 4 | 0), L = []; let x = 1, y = 1, alt = 0; const o = px * 1.5 | 0;
    for (let c = 32; c < 256; c++) { if (c >= 127 && c < 160 && ![133, 145, 146, 147, 148, 149, 150, 151].includes(c)) continue; const s = { 133: '…', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—' }[c] || String.fromCharCode(c); T.setTransform(1, 0, 0, 1, 0, 0); T.clearRect(0, 0, T.canvas.width, T.canvas.height); let w = 0; try { w = av(s); pinta(T, s, o, o); } catch (e) { continue; }
      T.setTransform(1, 0, 0, 1, 0, 0); const b = limites(T); if (!b) { L.push([c, 0, 0, 0, 0, 0, 0, w]); continue; } const W = b[2] - b[0], H = b[3] - b[1]; if (x + W + 2 > 512) { x = 1; y += alt + 2; alt = 0; } A.drawImage(T.canvas, b[0], b[1], W, H, x, y, W, H); L.push([c, x, y, W, H, b[0] - o, b[1] - o, w]); x += W + 2; alt = Math.max(alt, H); }
    await manda(nome, A.canvas, { fonte: 1, px, sobe, desce, L, uso: y + alt + 1 }); n++;
  };
  for (const px of [14, 30]) {
    for (const f of ['T', 'B']) { const F = MENUD.letras[f]; await folha('fonte/' + f + px, px, F.sobe, F.desce, s => Menu.mede(F, s, 1), (g, s, X, Y) => troca(g, () => Menu.txt(s, X, Y - F.sobe * px, px, '#fff', 0, f, 0))); }
    for (const k in HUDO.fontes) { const F = HUDO.fontes[k]; await folha('fonte/H' + k + px, px, F.sobe, F.desce, s => (F.g[s] || F.g['?'])[0], (g, s, X, Y) => { const q = F.g[s] || F.g['?']; if (!q[1]) return; g.translate(X, Y); g.scale(px / 1000, px / 1000); g.fillStyle = '#fff'; g.fill(new Path2D(q[1])); }); }
    const m = cv(9, 9), fa = `900 ${px}px "Arial Narrow","Arial Black",Impact,sans-serif`; m.font = fa; await folha('fonte/A' + px, px, .9, .22, s => m.measureText(s).width / px, (g, s, X, Y) => { g.font = fa; g.fillStyle = '#fff'; g.fillText(s, X, Y); });
  }
  // HUD: formas prontas, a 0,75 ponto por unidade (o dobro da tela da PSP)
  const E = .75, usaM = new Set(); for (const s of Object.values(HUDO.sprites)) for (const o of s.q[0]) if (o.mult) for (const p of HUDO.sprites[o.id].q[0]) usaM.add(String(p.id)); const comI = id => HUDO.formas[id].some(f => f.i);
  const forma = async (id, mult, tr, suf) => { const g = cv(1400, 700); g.setTransform(E, 0, 0, E, 700, 350); troca(g, () => { trocaImg = tr; formaHud(id, mult); trocaImg = null; }); const b = limites(g); if (!b) return; const w = b[2] - b[0], h = b[3] - b[1], c = cv(w, h); c.drawImage(g.canvas, -b[0], -b[1]); await manda('f/' + id + (mult ? 'm' : '') + suf, c.canvas, { larg: w / E, alt: h / E, ox: (b[0] - 700) / E, oy: (b[1] - 350) / E }); n++; };
  for (const id in HUDO.formas) { await forma(id, false, null, ''); if (usaM.has(id)) await forma(id, true, null, ''); if (comI(id)) for (const j of ['j_shank', 'j_falcone']) if (HIMG[j]) await forma(id, false, HIMG[j], j); }
  const img = async (nome, i, larg, alt, max) => { const k = Math.min(1, max / Math.max(larg, alt)), w = Math.max(1, Math.round(larg * k)), h = Math.max(1, Math.round(alt * k)), c = cv(w, h); c.imageSmoothingQuality = 'high'; c.drawImage(i, 0, 0, w, h); await manda(nome, c.canvas, { larg, alt }); n++; };
  for (const k of [...Object.keys(HUDO.imgs), ...Object.keys(HUDO.retratos)]) await img('hud/' + k, HIMG[k], HIMG[k].width, HIMG[k].height, 48);
  const abre = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  for (const t of ['blood_ground_1', 'blood_ground_2', 'blood_ground_3', 'blood_ground_4', 'grenades_ground', 'smashed_ground1', 'smashed_ground2', 'bordas', 'fraco', 'golpe', 'dica']) { const i = await abre('cenas/tela/' + t + '.webp'); await img('tela/' + t, i, i.width, i.height, /bordas|fraco|golpe|dica/.test(t) ? 480 : Math.max(i.width, i.height) * .375); }
  for (const m of window.MENUS_ || []) { const i = await abre('menu/' + m); await img('menu/' + m, i, i.width, i.height, /^p\d/.test(m) ? 200 : Math.min(480, Math.max(i.width, i.height))); }
  for (const k in ICONES) { const s = TS.s.get([...TS.s.keys()][ICONES[k][0]]), [im, x, y, w, h] = s.q[0].t, z = 48 / Math.max(w, h), c = cv(48, 48); c.drawImage(s.img[im], x, y, w, h, 24 - w * z / 2, 24 - h * z / 2, w * z, h * z); await manda('icone/' + k, c.canvas, { larg: 48, alt: 48 }); n++; }
  { const c = cv(64, 64), G = c.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, 'rgba(255,236,150,.95)'); G.addColorStop(.35, 'rgba(255,150,40,.7)'); G.addColorStop(.7, 'rgba(210,50,10,.3)'); G.addColorStop(1, 'rgba(120,10,0,0)'); c.fillStyle = G; c.fillRect(0, 0, 64, 64); await manda('icone/fagulha', c.canvas, { larg: 64, alt: 64 }); n++; }
  window.ASSOU = 'pronto ' + n;
})().catch(e => { window.ASSOU = 'ERRO ' + e.message + ' ' + e.stack; });
