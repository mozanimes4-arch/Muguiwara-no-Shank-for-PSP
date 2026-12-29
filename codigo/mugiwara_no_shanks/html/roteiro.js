'use strict';
// Roteiro das fases 1b e 1c: executa as ações que o jogo original guarda em cada fase (fases.js, gerado por gerar_fases.py).
// Um "Tick" vale 1/60 s. Regiões: [x, y, largura, altura].
const EV = { morre: 2003609493, pega: -830978248 }, sinal = h => h | 0;
const FILMES = {   // data/movies/*_animatic.lua: escurece (s), evento antes e depois do vídeo, música depois
  '1b-03': { esc: .5, depois: 'pretrainOutro', fecha: true }, '1b-04': { esc: 1, antes: 'disableControls', depois: 'bossIntroEnd', musica: 'TrainClimax' }, '1b-05': { esc: 0, depois: 'bossOutroEnd', fecha: true },
  '1c-01': { esc: 0 }, '1c-02': { esc: 1, depois: 'bossIntroEnd', musica: 'GenericBoss' }, '1c-03': { esc: 0, depois: 'butcherDead', fecha: true }
};
const DICAS = [[/grenades to throw/, 'Pule e jogue granadas para lançar mais longe'], [/Stay off the ledge/, 'Fique longe da beirada e atire no blindado com as pistolas'], [/Meatslab/i, 'Atire nas carcaças para atrair o Açougueiro']];

const Rot = {
  ativo: false, idx: 0,
  zera() { Object.assign(this, { gat: [], evs: [], seq: [], ondas: [], cams: [], limite: null, fatais: [], ventos: [], escuros: [], luzes: [], faixas: false, faixaK: 0, lento: false, vivos: [], esc: 0, filme: null, treme: false, z: 1, cx: 0, cy: 0, salta: true, acabou: false, escuro: 0 }); },
  comeca(i) {
    this.zera(); this.limDe = {}; this.ativo = true; this.idx = i; for (const c of NIVEL.camadas) c.vel = 0; const p = NIVEL.pontos[i], [x, y] = p.SpawnLocation0;
    Object.assign(S, { x, y: Math.max(chaoAbaixo(x, y + 80), y - 200), dir: p.FaceRight === false ? -1 : 1 }); volta = { x: S.x, y: S.y }; S.semControle = false; if (COOP) { const [a, b] = p.SpawnLocation1 || [x - 150, y]; vezDe(J2); Object.assign(S, { x: a, y: Math.max(chaoAbaixo(a, b + 80), b - 200), dir: J1.dir }); volta = { x: S.x, y: S.y }; toca('idle'); vezDe(J1); this.fimJ = 1.8; }
    this.exec(NIVEL.acoes); if (NIVEL.nome.includes('3c')) this.fatais.push({ r: [50880, -700, 71360, -180], jog: true, mob: true });   // o fundo do mar da 3c
    this.exec(p.Actions); this.toca(p.MusicCue || NIVEL.pontos.slice(0, i).map(q => q.MusicCue).filter(Boolean).pop());
    this.camera(0); this.salta = true; this.camera(0);
  },
  recomeca() { const m = S.mortes, i = DIF == 2 ? this.inicio || 0 : this.idx; this.denovo = true; reinicia(i); this.recomecou = COOP; S.mortes = m; S.inv = 1.5; toca('getup'); Salvo.grava(faseAtual, i, m); },
  toca(n) { Musica.toca(n); },

  // ---------- ações ----------
  exec(L, ctx) {
    for (const a of L || []) switch (a.Type) {
      case 'spawncharacter': this.nasce(a); break;
      case 'spawnregiontrigger': if (JSON.stringify(a.EnterActions || '').includes('toro_intro') && a.Region.Size[1] < 300) a.Region = { ...a.Region, Position: [a.Region.Position[0], a.Region.Position[1] - 300], Size: [a.Region.Size[0], 500] }; this.gat.push({ r: [...a.Region.Position, ...a.Region.Size], a, n: a.TriggerCount == 2 ? 1 : 1e9, dentro: false, fase: 0 }); break;
      case 'spawntrigger': this.evs.push({ ev: sinal(a.TriggerEvent), a, n: a.TriggerCount < 0 ? 1e9 : a.TriggerCount }); break;
      case 'setbounds': this.limite = a.reset || !a.p1 ? null : { a: a.p1[0], b: a.p2[0], y0: a.p1[1], y1: a.p2[1] }; break;
      case 'timedseq': this.agenda(a.Sequence, ctx); break;
      case 'enemygeneratoraction': this.novaOnda(a.params); break;
      case 'PopCamera': this.cams = this.cams.filter(c => c.id >>> 0 != a.id >>> 0); break;
      case 'PushRailCamera': case 'PushPositionalCamera': case 'PushGameCamera': case 'PushBossCamera': this.cams = this.cams.filter(c => c.id >>> 0 != a.id >>> 0); this.cams.push(a); break;
      case 'WarpCamera': this.salta = true; break;
      case 'genevent': this.evento(a.name); break;
      case 'disablecontrol': for (const p of ctx?.some(q => JOGS.includes(q)) ? ctx : JOGS) p.semControle = !!a.disable; break;
      case 'LoopLayer': for (const c of NIVEL.camadas) if (c.id == a.depth) c.vel = a.velocity[0]; break;
      case 'addareaeffect': { const r = [...a.lower, ...a.upper]; if (a.fatal) this.fatais.push({ r, moi: /grinder/.test(a.enterevent), jog: !!a.applytoplayer, mob: !!a.applytomob }); else if (a.windspeed) this.ventos.push({ r, v: a.windspeed * Math.cos(a.windangle) }); else if (a.Tags?.includes('dark')) this.escuros.push(r); break; }
      case 'playcinematic': this.cena(nomeCena(a.Cinematic)); break;
      case 'ifthenelse': this.exec(this.vale(a.condition) ? a.ifactions : a.elseactions, ctx); break;
      case 'setgameover': this.acabou = true; break;
      case 'tutorial': if (a.show && a.helptext) { const d = DICAS.find(d => d[0].test(a.helptext)); if (d) dica(d[1], 6); } break;
      case 'CameraShake': this.treme = a.magnitude > 0; break;
      case 'selectcontext': this.exec(a.Actions, a.Selector == 3 ? ini.filter(e => e.tags?.includes(a.Tag) && e.hp > 0) : a.Selector == 4 ? JOGS : a.Selector == 10 ? JOGS.filter((p, i) => i == a.slot) : a.Selector == 1 ? [] : a.Selector == 5 ? objs.filter(o => !o.fora && o.tags?.some(t => t.toLowerCase() == a.Tag.toLowerCase())) : []); break;
      case 'sendstategraphevent': for (const e of ctx || JOGS) enviaEvento(e, a.event); break;
      case 'teleport': if (ctx?.length && !JOGS.includes(ctx[0]) || ctx && !ctx.length) { acaoNova(a, ctx); break; } if (COOP) { const s = S; for (const p of ctx || JOGS) { vezDe(p); if (p.est == 'morto') p.hp = HP / 2; soltaTudo(); Object.assign(S, { x: a.target[0], y: Math.max(chaoAbaixo(a.target[0], a.target[1] + 80), a.target[1] - 200), vx: 0, vy: 0, est: 'livre' }); volta = { x: S.x, y: S.y }; toca('idle'); } vezDe(s); break; } Object.assign(S, { x: a.target[0], y: Math.max(chaoAbaixo(a.target[0], a.target[1] + 80), a.target[1] - 200), vx: 0, vy: 0, est: 'livre', d: null, g: null }); volta = { x: S.x, y: S.y }; toca('idle'); break;
      case 'spawnprop': criaObjeto(a); break;
      case 'spawnFX': criaEfeito(a); break;
      default: acaoNova(a, ctx);
    }
  },
  vale(c) { if (!c) return true; if (c.type == 36 && ARMA_HASH[c.weaponhash]) return !!S.armas[ARMA_HASH[c.weaponhash]]; if (c.type == 36) return NIVEL.nome.includes('1c') ? !!S.armas.machete : !!S.armas.doze; if (c.type == 12) return Math.random() < .5; if (c.type == 11) return ini.filter(e => e.hp > 0 && !e.fora && e.tags?.includes(c.lnode.Tag)).length < c.rnode.val; return true; },
  agenda(s, ctx) { if (s) this.seq.push({ t: (s.Ticks || 0) / 60, s, ctx }); },
  evento(n) {
    if (Musica.existe(n)) this.toca(n);
    else if (n == 'letterboxin') this.faixas = true; else if (n == 'letterboxout') this.faixas = false;
    else if (n == 'nearDeathStart') this.lento = true; else if (n == 'nearDeathStop') this.lento = false;
    else if (/^city_wind_start/.test(n)) Som.ambiente('amb_vento'); else if (/^train_ontracks_start/.test(n)) Som.ambiente('amb_trem'); else if (/^meatpacking_ambience_start/.test(n)) Som.ambiente('amb_frigorifico'); else if (/^(city_wind|train_ontracks|meatpacking_ambience)_end/.test(n) && Som.nAmb == { c: 'amb_vento', t: 'amb_trem', m: 'amb_frigorifico' }[n[0]]) Som.ambiente('');
    this.avisa(sinal(hash(n)));
  },
  avisa(h) { for (const g of [...this.evs]) if (g.ev == h && g.n > 0 && h != EV.morre && (g.a.Condition?.type != 11 || this.vale(g.a.Condition))) { g.n--; this.exec(g.a.Actions); } this.evs = this.evs.filter(g => g.n > 0); },
  nasce(a, onda) {
    const v = {}; for (const q of a.VarBank || []) v[q.Key] = q.Value;
    const t = tipoDe(a.Attributes), [x, y] = a.Position; if (!TAB[t]) return console.warn('sem tabela', a.Attributes);
    const e = cria(t, x, y, a.Attributes); e.dir = a.facing == 0 ? 1 : a.facing == 1 ? -1 : Math.sign(S.x - x) || 1; e.tags = a.Tags || []; e.aoMorrer = a.DeathActions; e.onda = onda; e.casa = [x, y];
    if (e.k.entra) e.k.entra(e, a.InitState);
    else entraEmCena(e, a.InitState || '', !!onda);
    this.vivos.push(e); return e;
  },

  // ---------- levas de inimigos ----------
  novaOnda(p) { const o = { p, w: -1, lim: p.setbounds && { a: p.setbounds.min_bounds[0], b: p.setbounds.max_bounds[0], y0: p.setbounds.min_bounds[1], y1: p.setbounds.max_bounds[1] } }; this.ondas.push(o); if (o.lim) { const q = COOP ? vivosJ().sort((a, b) => Math.abs(a.x - (o.lim.a + o.lim.b) / 2) - Math.abs(b.x - (o.lim.a + o.lim.b) / 2))[0] || S : S; trava = { ...o.lim, a: Math.min(o.lim.a, q.x - 60), b: Math.max(o.lim.b, q.x + 60), onda: o }; } this.proxima(o); },
  proxima(o) {
    const w = o.p.Waves[++o.w]; if (!w) { o.fim = true; if (o.lim) this.limite = null; if (o.p.boundstag) { const T = o.p.boundstag; this.gat = this.gat.filter(g => !g.a.Tags?.includes(T)); if (this.limDe[T]) { this.limite = null; mostra('Siga em frente'); } }   // o gerador devolve os limites ao terminar; por isso as fases os repõem 6 tiques depois
      if (trava?.onda == o) { trava = null; mostra('Siga em frente'); } return; }
    let t = w.initialdelay || 0; o.fila = (w.SpawnActions || []).map((a, i) => { const v = (a.VarBank || []).find(q => q.Key == 'spawndelay'); if (i) t += w.spawndelay || 0; return { t: t + (v ? +v.Value || 0 : 0), a }; }).sort((a, b) => a.t - b.t); o.t = 0; o.gente = []; o.pausa = 0; o.vivos = 0; this.exec(w.StartActions);
  },
  passoOnda(o, dt) {
    const w = o.p.Waves[o.w]; o.t += dt; o.pausa -= dt; const vivos = o.gente.filter(e => e.hp > 0 && !e.fora).length; if (vivos < o.vivos) o.pausa = (w.deathinterval || 0) * (w.maxenemies ? 1 : 0); o.vivos = vivos;
    while (o.fila.length && o.t >= o.fila[0].t && !(w.maxenemies && o.vivos >= w.maxenemies) && !(o.pausa > 0)) { const a = o.fila.shift().a; if (a.Type == 'spawncharacter') { const e = this.nasce(a, o); if (e) { o.gente.push(e); o.vivos++; } } else this.exec([a]); }
    if (trava?.onda == o && o.vivos && vivoS()) {   // rede de segurança: ninguém da leva perto por 20 s com a passagem fechada → o mais próximo volta para a arena
      const l = o.gente.filter(e => e.hp > 0 && !e.fora), perto = l.some(e => e.est == 'ataque' || Math.abs(e.x - S.x) < 1000 && Math.abs(e.y - S.y) < 330 && e.est != 'entra'); o.longe = perto ? 0 : (o.longe || 0) + dt;
      if (o.longe > 20 && S.chao) { o.longe = 0; const e = l.sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x))[0], D = S.x - trava.a > trava.b - S.x ? -1 : 1; console.warn('leva parada:', e.tipo, e.x | 0, e.y | 0, e.est, e.mn); Object.assign(e, { x: S.x + D * 420, y: Math.max(chaoAbaixo(S.x + D * 420, S.y + 60), S.y), vx: 0, vy: 0, est: 'livre', m: null, dorme: false, dir: -D }); }
    }
    if (!o.fila.length && !o.vivos && o.gente.every(e => (e.hp <= 0 || e.fora) && !(e.gx && !e.gx.morto && !e.fora && (e.agonia = (e.agonia || 0) + dt) < 6))) { this.exec(w.EndActions); this.proxima(o); }
  },

  // ---------- passo ----------
  dentro(r, m = 0) { return JOGS.some(p => { const y = p.y + 94; return (p.est != 'morto' || !COOP) && p.x > r[0] - m && p.x < r[0] + r[2] + m && y > r[1] - m && y < r[1] + r[3] + m; }); },
  passo(dt) {
    this.antesDaCena(); for (const q of [...this.seq]) if ((q.t -= dt) <= 0) { this.seq.splice(this.seq.indexOf(q), 1); this.exec(q.s.Actions, q.ctx); this.agenda(q.s.Next, q.ctx); }
    for (const g of [...this.gat]) { const d = this.dentro(g.r); if (d && !g.dentro && g.n > 0) { g.dentro = true; g.n--; const T = g.a.Tags?.find(t => /^_enemybounds/.test(t)); this.exec(g.a.EnterActions); if (T) this.limDe[T] = this.limite; } else if (!d && g.dentro) { g.dentro = false; this.exec(g.a.ExitActions); } }
    this.gat = this.gat.filter(g => g.n > 0 || g.dentro);
    for (const o of [...this.ondas]) this.passoOnda(o, dt); this.ondas = this.ondas.filter(o => !o.fim);
    let morreu = !!this.sumiu; this.sumiu = false; for (const e of [...this.vivos]) if (!e.anun && (e.hp <= 0 || e.fora) && !e.k.chefe) { e.anun = morreu = true; if (e.hp > 0) e.hp = 0; this.exec(e.aoMorrer); }
    this.vivos = this.vivos.filter(e => !e.anun);
    for (const g of [...this.evs]) { const c = g.a.Condition; if (!c) continue;
      if (c.type == 4 && morreu && !this.vivos.some(e => e.tags.includes(c.lnode.Tag || c.rnode.Tag)) && !objs.some(o => !o.fora && o.tags.includes(c.lnode.Tag || c.rnode.Tag))) { this.evs.splice(this.evs.indexOf(g), 1); this.exec(g.a.Actions); }
      else if (c.type == 15) { const b = ini.find(e => e.tags?.includes(c.lnode.Tag)), v = c.rnode.Value; if (b && b.x > v.Position[0]) { this.evs.splice(this.evs.indexOf(g), 1); this.exec(g.a.Actions); } } }
    for (let j = NIVEL.pontos.length - 1; j > this.idx; j--) { const r = NIVEL.pontos[j].Region, F = this.limite; if (r && (this.dentro([...r.Position, ...r.Size]) || F && S.chao && j == this.idx + 1 && S.x > F.b - 60 && r.Position[0] < S.x && r.Position[0] > F.a && S.y + 94 > r.Position[1] && S.y < r.Position[1] + r.Size[1])) {   // passou voando por cima do ponto e parou no limite: conta na mesma
      this.idx = j; const p = NIVEL.pontos[j]; this.exec(p.Actions); this.toca(p.MusicCue); salvaPonto(j); break; } }
    if (!COOP) for (const w of this.ventos) if (S.x > w.r[0] && S.x < w.r[2] && S.y > w.r[1] && S.y < w.r[3] && S.est != 'morto') { const o = { ...S, vx: w.v * .22, vy: 0, chao: false }; const y = S.y; move(o, dt); S.x = o.x; S.y = y; }   // vento da locomotiva: empurra para trás
    const L = trava || this.limite; if (COOP) limitaJ(L); else if (L && S.est != 'morto') { const x = lim(S.x, L.a + 40, L.b - 40); if (x != S.x) { S.x = x; if (S.est == 'corrida' || S.est == 'rampa') S.est = 'livre'; } }
    if (S.x < 40) S.x = 40; this.faixaK = lim(this.faixaK + (this.faixas ? 3 : -3) * dt, 0, 1); const es = this.escuros.some(r => S.x > r[0] && S.x < r[2] && S.y + 80 > r[1] && S.y < r[3]); this.escuro = lim(this.escuro + (es ? 2 : -2) * dt, 0, 1);
    if (this.filme?.conta > 0) { if ((this.filme.conta -= dt) <= 0) this.filme.pronto = true; } else if (this.filme && !this.filme.pronto && !this.filme.f.dois && (this.esc += dt / Math.max(this.filme.f.esc, .01)) >= 1) this.filme.pronto = true;   // a tela escurece e o ciclo abre o vídeo
    else if (!this.filme && this.esc > 0) this.esc -= dt * 2;
  },
  fatal(o) { return o.y < -900 || this.fatais.some(({ r, jog, mob }) => (o.tipo ? mob : jog) && o.x > r[0] && o.x < r[2] && o.y > r[1] && o.y < r[3]); },
  moedor(o) { return this.fatais.some(({ r, moi }) => moi && o.x > r[0] && o.x < r[2] && o.y > r[1] && o.y < r[3]); },

  // ---------- cenas ----------
  cena(n) {
    if (PEQUENOS[n]) { pede = PEQUENOS[n]; return; } const f = FILMES[n]; if (!f || this.filme) return; if (f.dois) { soltaRefem(); this.filme = { n: f.n, f, pronto: false }; this.toca(''); return abreDuplo(f.dois); }
    if (f.quadro) { pede = f.quadro[0]; f.t = f.quadro[1]; this.filme = { n: f.n, f, pronto: false, conta: f.quadro[1] }; return; }
    soltaRefem(); this.filme = { n: f.n || n.replace(/-/g, '_'), f, pronto: false, antes: f.antes }; if (f.esc == 0) { this.filme.pronto = true; this.esc = 1; }
  },
  antesDaCena() { const a = this.filme?.antes; if (a) { this.filme.antes = null; this.evento(a); } },   // o evento sai um passo depois, quando os gatilhos dele já existem
  depoisDaCena() { const { f } = this.filme; this.antesDaCena(); this.filme = null; if (f.musica) this.toca(f.musica); if (f.depois) this.evento(f.depois); if (f.fecha) this.acabou = true; this.salta = true; this.camera(0); },

  // ---------- câmera ----------
  alvo() {
    const c = this.cams.at(-1), bx = S.x, by = S.y + 100;
    if (!c || c.Type == 'PushGameCamera') { const [ox, oy] = c?.offset || [200, 100]; return [S.x + ox + 100 * S.dir, S.y + oy, .8]; }   // defaultcamera.lua: Offset, SideFacingOffset, Zoom
    if (c.Type == 'PushPositionalCamera') return [...c.target, c.zoom];
    if (c.Type == 'PushBossCamera') { const b = ini.find(e => e.k.chefe && e.hp >= 0); if (!b) return [S.x, S.y + 170, 1]; const d = Math.abs(b.x - S.x) + 560, h = Math.abs(b.y - S.y) + 520; return [(b.x + S.x) / 2, Math.min(b.y, S.y) + 200, lim(Math.min(1280 / d, 720 / h), .6, c.maxzoom || 1)]; }
    const N = c.nos; let m = null, best = 1e18; if (!N?.length) return [S.x, S.y + 170, c.zoom];
    for (let i = 0; i < Math.max(1, N.length - 1); i++) {
      const A = N[i], B = N[i + 1] || A, dx = B[0] - A[0], dy = B[1] - A[1], k = lim(((bx - A[0]) * dx + (by - A[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), x = A[0] + dx * k, y = A[1] + dy * k, d = (x - bx) ** 2 + (y - by) ** 2;
      if (d < best) { best = d; const f = j => A[j] + (B[j] - A[j]) * k; m = [x + f(3) + f(5) * S.dir, y + f(4), f(2)]; }
    }
    m[1] = lim(m[1], S.y + 100 - 230 / m[2], S.y + 100 + 200 / m[2]); m[0] = lim(m[0], S.x - 420 / m[2], S.x + 420 / m[2]); return m;   // o Shank nunca sai do quadro
  },
  camera(dt) {
    let [x, y, z] = cameraJ(() => this.alvo()); const w = 1280 / z, h = 720 / z, L = trava || this.limite, livre = this.cams.at(-1)?.Type != 'PushPositionalCamera';
    if (L && livre) x = L.b - L.a > w ? lim(x, L.a + w / 2, L.b - w / 2) : (L.a + L.b) / 2; x = lim(x, w / 2, NIVEL.larg - w / 2); y = Math.max(y, h / 2);   // como no original, a imagem nunca mostra abaixo do limite da fase (medido no vídeo: 1b, 9:45 e 12:15)
    const k = this.salta ? 1 : Math.min(1, dt * 5), kz = this.salta ? 1 : Math.min(1, dt * 2.5); this.salta = false;
    this.cx += (x - this.cx) * k; this.cy += (y - this.cy) * (S.vy < -900 && k < 1 ? Math.min(1, dt * 9) : k); this.z += (z - this.z) * kz; Z = this.z; cam.x = this.cx - 640 / Z; cam.y = this.cy - 360 / Z;
  }
};
const larguraTela = () => 1280 / Z;

// ---------- entrada dos inimigos em cena (InitState) ----------
const PARADOS = { cleangun_loop: ['cleaning', 'inactive_idle_loop'], radio_loop: ['radio_loop'], nail_loop: ['nail_loop', 'scratch_loop'], drink_loop: ['drink_loop'], listen_pre: ['listening_loop', 'listen_loop'], inactive: ['inactive_idle_loop', 'laughing', 'idle'], shuffle_scared_start: ['shuffle_back_loop'], cleangun_loop2: ['cleaning', 'inactive_idle_loop'], listen_loop: ['listening_loop', 'listen_loop', 'inactive_idle_loop'], intro_idle: ['idle'], listening_loop: ['listening_loop', 'listen_loop', 'inactive_idle_loop'], scratch_loop: ['scratch_loop', 'nail_loop', 'inactive_idle_loop'], smoke_loop: ['smoke_loop', 'inactive_idle_loop'], poledance: ['poledance', 'pole_dance', 'inactive_idle_loop', 'idle'] };
const ENTRADAS = { fg_rollin: ['fg_roll_in'], fg_jumpin: ['fg_jump_in', 'fg_jump'], climb_fast: ['climb_fast', 'wallclimb_vault'], climb_slow: ['climb_slow', 'climb_fast'] };
function entraEmCena(e, n, leva) {
  const acha = L => L?.find(a => e.tab.n[a]), p = acha(PARADOS[n]), q = acha(ENTRADAS[n]);
  if (p) { e.dorme = 600; e.an = p; e.t = ale(0, 1); return; }
  if (q) { ESTADO['entra_' + q] ||= { a: q, f: e.tab.n[q].dur * 30, inv: true }; vai(e, 'entra_' + q); return; }
  if (ENTRADAS[n] && !leva) return;
  if (ENTRADAS[n]) { const piso = chaoAbaixo(e.x, e.y); let h = 520; while (h > 40 && chaoAbaixo(e.x, e.y + h) > piso + 20) h -= 40; e.y += h;   // sem atravessar o teto
    e.chao = false; e.est = 'salto'; tocaI(e, 'cai'); return; }   // os grandes não têm essa entrada: caem de cima
  if (n == 'rappel_top') { const c = tetos.find(c => e.x > Math.min(c.x1, c.x2) && e.x < Math.max(c.x1, c.x2) && c.y1 > e.casa[1] - 260 && c.y1 < e.casa[1] + 40); if (c) { e.y = c.y1 - (e.alt || 170) - 12; e.chao = false; } return vai(e, 'rapel'); }   // a corda desce por baixo da laje
  if (/^run(_start)?$/.test(n) && !e.k.cao) return vai(e, 'entraCorre'); if (n == 'run_away') { e.rumo = [e.x + e.dir * 1200, e.y]; e.rumoT = 4; return; }
  if (!leva) e.dorme = 1050; else if (n == 'run_start' && e.k.cao) vai(e, 'corre');
}
function acorda(e) { if (!e.dorme) return; e.dorme = 0; e.t = 0; if (!e.k.fixo && e.est == 'livre') { e.cd = ale(.2, .7); tocaI(e, 'parado'); } }

// ---------- desenho por cima do mundo: escuridão, faixas de cinema e fade ----------
function pintaRoteiro() {
  if (Rot.escuro > 0) {
    const g = (x, y, r, a) => { const G = cx.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, `rgba(255,225,160,${a})`); G.addColorStop(1, 'rgba(255,225,160,0)'); return G; };
    cx.fillStyle = `rgba(6,6,14,${.42 * Rot.escuro})`; cx.fillRect(0, 0, VW, VH); cx.globalCompositeOperation = 'lighter'; for (const [x, y] of Rot.luzes) { const X = tx(x), Y = ty(y); if (X < -500 || X > VW + 500) continue; cx.fillStyle = g(X, Y, 420, .2 * Rot.escuro); cx.fillRect(X - 420, Y - 420, 840, 840); } cx.globalCompositeOperation = 'source-over';
  }
}
function pintaFaixas() {   // letterboxin: coordenadas de tela
  if (Rot.faixaK > 0) { const h = 84 * Rot.faixaK; cx.fillStyle = '#000'; cx.fillRect(0, 0, 1280, h); cx.fillRect(0, 720 - h, 1280, h); }
  if (Rot.esc > 0) { cx.fillStyle = `rgba(0,0,0,${Math.min(1, Rot.esc)})`; cx.fillRect(0, 0, 1280, 720); }
}
