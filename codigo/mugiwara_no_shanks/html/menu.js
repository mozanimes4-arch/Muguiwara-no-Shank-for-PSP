'use strict';
// Menu inicial com a arte, as letras, as posições e a música do original (titlescreen, mainmenuscreen, levelselectscreen, helpoptionsdialog e pausedialog .gfx).
const NOMES_CAP = ['A volta para casa', 'Um grande espetáculo', 'Do outro lado dos trilhos', 'O trem', 'Engrenagens e granadas', 'O frigorífico', 'O Açougueiro', 'Luzes vermelhas', 'Uma boa briga', 'Em fuga', 'Doce amor', 'Veneno das víboras', 'Mundo de guerreiros', 'Uma má confissão', 'Bombas e sinos', 'O servo injusto', 'O submundo', 'Salto de fé', 'Solo fértil', 'A luta final',
  'O chamado', 'Cassandra', 'Ainda vivo', 'A história do lutador', 'Dura lição', 'Solo sagrado', 'Torre sombria', 'Em defesa da fé', 'Quarto vago', 'Sem testemunhas'];
const NIVEL_FASE = { campaign_1a_wrestlingring: '1a', campaign_1b_pretrain: '1b1', campaign_1b_train: '1b2', campaign_1c_meatpacking: '1c', campaign_2a_brothel: '2a', campaign_2b_lovehotel: '2b', campaign_2c_redlight: '2c', campaign_3c_church: '3c', campaign_4a_winecellar: '4a', campaign_4c_thevilla: '4c', coop_1_bikersinabrothel: 'c1', coop_1_getthosebikerboys: 'c2', coop_5b_retrobutcher: 'c3', coop3_5c_church: 'c4', coop_5d_themark: 'c5' };
const CAPS = MENUD.capitulos.map(([nivel, , cp, img], i) => { const f = NIVEL_FASE[nivel]; return { nome: NOMES_CAP[i], f, img, ponto: !cp ? 0 : f == '1a' ? BOSS_1A : Math.max(0, NIVEIS[f].pontos.findIndex(p => p.Name == cp)) }; });
const Menu = {
  est: 'carga', sel: 0, t: 0, volta: [], fig: {}, faixa: 0, aviso: '', zonas: [], ctl: null, arte: 0,
  // ---------- letras do original; os acentos, que elas não têm, são montados com os sinais da própria letra ----------
  letra(F, c) { return F.g[c] || F.g['?']; },
  mede(F, s, z) { return [...s.normalize('NFD')].reduce((w, c) => /[\u0300-\u036f]/.test(c) ? w : w + this.letra(F, c)[0] * z, 0); },
  txt(s, x, y, z, cor, al = 0, f = 'T', borda = 0) {   // y = topo da linha
    s = String(s).replace(/·/g, '-'); const F = MENUD.letras[f]; x -= this.mede(F, s, z) * al; const b = y + F.sobe * z; let lx = x, lw = 0, lc = '';
    const pinta = (g, X, Y, e = 1, vira = 1) => { cx.save(); cx.translate(X, Y); cx.scale(z / 1000 * e * vira, z / 1000 * e); const p = P2(g[1]); if (borda) { cx.strokeStyle = '#000'; cx.lineJoin = 'round'; cx.lineWidth = borda * 1000 / z; cx.stroke(p); } cx.fillStyle = cor; cx.fill(p); cx.restore(); };
    for (const c of s.normalize('NFD')) {
      const k = '\u0301\u0300\u0302\u0303\u0327'.indexOf(c);
      if (k >= 0) {
        const q = this.caixa(F, '\'`^~,'[k]), a = this.caixa(F, lc), esc = k == 4 ? .75 : .8, m = lx + (a.x0 + a.x1) / 2 * z / 1000, r = esc * z / 1000;
        const Y = k == 4 ? b - q.y0 * r - .02 * z : b + a.y0 * z / 1000 - .05 * z - q.y1 * r;
        if (k == 0) { const g = this.caixa(F, '`'); pinta(this.letra(F, '`'), m + (g.x0 + g.x1) / 2 * r, b + a.y0 * z / 1000 - .05 * z - g.y1 * r, esc, -1); } else pinta(this.letra(F, '\'`^~,'[k]), m - (q.x0 + q.x1) / 2 * r, Y, esc);
        continue;
      }
      if (/[\u0300-\u036f]/.test(c)) continue; const g = this.letra(F, c); if (g[1]) pinta(g, x, b); lx = x; lc = c; x += (lw = g[0] * z);
    }
  },
  cx0: new Map(),
  caixa(F, c) {   // limites do desenho da letra, em milésimos
    const k = (F == MENUD.letras.B ? 'B' : 'T') + c; let r = this.cx0.get(k); if (r) return r; const n = (this.letra(F, c)[1].match(/-?[\d.]+/g) || [0, 0]).map(Number); r = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    for (let i = 0; i + 1 < n.length; i += 2) { r.x0 = Math.min(r.x0, n[i]); r.x1 = Math.max(r.x1, n[i]); r.y0 = Math.min(r.y0, n[i + 1]); r.y1 = Math.max(r.y1, n[i + 1]); } this.cx0.set(k, r); return r;
  },
  img(n) { let i = this.fig[n]; if (!i) { i = this.fig[n] = new Image(); i.src = 'menu/' + n; } return i.complete && i.naturalWidth ? i : null; },
  pinta(n, ...r) { const i = this.img(n); if (i) cx.drawImage(i, ...r); return !!i; },
  // ---------- som ----------
  som() { Som.toca('passo_parede1', .5); },
  musica(liga) {
    if (!liga) { this.mus?.pause(); return; } const m = this.mus ||= Object.assign(new Audio('sons/musica_menu.ogg'), { loop: true, preload: 'auto' }); m.volume = .4 * Math.min(1, Som.vol); if (m.paused && !document.hidden) m.play().catch(() => {});
  },
  // ---------- telas ----------
  aberto() { return !$('capa').hidden; },
  vivo() { return $('cena').hidden && (this.aberto() || rodando && pausa); },
  vai(e, guarda = true) { if (guarda) this.volta.push([this.est, this.sel]); this.est = e; this.sel = 0; this.t = 0; this.texto(); this.fala(); },
  atras() { const v = this.volta.pop(); if (!v) return; this.est = v[0]; this.sel = v[1]; this.t = 0; this.som(); this.texto(); this.fala(); },
  salvo() { return Salvo.ler(this.camp ? 'dupla' : 'historia'); },
  comeca(f, p, d, s = null, livre = false) {   // campanha nova, salva (s) ou capítulo avulso (livre)
    Teste.desliga(); DIF = d; Salvo.livre = livre; this.mao(s); return abreFase(f, p, s);
  },
  mao(s) { J1.armas = s ? { ...s.armas } : {}; for (const j of [J1, J2]) if (j) Object.assign(j, { armas: J1.armas, armaP: j == J1 && s?.P || 'serra', armaT: j == J1 && s?.T || 'pistola', granadas: 0, carregando: null }); },
  nivel(faz) { this.faz = faz; this.vai('nivel'); this.sel = 1; this.fala(); },
  // ---------- menu oculto: ↑ ↑ ↓ ↓ ← → ← →, ou cinco toques no canto de cima, à direita ----------
  codigo(dx, dy) { this.seq = ((this.seq || '') + (dy < 0 ? 'C' : dy > 0 ? 'B' : dx < 0 ? 'E' : 'D')).slice(-8); if (this.seq == 'CCBBEDED') { this.seq = ''; this.teste(); return true; } },
  teste() { if (!['titulo', 'principal', 'historia', 'pausa'].includes(this.est)) return; Som.toca('arma', .6); if (rodando) Object.assign(Teste, { f: Math.max(0, FASES.findIndex(q => q[0] == faseAtual)), p: Rot.idx || 0, P: Math.max(0, ARMAS_P.findIndex(a => a[0] == J1.armaP)), T: Math.max(0, ARMAS_T.findIndex(a => a[0] == J1.armaT)) }); Teste.d = DIF; this.vai('teste'); },
  itensTeste() {   // [nome, ação, valor, muda]
    const roda = (k, n) => d => { Teste[k] = (Teste[k] + d + n) % n; }, sim = k => [Teste[k] ? 'Ligada' : 'Desligada', () => { Teste[k] = !Teste[k]; if (rodando) Teste.ligado = true; }], arma = (k, n) => d => { roda(k, n)(d); if (rodando) { Teste.ligado = true; Teste.armas(); } };
    const f = FASES[Teste.f][0], n = pontosDe(f).length, cap = CAPS.find(c => c.f == f && c.ponto == Teste.p), L = [
      ['Vida infinita', ...sim('vida')], ['Granadas infinitas', ...sim('granadas')], ['Fase', FASES[Teste.f][1], d => { roda('f', FASES.length)(d); Teste.p = 0; }], ['Ponto', `${Teste.p + 1} de ${n}${cap ? ' · ' + cap.nome : ''}`, roda('p', n)],
      ['Arma pesada', ARMAS_P[Teste.P][1], arma('P', ARMAS_P.length)], ['Arma de fogo', ARMAS_T[Teste.T][1], arma('T', ARMAS_T.length)], ['Arma especial', ['Nenhuma', 'Metralhadora', 'Lança-chamas'][Teste.C], arma('C', 3)], ['Dificuldade', DIFS[Teste.d], roda('d', 3)]];
    return [...L.map(([n, v, m]) => [n, () => m(1), v, m]), ['Jogar esta fase', () => { rodando = pausa = false; Som.cala(); Som.ambiente(''); fechaQuadro(); this.mao(null); DIF = Teste.d; Teste.ligado = Salvo.livre = true; abreFase(f, Teste.p); }], [rodando ? 'Voltar à pausa' : 'Voltar', () => this.atras()]];
  },
  pintaTeste() {
    cx.globalAlpha = 1; cx.fillStyle = '#000c'; cx.fillRect(210, 40, 860, 640); this.txt('Menu de testes', 640, 56, 50, '#f51111', .5, 'B', 5); this.txt('Aqui nada é gravado: a campanha salva fica como está.', 640, 118, 20, '#ccc', .5);
    this.itens().forEach(([n, , v, m], i) => { const y = 160 + 49 * i, s = i == this.sel, c = s ? '#ff2a1c' : '#fff'; if (s) { cx.fillStyle = '#fff2'; cx.fillRect(230, y - 7, 820, 44); }
      if (!m) this.txt(n, 640, y, 28, c, .5, 'T', 3); else { this.txt(n, 260, y, 26, c, 0, 'T', 3); const w = Math.min(1, 480 / this.mede(MENUD.letras.T, v, 24)); this.txt('<', 520, y, 26, c, .5); this.txt('>', 1030, y, 26, c, .5); this.txt(v, 775, y + 1, 24 * w, c, .5, 'T', 3); this.zonas.push({ x: 495, y: y - 7, w: 60, h: 44, i, faz: () => { this.som(); m(-1); this.fala(); } }); }
      this.zonas.push({ x: 230, y: y - 7, w: 820, h: 44, i }); });
  },
  itens() {
    const V = ['Voltar', () => this.atras()];
    switch (this.est) {
      case 'principal': return [['Jogar a história', () => { this.camp = 0; this.vai('historia'); }], ['Campanha em dupla', () => { this.camp = 1; this.vai('historia'); }], ['Trocar jogador', () => this.jogadores()], ['Ajuda', () => this.vai('ajuda')]];
      case 'slots': return [0, 1, 2].map(i => [`Jogador ${i + 1}`, () => { Salvo.escolhe(i); this.principal(); }]);
      case 'historia': { const s = this.salvo(); return [...(s ? [['Continuar campanha salva', () => this.comeca(s.f, s.p, s.d, s)]] : []), ['Nova campanha', () => { this.troca = !!s; this.nivel(d => this.comeca(this.camp ? 'c1' : '1a', 0, d)); }], ['Escolher capítulo', () => { this.vai('capitulos'); const A = this.abertos(); this.faixa = this.sel = Math.max(0, this.lista().findLastIndex(c => A.has(Salvo.chave(c)))); this.fala(); }], V]; }
      case 'nivel': return [...DIFS.map((n, d) => [n, () => this.faz(d)]), V];
      case 'teste': return this.itensTeste();
      case 'ajuda': return [['Controles', () => this.vai('controles')], ['Golpes e dicas', () => this.vai('golpes')], ['Jogar em dupla', () => this.vai('dupla')], ['Apagar progresso', () => this.vai('apagar')], V];
      case 'apagar': return [['Não, voltar', V[1]], ['Sim, apagar', () => { Salvo.apaga(); this.atras(); this.aviso = `Progresso do Jogador ${Salvo.slot + 1} apagado`; this.avisoT = 2.5; }]];
      case 'pausa': return [[DIF == 2 ? 'Recomeçar a fase' : 'Último ponto salvo', () => { this.solta(); if (COOP) vezDe(J1); Rot.recomeca(); }], ['Continuar', () => this.solta()], ['Ajuda', () => this.vai('ajuda')], ['Sair para o menu', () => this.sai()]];
      case 'fim': return [[this.fim.botao, () => { if (this.fim.camp == null) return abreFase(faseEscolhida); const c = this.fim.camp; this.principal(); this.camp = c; this.vai('historia'); }], ['Menu principal', () => this.principal()]];
      case 'erro': return [['Menu principal', () => this.principal()]];
    }
    return [];
  },
  abertos() { return Salvo.vencidos(this.camp ? 'dupla' : 'historia'); },
  lista() { return CAPS.filter(c => (c.f[0] == 'c') == !!this.camp); },
  onde(i) {   // lugar de cada opção: [x, y, tamanho, alinhamento, cor, largura]
    switch (this.est) {
      case 'principal': case 'historia': case 'nivel': return [168.4, 268.5 + 45.3 * i, 27.6, 0, '#fff', 330];
      case 'ajuda': case 'apagar': return [640, 268 + 44 * i, 27, .5, '#000', 330];
      case 'pausa': return [455, 238.9 + 60 * i, 36, .5, '#000', 400];
      case 'fim': case 'erro': return [640, 560 + 50 * i, 36, .5, '#fff', 460];
    }
  },
  jogadores() { this.volta = [['titulo', 0]]; this.est = 'slots'; this.sel = Salvo.ultimo(); this.t = 0; this.texto(); this.fala(); },
  principal() { this.volta = [['titulo', 0], ['slots', Salvo.slot]]; this.est = 'principal'; this.sel = 0; this.t = 0; $('capa').hidden = false; this.musica(true); this.texto(); this.fala(); },
  resultado(titulo, msg, botao) { this.fim = { titulo, msg, botao }; this.arte = (this.arte + 1) % 3; this.volta = []; this.est = 'fim'; this.sel = 0; this.t = 0; $('capa').hidden = false; this.texto(); this.fala(); },
  carrega() { this.arte = (this.arte + 1) % 3; this.est = 'fase'; this.volta = []; this.t = 0; $('capa').hidden = false; this.musica(false); this.texto(); this.desenha(); },
  solta() { pausa = false; this.fechaPausa(); for (const k in apertos) apertos[k] = 0; Som.volta(); },
  fechaPausa() { this.volta = []; this.est = 'jogo'; this.texto(); },
  sai() { pausa = false; rodando = false; Som.cala(); Som.ambiente(''); fechaQuadro(); $('toque').hidden = true; this.principal(); },
  texto() {   // a página de ajuda é HTML, para caber mais texto e poder rolar
    const n = { controles: 'ajControles', golpes: 'ajGolpes', dupla: 'ajDupla' }[this.est]; $('papel').hidden = !n; for (const d of document.querySelectorAll('#papel section')) d.hidden = d.id != n; if (n) $('papel').querySelector('div').scrollTop = 0;
  },
  fala() { const q = this.est == 'capitulos' ? this.lista()[this.sel]?.nome + (this.abertos().has(Salvo.chave(this.lista()[this.sel])) ? '' : ', bloqueado') : this.itens()[this.sel]?.[0]; $('voz').textContent = this.est == 'titulo' ? 'Shank. Aperte Enter para continuar' : this.est == 'fim' ? `${this.fim.titulo}. ${this.fim.msg}. ${q}` : q || ''; },
  // ---------- comandos ----------
  move(dx, dy) {
    if (['titulo', 'principal', 'historia', 'pausa'].includes(this.est) && this.codigo(dx, dy)) return;
    if (this.est == 'teste' && dx) { const m = this.itens()[this.sel][3]; if (m) { this.som(); m(dx); this.fala(); } return; }
    if (this.est == 'capitulos') { const n = this.lista().length, d = dx || dy; this.sel = (this.sel + d + n) % n; this.som(); return this.fala(); }
    if (this.est == 'slots') { this.sel = (this.sel + (dx || dy) + 3) % 3; this.som(); return this.fala(); }
    if (!$('papel').hidden) { $('papel').querySelector('div').scrollTop += dy * 60; return; }
    const n = this.itens().length; if (!n || !dy) return; this.sel = (this.sel + dy + n) % n; this.som(); this.fala();
  },
  ok() {
    if (this.t < .15) return; if (this.est == 'pronto') return this.entra(); if (this.est == 'titulo') { this.som(); return this.jogadores(); }
    if (this.est == 'capitulos') { const c = this.lista()[this.sel]; if (!this.abertos().has(Salvo.chave(c))) { this.nega = .35; return this.som(); } this.som(); this.troca = false; return this.nivel(d => this.comeca(c.f, c.ponto, d, null, true)); } if (!$('papel').hidden) return this.atras();
    const i = this.itens()[this.sel]; if (i) { this.som(); i[1](); }
  },
  nao() { if (this.est == 'pausa') return this.solta(); if (this.volta.length) this.atras(); },
  entra() { let viu; try { viu = sessionStorage.shankEntrada; sessionStorage.shankEntrada = 1; } catch {} const t = () => { this.est = 'titulo'; this.t = 0; this.musica(true); this.fala(); }; viu ? t() : filme('introtomain', t); },
  pronto() { this.t = 0; if (navigator.userActivation?.hasBeenActive) return this.entra(); this.est = 'pronto'; $('voz').textContent = 'Aperte qualquer tecla'; },
  toque(x, y, clica) {   // rato ou dedo, em coordenadas da tela 1280x720
    if (clica && x > VW - 170 && y < 120 && this.est != 'capitulos') { const t = performance.now(); this.canto = [...(this.canto || []), t].filter(q => t - q < 3000); if (this.canto.length >= 5) { this.canto = []; return this.teste(); } if (this.est == 'titulo') return; }
    if (['pronto', 'titulo'].includes(this.est)) { if (clica) this.ok(); return; }
    const z = this.zonas.find(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h); tela.style.cursor = z ? 'pointer' : ''; if (!z) return;
    if (z.i != null && z.i != this.sel && (clica || this.est != 'capitulos')) { this.sel = z.i; if (!clica) this.som(); this.fala(); if (clica && this.est == 'capitulos') return this.som(); } if (clica) z.faz ? z.faz() : this.ok();
  },
  // ---------- desenho ----------
  passo(dt) { this.t += dt; document.body.classList.toggle('em-pausa', rodando && pausa); if (this.avisoT > 0) this.avisoT -= dt; if (this.vivo()) { this.controle(); } if (this.aberto() && $('cena').hidden) this.desenha(); },
  desenha() {
    base(); cx.globalAlpha = 1; this.zonas = []; const e = this.est;
    if (rodando && pausa && !this.aberto()) return this.pausado();
    cx.fillStyle = '#000'; cx.fillRect(0, 0, VW, VH);
    if (e == 'carga' || e == 'pronto') { cx.globalAlpha = e == 'pronto' ? 1 : .62 + .38 * Math.cos(this.t * 2.45); this.pinta('introscreen_i4.webp', 406, 60, 460, 532); cx.globalAlpha = 1; this.txt(e == 'pronto' ? this.dica('continuar') : this.aviso || 'Carregando…', 640, 620, 30, '#fff', .5, 'B'); return; }
    if (e == 'fase' || e == 'fim' || e == 'erro') {
      this.pinta(['splashscreen_i2', 'splashscreen_i4', 'splashscreen_i6'][this.arte] + '.jpg', 0, 0, VW, VH);
      if (e == 'fase') { this.txt(this.aviso || 'Carregando…', 1120, 640, 26, '#fff', 1, 'B', 6); return; }
      cx.fillStyle = '#000a'; cx.fillRect(0, 400, VW, 300); this.txt(e == 'fim' ? this.fim.titulo : 'Não foi possível abrir a fase', 640, 415, 60, '#f51111', .5, 'B', 6); this.quebra(e == 'fim' ? this.fim.msg : this.aviso, 640, 492, 24, 1000); return this.opcoes();
    }
    if (e == 'capitulos') return this.capitulos();
    this.pinta('titlescreen_i4.jpg', 0, 0, VW, VH);
    if (e == 'titulo') { this.txt(this.dica('continuar'), 322, 432, Math.min(36, 36 * 440 / this.mede(MENUD.letras.B, this.dica('continuar'), 36)), '#fff', .5, 'B'); return; }
    if (e == 'slots') return this.pintaSlots();
    if (e == 'teste') return this.pintaTeste();
    if (e == 'principal' || e == 'historia' || e == 'nivel') this.opcoes(); else this.ajuda(); if (e == 'principal' || e == 'historia' && (this.sel || !this.salvo())) this.txt(`Jogador ${Salvo.slot + 1}`, 168.4, 268.5 + 45.3 * 4 + 14, 22, '#fff', 0, 'T', 4); if (e == 'historia') this.resumo(); if (e == 'nivel') this.explica(); if (this.avisoT > 0) this.txt(this.aviso, 640, 640, 28, '#fff', .5, 'T', 6);
  },
  dica(q) { return document.body.classList.contains('com-toque') ? 'TOQUE PARA CONTINUAR' : this.usaCtl ? 'APERTE A PARA CONTINUAR' : 'APERTE ENTER PARA CONTINUAR'; },
  quebra(s, x, y, z, larg) { const L = ['']; for (const p of String(s || '').split(' ')) { const q = (L.at(-1) + ' ' + p).trim(); if (this.mede(MENUD.letras.T, q, z) > larg) L.push(p); else L[L.length - 1] = q; } L.forEach((l, i) => this.txt(l, x, y + i * z * 1.1, z, '#fff', .5, 'T', 4)); },
  opcoes() { this.itens().forEach(([n], i) => { const [x, y, z, al, cor, w] = this.onde(i), s = i == this.sel; this.txt(n, x, s && cor == '#fff' ? y - 2 : y, s && cor == '#fff' ? z * 1.12 : z, !s ? cor : cor == '#fff' ? '#ff2a1c' : '#da0606', al, 'T', s && cor == '#fff' ? 4 : 0); this.zonas.push({ x: x - w * al - 10, y: y - 4, w: w + 20, h: z + 12, i }); }); },
  capDe: s => CAPS.filter(q => q.f == s.f && q.ponto <= s.p).at(-1),
  pintaSlots() {
    cx.fillStyle = '#000a'; cx.fillRect(0, 0, VW, VH); this.txt('Quem vai jogar?', 640, 48, 60, '#f51111', .5, 'B', 6);
    for (let i = 0; i < 3; i++) {
      const x = 74 + 384 * i, y = 150, w = 364, h = 460, m = x + w / 2, s = i == this.sel, H = Salvo.ler('historia', i), D = Salvo.ler('dupla', i), u = H || D;
      cx.fillStyle = s ? '#3a0a08f2' : '#120c0be6'; cx.fillRect(x, y, w, h); cx.strokeStyle = s ? '#f51111' : '#6b5a48'; cx.lineWidth = s ? 6 : 2; cx.strokeRect(x, y, w, h);
      this.txt(`Jogador ${i + 1}`, m, y + 14, 42, s ? '#ff2a1c' : '#fff', .5, 'B', 4);
      cx.fillStyle = '#000'; cx.fillRect(x + 22, y + 74, 320, 212); if (u) this.pinta(`p${this.capDe(u).img}.jpg`, 0, 40, 256, 174, x + 26, y + 78, 312, 204); else this.txt('Vazio', m, y + 160, 34, '#9a8c7c', .5);
      const linha = (n, q, Y) => { const t = q ? this.capDe(q).nome : 'Ainda não começou', z = Math.min(21, 21 * 320 / this.mede(MENUD.letras.T, t, 21)); this.txt(n, x + 22, Y, 17, '#ffb0a8'); this.txt(t, x + 22, Y + 20, z, q ? '#fff' : '#9a8c7c'); if (q) this.txt(`${DIFS[q.d]} · Mortes: ${q.m}`, x + 22, Y + 45, 16, '#ccc'); };
      linha('História', H, y + 300); linha('Em dupla', D, y + 378); this.zonas.push({ x, y, w, h, i });
    }
    this.txt('Cada jogador tem a sua própria campanha.', 640, 636, 22, '#ddd', .5, 'T', 4);
  },
  resumo() { const s = this.salvo(); if (!s || this.sel) return; const c = CAPS.filter(q => q.f == s.f && q.ponto <= s.p).at(-1), y = 268.5 + 45.3 * 4 + 14; this.txt(c?.nome || FASES.find(q => q[0] == s.f)[1], 168.4, y, 22, '#fff', 0, 'T', 4); this.txt(`${DIFS[s.d]} · Mortes: ${s.m}`, 168.4, y + 27, 20, '#ddd', 0, 'T', 4); },
  explica() {
    const y = 268.5 + 45.3 * 4 + 14, L = [['Metade do dano.', 'Inimigos esperam mais e se defendem menos.'], ['Jogue e curta a história.'], ['Inimigos mais fortes', 'e nenhum ponto salvo dentro da fase!']][this.sel] || []; L.forEach((l, i) => this.txt(l, 168.4, y + 26 * i, 21, '#fff', 0, 'T', 4)); if (this.troca && this.sel < 3) this.txt('A campanha salva será substituída.', 168.4, y + 62, 19, '#ffb0a8', 0, 'T', 4);
  },
  ajuda() {
    if (!$('papel').hidden) { const r = tela.getBoundingClientRect(), k = r.width / VW, d = $('papel').style; this.pinta('helpoptionsdialog_i7.webp', 130, 60, 1020, 610); d.left = r.left + 190 * k + 'px'; d.top = r.top + 115 * k + 'px'; d.width = 900 * k + 'px'; d.height = 480 * k + 'px'; d.fontSize = 19 * k + 'px'; this.txt('Voltar', 640, 672, 30, '#da0606', .5, 'T', 5); this.zonas.push({ x: 540, y: 664, w: 200, h: 50 }); return; }
    this.pinta('helpoptionsdialog_i7.webp', 420, 165, 440, 389); this.txt(this.est == 'apagar' ? 'Apagar progresso?' : 'Ajuda', 640, 208, 40, '#900', .5, 'B'); if (this.est == 'apagar') this.txt(`Só do Jogador ${Salvo.slot + 1}: história e dupla`, 640, 400, 22, '#000', .5); this.opcoes();
  },
  cadeado(x, y, e) {
    cx.save(); cx.translate(x, y); cx.scale(e, e); cx.lineCap = 'butt'; for (const [w, c] of [[13, '#000'], [6, '#d8d0c4']]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.moveTo(-12, 0); cx.lineTo(-12, -11); cx.arc(0, -11, 12, Math.PI, 0); cx.lineTo(12, 0); cx.stroke(); }
    cx.fillStyle = '#000'; cx.fillRect(-23, -4, 46, 34); cx.fillStyle = '#c81a12'; cx.fillRect(-19.5, -.5, 39, 27); cx.fillStyle = '#000'; cx.beginPath(); cx.arc(0, 10, 4.5, 0, 7); cx.fill(); cx.fillRect(-2, 10, 4, 10); cx.restore();
  },
  capitulos() {
    const L = this.lista(), c = L[this.sel], n = L.length, A = this.abertos(), fechado = !A.has(Salvo.chave(c)), sv = this.salvo(); let d = this.sel - this.faixa; if (Math.abs(d) > n / 2 && n > 6) this.faixa += Math.sign(d) * n; this.faixa += (this.sel - this.faixa) * .2; if (Math.abs(this.sel - this.faixa) < .002) this.faixa = this.sel;
    if (this.img(`g${c.img}.jpg`)) this.fundo = c.img; if (this.fundo) this.pinta(`g${this.fundo}.jpg`, 0, 0, VW, 520); if (fechado) { cx.fillStyle = '#000c'; cx.fillRect(0, 0, VW, 520); } this.pinta('levelselectscreen_i20.webp', 0, 0, VW, VH);
    this.txt(this.camp ? 'A origem' : 'Modo história', 80.8, 28, 67, '#f51111', 0, 'B', 5);
    if (fechado) { this.nega = Math.max(0, (this.nega || 0) - 1 / 60); const x = 640 + Math.sin(this.nega * 60) * 26 * this.nega; this.cadeado(x, 190, 2.1); this.txt('Bloqueado', x, 252, 40, '#fff', .5, 'B', 5); this.txt(sv && this.capDe(sv) == c ? 'Você está neste capítulo: use "Continuar campanha salva".' : 'Vença este capítulo na campanha para o liberar.', 640, 302, 24, '#ffd0ca', .5, 'T', 4); }
    this.txt(`Liberados: ${L.filter(q => A.has(Salvo.chave(q))).length} de ${n}`, 84, 104, 22, '#fff', 0, 'T', 4);
    cx.save(); cx.beginPath(); cx.rect(26, 330, VW - 52, 370); cx.clip(); cx.transform(1.718, -.128, .128, 1.718, 658.35, 588.85);   // tira de filme inclinada, como no original
    const ordem = [...Array(9)].map((_, k) => k - 4).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const k of ordem) {
      const p = Math.round(this.faixa) + k, i = p; if (i < 0 || i >= n) continue; const x = (p - this.faixa) * 164 - 81, s = i == this.sel, q = L[i]; cx.fillStyle = '#000'; cx.fillRect(x, -52, 162, 107); this.pinta(`p${q.img}.jpg`, 0, 40, 256, 174, x + 6.4, -48, 149, 99); if (!A.has(Salvo.chave(q))) { cx.fillStyle = '#000b'; cx.fillRect(x + 6.4, -48, 149, 99); this.cadeado(x + 81, 4, .8); }
      if (s) { cx.strokeStyle = '#f00'; cx.lineWidth = 4; cx.strokeRect(x + 2, -53, 158, 109); }
      const z = s ? 19 : 12, larg = this.mede(MENUD.letras.B, q.nome, z), zz = larg > (s ? 178 : 146) ? z * (s ? 178 : 146) / larg : z; this.txt(q.nome, x + 81, s ? -72 : -46, zz, s ? '#fff' : '#dadada', .5, 'B', s ? 4 : 2.5);
      const X = 1.718 * (x + 81) + 658, Y = 588.85 - .128 * (x + 81); this.zonas.push({ x: X - 137, y: Y - 90, w: 274, h: 180, i });
    }
    cx.restore(); this.pinta('levelselectscreen_i1f.webp', 1066, 660, 181, 56); this.txt('Voltar', 1156, 668, 30, '#fff', .5); this.zonas.unshift({ x: 1060, y: 655, w: 195, h: 62, faz: () => this.atras() });
  },
  pausado() {
    if (this.est != 'pausa' && !this.volta.length) { this.est = 'pausa'; this.sel = 1; this.t = 0; this.volta = []; this.fala(); }
    cx.globalAlpha = .68; this.pinta('pausedialog_i7.jpg', 0, 0, VW, VH); cx.globalAlpha = 1; if (this.est == 'teste') return this.pintaTeste(); if (this.est != 'pausa') return this.ajuda();
    this.pinta('pausedialog_i9.webp', 230.85, 105.2, 460, 483); this.txt('Pausa', 451, 122, 53, '#900', .5, 'B'); this.opcoes();
    const c = NIVEL && CAPS.filter(q => q.f == faseAtual && q.ponto <= (Rot.idx || 0)).at(-1); if (c) { this.txt(`Jogador ${Salvo.slot + 1}`, 742, 100, 22, '#ddd'); this.txt(c.nome, 740, 130, 38, '#fff', 0, 'B', 4); this.txt(`Vida: ${Math.max(0, Math.round(S.hp / HP * 100))}%`, 742, 190, 26, '#fff'); this.txt(`Granadas: ${S.granadas || 0}`, 742, 226, 26, '#fff'); this.txt(`Mortes: ${S.mortes || 0}`, 742, 262, 26, '#fff'); this.txt(`Dificuldade: ${DIFS[DIF]}`, 742, 298, 26, '#fff'); if (Teste.ligado) this.txt('Modo de teste: nada é gravado', 742, 334, 22, '#ffb0a8'); }
  },
  controle() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) { this.ctl = null; return; } const b = i => !!g.buttons[i]?.pressed, y = b(13) || g.axes[1] > .6 ? 1 : b(12) || g.axes[1] < -.6 ? -1 : 0, x = b(15) || g.axes[0] > .6 ? 1 : b(14) || g.axes[0] < -.6 ? -1 : 0, n = { x, y, ok: b(0) || b(9) && !(rodando && pausa), nao: b(1), q: performance.now(), r: 0 }, a = this.ctl; this.ctl = n; if (!a) return; if (n.ok || n.nao || x || y) this.usaCtl = true;
    if ((x || y) && x == a.x && y == a.y) { n.q = a.q; n.r = a.r; if (n.r + (n.r ? 130 : 400) < performance.now() - n.q) { n.r = performance.now() - n.q; this.move(x, y); } } else if (x || y) this.move(x, y);
    if (n.ok && !a.ok) this.ok(); else if (n.nao && !a.nao) this.nao();
  }
};
addEventListener('keydown', e => {
  if (!Menu.vivo() || e.ctrlKey || e.altKey || e.metaKey) return; const c = e.code, m = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[c]; Menu.usaCtl = false;
  if (m) { e.preventDefault(); return Menu.move(...m); } if (e.repeat) return;
  if (Menu.est == 'pronto' || /^(Enter|NumpadEnter|Space|KeyJ)$/.test(c)) { e.preventDefault(); Menu.ok(); }
  else if (/^(Escape|Backspace|KeyP)$/.test(c) && !(rodando && pausa && Menu.est == 'pausa')) { e.preventDefault(); e.stopImmediatePropagation(); if (c != 'KeyP') Menu.nao(); }
});
{
  const pos = e => { const r = tela.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; }; let ini0 = null, andou = false;
  addEventListener('pointermove', e => { if (!Menu.vivo()) { tela.style.cursor = ''; return; } const p = pos(e); if (ini0 && Menu.est == 'capitulos') { const d = p[0] - ini0; if (Math.abs(d) > 120) { andou = true; ini0 = p[0]; const n = Menu.sel - Math.sign(d); if (n >= 0 && n < Menu.lista().length) Menu.move(-Math.sign(d), 0); } return; } if (e.pointerType != 'touch' && !e.target.closest?.('#papel')) Menu.toque(...p, false); });
  addEventListener('pointerdown', e => { if (Menu.vivo()) { ini0 = pos(e)[0]; andou = false; } });
  addEventListener('pointerup', e => { const f = ini0 !== null; ini0 = null; if (!f || andou || !Menu.vivo() || e.button || e.target.closest?.('#papel,#toque')) return; if (e.pointerType == 'touch') document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); Menu.toque(...pos(e), true); });
  addEventListener('pointercancel', () => { ini0 = null; });
  addEventListener('wheel', e => { if (Menu.vivo() && Menu.est == 'capitulos') { const n = performance.now(); if (n - (Menu.roda || 0) > 140) { Menu.roda = n; const s = Menu.sel + Math.sign(e.deltaY); if (s >= 0 && s < Menu.lista().length) Menu.move(Math.sign(e.deltaY), 0); } } }, { passive: true });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) Menu.musica(false); else if (Menu.aberto() && !['carga', 'pronto', 'fase', 'fim'].includes(Menu.est) && $('cena').hidden) Menu.musica(true); });
