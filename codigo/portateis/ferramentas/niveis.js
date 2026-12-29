// Tamanhos, camadas e cores das fases para cenario.py. node niveis.js <saida.json>
const fs = require('fs'), vm = require('vm'), path = require('path'), H = path.join(__dirname, '../../mugiwara_no_shanks/html/'); let t = '';
for (const f of ['nivel1a', 'fases', 'ajustes']) t += fs.readFileSync(H + f + '.js', 'utf8') + '\n;';
const c = vm.createContext({ console, document: {}, window: {} }), o = {}; vm.runInContext(t + ';for (const c of NIVEL1A.camadas) c.prof = NIVEIS["1a"].prof[c.id]; Object.assign(NIVEIS["1a"], NIVEL1A); this.N = NIVEIS; this.PP = PONTOS_1A', c);
for (const f in c.N) if (!/^c\d/.test(f)) { const n = c.N[f]; o[f] = { nome: n.nome, larg: n.larg, alto: n.alto, tons: n.tons, acoes: !!n.acoes, camadas: n.camadas, spawns: (n.pontos?.length ? n.pontos.map(p => p.SpawnLocation0) : c.PP.map(p => p.slice(0, 2))).filter(p => p && isFinite(p[0]) && isFinite(p[1])) }; }
fs.writeFileSync(process.argv[2], JSON.stringify(o)); console.log(Object.keys(o).length, 'fases');
