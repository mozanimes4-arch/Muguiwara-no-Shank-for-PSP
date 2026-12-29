'use strict';
// Dificuldade, modo de teste e campanha salva. Difícil usa os números que o original troca em DifficultyHard(); Fácil é nosso, porque os scripts do original não o distinguem do Normal.
let DIF = 1; const DIFS = ['Fácil', 'Normal', 'Difícil'];
const porDif = (normal, dificil) => DIF == 2 ? dificil : normal;
const CHANCE_DEF = [.5, 1, 1.5], ESPERA_GRUPO = [1.6, 1, 1];   // *_CHANCE_MODIFIER_HARD = 1.5
const MIRA_DIF = [1.3, 1, .8], PAUSA_DIF = [1.3, 1, .8];   // GUN_AIM_TIME e POST_ATTACK_COOLDOWN_MODIFIER_HARD = 0.8
const PRE_DIFICIL = { aSoco1P: 12, aSoco3P: 15, aCargaP: 10, aSaltoP: 10, aGanchoP: 10, mgPre: 22, uziPre: 13 * .8 };   // preparações mais curtas: butcher, med_grappler e girl_uzi
const CHEFE_DIFICIL = { kick_pre: 20 / 12, throw_pre: 30 / 18, grapple_charge_pre: 35 / 19, charge_start_pre: 55 / 24, ground_punch_pre: 36 / 18 };   // fakebutcher_constants.lua
const GARRA_DIFICIL = { 2: 3, 5: 7, 6: 9, 8: 12, 10: 12 };   // med_grappler_constants.lua
function danoDif(e, d) { return DIF != 2 || e?.k?.grafo ? d : e?.k?.luta == 'garra' && GARRA_DIFICIL[d] || d * 1.5; }   // DAMAGE_MODIFIER_HARD; os chefes de grafos.js já trazem os seus valores
function ajustaEstado(e, n, mira, espera) {   // depois do início de um golpe: tempo de mira e descanso
  if (/^(mira|akMira|edMira|miraBastao)$/.test(n) && e.mira != mira) e.mira *= MIRA_DIF[DIF]; if (/^(cargaPara|miniPst|lancaTiro)$/.test(n) && e.espera != espera) e.espera *= PAUSA_DIF[DIF];
}
function perde(d) { if (!Teste.vida) S.hp -= d * (DIF ? 1 : .5); }   // toda a vida que o Shank perde passa por aqui

// ---------- modo de teste (menu oculto): enquanto está ligado, nada é gravado ----------
const Teste = {
  ligado: false, vida: false, granadas: false, quer: null, f: 0, p: 0, P: 0, T: 0, C: 0,
  desliga() { Object.assign(this, { ligado: false, vida: false, granadas: false, quer: null }); },
  async armas() {   // libera todas e põe na mão as escolhidas
    const C = [null, 'minigun', 'flamethrower'][this.C]; for (const [k] of [...ARMAS_P, ...ARMAS_T]) S.armas[k] = true;
    if (C) { const n = CARGA[C].item; TOBJ[n] ||= await tabela(OBJ[n].p, OBJ[n].a); }
    const s = S; for (const p of JOGS) { p.armaP = ARMAS_P[this.P][0]; p.armaT = ARMAS_T[this.T][0]; } this.quer = C || 'nada'; if (S != s) vezDe(s);
  },
  passo() {   // a arma especial entra ou sai assim que o Shank estiver livre no chão
    if (this.quer && J1.chao && ['livre', 'carga'].includes(J1.est) && !J1.semControle) { const q = this.quer, s = S; this.quer = null; if ((J1.carregando || 'nada') != q) { vezDe(J1); if (S.est == 'carga') { S.carregando = null; S.est = 'livre'; S.g = null; toca('idle'); } if (q != 'nada') pegaCarga(q); if (S != s) vezDe(s); } }
    if (this.granadas) for (const p of JOGS) p.granadas = Math.max(p.granadas, 9);
  }
};

// ---------- campanha salva: três jogadores, cada um com uma da história e outra da dupla ----------
const Salvo = {
  slot: 0, livre: false, falhou: false,   // livre: a fase foi aberta por "Escolher capítulo"
  canal: f => f[0] == 'c' ? 'dupla' : 'historia',
  bruto() {   // os três espaços; gravações de versões anteriores ficam com o Jogador 1
    const limpo = L => [0, 1, 2].map(i => L[i] && typeof L[i] == 'object' ? L[i] : {});
    try { const o = JSON.parse(localStorage.shankSalvo || 'null'); if (o && typeof o == 'object') return limpo(Array.isArray(o.slots) ? o.slots : [o]); } catch {}
    const r = {}; try { const a = JSON.parse(localStorage.shankOnde || 'null'); if (a && NIVEIS[a.f]) r[this.canal(a.f)] = { f: a.f, p: a.f == '1a' && a.p ? BOSS_1A : a.p, d: 1, armas: JSON.parse(localStorage.shankArmas || '{}') }; } catch {} return limpo([r]);
  },
  escreve(L) { try { localStorage.shankSalvo = JSON.stringify({ slots: L }); localStorage.removeItem('shankOnde'); localStorage.removeItem('shankArmas'); } catch { if (!this.falhou) { this.falhou = true; mostra('O navegador não deixou salvar', 4); } } },
  escolhe(i) { this.slot = i; try { localStorage.shankSlot = i; } catch {} },
  ultimo() { try { return Math.min(2, Math.max(0, localStorage.shankSlot | 0)); } catch { return 0; } },
  apaga() { const L = this.bruto(); L[this.slot] = {}; this.escreve(L); },
  ler(canal, slot = this.slot) {
    const s = this.bruto()[slot][canal]; if (!s || typeof s.f != 'string' || !NIVEIS[s.f] || this.canal(s.f) != canal) return null;
    return { f: s.f, p: Math.min(Math.max(0, s.p | 0), pontosDe(s.f).length - 1), d: [0, 1, 2].includes(s.d) ? s.d : 1, armas: s.armas && typeof s.armas == 'object' ? s.armas : {}, P: s.P, T: s.T, g: +s.g || 0, m: s.m | 0 };
  },
  poe(canal, s) { const L = this.bruto(), o = L[this.slot]; if (s) o[canal] = s; else delete o[canal]; this.escreve(L); },
  ordem: s => FASES.findIndex(q => q[0] == s.f) * 100 + s.p,
  // capítulos vencidos: um capítulo está vencido quando se chega ao começo do seguinte; só esses abrem em "Escolher capítulo"
  chave: c => c.f + '/' + c.ponto,
  passados(s) { const L = CAPS.filter(c => this.canal(c.f) == this.canal(s.f)), n = L.filter(c => this.ordem({ f: c.f, p: c.ponto }) <= this.ordem(s)).length; return L.slice(0, Math.max(0, n - 1)).map(this.chave); },
  vencidos(canal, slot = this.slot) { const v = this.bruto()[slot].venceu, a = this.ler(canal, slot); return new Set([...(Array.isArray(v) ? v : []), ...(a ? this.passados(a) : [])]); },
  vence(L) { if (Teste.ligado || !L.length) return; const T = this.bruto(), o = T[this.slot], v = Array.isArray(o.venceu) ? o.venceu : [], n = [...new Set([...v, ...L])]; if (n.length > v.length) { o.venceu = n; this.escreve(T); } },
  grava(f, p, m = J1.mortes || 0) {
    if (Teste.ligado) return; this.vence([...this.vencidos(this.canal(f)), ...this.passados({ f, p })]); const a = this.ler(this.canal(f)), s = { f, p, d: DIF, armas: { ...J1.armas }, P: J1.armaP, T: J1.armaT, g: J1.granadas || 0, m };
    if (this.livre && a && (a.d != s.d || this.ordem(a) > this.ordem(s))) return; this.poe(this.canal(f), s);   // um capítulo avulso nunca faz a campanha recuar
  },
  armas() { const a = faseAtual && this.ler(this.canal(faseAtual)); if (!a || Teste.ligado || a.f != faseAtual || a.d != DIF) return; this.poe(this.canal(faseAtual), { ...a, armas: { ...J1.armas }, P: J1.armaP, T: J1.armaT }); }
};
const guardaArmas = () => Salvo.armas(), salvaPonto = i => { Salvo.vence(Salvo.passados({ f: faseAtual, p: i })); Salvo.grava(faseAtual, DIF == 2 ? Rot.inicio || 0 : i); };   // no Difícil não há pontos: vale o começo da fase
const PONTOS_1A = [[900, 192], [5436, 264, 5488, -4, 172, 1074], [9048, 272, 9145, 63, 121, 1972], [12080, 250, 12532, 278, 200, 776], [17912, 2057, 18706, 1965, 100, 852], [25532, 2234, 25712, 2042, 200, 648], [31376, 1942, 31708, 1798, 200, 720], [46351, 640]];   // Checkpoints de campaign_1a: onde o Shank volta e a área que ativa
const BOSS_1A = 7, pontosDe = f => f == '1a' ? PONTOS_1A : NIVEIS[f].pontos;
