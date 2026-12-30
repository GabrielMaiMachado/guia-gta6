// Valida /data. Com --contra <ref do git>, tambem compara com a versao publicada.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import * as E from '../src/lib/esquema.ts';
import { problemasDeSpoiler } from './spoilers.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const ler = f => JSON.parse(fs.readFileSync(path.join(raiz, 'data', f), 'utf8'));
const erros = [];
const erro = (onde, m) => erros.push(`${onde}: ${m}`);
function checar(nome, esquema, dados) {
  const r = esquema.safeParse(dados);
  if (!r.success) for (const i of r.error.issues) erro(nome, `${i.path.join('.')} ${i.message}`);
}
const fontes = ler('fontes.json'), categorias = ler('categorias.json'), marcos = ler('marcos.json');
const capitulos = ler('capitulos.json'), novidades = ler('novidades.json'), meta = ler('meta.json'), antigos = ler('ids-antigos.json');
const mapa = ler('mapa.json'), imagens = ler('imagens.json'), lugares = ler('lugares.json'), dinheiro = ler('dinheiro.json'), efeitos = ler('cheats.json');
const hashes = new Set(ler('termos-sensiveis.json').hashes);
const arquivos = fs.readdirSync(path.join(raiz, 'data/itens')).filter(f => f.endsWith('.json'));
const itens = arquivos.flatMap(f => { const d = ler('itens/' + f); checar(f, z.array(E.Item), d); return d; });
checar('fontes', z.array(E.Fonte), fontes); checar('categorias', z.array(E.Categoria), categorias);
checar('marcos', z.array(E.Marco), marcos); checar('capitulos', z.array(E.Capitulo), capitulos);
checar('novidades', z.array(E.Novidade), novidades); checar('meta', E.Meta, meta); checar('ids-antigos', E.IdsAntigos, antigos);
checar('mapa', E.Mapa, mapa); checar('imagens', E.Imagens, imagens); checar('lugares', E.Lugares, lugares);
checar('dinheiro', E.Dinheiro, dinheiro); checar('cheats', E.Cheats, efeitos);

if (!erros.length) {
  const unicos = (nome, l) => { const v = new Set(); for (const x of l) { if (v.has(x.id)) erro(nome, `id repetido ${x.id}`); v.add(x.id); } return v; };
  const ids = unicos('itens', itens), idsFonte = unicos('fontes', fontes), idsCat = unicos('categorias', categorias), idsMarco = unicos('marcos', marcos);
  unicos('novidades', novidades);
  const porId = new Map(fontes.map(f => [f.id, f]));
  const hoje = new Date().toLocaleDateString('sv-SE');
  const citar = (onde, lista) => {
    for (const c of lista) {
      const f = porId.get(c.fonte);
      if (!f) { erro(onde, `fonte desconhecida ${c.fonte}`); continue; }
      const h = new URL(c.url).hostname;
      if (h !== f.dominio && !h.endsWith('.' + f.dominio)) erro(onde, `link nao e de ${f.dominio}`);
    }
  };
  // Cheats: cada linha no formato certo, sem codigo repetido, e todo cheat com efeito descrito.
  const linhas = itens.filter(i => i.categoria === 'cheats' && !['ch-aviso', 'ch-como-digitar'].includes(i.id)).flatMap(i => i.comoChegar.map(t => { const m = t.match(E.CODIGO); if (!m) erro(i.id, 'cheat fora do formato: ' + t); return m; })).filter(Boolean);
  if (new Set(linhas.map(m => m[2])).size !== linhas.length) erro('cheats', 'codigo repetido');
  if (linhas.map(m => m[1]).sort().join() !== Object.keys(efeitos).sort().join()) erro('cheats', 'cheats.json e os itens ch-* nao tem os mesmos nomes');
  // Duas fontes so valem como independentes se uma nao cita a outra.
  const independentes = l => l.some((a, i) => l.slice(i + 1).some(b => a.fonte !== b.fonte &&
    !porId.get(a.fonte)?.citaFontes.includes(b.fonte) && !porId.get(b.fonte)?.citaFontes.includes(a.fonte)));
  for (const f of fontes) for (const c of f.citaFontes) if (!idsFonte.has(c)) erro(f.id, `citaFontes desconhecida ${c}`);
  unicos('dinheiro', dinheiro.formas);
  for (const f of dinheiro.formas) {
    citar(f.id, f.fontes); const alvo = f.ver && itens.find(i => i.id === f.ver);
    if (f.ver && !alvo) erro(f.id, 'ver aponta para item que nao existe');
    if (alvo && (alvo.capitulo ?? 9) > f.capitulo) erro(f.id, 'ver aponta para item de capitulo seguinte');
    if (f.confianca === 'confirmado' && !independentes(f.fontes)) erro(f.id, 'confirmado sem 2 fontes independentes');
    if (f.confianca === 'divergente' && !f.divergencia) erro(f.id, 'divergente sem explicar');
  }
  for (const r of dinheiro.resumo) citar('resumo do dinheiro', r.fontes);
  if (problemasDeSpoiler(JSON.stringify([dinheiro, efeitos]), hashes).length) erro('dinheiro/cheats', 'termo sensivel');
  for (const i of itens) {
    citar(i.id, i.fontes);
    if (!idsCat.has(i.categoria)) erro(i.id, `categoria desconhecida ${i.categoria}`);
    if (i.prazo && !idsMarco.has(i.prazo.marco)) erro(i.id, `marco desconhecido ${i.prazo.marco}`);
    if (i.prazo && marcos.find(m => m.id === i.prazo.marco)?.capitulo !== i.capitulo) erro(i.id, 'marco de outro capitulo');
    if (i.perdivel && !i.prazo) erro(i.id, 'perdivel sem prazo');
    if (i.confianca === 'confirmado' && !independentes(i.fontes)) erro(i.id, 'confirmado sem 2 fontes independentes');
    if (i.confianca === 'divergente' && !i.divergencias.length) erro(i.id, 'divergente sem explicar');
    if (i.progresso?.total && i.progresso.meta > i.progresso.total) erro(i.id, 'meta maior que o total');
    if (i.verificadoEm > hoje) erro(i.id, 'data no futuro');
    if (!i.recompensa && i.premios.some(p => !['arma', 'carro', 'roupa', 'trofeu'].includes(p))) erro(i.id, 'premios sem recompensa escrita');
    if (new Set(i.premios).size !== i.premios.length) erro(i.id, 'premios repetidos');
    // Capitulo: o que o texto diz e o que esconde o item precisam concordar.
    if (i.capituloBase) citar(i.id, [i.capituloBase]);
    const citados = [...(i.desde ?? '').matchAll(/cap[ií]tulo (\d)/gi)].map(m => Number(m[1])), depois = /(terminar |fim d|depois d)a hist[oó]ria/i.test(i.desde ?? '');
    if (i.capitulo === null && i.desde) erro(i.id, 'desde preenchido, mas capitulo vazio');
    if (i.capitulo === null && i.capituloBase) erro(i.id, 'capituloBase sem capitulo');
    if (citados.some(c => c !== i.capitulo)) erro(i.id, `desde cita o capitulo ${citados}, mas capitulo e ${i.capitulo}`);
    if (depois !== (i.capitulo === 6)) erro(i.id, 'so depois da historia: capitulo 6 e desde "Depois de terminar a história" andam juntos');
    if (i.capitulo === 6 && i.perdivel) erro(i.id, 'depois da historia nada e perdivel');
  }
  for (const c of capitulos) for (const n of [...c.perde, ...c.depois]) { citar(`capitulo ${c.numero}`, n.fontes); if (n.confianca === 'confirmado' && !independentes(n.fontes)) erro(`capitulo ${c.numero}`, 'nota confirmada sem 2 fontes independentes'); }
  if (meta.ultimaChecagem > hoje) erro('meta', 'data no futuro');
  for (const [a, b] of Object.entries(antigos)) { if (ids.has(a)) erro('ids-antigos', `${a} ainda existe`); if (!ids.has(b)) erro('ids-antigos', `${b} nao existe`); }
  const temImg = f => fs.existsSync(path.join(raiz, 'public/img', f + '.webp'));
  for (const [k, m] of Object.entries(mapa)) { if (!ids.has(k)) erro('mapa', `item desconhecido ${k}`); if (m.foto && !temImg('lugares/' + m.foto)) erro('mapa', `foto ausente ${m.foto}`); }
  for (const [k, c] of Object.entries(imagens.itens)) { if (!ids.has(k)) erro('imagens', `item desconhecido ${k}`); if (!imagens.carros[c]) erro('imagens', `carro desconhecido ${c}`); }
  for (const c of Object.keys(imagens.carros)) if (!temImg('carros/' + c)) erro('imagens', `foto ausente ${c}`);
  unicos('lugares', lugares.lugares); for (const l of lugares.lugares) if (!lugares.tipos[l.tipo]) erro('lugares', `tipo desconhecido ${l.tipo}`);
  // Spoilers: nao imprime o trecho, para nao vazar no terminal.
  const andar = (v, onde) => {
    if (typeof v === 'string') { if (!v.startsWith('https://')) for (const p of new Set(problemasDeSpoiler(v, hashes))) erro(onde, `SPOILER ${p}`); }
    else if (Array.isArray(v)) v.forEach((x, i) => andar(x, `${onde}[${x?.id ?? i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) andar(x, `${onde}.${k}`);
  };
  andar(itens, 'itens'); andar(marcos, 'marcos'); andar(capitulos, 'capitulos'); andar(novidades, 'novidades'); andar(categorias, 'categorias'); andar(lugares, 'lugares');
  const p = process.argv.indexOf('--contra');
  if (p > 0) {
    const ref = process.argv[p + 1];
    const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8' });
    const velhos = git('ls-tree', '--name-only', ref, 'data/itens/').split('\n').filter(f => f.endsWith('.json')).flatMap(f => JSON.parse(git('show', `${ref}:${f}`))).map(i => i.id);
    const sumiram = velhos.filter(x => !ids.has(x) && !antigos[x]);
    console.log(`Comparado com ${ref}: ${ids.size - velhos.filter(x => ids.has(x)).length} novos, ${sumiram.length} removidos.`);
    if (velhos.length && sumiram.length / velhos.length > 0.05 && !process.argv.includes('--remocao-aprovada')) erro('remocao', `${sumiram.length} de ${velhos.length} itens sumiram (mais de 5%): exige aprovacao separada`);
  }
}
if (erros.length) { console.error(`REPROVADO (${erros.length})\n` + erros.join('\n')); process.exit(1); }
console.log(`Dados validos: ${itens.length} itens, ${fontes.length} fontes, ${lugares.lugares.length} lugares, ${itens.filter(i => i.capitulo === null).length} sem capitulo confirmado, spoilers ok.`);
