'use strict';
// Comandos para os testes automaticos (teste.txt, linhas "j ..."): so a versao de teste os chama
function testeConsole(t) {
  const [c, a, b, d] = t.split(' ');
  if (c == 'fase') { relogios = []; Teste.ligado = Salvo.livre = true; Teste.vida = d == 'vida'; DIF = 1; Menu.mao(null); const f = $('cena'); f.pause(); f.hidden = true; f.onended = null; abreFase(a, b | 0); }
  if (c == 'varre' && a < pontosDe(faseAtual).length) { try { console.log(varre(+a)); } catch (e) { console.log('V ' + faseAtual + ' ' + a + ' ERRO ' + e.message); } }
  if (c == 'ingles') { if (IDIOMA == 'pt') trocaIdioma(); }
  if (c == 'recomeca') { N_semente(777); T = 0; reinicia(+a); T = 0; }
  if (c == 'pressa') semEspera = true;
  if (c == 'filme') { const f = $('cena'); if (!f.hidden && f.onended) { const g = f.onended; g(); } }
  if (c == 'diz') console.log(`${t} | ${faseAtual} menu ${Menu.est} rodando ${rodando} capa ${!$('capa').hidden} cena ${!$('cena').hidden ? $('cena').src : '-'} | x ${S.x | 0} y ${S.y | 0} ${S.est}/${S.an} hp ${S.hp | 0} | inimigos ${ini.length} ${ini.slice(0, 6).map(e => e.tipo + ':' + (e.hp | 0) + ':' + e.est).join(' ')} objs ${objs.length} balas ${balas.length} fx ${fx.length}`);
  if (c == 'vai') { S.x = +a; S.y = +b; S.vy = 0; S.chao = false; }
  if (c == 'mata') for (const e of ini) if (e.hp > 0 && Math.abs(e.x - S.x) < 1500) fere(e, { dano: 60, dir: S.dir, forte: true, tag: 'knockback' });
  if (c == 'arma') { S.armas[b] = true; if (a == 'P') S.armaP = b; else S.armaT = b; }
 
  if (c == 'prox') { ini = []; proximaFase(); } if (c == 'toca') { const m = novoAudio('sons/' + a + '.ogg'); m.volume = 1; m.play(); } if (c == 'cala') Som.cala();
  if (c == 'granadas') S.granadas = 9; if (c == 'lingua') for (const l of provaLingua()) console.log(l);
}
N_teste(testeConsole);
// confere a linguagem: o mesmo codigo corre no Node (testa_lingua.js) e na PSP, e os textos tem de ser iguais
function provaLingua() {
  const R = [], d = (...a) => R.push(a.map(x => typeof x == 'object' ? JSON.stringify(x) : String(x)).join(' '));
  const nomes = ['blood_hit_source', 'swipe_source', 'shank_source2', 'shank_source', 'med_thug_hermoso', 'dog_black', 'dog_blue', 'lrg_viper_x', 'girl_bo_source', 'girl_mob_a', 'bullet', 'props_source', 'weapon_source', 'toro_source', 'shank_basic'];
  for (const n of nomes) d(n, COM_ANINHADAS.test(n), DIREITA.test(n), /^(run|sprint)?_?x$/.test(n), /s+h/.exec(n)?.[0], n.split('_'), /_(\w+?)_/.exec(n)?.[1]);
  d([5, 3, 10, 1].sort(), [5, 3, 10, 1].sort((a, b) => a - b), [1, 2, 3, 4].splice(1, 2), [...'abc'].reverse(), [1, [2, 3]].flatMap(x => x), [3, 1, 2].findLast(x => x > 1), [1, 2, 3].at(-1), [1, 2, 3].slice(-2), [1, 2].concat([3], 4), [1, 2, 3].indexOf(3), Math.max(...[1, 9, 4]));
  const o = { b: 1, a: 2, 10: 'x', 2: 'y' }; delete o.b; o.c = 3; d(Object.keys(o), Object.entries(o), 'a' in o, 'b' in o, { ...o, a: 5 }); for (const k in o) d(k);
  const s = new Set([1, 2, 2, 3]), m = new Map([['x', 1], ['y', 2]]); s.delete(2); m.set('z', 3); m.delete('x'); d([...s], [...m], s.has(1), m.get('y'), m.size, s.size);
  let x = 0; x ||= 5; let y = null; y ??= 'n'; let z = 1; z &&= 7; d(x, y, z, x > 4 && 'sim', 0 || null, undefined ?? 4, y?.length, o.nada?.x?.y, (void 0) === undefined, null == undefined, 0 == '', '5' == 5, NaN == NaN);
  d(7 % 3, -7 % 3, 7.5 % 2, 2 ** 5, 7 / 2 | 0, -7 / 2 | 0, 5 & 3, 5 | 3, 1 << 4, -1 >>> 28, ~5, Math.round(-1.5), Math.round(2.5), Math.sign(-3), Math.hypot(3, 4), Math.floor(-1.2), Math.ceil(-1.2), +'12.5', '3' * '4', '3' + 4, 1 + null, [] + 1, `a${1 + 1}b`);
  const f = []; for (let i = 0; i < 3; i++) f.push(() => i); d(f.map(g => g())); let c = 0; const inc = () => ++c; inc(); inc(); d(c, c++, c, --c); const [p, , q = 9, ...r] = [1, 2, undefined, 4, 5]; d(p, q, r); const { a: aa, nada: nn = 'pad' } = o; d(aa, nn); let i1 = 1, i2 = 2; [i1, i2] = [i2, i1]; d(i1, i2);
  const w = v => { switch (v) { case 1: case 2: return 'um-dois'; case 'a': return 'letra'; default: return 'outro'; } }; d(w(1), w(2), w('a'), w(9)); let tx = ''; for (const v of [1, 2, 3, 4]) { if (v == 2) continue; if (v == 4) break; tx += v; } d(tx); let k = 0; do { k++; } while (k < 5); d(k); try { null.x; } catch (e) { d('apanhou'); } try { throw Error('meu'); } catch (e) { d(e.message); }
  d('Olá Çã'.toUpperCase(), 'ÁB'.toLowerCase(), 'a-b-c'.replace(/-/g, '+'), 'a-b-c'.replace('-', '+'), 'abc'.replace(/b/, z => z + z), ' x '.trim(), 'abc'.charCodeAt(1), 'abcdef'.substr(1, 3), 'abc'.at(-1), 'x,y;z'.split(/[,;]/), (3.14159).toFixed(2), String(1.5), String(100000), String(0.1), 1e7, parseInt('12px'), JSON.stringify({ a: [1, null, 'q"'], b: undefined, c: true }), JSON.parse('{"a":[1,2,{"b":"c"}],"d":-1.5}'), 'x1y22'.match(/\d+/g), [...'"A":"b" "A":"c"'.matchAll(/"A":"(\w)"/g)].map(e => e[1]));
  const ob = { v: 3, dobro() { return this.v * 2; }, seta() { return [1, 2].map(e => e * this.v); }, get lido() { return this.v + 1; } }; d(ob.dobro(), ob.seta(), ob.lido); const vv = { ...ob, v: 10 }; d(vv.dobro()); ob.v += 2; ob.v--; ob['v'] *= 3; d(ob.v); const pad = (a, b = a + 1, c = 'z') => [a, b, c]; d(pad(1), pad(1, 5), pad(1, undefined, 2)); d([1, 2, 3, 4].filter(e => e % 2).map(String), [0, 1, '', 'a', null].filter(Boolean), Array.from({ length: 3 }, (_, i) => i * i), Array.isArray([]), [[1, 'b'], [0, 'a']].sort((a, b) => a[0] - b[0]), typeof null, typeof w, typeof 'x', typeof undefined, [1, 2, 3].some(e => e > 2), [1, 2, 3].every(e => e > 2), [1, 2, 3].reduce((a, b) => a + b, 10), Object.fromEntries([['a', 1]]), Object.values({ a: 1, b: 2 }));
  const din = 'a1 b2 c1'.split(' ')[1], tb0 = { b2: 'achou', a1: 1 }, din2 = 'b' + 2; d(tb0[din], din == 'b2', din === din2, tb0[din2], din == din2, ['a1', 'b2'].includes(din), ['a1', 'b2'].indexOf(din2), new Set(['b2']).has(din), new Map([[din, 5]]).get('b2'), [['a1', 0], ['b2', 1]].findIndex(e => e[0] == din)); const w2 = { ...tb0 }; w2[din2] = 'novo'; d(w2.b2, Object.keys(w2), din > 'a9', din < 'b3', `${din}` == 'b2', JSON.parse(JSON.stringify({ [din]: din })).b2 == din2);
  d('2b-02_0'.replace(/^(2b-02)_/, '$1-'), 'ab'.replace(/(a)(b)/, '$2$1$&'), '2b-02_1_animatic.lua'.replace(/\.lua$/, '').replace('_animatic', '').replace(/^(2b-02)_/, '$1-'));
  return R;
}
// varredura: leva o Shank pela fase e anota o que o roteiro faz; corre igual na web (compara_web) e na PSP
function varre(p, passos = 150) {
  N_semente(777 + p); S.armas = {}; for (const k of ['serra', 'machete', 'corrente', 'espada', 'pistola', 'doze', 'uzi']) S.armas[k] = true; if (J2) J2.armas = S.armas; reinicia(p); const ev = [], quem = {}, obj = {}, cenas = [], vi = new Set(), vo = new Set(), antA = Rot.avisa, antC = Rot.cena; let acab = 0, dor = 0, cams = 0;
  Rot.avisa = function (h) { ev.push(String(h).slice(-5)); return antA.call(this, h); }; Rot.cena = function (n) { cenas.push(n); return antC.call(this, n); };
  const tudo = () => { for (const e of ini) if (!vi.has(e)) { vi.add(e); quem[e.tipo] = (quem[e.tipo] || 0) + 1; } for (const o of objs) if (!vo.has(o)) { vo.add(o); obj[o.tipo] = (obj[o.tipo] || 0) + 1; } };
  tudo(); for (let k = 0; k < passos && !acab; k++) {
    S.hp = HP; S.est = 'livre'; S.g = S.d = null; S.semControle = false; S.x += 90; const c = chaoAbaixo(S.x, S.y + 260); if (c > -1e8) S.y = c; S.vy = 0; S.chao = true; toca('idle'); if (trava) trava = null; Rot.limite = null;
    for (let i = 0; i < 4; i++) { passo(DT); pede = ''; tudo(); if (Rot.filme) { Rot.depoisDaCena(); } if (Rot.acabou) { Rot.acabou = false; acab = 1; break; } }
    cams = Math.max(cams, Rot.cams.length); if (k % 6 == 5) for (const e of ini) { e.hp = 0; e.est = 'morto'; e.fora = true; }
  }
  Rot.avisa = antA; Rot.cena = antC; ini = []; balas = []; granadas = []; const ord = o => Object.keys(o).sort().map(k => k + o[k]).join(' ');
  return `V ${faseAtual} ${p} | ${ord(quem)} | ${ord(obj)} | ev ${[...new Set(ev)].join(',')} | cenas ${cenas.join(',')} | cams ${cams} fim ${acab} x ${Math.round(S.x / 20)}`;
}
