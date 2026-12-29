// Traduz a logica do jogo web (JavaScript) para C portatil. node --expose-internals js2c.js <saida> <ficheiros...>
// Tipos: 'n' numero (float), 'b' verdadeiro/falso (int), 'v' valor qualquer (V). A memoria e recolhida so entre quadros (motor/rt.c).
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), path = require('path');
const saida = process.argv[2], fich = process.argv.slice(3);
const cp1252 = { '\u20ac': 128, '\u2026': 133, '\u2022': 149, '\u2013': 150, '\u2014': 151, '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148, '\u25b6': 187, '\u25c0': 171, '\u2190': 171, '\u2192': 187, '\u2191': 94, '\u2193': 118, '\u2605': 42 };
const lat = s => [...s].map(c => { const k = c.codePointAt(0); return k < 256 ? k : cp1252[c] ?? (console.error('letra sem lugar:', c, k.toString(16)), 63); });
let passo2 = false, nid = 0; const vars = [], fns = [], globais = new Map(), refs = [], atomos = new Map(), listaAt = []; let ficheiro = '';
const at = s => { s = String(s); if (!atomos.has(s)) { atomos.set(s, listaAt.length); listaAt.push(s); } return atomos.get(s); };
for (const m of ['', 'undefined', 'null', 'true', 'false', 'number', 'boolean', 'string', 'function', 'object', 'length', 'index', 'size', 'message', 'naturalWidth', 'keys', 'call', 'get', 'set', 'has', 'fill', 'subarray', 'values', 'entries', 'matchAll', 'match', 'unshift', 'reverse', 'endsWith', 'substr', 'finally', 'globalAlpha', 'globalCompositeOperation', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'font', 'img', 'g', 'n', 'fps', 'dur', 'nq', 'id', 'larg', 'alto', ...'push pop shift unshift slice splice concat join map filter forEach some every find findIndex findLast findLastIndex includes indexOf sort reduce flatMap at add delete clear test exec split replace toLowerCase toUpperCase startsWith charCodeAt trim toFixed normalize then catch'.split(' ')]) at(m);
const erro = (n, m) => { throw Error(`${n.fich || ficheiro}:${n.loc?.start.line}:${n.loc?.start.column} ${m}`); };
class Esc { constructor(pai, fn, tipo) { this.pai = pai; this.fn = fn; this.tipo = tipo; this.v = new Map(); } }
function declara(e, nome, kind, pos, lin) {
  let m = e.v; if (e.tipo == 'global') m = globais; if (kind == 'var') { while (e.tipo == 'bloco') e = e.pai; m = e.tipo == 'global' ? globais : e.v; }
  if (m.has(nome)) { if (e.tipo == 'global' && kind != 'var' && !passo2) console.error('NOME REPETIDO:', nome, ficheiro, lin, 'e', m.get(nome).fich); return m.get(nome); }
  const v = { fich: ficheiro, nome, kind, fn: e.tipo == 'global' ? null : e.fn, pos, id: ++nid, w: [], usos: [], caps: [], global: e.tipo == 'global', tipo: 'n', lin }; m.set(nome, v); vars.push(v); return v;
}
const acha = (e, n) => { for (; e; e = e.pai) if (e.v.has(n)) return e.v.get(n); return globais.get(n); };
function nomesDe(p, f) { if (!p) return; switch (p.type) { case 'Identifier': f(p); break; case 'ArrayPattern': p.elements.forEach(q => nomesDe(q, f)); break; case 'ObjectPattern': p.properties.forEach(q => nomesDe(q.value || q.argument, f)); break; case 'AssignmentPattern': nomesDe(p.left, f); break; case 'RestElement': nomesDe(p.argument, f); break; default: erro(p, 'padrao ' + p.type); } }
// ---------- 1.a passagem: ambitos, variaveis e quem captura quem ----------
function novaFn(no, e, nome) { const f = { no, id: ++nid, nome: nome || '', pai: e.fn, caps: new Map(), usaThis: false, seta: no.type == 'ArrowFunctionExpression', fich: ficheiro, params: [], usos: 0, chamadas: [], ret: 'n', rets: [], pos: no.start }; fns.push(f); no.f = f; return f; }
function iça(corpo, e) {   // declaracoes do bloco e funcoes, antes de andar por dentro
  corpo.forEach((s, i) => {
    if (s.type == 'FunctionDeclaration') { const v = declara(e, s.id.name, 'function', e.pos0 + i * 1e-4, s.loc.start.line); v.w.push({ t: 'fn', no: s }); s.v = v; if (v.global) v.decl = s; }
    else if (s.type == 'VariableDeclaration' && s.kind != 'var') s.declarations.forEach(d => nomesDe(d.id, q => { const v = declara(e, q.name, s.kind, d.end, d.loc.start.line); q.v = v; if (v.global && s.kind == 'const' && d.id.type == 'Identifier' && d.init && /Function/.test(d.init.type)) v.decl = d.init; }));
  });
}
function andaFn(no, e, nome) {
  const f = novaFn(no, e, nome), x = new Esc(e, f, 'fn'); x.pos0 = no.start;
  no.params.forEach(p => nomesDe(p, q => { const v = declara(x, q.name, 'param', no.start, q.loc.start.line); q.v = v; v.w.push({ t: 'param' }); v.tipo = 'v'; f.params.push(v); }));
  if (!nome || no.type != 'FunctionExpression') ; no.params.forEach(p => anda(p, x, 'pad'));
  if (no.body.type == 'BlockStatement') { iça(no.body.body, x); no.body.body.forEach(s => anda(s, x)); } else { anda(no.body, x); f.rets.push(no.body); }
  return f;
}
function ref(no, e, modo, valor) { no.fich = ficheiro; refs.push({ no, e, modo, valor, fn: e.fn, pos: no.start }); }
function alvo(p, e, valor) { if (p.type == 'Identifier') ref(p, e, 'w', valor); else if (p.type == 'MemberExpression') anda(p, e); else if (p.type == 'AssignmentPattern') { alvo(p.left, e, null); anda(p.right, e); } else if (p.type == 'ArrayPattern') p.elements.forEach(q => q && alvo(q, e, null)); else if (p.type == 'ObjectPattern') p.properties.forEach(q => alvo(q.value, e, null)); else erro(p, 'alvo ' + p.type); }
function anda(n, e, modo) {
  if (!n) return; if (Array.isArray(n)) return n.forEach(x => anda(x, e)); n.fich = ficheiro;
  switch (n.type) {
    case 'Identifier': if (modo != 'pad') ref(n, e, 'r'); return;
    case 'FunctionDeclaration': { const f = andaFn(n, e, n.id.name); f.icada = true; f.pos = n.v.pos; n.v.f = f; return; }
    case 'FunctionExpression': case 'ArrowFunctionExpression': andaFn(n, e, n.nomeF); return;
    case 'BlockStatement': { const x = new Esc(e, e.fn, 'bloco'); x.pos0 = n.start; iça(n.body, x); n.body.forEach(s => anda(s, x)); return; }
    case 'ForStatement': case 'ForOfStatement': case 'ForInStatement': {
      const x = new Esc(e, e.fn, 'bloco'); x.pos0 = n.start; const d = n.init || n.left;
      if (d?.type == 'VariableDeclaration') { if (d.kind != 'var') iça([d], x); if (n.left) { nomesDe(d.declarations[0].id, q => { if (!q.v) q.v = declara(x, q.name, d.kind, q.start); q.v.w.push({ t: 'v' }); }); anda(d.declarations[0].id, x, 'pad'); } else anda(d, x); } else if (n.left) alvo(n.left, x, null); else anda(d, x);
      anda(n.test, x); anda(n.update, x); anda(n.right, x); anda(n.body, x); return; }
    case 'VariableDeclaration': n.declarations.forEach(d => { if (d.id.type == 'Identifier') { d.id.v ||= declara(e, d.id.name, n.kind, d.end, d.loc.start.line); if (d.init) { if (/Function/.test(d.init.type)) d.init.nomeF = d.id.name; d.id.v.w.push({ t: 'e', no: d.init }); } else if (n.kind != 'var' || true) d.id.v.w.push({ t: 'v' }); } else { nomesDe(d.id, q => { q.v ||= declara(e, q.name, n.kind, d.end); q.v.w.push({ t: 'v' }); }); anda(d.id, e, 'pad'); } anda(d.init, e); if (d.id.type == 'Identifier' && d.init && /Function/.test(d.init.type)) d.id.v.f = d.init.f; }); return;
    case 'AssignmentPattern': if (modo == 'pad') { anda(n.left, e, 'pad'); anda(n.right, e); return; } break;
    case 'ArrayPattern': n.elements.forEach(q => q && anda(q, e, modo)); return;
    case 'ObjectPattern': n.properties.forEach(q => anda(q.value || q.argument, e, modo)); return;
    case 'RestElement': anda(n.argument, e, modo); return;
    case 'AssignmentExpression': if (n.left.type == 'Identifier') ref(n.left, e, 'w', n); else alvo(n.left, e, null); anda(n.right, e); return;
    case 'UpdateExpression': if (n.argument.type == 'Identifier') ref(n.argument, e, 'w', { type: 'num' }); else anda(n.argument, e); return;
    case 'MemberExpression': anda(n.object, e); if (n.computed) anda(n.property, e); return;
    case 'Property': if (n.computed) anda(n.key, e); if (/Function/.test(n.value.type)) n.value.nomeF = n.key.name || String(n.key.value); anda(n.value, e); return;
    case 'ThisExpression': { let f = e.fn; while (f && f.seta) { f.usaThis = true; f.capThis = true; f = f.pai; } if (f) f.usaThis = true; return; }
    case 'ReturnStatement': e.fn.rets.push(n.argument || { type: 'nada' }); anda(n.argument, e); return;
    case 'CallExpression': case 'NewExpression': if (n.callee.type == 'Identifier') { ref(n.callee, e, 'c', n); } else anda(n.callee, e); n.arguments.forEach(a => anda(a, e)); return;
    case 'TryStatement': e.fn && (e.fn.temTry = true); anda(n.block, e); if (n.handler) { const x = new Esc(e, e.fn, 'bloco'); x.pos0 = n.handler.start; if (n.handler.param) nomesDe(n.handler.param, q => { q.v = declara(x, q.name, 'let', q.start); q.v.w.push({ t: 'v' }); }); anda(n.handler.body, x); } anda(n.finalizer, e); return;
    case 'LabeledStatement': case 'ClassDeclaration': case 'YieldExpression': erro(n, 'nao suportado ' + n.type);
  }
  for (const k in n) if (k != 'loc' && k != 'type' && n[k] && typeof n[k] == 'object' && k != 'regex' && k != 'value' ) anda(n[k], e);
  if (n.type == 'SwitchStatement') n.cases.forEach(c => iça(c.consequent, e));
}
const G0 = new Esc(null, null, 'global'); const progs = []; let base = 0;
for (const f of fich) { ficheiro = path.basename(f); const a = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', locations: true }); G0.pos0 = base; iça(a.body, G0); a.fich = ficheiro; progs.push(a); }
passo2 = true; for (const a of progs) { ficheiro = a.fich; const f = { no: a, id: ++nid, nome: 'prog_' + ficheiro.replace(/\W/g, '_'), pai: null, caps: new Map(), params: [], rets: [], chamadas: [], fich: ficheiro, prog: true, ret: 'v', pos: 0 }; fns.push(f); a.f = f; const x = new Esc(G0, null, 'global'); a.body.forEach(s => anda(s, x)); }
// ---------- nativas: tudo o que nao foi declarado ----------
const NAT = new Map(), CONHECIDOS = new Set('Math Object Array JSON Number String Set Map Error Boolean undefined NaN Infinity parseInt parseFloat isNaN isFinite performance console RegExp Promise'.split(' '));
for (const r of refs) {
  const v = acha(r.e, r.no.name); if (!v) { if (!CONHECIDOS.has(r.no.name)) { if (!/^N_/.test(r.no.name)) console.error('sem dono:', r.no.fich, r.no.loc.start.line, r.no.name); NAT.set(r.no.name, 1); } continue; }
  r.no.v = v; if (r.modo == 'w') v.w.push(r.valor ? r.valor.type == 'num' ? { t: 'n' } : { t: 'a', no: r.valor } : { t: 'v' });
  if (r.modo == 'c') { v.chama = (v.chama || 0) + 1; if (v.decl) (v.cham ||= []).push(r.valor); } else if (r.modo == 'r') v.valorUsado = true; else if (v.decl) v.reatribuida = true;
  if (!v.global && r.fn !== v.fn) { v.cap = true; for (let f = r.fn; f && f !== v.fn; f = f.pai) f.caps.set(v, 1); }
}
for (const f of fns) if (f.capThis) f.caps.set('this', 1);
for (const v of vars) if (v.cap) {
  let ok = v.w.length == 1 && v.kind != 'let' || v.w.length == 1;   // copia do valor so quando ja esta pronto antes de criar a funcao
  for (const f of fns) if (f.caps.has(v)) { let d = f; while (d.pai !== v.fn && d.pai) d = d.pai; if (!(d.pos >= v.pos) && v.kind != 'param') ok = false; if (d.icada && v.kind != 'param' && v.kind != 'function') ok = false; }
  v.caixa = !ok; if (v.caixa) v.tipo = 'v';
}
const direta = v => v && v.decl && v.w.length <= 1 + (v.kind == 'const' ? 0 : 0) && !v.reatribuida && !v.decl.params.some(p => p.type == 'RestElement');
for (const v of vars) if (direta(v)) { const f = v.decl.f; f.direta = true; f.v = v; v.f = f; f.args = v.cham || []; }
// ---------- 2.a passagem: que variaveis sao sempre numeros ----------
const MATN = new Set('abs max min sign sin cos tan atan2 atan hypot round floor ceil sqrt random pow trunc log exp asin acos'.split(' ')), ARI = new Set(['-', '*', '/', '%', '**', '|', '&', '^', '<<', '>>', '>>>']), CMP = new Set(['==', '===', '!=', '!==', '<', '>', '<=', '>=', 'in', 'instanceof']);
const glob = (n, o, p) => n.type == 'MemberExpression' && !n.computed && n.object.type == 'Identifier' && n.object.name == o && !n.object.v && (!p || n.property.name == p);
function tp(n) {
  switch (n.type) {
    case 'nada': return 'v'; case 'Literal': return typeof n.value == 'number' ? 'n' : typeof n.value == 'boolean' ? 'b' : 'v';
    case 'Identifier': return n.v ? n.v.f && direta(n.v) ? 'v' : n.v.tipo : n.name == 'NaN' || n.name == 'Infinity' ? 'n' : 'v';
    case 'BinaryExpression': return ARI.has(n.operator) ? 'n' : CMP.has(n.operator) ? 'b' : tp(n.left) == 'n' && tp(n.right) == 'n' ? 'n' : 'v';
    case 'UnaryExpression': return n.operator == '!' || n.operator == 'delete' ? 'b' : n.operator == 'typeof' || n.operator == 'void' ? 'v' : 'n';
    case 'UpdateExpression': return 'n';
    case 'LogicalExpression': { const a = tp(n.left), b = tp(n.right); return a == b && n.operator != '??' ? a : 'v'; }
    case 'ConditionalExpression': { const a = tp(n.consequent), b = tp(n.alternate); return a == b ? a : 'v'; }
    case 'SequenceExpression': return tp(n.expressions.at(-1));
    case 'AssignmentExpression': return n.operator == '=' ? n.left.type == 'Identifier' && n.left.v?.tipo == 'v' ? 'v' : n.left.type == 'MemberExpression' ? tp(n.right) : tp(n.right) : ARI.has(n.operator.slice(0, -1)) ? 'n' : n.operator == '+=' ? tp(n.left) == 'n' && tp(n.right) == 'n' ? 'n' : 'v' : tp(n.left) == 'n' && tp(n.right) == 'n' ? 'n' : 'v';
    case 'AwaitExpression': return tp(n.argument);
    case 'MemberExpression': return glob(n, 'Math') ? 'n' : !n.computed && n.property.name == 'length' && !n.optional ? 'n' : 'v';
    case 'CallExpression': { const c = n.callee; if (glob(c, 'Math')) return 'n'; if (glob(c, 'performance', 'now')) return 'n'; if (c.type == 'Identifier') { if (!c.v && (c.name == 'parseFloat' || c.name == 'parseInt')) return 'n'; if (!c.v && (c.name == 'isNaN' || c.name == 'isFinite')) return 'b'; if (direta(c.v)) return c.v.f.ret; } if (c.type == 'MemberExpression' && !c.computed && !c.optional) { if (['test', 'includes', 'some', 'every', 'has', 'startsWith', 'endsWith'].includes(c.property.name) && !semMetodo(c.property.name)) return 'b'; if (['indexOf', 'findIndex', 'charCodeAt', 'findLastIndex'].includes(c.property.name)) return 'n'; } return 'v'; }
  } return 'v';
}
const metodosProprios = new Set(); (function v(x) { if (!x || typeof x != 'object') return; if (Array.isArray(x)) return x.forEach(v); if (x.type == 'Property' && !x.computed && x.value && /Function/.test(x.value.type)) metodosProprios.add(x.key.name || x.key.value); if (x.type == 'AssignmentExpression' && x.left.type == 'MemberExpression' && !x.left.computed && /Function/.test(x.right.type)) metodosProprios.add(x.left.property.name); for (const k in x) if (!['loc', 'v', 'f'].includes(k)) v(x[k]); })(progs);
const semMetodo = m => metodosProprios.has(m);
for (const f of fns) if (f.direta) f.params.forEach((p, i) => { const q = f.no.params[i]; if (!q) return; const id = q.type == 'AssignmentPattern' ? q.left : q; if (id.type != 'Identifier' || p.caixa || p.fn !== f) return; const pad = q.type == 'AssignmentPattern' ? q.right : null; if (f.v.valorUsado || !f.args.length) return; if (pad && !(pad.type == 'Literal' && typeof pad.value == 'number')) return; p.candN = true; p.pad = pad; p.i = i; p.tipo = 'n'; });
for (const v of vars) if (v.kind != 'param' && (v.kind == 'function' || !v.w.length || v.f && direta(v))) v.tipo = 'v';
for (let mudou = true, voltas = 0; mudou; voltas++) {
  mudou = false;
  for (const v of vars) if (v.tipo == 'n') { let ok = true; for (const w of v.w) { if (w.t == 'param' || w.t == 'n') continue; if (w.t == 'v' || w.t == 'fn') { ok = false; break; } const t = w.t == 'e' ? tp(w.no) : ['=', '||=', '&&=', '??='].includes(w.no.operator) ? tp(w.no.right) : w.no.operator == '+=' ? tp(w.no.right) : 'n'; if (t != 'n') { ok = false; break; } }
    if (ok && v.candN) for (const c of v.fn.args) { if (c.arguments.some(a => a.type == 'SpreadElement')) { ok = false; break; } const a = c.arguments[v.i]; if (a ? tp(a) != 'n' : !v.pad) { ok = false; break; } }
    if (!ok) { v.tipo = 'v'; mudou = true; } }
  for (const f of fns) if (f.direta && f.ret == 'n') { const seta = f.no.body.type != 'BlockStatement'; if (!f.rets.length || !(seta || sempreVolta(f.no.body)) || f.rets.some(r => tp(r) != 'n')) { f.ret = 'v'; mudou = true; } }
}
function sempreVolta(s) { if (!s) return false; if (s.type == 'ReturnStatement' || s.type == 'ThrowStatement') return true; if (s.type == 'BlockStatement') return s.body.some(sempreVolta); if (s.type == 'IfStatement') return sempreVolta(s.consequent) && sempreVolta(s.alternate); if (s.type == 'ForStatement' && !s.test) return true; return false; }
// ---------- 3.a passagem: escrever C ----------
let nt = 0; const tmp = p => p + '_' + (++nt); const strs = []; let cur, lin = 0;
const cs = s => '"' + lat(s).map(c => c == 34 ? '\\"' : c == 92 ? '\\\\' : c >= 32 && c < 127 ? String.fromCharCode(c) : '\\' + c.toString(8).padStart(3, '0')).join('').replace(/\?\?/g, '?\\?') + '"';
const S = s => { at(s); return `KS(${at(s)})`; };
const num = x => { if (Object.is(x, -0)) return '-0.f'; if (!isFinite(x)) return x > 0 ? 'INFINITY' : '-INFINITY'; let s = String(Math.fround(x) === x ? x : Number(x.toPrecision(9))); if (!/[.e]/.test(s)) s += '.'; return s + 'f'; };
const cv = (e, para) => { const [t, c] = e; if (t == para) return c; if (para == 'v') return t == 'n' ? `N(${c})` : `B(${c})`; if (para == 'n') return t == 'v' ? `tn(${c})` : `(float)(${c})`; return t == 'v' ? `tb(${c})` : `nb(${c})`; };
const V = n => cv(X(n), 'v'), Nn = n => cv(X(n), 'n'), Bb = n => cv(X(n), 'b');
const cid = v => { const s = v.nome.replace(/[^A-Za-z0-9_]/g, c => 'u' + c.charCodeAt(0)); return (v.global ? v.tipo == 'n' ? 'gn_' : 'G_' : 'l_') + s + (v.global ? '' : '_' + v.id); };
const puro = n => !n || ['Literal', 'ThisExpression'].includes(n.type) || n.type == 'Identifier' || (n.type == 'MemberExpression' && puro(n.object) && (!n.computed || puro(n.property))) || (n.type == 'UnaryExpression' && n.operator != 'delete' && puro(n.argument)) || ((n.type == 'BinaryExpression' || n.type == 'LogicalExpression') && puro(n.left) && puro(n.right)) || (n.type == 'ConditionalExpression' && puro(n.test) && puro(n.consequent) && puro(n.alternate)) || (n.type == 'CallExpression' && glob(n.callee, 'Math') && n.callee.property.name != 'random' && n.arguments.every(puro));
const IC = () => { cur.ics++; return `IC(${lin})`; };
function le(v) { if (v.f && direta(v)) return ['v', fv(v.f)]; if (v.caixa) return ['v', `${cid(v)}->v`]; return [v.tipo, cid(v)]; }
function escreve(v, e) {   // devolve expressao C que grava e vale o que gravou
  if (v.f && direta(v)) return ['v', 'UNDEF']; if (v.caixa) return ['v', `cxset(${cid(v)}, ${cv(e, 'v')})`]; return [v.tipo, `(${cid(v)} = ${cv(e, v.tipo)})`]; }
function fv(f) {   // valor de uma funcao: sem capturas e um objeto fixo; com capturas cria-se na hora
  if (!f.caps.size) return `FV(${f.id})`; const c = [...f.caps.keys()].map(v => v == 'this' ? 'THIS' : v.caixa ? `PV(${cid(v)})` : cv([v.tipo, cid(v)], 'v')); return `fecha(&FI_${f.id}, ${c.length}, (V[]){${c.join(', ')}})`;
}
function args(L) {   // [codigo antes, quantidade, vetor]
  if (L.some(a => a.type == 'SpreadElement')) { const a = tmp('a'); return [`V ${a} = ${lista(L)};`, `ARRN(${a})`, `ARRV(${a})`]; }
  if (!L.length) return ['', '0', 'NULL']; const a = tmp('a'); return [`V ${a}[${L.length}]; ${L.map((x, i) => `${a}[${i}] = ${V(x)};`).join(' ')}`, L.length, a];
}
function lista(L) { if (!L.some(a => !a || a.type == 'SpreadElement')) { if (!L.length) return 'arr_novo(0)'; const a = tmp('r'); if (L.every(x => x.type == 'Literal' || puro(x))) return `arr_de(${L.length}, (V[]){${L.map(V).join(', ')}})`; return `({ V ${a}[${L.length}]; ${L.map((x, i) => `${a}[${i}] = ${V(x)};`).join(' ')} arr_de(${L.length}, ${a}); })`; }
  const a = tmp('r'); return `({ V ${a} = arr_novo(${L.length}); ${L.map(x => !x ? `arr_poe(${a}, UNDEF);` : x.type == 'SpreadElement' ? `arr_junta(${a}, ${V(x.argument)});` : `arr_poe(${a}, ${V(x)});`).join(' ')} ${a}; })`; }
const chave = p => p.key.type == 'Identifier' ? p.key.name : String(p.key.value);
function objeto(n) {
  const P = n.properties, simples = P.every(p => p.type == 'Property' && !p.computed && p.kind == 'init') && new Set(P.map(p => chave(p))).size == P.length;
  if (!P.length) return 'obj_novo(4)'; const o = tmp('o');
  if (simples) { const k = tmp('kk'), v = tmp('w'); return `({ static const uint16_t ${k}[] = {${P.map(p => at(chave(p))).join(',')}}; V ${v}[${P.length}]; ${P.map((p, i) => `${v}[${i}] = ${V(p.value)};`).join(' ')} obj_de(${P.length}, ${k}, ${v}); })`; }
  return `({ V ${o} = obj_novo(${P.length}); ${P.map(p => p.type == 'SpreadElement' ? `obj_junta(${o}, ${V(p.argument)});` : p.kind == 'get' ? `obj_getter(${o}, ${at(chave(p))}, ${V(p.value)});` : p.computed ? `({ V k_ = ${V(p.key)}; seti(${o}, k_, ${V(p.value)}); });` : `setp(${o}, ${at(chave(p))}, ${V(p.value)}, ${IC()});`).join(' ')} ${o}; })`;
}
function bin(op, l, r, nl, nr) {   // l e r: [tipo, C]
  if (op == '+') return l[0] == 'n' && r[0] == 'n' ? ['n', `(${l[1]} + ${r[1]})`] : ['v', `soma(${cv(l, 'v')}, ${cv(r, 'v')})`];
  const a = () => cv(l, 'n'), b = () => cv(r, 'n');
  switch (op) {
    case '-': case '*': case '/': return ['n', `(${a()} ${op} ${b()})`]; case '%': return ['n', `resto(${a()}, ${b()})`]; case '**': return ['n', `powf(${a()}, ${b()})`];
    case '|': case '&': case '^': return ['n', nr?.type == 'Literal' && nr.value === 0 && op == '|' ? `(float)ti(${a()})` : `(float)(ti(${a()}) ${op} ti(${b()}))`]; case '<<': case '>>': return ['n', `(float)(ti(${a()}) ${op} (ti(${b()}) & 31))`]; case '>>>': return ['n', `(float)((uint32_t)ti(${a()}) >> (ti(${b()}) & 31))`];
    case '<': case '>': case '<=': case '>=': if (l[0] != 'v' || r[0] != 'v' || true) { if (l[0] == 'v' && r[0] == 'v') return ['b', `cmp_${{ '<': 'lt', '>': 'gt', '<=': 'le', '>=': 'ge' }[op]}(${l[1]}, ${r[1]})`]; return ['b', `(${a()} ${op} ${b()})`]; }
    case '==': case '===': case '!=': case '!==': { const nao = op[0] == '!' ? '!' : ''; if (l[0] == 'n' && r[0] == 'n' || l[0] == 'b' && r[0] == 'b') return ['b', `(${l[1]} ${nao ? '!=' : '=='} ${r[1]})`];
      if (nr?.type == 'Literal' && nr.value === null || nr?.type == 'Identifier' && nr.name == 'undefined') return ['b', op.length == 2 ? `${nao}nulo(${cv(l, 'v')})` : `(${cv(l, 'v')} ${nao ? '!=' : '=='} ${nr.value === null ? 'NULO' : 'UNDEF'})`];
      if (nr?.type == 'Literal' && typeof nr.value == 'string') return ['b', `${nao}igual_s(${cv(l, 'v')}, ${r[1]})`]; if (l[0] == 'n' || r[0] == 'n') return ['b', l[0] == 'n' ? `${nao}igual_n(${cv(r, 'v')}, ${l[1]})` : `${nao}igual_n(${cv(l, 'v')}, ${r[1]})`]; return ['b', `${nao}igual(${cv(l, 'v')}, ${cv(r, 'v')})`]; }
    case 'in': return ['b', `tem(${cv(r, 'v')}, ${cv(l, 'v')})`]; case 'instanceof': return ['b', `instancia(${cv(l, 'v')}, ${cs(nr.name)})`];
  } throw Error('op ' + op);
}
const indice = n => typeof n.property.value == 'string';
function lePropEm(o, n) {   // o: V em C
  if (!n.computed || indice(n)) { const p = n.computed ? n.property.value : n.property.name; if (p == 'length') return ['n', `compr(${o}, ${IC()})`]; return ['v', `getp(${o}, ${at(p)}, ${IC()})`]; }
  const k = X(n.property); return ['v', k[0] == 'n' ? `getn(${o}, ${k[1]}, ${lin})` : `geti(${o}, ${cv(k, 'v')}, ${lin})`];
}
function gravaProp(o, n, val, k) {
  if (!n.computed || indice(n)) { const p = n.computed ? n.property.value : n.property.name; return `setp(${o}, ${at(p)}, ${val}, ${IC()})`; } return `seti(${o}, ${k}, ${val}, ${lin})`;
}
let cadeia = null;
const MET = new Set('push pop shift unshift slice splice concat join reverse map filter forEach some every find findIndex findLast findLastIndex includes indexOf sort reduce flatMap at get set has add delete clear keys values entries test exec split replace toLowerCase toUpperCase startsWith endsWith charCodeAt trim substr toFixed normalize then catch finally call matchAll match subarray fill'.split(' '));
function matematica(n) {
  const f = n.callee.property.name, A = n.arguments;
  if (A.some(a => a.type == 'SpreadElement')) { const [p, q, v] = args(A); return ['n', `({ ${p} mat_${f}(${q}, ${v}); })`]; }
  const a = A.map(Nn); switch (f) {
    case 'random': return ['n', 'sorte()']; case 'max': case 'min': if (!a.length) return ['n', f == 'max' ? '-INFINITY' : 'INFINITY']; return ['n', a.reduce((x, y) => `${f}f(${x}, ${y})`)]; case 'hypot': return ['n', a.length == 2 ? `hip(${a})` : `({ float h_ = 0, z_; ${a.map(x => `z_ = ${x}; h_ += z_ * z_;`).join(' ')} sqrtf(h_); })`];
    case 'abs': return ['n', `fabsf(${a})`]; case 'sign': return ['n', `sinal(${a})`]; case 'round': return ['n', `arred(${a})`]; case 'floor': return ['n', `chao_(${a})`]; case 'ceil': return ['n', `teto_(${a})`]; case 'sin': case 'cos': case 'tan': case 'atan2': case 'atan': case 'sqrt': case 'pow': case 'trunc': case 'log': case 'exp': case 'asin': case 'acos': return ['n', `${f}f(${a.join(', ')})`];
  } erro(n, 'Math.' + f);
}
function chama(n) {
  const c = n.callee, L = n.arguments;
  if (glob(c, 'Math')) return matematica(n); if (glob(c, 'performance', 'now')) return ['n', 'agora_ms()'];
  if (c.type == 'Identifier' && direta(c.v) && !L.some(a => a.type == 'SpreadElement')) {
    const f = c.v.f, P = f.no.params, a = P.map((p, i) => { const pv = f.params.find(q => q.i === i && q.candN), t = pv ? pv.tipo : 'v'; if (L[i]) return [t, cv(X(L[i]), t)]; return [t, t == 'n' ? num(pv.pad.value) : 'UNDEF']; }), extra = L.slice(P.length);
    if (extra.length || L.filter(x => !puro(x)).length > 1 || L.some(x => !puro(x)) && L.length > 1) { const q = a.map(() => tmp('p')); return [f.ret, `({ ${a.map(([t, x], i) => `${t == 'n' ? 'float' : 'V'} ${q[i]} = ${x};`).join(' ')} ${extra.map(x => `(void)${V(x)};`).join(' ')} D_${f.id}(${q.join(', ')}); })`]; }
    return [f.ret, `D_${f.id}(${a.map(x => x[1]).join(', ')})`];
  }
  if (c.type == 'Identifier' && !c.v) {
    const a = () => V(L[0]); switch (c.name) { case 'Number': return ['n', L.length ? Nn(L[0]) : '0.f']; case 'String': return ['v', `texto(${a()})`]; case 'Boolean': return ['b', Bb(L[0])]; case 'parseInt': return ['n', `leint(${a()}, ${L[1] ? Nn(L[1]) : '10.f'})`]; case 'parseFloat': return ['n', `lefloat(${a()})`]; case 'isNaN': return ['b', `isnan(${Nn(L[0])})`]; case 'isFinite': return ['b', `isfinite(${Nn(L[0])})`]; case 'Error': return ['v', `obj_de(1, (uint16_t[]){${at('message')}}, (V[]){${a()}})`]; }
    NAT.set(c.name, 1); const [p, q, v] = args(L); return ['v', p ? `({ ${p} ${c.name}(${q}, ${v}); })` : `${c.name}(0, NULL)`];
  }
  if (c.type == 'MemberExpression' && c.object.type == 'Identifier' && !c.object.v && !c.computed && ['Object', 'Array', 'JSON', 'console', 'Promise'].includes(c.object.name)) { const [p, q, v] = args(L), f = `${c.object.name}_${c.property.name}`; return [f == 'Array_isArray' ? 'b' : 'v', `({ ${p} ${f}(${q}, ${v}); })`]; }
  if (c.type == 'MemberExpression') {
    const o = tmp('q'); let pre = `V ${o} = ${V(c.object)};`; if (c.optional) pre += ` if (nulo(${o})) break;`; const [p, q, v] = (() => { return args(L); })();
    if (!c.computed) { const m = c.property.name, id = at(m); if (n.optional) return ['v', `({ ${pre} V f_ = getp(${o}, ${id}, ${IC()}); if (nulo(f_)) break; ${p} chamav(f_, ${o}, ${q}, ${v}); })`];
      if (m == 'push' && L.length == 1 && L[0].type != 'SpreadElement' && !semMetodo('push')) return ['v', `({ ${pre} arr_push(${o}, ${V(L[0])}, ${lin}); })`]; const t = tp(n); const r = `chamam(${o}, ${id}, ${q}, ${v}, ${IC()})`; return [t, `({ ${pre} ${p} ${t == 'v' ? r : t == 'b' ? `tb(${r})` : `tn(${r})`}; })`]; }
    const k = V(c.property); return ['v', `({ ${pre} V f_ = geti(${o}, ${k}, ${lin}); ${n.optional ? 'if (nulo(f_)) break;' : ''} ${p} chamav(f_, ${o}, ${q}, ${v}); })`];
  }
  const f = tmp('f'), [p, q, v] = args(L); return ['v', `({ V ${f} = ${V(c)}; ${n.optional ? `if (nulo(${f})) break;` : ''} ${p} chamav(${f}, UNDEF, ${q}, ${v}); })`];
}
function X(n) {
  if (n.loc) lin = n.loc.start.line;
  switch (n.type) {
    case 'Literal': if (n.regex) { cur.res++; return ['v', `({ static V re_; if (!re_) re_ = regex_novo(${cs(n.regex.pattern.replace(/\\u0300-\\u036f/, '\\x01-\\x01'))}, ${cs(n.regex.flags)}); re_; })`]; } if (typeof n.value == 'number') return ['n', num(n.value)]; if (typeof n.value == 'boolean') return ['b', n.value ? '1' : '0']; if (n.value === null) return ['v', 'NULO']; return ['v', S(n.value)];
    case 'Identifier': if (!n.v) { if (n.name == 'undefined') return ['v', 'UNDEF']; if (n.name == 'NaN') return ['n', 'NAN']; if (n.name == 'Infinity') return ['n', 'INFINITY']; if (n.name == 'Boolean' || n.name == 'String' || n.name == 'Number') return ['v', `F_${n.name}`]; return ['v', `NFV(${n.name})`]; } return le(n.v);
    case 'ThisExpression': return ['v', 'THIS'];
    case 'TemplateLiteral': { const P = []; n.quasis.forEach((q, i) => { if (q.value.cooked) P.push(S(q.value.cooked)); if (n.expressions[i]) P.push(V(n.expressions[i])); }); if (!P.length) return ['v', S('')]; const a = tmp('s'); return ['v', `({ V ${a}[${P.length}]; ${P.map((x, i) => `${a}[${i}] = ${x};`).join(' ')} cola(${P.length}, ${a}); })`]; }
    case 'ArrayExpression': return ['v', lista(n.elements)];
    case 'ObjectExpression': return ['v', objeto(n)];
    case 'FunctionExpression': case 'ArrowFunctionExpression': return ['v', fv(n.f)];
    case 'SequenceExpression': { const L = n.expressions.map(X); return [L.at(-1)[0], `(${L.map((e, i) => i < L.length - 1 ? `(void)${e[1]}` : e[1]).join(', ')})`]; }
    case 'AwaitExpression': return X(n.argument);
    case 'UnaryExpression': {
      if (n.operator == 'delete') { const m = n.argument.type == 'ChainExpression' ? n.argument.expression : n.argument; return ['b', `apaga(${V(m.object)}, ${m.computed ? V(m.property) : S(m.property.name)})`]; }
      if (n.operator == 'typeof') return ['v', n.argument.type == 'Identifier' && !n.argument.v ? S('undefined') : `tipode(${V(n.argument)})`]; if (n.operator == '!') return ['b', `(!${Bb(n.argument)})`]; if (n.operator == 'void') return ['v', `((void)${V(n.argument)}, UNDEF)`];
      if (n.operator == '-' && n.argument.type == 'Literal') return ['n', num(-n.argument.value)]; if (n.operator == '-') return ['n', `(-${Nn(n.argument)})`]; if (n.operator == '+') return ['n', Nn(n.argument)]; return ['n', `(float)(~ti(${Nn(n.argument)}))`]; }
    case 'BinaryExpression': { const l = X(n.left), r = X(n.right); if (!puro(n.right) && n.left.type != 'Literal') { const a = tmp('x'), b = tmp('y'), T = t => t == 'n' ? 'float' : t == 'b' ? 'int' : 'V', e = bin(n.operator, [l[0], a], [r[0], b], n.left, n.right); return [e[0], `({ ${T(l[0])} ${a} = ${l[1]}; ${T(r[0])} ${b} = ${r[1]}; ${e[1]}; })`]; } return bin(n.operator, l, r, n.left, n.right); }
    case 'LogicalExpression': { const t = tp(n), l = X(n.left), r = X(n.right); if (t == 'b') return ['b', `(${cv(l, 'b')} ${n.operator} ${cv(r, 'b')})`]; const a = tmp('x'), T = t == 'n' ? 'float' : 'V', c = n.operator == '??' ? `nulo(${a})` : t == 'n' ? (n.operator == '||' ? `!nb(${a})` : `nb(${a})`) : n.operator == '||' ? `!tb(${a})` : `tb(${a})`; return [t, `({ ${T} ${a} = ${cv(l, t)}; if (${c}) ${a} = ${cv(r, t)}; ${a}; })`]; }
    case 'ConditionalExpression': { const t = tp(n); return [t, `(${Bb(n.test)} ? ${cv(X(n.consequent), t)} : ${cv(X(n.alternate), t)})`]; }
    case 'ChainExpression': { const r = tmp('c'), e = V(n.expression); return ['v', `({ V ${r} = UNDEF; do { ${r} = ${e}; } while (0); ${r}; })`]; }
    case 'MemberExpression': {
      if (glob(n, 'Math')) return ['n', { PI: '3.14159265f', SQRT2: '1.41421356f' }[n.property.name]]; const o = V(n.object); if (n.optional) { const q = tmp('q'), e = lePropEm(q, n); return [e[0], `({ V ${q} = ${o}; if (nulo(${q})) break; ${e[1]}; })`]; }
      if (n.computed && !indice(n) && !puro(n.property)) { const q = tmp('q'), e = lePropEm(q, n); return [e[0], `({ V ${q} = ${o}; ${e[1]}; })`]; } return lePropEm(o, n); }
    case 'CallExpression': return chama(n);
    case 'NewExpression': { const c = n.callee.name, [p, q, v] = args(n.arguments); if (!['Map', 'Set', 'RegExp'].includes(c)) { if (n.callee.v) erro(n, 'new de funcao do jogo'); if (c == 'Error') return ['v', `obj_de(1, (uint16_t[]){${at('message')}}, (V[]){${V(n.arguments[0])}})`]; NAT.set('novo_' + c, 1); } return ['v', `({ ${p} novo_${c}(${q}, ${v}); })`]; }
    case 'UpdateExpression': { const d = n.operator[0], a = n.argument, x = tmp('u'); if (a.type == 'Identifier') { const [t, c] = le(a.v); if (t == 'n') return ['n', n.prefix ? `(${c} ${d}= 1)` : `(${c}${d}${d})`]; return ['n', `({ float ${x} = tn(${c}); (void)${escreve(a.v, ['n', `${x} ${d} 1`])[1]}; ${n.prefix ? `${x} ${d} 1` : x}; })`]; }
      return ['n', noAlvo(a, (l, g) => `float ${x} = ${cv(l, 'n')}; ${g(['n', `${x} ${d} 1`])}; ${n.prefix ? `${x} ${d} 1` : x};`)]; }
    case 'AssignmentExpression': return atribui(n);
  }
  erro(n, 'expressao ' + n.type);
}
function noAlvo(a, f) {   // objeto e chave avaliados uma vez; f recebe leitura e gravacao
  const o = tmp('o'); let pre = `V ${o} = ${V(a.object)};`, k = null; if (a.computed && !indice(a)) { k = tmp('k'); pre += ` V ${k} = ${V(a.property)};`; }
  const l = k ? ['v', `geti(${o}, ${k}, ${lin})`] : lePropEm(o, a); return `({ ${pre} ${f(l, e => gravaProp(o, a, cv(e, 'v'), k))} })`;
}
function atribui(n) {
  const op = n.operator, a = n.left;
  if (a.type == 'ArrayPattern' || a.type == 'ObjectPattern') { const t = tmp('d'); return ['v', `({ V ${t} = ${V(n.right)}; ${desfaz(a, t, false)} ${t}; })`]; }
  if (a.type == 'Identifier') {
    const v = a.v; if (!v) erro(n, 'grava em nome sem dono ' + a.name); if (op == '=') return escreve(v, X(n.right)); const l = le(v), o = op.slice(0, -1);
    if (['||', '&&', '??'].includes(o)) { const c = o == '||' ? `!${cv(l, 'b')}` : o == '&&' ? cv(l, 'b') : `nulo(${cv(l, 'v')})`; return [l[0], `({ if (${c}) (void)${escreve(v, X(n.right))[1]}; ${l[1]}; })`]; }
    if (l[0] == 'n' && '+-*/'.includes(o) && puro(n.right)) return ['n', `(${l[1]} ${o}= ${Nn(n.right)})`]; const r = tmp('r'), R = X(n.right); return escreve(v, puro(n.right) ? bin(o, l, R, a, n.right) : (() => { const e = bin(o, l, [R[0], r], a, n.right); return [e[0], `({ ${R[0] == 'n' ? 'float' : R[0] == 'b' ? 'int' : 'V'} ${r} = ${R[1]}; ${e[1]}; })`]; })());
  }
  if (op == '=') { const o = tmp('o'), e = X(n.right), t = e[0], x = tmp('w'), T = t == 'n' ? 'float' : t == 'b' ? 'int' : 'V'; let k = null, pre = `V ${o} = ${V(a.object)};`; if (a.computed && !indice(a)) { k = tmp('k'); pre += ` V ${k} = ${V(a.property)};`; } return [t, `({ ${pre} ${T} ${x} = ${e[1]}; ${gravaProp(o, a, cv([t, x], 'v'), k)}; ${x}; })`]; }
  const o = op.slice(0, -1), t = tp(n), T = t == 'n' ? 'float' : 'V', x = tmp('w');
  if (['||', '&&', '??'].includes(o)) return ['v', noAlvo(a, (l, g) => `V ${x} = ${cv(l, 'v')}; if (${o == '||' ? `!tb(${x})` : o == '&&' ? `tb(${x})` : `nulo(${x})`}) { ${x} = ${V(n.right)}; ${g(['v', x])}; } ${x};`)];
  return [t, noAlvo(a, (l, g) => { const l0 = tmp('l'), R = X(n.right), r = tmp('r'); return `V ${l0} = ${cv(l, 'v')}; ${R[0] == 'n' ? 'float' : R[0] == 'b' ? 'int' : 'V'} ${r} = ${R[1]}; ${T} ${x} = ${cv(bin(o, ['v', l0], [R[0], r], null, n.right), t)}; ${g([t, x])}; ${x};`; })];
}
function decl(v, e) {   // declara e inicia uma variavel local
  if (v.global) return `(void)${escreve(v, e || ['v', 'UNDEF'])[1]};`; if (v.caixa) return `Caixa *${cid(v)} = caixa(${e ? cv(e, 'v') : 'UNDEF'});`; return v.tipo == 'n' ? `float ${cid(v)} = ${e ? cv(e, 'n') : 'NAN'}; (void)${cid(v)};` : `V ${cid(v)} = ${e ? cv(e, 'v') : 'UNDEF'}; (void)${cid(v)};`;
}
function desfaz(p, t, novo) {   // tira os valores de t para o padrao p
  const poe = (q, e) => { if (q.type == 'AssignmentPattern') { const x = tmp('z'); return `V ${x} = ${e}; if (${x} == UNDEF) ${x} = ${V(q.right)}; ${poe(q.left, x)}`; } if (q.type == 'Identifier') return novo ? decl(q.v, ['v', e]) : `(void)${escreve(q.v, ['v', e])[1]};`; if (q.type == 'MemberExpression') { return `(void)({ V o_ = ${V(q.object)}; ${q.computed && !indice(q) ? `V k_ = ${V(q.property)};` : ''} ${gravaProp('o_', q, e, 'k_')}; });`; } const x = tmp('z'); return `V ${x} = ${e}; ${desfaz(q, x, novo)}`; };
  if (p.type == 'ArrayPattern') { const L = tmp('y'); return `V ${L} = iteravel(${t}); ` + p.elements.map((q, i) => !q ? '' : q.type == 'RestElement' ? poe(q.argument, `arr_resto(${L}, ${i})`) : poe(q, `getn(${L}, ${i}.f, ${lin})`)).join(' '); }
  return p.properties.map(q => q.type == 'RestElement' ? erro(q, 'resto de objeto') : poe(q.value, `getp(${t}, ${at(chave(q))}, ${IC()})`)).join(' ');
}
function bloco(L) { let s = ''; for (const x of L) if (x.type == 'FunctionDeclaration' && !(x.v.global)) { const v = x.v; if (v.caixa) s += `Caixa *${cid(v)} = caixa(UNDEF); `; } for (const x of L) if (x.type == 'FunctionDeclaration' && !x.v.global) { const v = x.v; s += v.caixa ? `cxset(${cid(v)}, ${fv(x.f)}); ` : `V ${cid(v)} = ${fv(x.f)}; `; }
  for (const x of L) if (x.type == 'VariableDeclaration') x.declarations.forEach(d => nomesDe(d.id, q => { if (q.v.caixa && !q.v.global && precoce(q.v, L, x)) { q.v.cedo = true; s += `Caixa *${cid(q.v)} = caixa(UNDEF); `; } })); return s + L.map(St).join('\n'); }
const precoce = (v, L, x) => fns.some(f => f.caps.has(v) && (f.icada || f.pos < v.pos));
const declC = (v, e) => v.cedo ? `cxset(${cid(v)}, ${e ? cv(e, 'v') : 'UNDEF'});` : decl(v, e);
function St(n) {
  if (n.loc) lin = n.loc.start.line;
  switch (n.type) {
    case 'EmptyStatement': case 'FunctionDeclaration': return '';
    case 'ExpressionStatement': if (n.directive) return ''; return `(void)${X(n.expression)[1]};`;
    case 'VariableDeclaration': return n.declarations.map(d => { if (d.id.type == 'Identifier') { if (d.id.v.f && direta(d.id.v)) return ''; if (n.kind == 'var' && !d.init) return d.id.v.global ? '' : decl(d.id.v); return declC(d.id.v, d.init ? X(d.init) : null); } const t = tmp('d'); return `V ${t} = ${V(d.init)}; ${desfaz(d.id, t, true)}`; }).join(' ');
    case 'BlockStatement': return `{ ${bloco(n.body)} }`;
    case 'IfStatement': return `if (${Bb(n.test)}) { ${St(n.consequent)} }${n.alternate ? ` else { ${St(n.alternate)} }` : ''}`;
    case 'ReturnStatement': { if (cur.prog) erro(n, 'return solto'); const r = n.argument ? cv(X(n.argument), cur.ret) : 'UNDEF'; return cur.try ? `{ V rr_ = ${r}; js_try -= ${cur.try}; return rr_; }` : `return ${r};`; }
    case 'ThrowStatement': return `js_lanca(${V(n.argument)});`;
    case 'BreakStatement': return cur.sw?.at(-1) ? `goto ${cur.sw.at(-1)}; ` : 'break;'; case 'ContinueStatement': return cur.co?.at(-1) ? `goto ${cur.co.at(-1)};` : 'continue;';
    case 'WhileStatement': return laco(() => `while (${Bb(n.test)}) { ${St(n.body)} }`); case 'DoWhileStatement': { return laco(() => { const l = tmp('cont'); cur.co[cur.co.length - 1] = l; const s = `do { ${St(n.body)} ${l}:; } while (${Bb(n.test)});`; return s; }); }
    case 'ForStatement': { let i = ''; const cop = []; if (n.init) { if (n.init.type == 'VariableDeclaration') { n.init.declarations.forEach(d => nomesDe(d.id, q => { if (q.v.caixa) cop.push(q.v); })); i = St(n.init); } else i = `(void)${X(n.init)[1]};`; } const l = tmp('cont'); return laco(() => { cur.co[cur.co.length - 1] = l; const novo = cop.map(v => `${cid(v)} = caixa(${cid(v)}->v);`).join(' '); return `{ ${i} for (; ${n.test ? Bb(n.test) : '1'}; ) { { ${St(n.body)} } ${l}:; ${novo} ${n.update ? `(void)${X(n.update)[1]};` : ''} } }`; }); }
    case 'ForOfStatement': case 'ForInStatement': { const L = tmp('L'), i = tmp('i'), of = n.type == 'ForOfStatement', e = `${of ? 'iteravel' : 'chaves_de'}(${V(n.right)})`, x = `ARRV(${L})[${i}]`; let d; if (n.left.type == 'VariableDeclaration') { const q = n.left.declarations[0].id; const t = tmp('d'); d = q.type == 'Identifier' ? decl(q.v, ['v', x]) : `V ${t} = ${x}; ${desfaz(q, t, true)}`; } else if (n.left.type == 'Identifier') d = `(void)${escreve(n.left.v, ['v', x])[1]};`; else erro(n, 'for com alvo'); return laco(() => `{ V ${L} = ${e}; for (int ${i} = 0; ${i} < ARRN(${L}); ${i}++) { ${d} ${St(n.body)} } }`); }
    case 'SwitchStatement': { const x = tmp('sw'), fimS = tmp('fimsw'), L = n.cases.map(() => tmp('caso')); (cur.sw ||= []).push(fimS); const dn = n.cases.findIndex(c => !c.test); const s = `{ V ${x} = ${V(n.discriminant)}; ${n.cases.map((c, i) => c.test ? `if (igual(${x}, ${V(c.test)})) goto ${L[i]};` : '').join(' ')} goto ${dn >= 0 ? L[dn] : fimS}; ${n.cases.map((c, i) => `${L[i]}:; ${c.consequent.map(St).join('\n')}`).join('\n')} ${fimS}:; }`; cur.sw.pop(); return s; }
    case 'TryStatement': { cur.temTry = true; cur.try = (cur.try || 0) + 1; const b = St(n.block); cur.try--; const e = n.handler?.param, h = n.handler ? `{ ${e ? decl(e.v, ['v', 'js_erro']) : ''} ${St(n.handler.body)} }` : ''; if (n.finalizer) erro(n, 'finally'); return `if (js_try >= 8) js_fatal("try"); if (!setjmp(js_buf[js_try++])) { ${b} js_try--; } else ${h || '{}'}`; }
  }
  erro(n, 'instrucao ' + n.type);
}
function laco(f) { (cur.sw ||= []).push(null); (cur.co ||= []).push(null); const s = f(); cur.sw.pop(); cur.co.pop(); return s; }
// ---------- escrever funcoes ----------
fns.forEach(f => { if (!f.direta) f.ret = 'v'; });
const corpos = [], protos = [], infos = [];
for (const f of fns) {
  cur = f; f.ics = f.res = 0; ficheiro = f.fich; lin = f.no.loc.start.line; const at0 = f.temTry ? '__attribute__((optimize("O1"))) ' : '';
  if (f.prog) { corpos.push([f, `void ${f.nome}(void) { V THIS = UNDEF; (void)THIS;\n${f.no.body.filter(x => x.type == 'FunctionDeclaration' && x.v.global && !direta(x.v)).map(x => `(void)${escreve(x.v, ['v', fv(x.f)])[1]};`).join(' ')}\n${bloco(f.no.body)}\n}`]); protos.push(`void ${f.nome}(void);`); continue; }
  let pre = ''; let k = 0; for (const v of f.caps.keys()) { const c = `E->c[${k++}]`; pre += v == 'this' ? `V THIS = ${c}; ` : v.caixa ? `Caixa *${cid(v)} = (Caixa *)PTR(${c}); ` : v.tipo == 'n' ? `float ${cid(v)} = NF(${c}); ` : `V ${cid(v)} = ${c}; `; }
  const P = f.no.params, assin = [], ini = [], passa = [];
  P.forEach((p, i) => { const pv = f.params.find(q => q.i === i && q.candN), t = pv ? pv.tipo : 'v'; const a = `p${i}_`; assin.push(`${t == 'n' ? 'float' : 'V'} ${a}`); if (p.type == 'RestElement') { ini.push(decl(p.argument.v, ['v', `arr_de(argc > ${i} ? argc - ${i} : 0, argv + ${i})`])); return; } passa.push(t == 'n' ? `argc > ${i} && argv[${i}] != UNDEF ? tn(argv[${i}]) : ${pv.pad ? num(pv.pad.value) : 'NAN'}` : `argc > ${i} ? argv[${i}] : UNDEF`);
    if (t == 'n') { ini.push(`float ${cid(pv)} = ${a}; (void)${cid(pv)};`); return; } let q = p, e = a; if (p.type == 'AssignmentPattern') { ini.push(`if (${a} == UNDEF) ${a} = ${V(p.right)};`); q = p.left; } if (q.type == 'Identifier') ini.push(decl(q.v, ['v', e])); else ini.push(desfaz(q, a, true)); });
  const corpo = f.no.body.type == 'BlockStatement' ? bloco(f.no.body.body) + (f.ret == 'v' ? '\nreturn UNDEF;' : '\nreturn 0;') : `return ${cv(X(f.no.body), f.ret)};`; const nota = `// ${f.fich}:${f.no.loc.start.line} ${f.nome}`;
  if (f.direta) { const R = f.ret == 'n' ? 'float' : 'V', a = assin.join(', ') || 'void'; protos.push(`${R} D_${f.id}(${a});`); const tem = f.v.valorUsado; corpos.push([f, `${nota}\n${at0}${R} D_${f.id}(${a}) { ${f.seta ? '' : 'V THIS = UNDEF; (void)THIS; '}${ini.join(' ')}\n${corpo}\n}\n` + `V F_${f.id}(Fn *E, V THIS, int argc, const V *argv) { (void)E; (void)THIS; (void)argc; (void)argv; return ${cv([f.ret, `D_${f.id}(${passa.join(', ')})`], 'v')}; }`]); }
  else corpos.push([f, `${nota}\n${at0}V F_${f.id}(Fn *E, V ${f.seta ? 'TH_' : 'THIS'}, int argc, const V *argv) { (void)E; (void)${f.seta ? 'TH_' : 'THIS'}; (void)argc; (void)argv; ${pre}${P.map((p, i) => p.type == 'RestElement' ? '' : `V p${i}_ = argc > ${i} ? argv[${i}] : UNDEF;`).join(' ')} ${ini.join(' ')}\n${f.ret == 'n' ? corpo.replace(/\nreturn 0;$/, '\nreturn UNDEF;') : corpo}\n}`]);
  protos.push(`V F_${f.id}(Fn *, V, int, const V *);`); infos.push(f);
}

// variaveis globais: valores numa tabela (raizes da memoria), numeros soltos
const gv = vars.filter(v => v.global && !(v.f && direta(v)) && v.tipo != 'n'), gn = vars.filter(v => v.global && !(v.f && direta(v)) && v.tipo == 'n');
let h = '#ifndef JOGO_H\n#define JOGO_H\n#include "rt.h"\n' + `#define NGLOB ${gv.length}\nextern V gl[NGLOB];\n` + gv.map((v, i) => `#define G_${cid(v).slice(2)} gl[${i}]`).join('\n') + '\n' + gn.map(v => `extern float ${cid(v)};`).join('\n') + '\n' + [...NAT.keys()].map(n => `V ${n}(int, const V *);`).join('\n') + '\n' + protos.join('\n') + '\n' + infos.map(f => `extern FnInfo FI_${f.id}; extern Fn FO_${f.id};`).join('\n') + '\n#define FV(i) PVF(&FO_##i)\nextern Fn ' + (([...NAT.keys()].map(n => 'NF_' + n).join(', ')) || 'NF_nada') + ';\n#define NFV(n) PVF(&NF_##n)\n#endif\n';
fs.mkdirSync(saida, { recursive: true });
let t0 = '#include "jogo.h"\nV gl[NGLOB]; const int n_glob = NGLOB;\n' + gn.map(v => `float ${cid(v)};`).join('\n') + '\n' + infos.map(f => `FnInfo FI_${f.id} = {F_${f.id}, ${cs((f.nome || 'fn') + ' ' + f.fich + ':' + f.no.loc.start.line)}}; Fn FO_${f.id} = {FIXO(K_FN), &FI_${f.id}, 0};`).join('\n') + '\n' + [...NAT.keys()].map(n => `static V W_${n}(Fn *E, V t, int c, const V *v) { (void)E; (void)t; return ${n}(c, v); } static FnInfo NI_${n} = {W_${n}, "${n}"}; Fn NF_${n} = {FIXO(K_FN), &NI_${n}, 0};`).join('\n') + '\nvoid jogo_inicia(void) {\n' + progs.map(p => `  ${p.f.nome}();`).join('\n') + '\n}\n';
t0 += `const int n_atomos0 = ${listaAt.length}; const char *const atomos0[] = {\n${listaAt.map(cs).join(',\n')}\n};\nconst uint16_t atomos0n[] = {${listaAt.map(s => lat(s).length).join(',')}};\n`;
fs.writeFileSync(path.join(saida, 'jogo.h'), h + '\n'); fs.writeFileSync(path.join(saida, 'g_tabelas.c'), t0);
const N = 8, tam = corpos.reduce((a, c) => a + c[1].length, 0); let parte = 0, ac = '', arq = []; for (const [, c] of corpos) { ac += c + '\n'; if (ac.length > tam / N && parte < N - 1) { arq.push(ac); ac = ''; parte++; } } arq.push(ac);
arq.forEach((s, i) => fs.writeFileSync(path.join(saida, `g_logica${i}.c`), '#include "jogo.h"\n' + s));
fs.writeFileSync(path.join(saida, 'atomos.h'), '#define A_vazio_ 0\n' + listaAt.map((s, i) => /^[A-Za-z_]\w*$/.test(s) ? `#define A_${s} ${i}` : '').filter(Boolean).join('\n') + '\n');
const loc = vars.filter(v => !v.global); console.log(`funcoes ${fns.length} (${fns.filter(f => f.direta).length} diretas) | globais ${gv.length}+${gn.length}n | locais n ${loc.filter(v => v.tipo == 'n').length} de ${loc.length}, caixas ${loc.filter(v => v.caixa).length} | atomos ${listaAt.length} | C ${(tam / 1e6).toFixed(2)} MB | nativas: ${[...NAT.keys()].join(' ')}`);
