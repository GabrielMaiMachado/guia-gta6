import { dinheiro, efeitos, imagens, lugares, itens, fontes, categorias, marcos, capitulos, novidades, meta, antigos } from './dados.ts';
import type { TItem, TNota } from './esquema.ts';
import { CODIGO } from './codigo.ts';
import { rotaDeColeta, naColeta } from './coleta.ts';
import { BASE, CC, foto, icone, miniMapa, noMapa, pino, ponto, recorte, tipoVeiculo } from './visual.ts';
import { buscar, indexar, norm, type Indice } from './busca.ts';
import { CHAVE, vazio, ler, gravar, exportar, importar, type Estado } from './aparelho.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const tela = $('#tela');
const TERMINOU = 6;
// Tela larga: lista e detalhes lado a lado.
const larga = matchMedia('(min-width:1000px)');

/* ---------- estado ---------- */
let estado: Estado = vazio();
let leituraFalhou = false;
function carregar() {
  const bruto = localStorage.getItem(CHAVE);
  if (!bruto) return;
  try { estado = ler(bruto); }
  catch { leituraFalhou = true; localStorage.setItem(CHAVE + ':copia-' + Date.now(), bruto); }
}
function salvar() {
  try { localStorage.setItem(CHAVE, gravar(localStorage.getItem(CHAVE), estado)); return true; }
  catch { avisar('O navegador não deixou salvar neste aparelho.'); return false; }
}
try { carregar(); } catch { leituraFalhou = true; }
const cap = () => estado.capitulo ?? 1;

/* ---------- filtro anti-spoiler: tudo passa por aqui ---------- */
const liberado = (c: number | null) => c === null || c <= cap();
// Item sem capitulo confirmado pode ser spoiler: so aparece se a pessoa pedir, ou se ja terminou a historia.
const visivel = (i: TItem) => i.capitulo === null ? estado.semCapitulo || cap() === TERMINOU : i.capitulo <= cap();
const visiveis = () => itens.filter(visivel);
const nomeCap = (n: number | null) => n === null ? 'Não confirmado' : n === TERMINOU ? 'Depois da história' : `Capítulo ${n}`;
const chaveSemCap = () => cap() === TERMINOU ? '' : `<label class="camada so"><input type="checkbox" data-semcap ${estado.semCapitulo ? 'checked' : ''}><span class="texto">Mostrar itens sem capítulo confirmado<small>${itens.filter(i => i.capitulo === null).length} no guia. Podem ser de capítulos seguintes.</small></span></label>`;

/* ---------- texto ---------- */
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const MARCA = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;
const semSpoiler = (s: string) => s.replace(MARCA, '$1');
const rico = (s: string) => esc(s).replace(MARCA, (_, neutro, real) =>
  `<button type="button" class="segredo" data-real="${real}"><span>${neutro}</span> <i aria-hidden="true"></i><small>toque para revelar</small></button>`);
const dataBr = (d: string) => d.split('-').reverse().join('/');
const ehRegiao = (r: string) => r !== 'Leonida inteira' && r !== 'Não informada';
const itensN = (n: number) => n === 1 ? '1 item' : `${n} itens`;
const num = (n: number) => n.toLocaleString('pt-BR');
const nomeCat = (id: string) => categorias.find(c => c.id === id)?.nome ?? id;

/* ---------- cartao ---------- */
const CONF = { 'confirmado': '', 'nao-confirmado': 'Não confirmado', 'divergente': 'Fontes divergem' } as const;
const abertos = new Set<string>();

function links(l: { fonte: string; url: string }[]) {
  return l.map(c => `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(fontes.get(c.fonte)!.nome)}</a>`).join(', ');
}
// Totais do jogo, so para informar: quantos existem e quantos os 100% pedem.
function quantos({ meta, total, unidade }: NonNullable<TItem['progresso']>) {
  const n = `${unidade === 'US$' ? 'US$ ' : ''}${num(meta)}`;
  if (!total) return `Os 100% pedem ${n}`;
  if (total !== meta) return `Existem ${num(total)}, os 100% pedem ${n}`;
  return total === 1 ? '' : unidade ? `${n} ${unidade}` : `Existem ${n}`;
}
function cartao(i: TItem) {
  const p = i.progresso, alvo = p ? quantos(p) : '';
  const tags = [
    i.perdivel ? '<b class="tag perde">Perdível</b>' : '',
    p ? `${alvo ? `<b class="tag">${alvo}</b>` : ''}${p.peso ? `<b class="tag">vale ${num(p.peso)}%</b>` : ''}` : '',
    i.trofeu === 'sim' && i.categoria !== 'trofeus' ? '<b class="tag">Troféu</b>' : '',
    i.trofeu === 'divergente' ? '<b class="tag alerta">Pode afetar troféu</b>' : '',
    i.soUltimate ? '<b class="tag">Só Ultimate Edition</b>' : '',
    CONF[i.confianca] ? `<b class="tag duvida">${CONF[i.confianca]}</b>` : '',
  ].join('');
  const f = foto(i), onde = i.local ?? (i.regiao === 'Não informada' ? 'Local não informado pelas fontes' : i.regiao);
  return `<li class="cartao" data-id="${i.id}">
  <details ${abertos.has(i.id) ? 'open' : ''}><summary><span class="texto"><span class="tipo">${esc(nomeCat(i.categoria))}</span><strong>${rico(i.nome)}</strong><span class="sub onde">${icone('pino')}${esc(onde)}</span><span class="sub onde">${icone('presente')}${esc(ganho(i))}</span><span class="tags">${tags}</span></span>${f ? `<img class="thumb" src="${f.src}" alt="" width="84" height="62" loading="lazy" decoding="async">` : ''}</summary>
  <div class="corpo" data-corpo="${i.id}">${abertos.has(i.id) ? detalhes(i) : ''}</div></details></li>`;
}
const ganho = (i: TItem) => i.recompensa ? semSpoiler(i.recompensa) : i.contaPara100 === 'sim' ? 'Sem prêmio conhecido. Conta para os 100%' : 'Sem recompensa conhecida';
// Os detalhes so entram quando o cartao abre: a lista longa continua leve.
function detalhes(i: TItem, comMapa = true) {
  const f = foto(i), linha = (t: string, v: string) => `<dt>${t}</dt><dd>${v}</dd>`;
  const conta = i.contaPara100 === 'sim' ? 'Sim' : i.contaPara100 === 'nao' ? 'Não é necessário' : 'Fontes divergem';
  const local = i.local ? i.regiao === 'Não informada' ? i.local : `${i.local} (${i.regiao})` : i.regiao === 'Não informada' ? 'Não informado pelas fontes' : i.regiao;
  const base = i.capituloBase ? ` <small>(${links([i.capituloBase])})</small>` : '';
  return `${f ? `<figure><img src="${f.src}" alt="${esc(f.alt)}" width="640" height="400" loading="lazy"><figcaption>${f.credito}</figcaption></figure>` : ''}${comMapa ? miniMapa(i) : ''}
  ${i.alerta ? `<p class="aviso">${rico(i.alerta)}</p>` : ''}
  <h4>Como pegar</h4><ol class="passos">${i.comoChegar.map(t => `<li>${rico(t)}</li>`).join('')}</ol>
  <dl>${linha('Precisa de', i.levar ? `<ul>${i.levar.map(t => `<li>${rico(t)}</li>`).join('')}</ul>` : 'Nada informado pelas fontes')}${linha('Recompensa', i.recompensa ? rico(i.recompensa) : ganho(i))}${linha('Onde', esc(local))}${linha('Desde', (i.desde ? rico(i.desde) : nomeCap(i.capitulo)) + base)}${linha('Até', i.prazo ? rico(i.prazo.texto) : 'Sem prazo conhecido')}${i.depois ? linha('Se passar', rico(i.depois)) : ''}${linha('Para os 100%', conta)}${i.nomeNoJogo ? linha('No jogo', esc(i.nomeNoJogo)) : ''}</dl>
  ${i.divergencias.length ? `<div class="diverge"><h4>Onde as fontes discordam</h4><ul>${i.divergencias.map(t => `<li>${rico(t)}</li>`).join('')}</ul></div>` : ''}
  ${pertoDe(i)}
  <button type="button" class="botao leve" data-link="${i.id}">Copiar link deste item</button>
  <p class="fontes">Fontes: ${links(i.fontes)}. Verificado em ${dataBr(i.verificadoEm)}.</p>`;
}
// Com posicao exata, os mais proximos. Sem ela, outros do mesmo lugar ou da mesma regiao, sem distancia.
function pertoDe(i: TItem) {
  const g = ponto(i); let l: [TItem, string][] = [], t = 'Outros itens perto';
  if (g?.exato) l = visiveis().filter(x => x !== i && ponto(x)?.exato).map(x => [x, dist(pontoDe(i), pontoDe(x))] as const).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([x, d]) => [x, metros(d)]);
  else if (ehRegiao(i.regiao)) { t = 'Outros itens na mesma região'; l = visiveis().filter(x => x !== i && x.regiao === i.regiao).sort((a, b) => Number(b.local === i.local) - Number(a.local === i.local) || Number(b.perdivel) - Number(a.perdivel)).slice(0, 5).map(x => [x, x.local ?? '']); }
  return l.length ? `<h4>${t}</h4><ul class="perto">${l.map(([x, s]) => `<li><a href="#/item/${x.id}" data-abrir="${x.id}">${icone(x.categoria)}<span>${esc(semSpoiler(x.nome))}</span><small>${esc(s)}</small></a></li>`).join('')}</ul>` : '';
}
const elosFeitos = (b: HTMLElement, t: string) => { const antes = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = antes; }, 2500); };
async function copiarLink(b: HTMLElement) {
  const u = `${location.origin}${location.pathname}#/item/${b.dataset.link}`;
  try { await navigator.clipboard.writeText(u); elosFeitos(b, 'Link copiado'); } catch { prompt('Copie o link:', u); }
}

/* ---------- telas ---------- */
const opcoesCap = () => [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${cap() === n ? 'selected' : ''}>Capítulo ${n}</option>`).join('') + `<option value="6" ${cap() === TERMINOU ? 'selected' : ''}>Terminei a história</option>`;
const idade = () => { const [a, m, d] = meta.ultimaChecagem.split('-').map(Number); const h = new Date(); return Math.round((Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) - Date.UTC(a, m - 1, d)) / 864e5); };
const notas = (l: TNota[]) => `<ul class="notas">${l.map(n => `<li>${rico(n.texto)}${CONF[n.confianca] ? ` <b class="tag duvida">${CONF[n.confianca]}</b>` : ''}<small>${links(n.fontes)}</small></li>`).join('')}</ul>`;

// Mapa da abertura: o que ha neste capitulo, centrado onde ha mais coisa.
function vista(l: TItem[]) {
  const us = l.filter(i => ponto(i)), z = 2;
  const med = (k: 0 | 1) => us.map(i => ponto(i)!.p[k]).sort((a, b) => a - b)[us.length >> 1];
  const c = us.length ? [med(0), med(1)] : [-1100, 600], vistos = new Set<string>();
  const pinos = us.map(i => { const [x, y] = noMapa(ponto(i)!.p, z), k = `${Math.round(x / 26)},${Math.round(y / 26)}`; if (vistos.has(k)) return ''; vistos.add(k); return pino(ponto(i)!.p, c, z, i.categoria, i.perdivel ? 'perde' : ''); }).join('');
  return `<a class="vista" href="#/mapa" aria-label="Abrir o mapa">${recorte(c, z, larga.matches ? 960 : 430, 190, pinos)}</a>`;
}
// Placa de distancias, com o total de cada regiao no lugar dos quilometros.
function placaRegioes() {
  const l = visiveis().filter(i => ponto(i) && !['Leonida inteira', 'Não informada'].includes(i.regiao)), regs = [...new Set(l.map(i => i.regiao))].map(r => [r, l.filter(i => i.regiao === r).length] as const).sort((a, b) => b[1] - a[1]);
  return `<h2>O que há em cada região</h2><p class="guia">Toque em uma para abrir no mapa.</p><ul class="distancias">${regs.map(([r, n]) => `<li><a href="#/mapa/${encodeURIComponent(r)}"><span>${esc(r)}</span><b>${n}</b></a></li>`).join('')}</ul>`;
}
const ATALHOS: [string, string, string][] = [['avancar', 'alerta', 'Antes de avançar'], ['guia/recompensa', 'presente', 'Dá recompensa'], ['guia/easter-eggs', 'easter-eggs', 'Easter eggs'], ['garagem', 'veiculos', 'Carros'], ['guia/armas', 'armas', 'Armas'], ['guia/colecionaveis', 'colecionaveis', 'Colecionáveis'], ['dinheiro', 'dinheiro', 'Dinheiro'], ['rotas', 'rota', 'Rotas de coleta'], ['cheats', 'cheats', 'Cheats'], ['mapa', 'mapa', 'Mapa']];
const doCapitulo = () => visiveis().filter(i => i.prazo && i.capitulo === cap());
function inicio() {
  const l = doCapitulo(), nov = novidades.filter(n => liberado(n.capitulo)).slice(0, 5), d = idade();
  tela.innerHTML = `<header class="abertura">${vista(l)}<div class="placa"><span class="escudo" aria-hidden="true"><svg viewBox="0 0 48 50"><path d="M24 2c5 4 12 5 17 2l5 8c-3 5-3 9-1 14 2 11-8 18-21 22C11 44 1 37 3 26c2-5 2-9-1-14l5-8c5 3 12 2 17-2Z"/></svg><b>${cap() === TERMINOU ? '★' : cap()}</b></span><h1>Guia 100%</h1><label class="cap"><select id="cap" aria-label="Capítulo em que estou">${opcoesCap()}</select></label><p><b>${visiveis().length}</b> itens no guia</p></div></header>
  ${leituraFalhou ? '<p class="aviso">Não consegui ler o que estava salvo neste aparelho. Guardei uma cópia no navegador. Se você exportou seus marcadores do mapa, importe o arquivo em Ajustes.</p>' : ''}
  ${d > 9 ? `<p class="aviso" id="velho">Última atualização há ${d} dias. Pode haver mudanças no jogo que não estão aqui.</p>` : ''}
  <form class="busca-inicio" id="b-inicio" role="search">${icone('busca')}<input id="q-inicio" type="search" placeholder="O que você procura?" aria-label="Buscar no guia" autocomplete="off" enterkeyhint="search"><button class="botao">Buscar</button></form>
  <ul class="atalhos">${ATALHOS.map(([h, ic, t]) => `<li><a href="#/${h}">${icone(ic)}<span>${t}${h === 'avancar' && l.length ? `<small>${itensN(l.length)} neste capítulo</small>` : ''}</span></a></li>`).join('')}</ul>
  <div class="inicio-colunas"><section>${placaRegioes()}</section><section>
  <h2>Novidades</h2><ul class="notas">${nov.map(n => `<li>${rico(n.texto)}<small>${dataBr(n.data)}</small></li>`).join('')}</ul>
  <p class="fontes">Atualizado em ${dataBr(meta.ultimaChecagem)}. Versão do jogo: ${esc(meta.versaoJogo)}.</p></section></div>`;
  $('#cap').addEventListener('change', e => trocarCap(e.target as HTMLSelectElement));
  $('#b-inicio').addEventListener('submit', e => { e.preventDefault(); limpar(); filtro.q = $<HTMLInputElement>('#q-inicio').value.trim(); location.hash = '#/guia'; });
}
/* Lista a esquerda e detalhes a direita. No celular a coluna da direita nao aparece. */
const duas = (html: string) => `<div class="duas"><div class="col-lista">${html}</div><aside id="detalhe" aria-label="Detalhes"></aside></div>`;
let escolhido = '';
function detalhar(i: TItem | undefined) {
  const e = document.querySelector<HTMLElement>('#detalhe'); if (!e) return;
  escolhido = i?.id ?? ''; e.scrollTop = 0; e.innerHTML = i ? `<span class="tipo">${esc(nomeCat(i.categoria))}</span><h2>${rico(i.nome)}</h2>${detalhes(i)}` : '<p class="guia">Nada para mostrar aqui.</p>';
  tela.querySelectorAll('.escolhido').forEach(x => x.classList.remove('escolhido')); if (i) tela.querySelector(`.cartao[data-id="${i.id}"], [data-ficha="${i.id}"]`)?.classList.add('escolhido');
}
const manter = (l: TItem[]) => { if (larga.matches) detalhar(l.find(i => i.id === escolhido) ?? l[0]); };
function avancar() {
  const c = capitulos.find(x => x.numero === cap()), doCap = doCapitulo(), topo = '<div class="topo"><h1>Antes de avançar</h1><a href="#/inicio">Início</a></div>';
  if (cap() === TERMINOU) { tela.innerHTML = `${topo}<p class="guia">História concluída: nada mais se perde. Use a busca e os filtros do Guia.</p>`; return; }
  if (!c?.disponivel || !c.pontoSemVolta) { tela.innerHTML = `${topo}<p class="aviso">Este capítulo ainda não foi preenchido. Crie um save manual separado antes de cada missão principal.</p>`; return; }
  const ordem: TItem[] = [], trilha = marcos.filter(m => m.capitulo === cap()).sort((a, b) => a.ordem - b.ordem).map(m => {
    const l = doCap.filter(i => i.prazo!.marco === m.id); if (!l.length) return ''; ordem.push(...l);
    return `<section class="marco${m.semVolta ? ' corte' : ''}" data-marco="${m.id}"><h3>${rico(m.titulo)} <span class="placar">${itensN(l.length)}</span></h3>${m.semVolta ? `<p class="semvolta"><b>Ponto sem volta.</b> ${rico(c.pontoSemVolta!.texto)} ${rico(c.pontoSemVolta!.dica)}</p>` : ''}<ul class="lista">${l.map(cartao).join('')}</ul></section>`;
  }).join('');
  tela.innerHTML = duas(`${topo}<p class="guia">Capítulo ${cap()}, em ordem de jogo. Depois de cada parada, os itens dela deixam de estar disponíveis ou mudam.</p>
  <details class="bloco"><summary>O que se perde para sempre</summary>${notas(c.perde)}</details><details class="bloco"><summary>O que dá para pegar depois</summary>${notas(c.depois)}</details><div class="trilha">${trilha}</div>`);
  manter(ordem);
}
/* ---------- rotas de coleta ---------- */
const escolha = { reg: '', cap: '', premio: '' };
function rotas() {
  const base = visiveis().filter(i => naColeta(i) && ponto(i)?.exato && ehRegiao(i.regiao) && !(i.prazo && i.capitulo! < cap()));
  const regs = [...new Set(base.map(i => i.regiao as string))].sort((a, b) => a.localeCompare(b, 'pt'));
  if (!regs.includes(escolha.reg)) escolha.reg = [...regs].sort((a, b) => base.filter(i => i.regiao === b).length - base.filter(i => i.regiao === a).length)[0] ?? ''; if (Number(escolha.cap) > cap()) escolha.cap = '';
  const na = visiveis().filter(i => naColeta(i) && i.regiao === escolha.reg && (!escolha.cap || String(i.capitulo) === escolha.cap) && (!escolha.premio || i.premios.some(p => p === escolha.premio)));
  const perdidos = na.filter(i => i.prazo && i.capitulo! < cap()), vivos = na.filter(i => !perdidos.includes(i));
  const l = rotaDeColeta(vivos.filter(i => ponto(i)?.exato), pontoDe, i => marcos.find(m => m.id === i.prazo?.marco)?.ordem ?? 0), sem = vivos.filter(i => !ponto(i)?.exato);
  const op = (o: [string, string][], a: string) => o.map(([x, t]) => `<option value="${esc(x)}" ${x === a ? 'selected' : ''}>${esc(t)}</option>`).join('');
  tela.innerHTML = duas(`<div class="topo"><h1>Rotas de coleta</h1><span id="total" role="status">${l.length === 1 ? '1 parada' : `${l.length} paradas`}</span></div>
  <div class="selects"><select data-r="reg" aria-label="Região">${op(regs.map(r => [r, r]), escolha.reg)}</select>
  <select data-r="cap" aria-label="Capítulo"><option value="">Todos até aqui</option>${op([1, 2, 3, 4, 5, 6].filter(n => n <= cap()).map(n => [String(n), nomeCap(n)]), escolha.cap)}</select>
  <select data-r="premio" aria-label="Recompensa"><option value="">Tudo</option>${op(PREMIOS.slice(1), escolha.premio)}</select></div>
  <p class="guia">Primeiro o que dá para perder, depois o resto, sempre indo para o mais perto. A linha no mapa mostra a ordem, não o caminho pelas ruas.</p>
  ${l.length ? `<button type="button" class="botao" id="r-mapa">${icone('mapa')}Ver a rota no mapa</button><ol class="paradas">${l.map((i, k) => `<li><a href="#/item/${i.id}" data-abrir="${i.id}"><b>${k + 1}</b><span><strong>${esc(semSpoiler(i.nome))}</strong><small>${esc(ganho(i))}</small><small>${esc(i.local ?? i.regiao)}${k ? `, a ${metros(dist(pontoDe(l[k - 1]), pontoDe(i)))}` : ''}</small>${i.perdivel ? '<em class="tag perde">Perdível</em>' : ''}</span></a></li>`).join('')}</ol>` : '<p class="guia">Nenhuma parada com local exato para essa escolha.</p>'}
  ${perdidos.length ? `<p class="guia">${perdidos.length === 1 ? '1 item perdível de um capítulo anterior ficou' : `${perdidos.length} itens perdíveis de capítulos anteriores ficaram`} de fora.</p>` : ''}
  ${sem.length ? `<details class="bloco"><summary>Sem local exato (${sem.length})</summary><ul class="perto">${sem.map(i => `<li><a href="#/item/${i.id}" data-abrir="${i.id}">${icone(i.categoria)}<span>${esc(semSpoiler(i.nome))}</span><small>${esc(i.local ?? '')}</small></a></li>`).join('')}</ul></details>` : ''}`);
  tela.querySelectorAll<HTMLSelectElement>('[data-r]').forEach(s => s.addEventListener('change', () => { escolha[s.dataset.r as 'reg' | 'cap' | 'premio'] = s.value; rotas(); }));
  document.querySelector('#r-mapa')?.addEventListener('click', () => { rota = { de: pontoDe(l[0]), l, fixa: true }; location.hash = '#/mapa'; });
  manter(l);
}
/* ---------- dinheiro por capitulo ---------- */
function telaDinheiro() {
  const l = dinheiro.formas.filter(f => f.capitulo <= cap()).sort((a, b) => Number(b.repete) - Number(a.repete) || (b.valor ?? 0) - (a.valor ?? 0)), r = dinheiro.resumo.find(x => x.capitulo === cap())!;
  const forma = (f: typeof l[number]) => { const i = f.ver && visiveis().find(x => x.id === f.ver); return `<li class="ganho" data-forma="${f.id}"><h3>${esc(f.nome)}</h3><p class="valor">${esc(f.paga)}</p><p>${esc(f.como)}</p><p class="sub">${f.capitulo === 1 ? 'Desde o capítulo 1' : f.capitulo === cap() ? 'Novo neste capítulo' : `Desde o capítulo ${f.capitulo}`}${f.abre ? `. ${esc(f.abre)}` : ''}.</p>${CONF[f.confianca] ? `<p class="tags"><b class="tag duvida">${CONF[f.confianca]}</b></p>` : ''}${f.divergencia ? `<p class="sub">${esc(f.divergencia)}</p>` : ''}${i ? `<p><a href="#/item/${i.id}">Ver detalhes e local</a></p>` : ''}<p class="fontes">Fontes: ${links(f.fontes)}</p></li>`; };
  const grupo = (t: string, g: typeof l) => g.length ? `<h2>${t}</h2><ul class="ganhos">${g.map(forma).join('')}</ul>` : '';
  tela.innerHTML = `<div class="topo"><h1>Dinheiro</h1><span class="guia">${nomeCap(cap())}</span></div>
  <p class="destaque">${esc(r.texto)}<small>${links(r.fontes)}</small></p>
  ${grupo('Dá para repetir', l.filter(f => f.repete))}${grupo('Uma vez só', l.filter(f => !f.repete))}
  <p><a href="#/guia/dinheiro">Ver todos os itens do guia que dão dinheiro</a></p><p class="fontes">Do que paga mais para o que paga menos. Verificado em ${dataBr(dinheiro.verificadoEm)}.</p>`;
}
/* ---------- cheats ---------- */
const CONSOLE = 'guia-gta6:console';
let consola = 'ps5'; try { if (localStorage.getItem(CONSOLE) === 'xbox') consola = 'xbox'; } catch { /* usa o padrao */ }
const SETA: Record<string, [string, string]> = { '↑': ['cima', 'M12 4 20 13H15V20H9V13H4Z'], '↓': ['baixo', 'M12 20 4 11H9V4H15V11H20Z'], '←': ['esquerda', 'M4 12 13 4V9H20V15H13V20Z'], '→': ['direita', 'M20 12 11 20V15H4V9H11V4Z'] };
function telaCheats() {
  const its = visiveis().filter(i => i.categoria === 'cheats'), aviso = its.find(i => i.id === 'ch-aviso'), topo = '<div class="topo"><h1>Cheats</h1>';
  if (!aviso) { tela.innerHTML = `${topo}</div><p class="guia" id="fechado">O jogo só libera os cheats depois de terminar a história. A lista aparece aqui quando você escolher “Terminei a história” no Início.</p>`; return; }
  const todos = its.filter(i => i.id !== 'ch-aviso' && i.id !== 'ch-como-digitar').flatMap(i => i.comoChegar.map(t => { const m = t.match(CODIGO)!; return { grupo: i.nome, nome: m[1], setas: m[2].split(' '), libera: m[3], efeito: efeitos[m[1]] ?? '' }; }));
  const ind = indexar(todos, c => c.nome, c => `${c.efeito} ${c.grupo} ${c.libera}`), fim = its.find(i => i.id === 'ch-jogador')!;
  tela.innerHTML = `${topo}<span id="total" role="status"></span></div>
  <div class="aviso"><b>${esc(aviso.nome)}</b><ul class="passos-simples">${aviso.comoChegar.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
  <div class="chips" role="group" aria-label="Console">${[['ps5', 'PS5'], ['xbox', 'Xbox']].map(([k, t]) => `<label class="chip"><input type="radio" name="console" value="${k}" ${consola === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  <p id="como"></p><input id="q" type="search" placeholder="Buscar cheat" aria-label="Buscar cheat" autocomplete="off"><div id="cheats"></div>
  <p class="fontes">Fontes: ${links(fim.fontes)}. Verificado em ${dataBr(fim.verificadoEm)}.</p>`;
  const como = () => { const [a, b] = consola === 'xbox' ? ['LB', 'RB'] : ['L1', 'R1']; $('#como').innerHTML = `Aperte <b>cima</b> no direcional para abrir o celular. Segure <b class="tecla">${a}</b> e aperte <b class="tecla">${b}</b>. Continue segurando e digite as setas. O código é o mesmo nos dois consoles.`; };
  const listar = () => { const r = buscar(ind, $<HTMLInputElement>('#q').value); $('#total').textContent = r.length === 1 ? '1 cheat' : `${r.length} cheats`;
    $('#cheats').innerHTML = [...new Set(r.map(c => c.grupo))].map(g => `<h2>${esc(g)}</h2><ul class="codigos">${r.filter(c => c.grupo === g).map(c => `<li class="cheat"><h3>${esc(c.nome)}</h3><p>${esc(c.efeito)}.</p><ol class="setas" aria-label="Código">${c.setas.map(s => `<li><span class="so-leitor">${SETA[s][0]}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SETA[s][1]}"/></svg></li>`).join('')}</ol><p class="sub">Libera com: ${esc(c.libera)}.</p></li>`).join('')}</ul>`).join('') || '<p class="guia">Nenhum cheat com esse nome.</p>'; };
  tela.querySelectorAll<HTMLInputElement>('[name=console]').forEach(x => x.addEventListener('change', () => { consola = x.value; try { localStorage.setItem(CONSOLE, consola); } catch { /* so preferencia */ } como(); }));
  $('#q').addEventListener('input', listar); como(); listar();
}
// Link direto. De capitulo ainda nao alcancado: so um aviso, sem nome, tipo ou capitulo.
function telaItem(alvo = '') {
  const id = antigos[alvo] ?? alvo, i = itens.find(x => x.id === id);
  if (!i || !visivel(i)) { tela.innerHTML = `<div class="topo"><h1>${i ? 'Ainda não' : 'Item não encontrado'}</h1></div><p class="guia" id="fechado">${i ? 'Este item está escondido para não estragar a história. Volte a este link quando avançar no jogo.' : 'O link pode estar incompleto.'}</p><p><a href="#/guia">Abrir o guia</a></p>`; return; }
  if (larga.matches) { limpar(); filtro.cat = i.categoria; escolhido = i.id; guia(); return; }
  tela.innerHTML = `<article class="item"><p><a href="#/guia">Abrir o guia</a></p><span class="tipo">${esc(nomeCat(i.categoria))}</span><h1>${rico(i.nome)}</h1>${detalhes(i)}</article>`;
}
function trocarCap(s: HTMLSelectElement) {
  const n = Number(s.value);
  if (n > cap() && !confirm(`Mostrar o conteúdo ${n === TERMINOU ? 'do jogo inteiro' : `até o capítulo ${n}`}? Só avance se você já chegou lá.`)) { s.value = String(cap()); return; }
  estado.capitulo = n; salvar(); desenhar();
}

const filtro = { q: '', cat: '', reg: '', cap: '', premio: '', perde: false, cem: false };
const limpar = () => Object.assign(filtro, { q: '', cat: '', reg: '', cap: '', premio: '', perde: false, cem: false });
const PREMIOS: [string, string][] = [['algum', 'Qualquer recompensa'], ['dinheiro', 'Dinheiro'], ['carro', 'Carro ou veículo'], ['arma', 'Arma'], ['roupa', 'Roupa'], ['trofeu', 'Troféu'], ['outros', 'Outros']];
// A busca so olha o texto neutro e os itens visiveis: nome borrado ou futuro nunca aparece.
let indice: { k: string; i: Indice<TItem> } | null = null;
function achar(q: string) {
  const k = `${cap()}${estado.semCapitulo}`;
  if (indice?.k !== k) indice = { k, i: indexar(visiveis(), i => semSpoiler(i.nome), i => semSpoiler([i.nomeNoJogo ?? '', i.regiao, i.local ?? '', nomeCat(i.categoria), i.recompensa ?? '', i.perdivel ? 'perdivel' : '', ...i.premios, ...i.comoChegar].join(' '))) };
  return buscar(indice.i, q);
}
const resultado = () => achar(filtro.q).filter(i => !(filtro.cat && i.categoria !== filtro.cat || filtro.reg && i.regiao !== filtro.reg || filtro.cap && String(i.capitulo) !== filtro.cap
  || filtro.perde && !i.perdivel || filtro.cem && i.contaPara100 !== 'sim' || filtro.premio && !(filtro.premio === 'algum' ? i.premios.length : i.premios.some(p => p === filtro.premio))));
let grupos = new Map<string, TItem[]>();
const gruposAbertos = new Set<string>();
// Grupos fechados nao criam cartoes: a lista completa abre rapido no celular.
function lista() {
  const r = resultado(); grupos = new Map();
  const tudo = r.length <= 60 || filtro.cat !== '';
  for (const i of r) grupos.set(i.categoria, [...grupos.get(i.categoria) ?? [], i]);
  $('#total').textContent = itensN(r.length);
  $('#resultado').innerHTML = [...grupos].map(([c, l]) => { const ab = tudo || gruposAbertos.has(c); return `<details class="grupo" data-cat="${c}" ${ab ? 'open' : ''}><summary>${icone(c)}<h3>${esc(nomeCat(c))} <span class="placar">${l.length}</span></h3></summary><ul class="lista">${ab ? l.map(cartao).join('') : ''}</ul></details>`; }).join('')
    || '<p class="guia">Nada encontrado. Tire algum filtro, ou o item pode ser de um capítulo que você ainda não alcançou ou não tem capítulo confirmado.</p>';
  $('#limpar').hidden = !Object.values(filtro).some(Boolean);
  manter([...grupos.values()].flat());
}
let alvoGuia = '';
function guia(alvo = '') {
  // Atalhos: #/guia/armas (categoria), #/guia/dinheiro e #/guia/recompensa (premio).
  if (alvo && alvo !== alvoGuia) { limpar(); if (alvo === 'recompensa') filtro.premio = 'algum'; else if (alvo === 'dinheiro') filtro.premio = 'dinheiro'; else if (categorias.some(c => c.id === alvo)) filtro.cat = alvo; }
  alvoGuia = alvo;
  const v = visiveis(), op = (l: [string, string][], a: string) => l.map(([x, t]) => `<option value="${esc(x)}" ${x === a ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const cats = categorias.filter(c => v.some(i => i.categoria === c.id)), regs = [...new Set(v.map(i => i.regiao))].sort((a, b) => a.localeCompare(b, 'pt'));
  const caps = [...new Set(v.map(i => i.capitulo).filter(x => x !== null))].sort();
  if (!caps.map(String).includes(filtro.cap)) filtro.cap = '';
  if (!regs.some(r => r === filtro.reg)) filtro.reg = '';
  if (!cats.some(c => c.id === filtro.cat)) filtro.cat = '';
  const chip = (k: 'perde' | 'cem', t: string) => `<label class="chip"><input type="checkbox" data-f="${k}" ${filtro[k] ? 'checked' : ''}><span>${t}</span></label>`;
  tela.innerHTML = duas(`<div class="topo"><h1>Guia</h1><span id="total" role="status"></span></div>
  <input id="q" type="search" placeholder="Buscar item, lugar ou prêmio" aria-label="Buscar" value="${esc(filtro.q)}" autocomplete="off">
  <div class="chips linha">${chip('perde', 'Perdível')}${chip('cem', 'Conta para 100%')}<button type="button" class="elo" id="limpar" hidden>Limpar filtros</button></div>
  <div class="selects"><select data-f="premio" aria-label="Recompensa"><option value="">Recompensa</option>${op(PREMIOS, filtro.premio)}</select>
  <select data-f="cat" aria-label="Categoria"><option value="">Categoria</option>${op(cats.map(c => [c.id, c.nome]), filtro.cat)}</select>
  <select data-f="reg" aria-label="Região"><option value="">Região</option>${op(regs.map(r => [r, r]), filtro.reg)}</select>
  <select data-f="cap" aria-label="Capítulo"><option value="">Capítulo</option>${op(caps.map(c => [String(c), nomeCap(c)]), filtro.cap)}</select></div>
  <div id="resultado"></div>${chaveSemCap()}`);
  $('#limpar').addEventListener('click', () => { limpar(); alvoGuia = ''; if (location.hash !== '#/guia') location.hash = '#/guia'; else guia(); });
  $('#q').addEventListener('input', e => { filtro.q = (e.target as HTMLInputElement).value; lista(); });
  tela.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-f]').forEach(el => el.addEventListener('change', () => {
    (filtro as Record<string, unknown>)[el.dataset.f!] = el instanceof HTMLInputElement ? el.checked : el.value; lista();
  }));
  lista();
}
function cobertura() {
  const rot = { completo: 'Completo', parcial: 'Parcial', falta: 'Falta' };
  tela.innerHTML = `<div class="topo"><h1>Cobertura</h1><a href="#/ajustes">Voltar aos ajustes</a></div><p class="guia">O que este guia já tem e o que ainda falta.</p>
  <h2>Capítulos</h2><ul class="cobre">${capitulos.map(c => `<li><strong>Capítulo ${c.numero}</strong><b class="tag ${c.disponivel ? 'ok' : 'perde'}">${c.disponivel ? 'Pronto' : 'Falta'}</b></li>`).join('')}</ul>
  <h2>Categorias</h2><ul class="cobre">${categorias.map(c => `<li><strong>${esc(c.nome)}</strong><b class="tag ${c.status === 'completo' ? 'ok' : c.status === 'falta' ? 'perde' : 'duvida'}">${rot[c.status]}</b><small>${esc(c.obs)}</small></li>`).join('')}</ul>
  <h2>Fontes</h2><p class="fontes">${[...fontes.values()].map(f => `<a href="https://${esc(f.dominio)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a>`).join(', ')}. Os sites podem ter spoilers.</p>`;
}
function ajustes() {
  tela.innerHTML = `<div class="topo"><h1>Ajustes</h1></div>
  <label class="cap larga"><span>Estou no</span><select id="cap">${opcoesCap()}</select></label>
  <p class="guia">Serve só para esconder o que é dos capítulos seguintes.</p>${chaveSemCap()}
  <h2>Meus marcadores do mapa</h2><p class="guia">Os marcadores que você cria no mapa ficam só neste aparelho. Exporte para guardar ou levar para outro.</p>
  <div class="botoes"><button id="baixar" class="botao">Exportar arquivo</button><button id="copiar" class="botao leve">Copiar texto</button></div>
  <h2>Importar marcadores</h2><p class="guia">Os importados se somam aos que você já tem. Nada é apagado.</p>
  <label class="botao leve arquivo">Escolher arquivo<input id="arq" type="file" accept=".json,application/json,text/plain"></label>
  <textarea id="colar" rows="3" placeholder="Ou cole aqui o texto copiado" aria-label="Texto dos marcadores"></textarea>
  <button id="importar" class="botao">Importar texto</button>
  <h2>Usar sem internet</h2><p class="guia">Abra o menu do navegador e escolha “Adicionar à tela inicial”. No iPhone, o ícone não enxerga os marcadores criados no Safari: exporte lá e importe aqui.</p>
  <button id="mapa-offline" class="botao leve">Baixar o mapa detalhado (40 MB)</button>
  <h2>Sobre o guia</h2><p><a href="#/cobertura">Ver o que está completo e o que falta</a></p>
  <p class="fontes">Mapa, posições e fotos dos lugares: <a href="https://map.gtadb.org" target="_blank" rel="noopener noreferrer">gtadb.org e colaboradores</a>, <a href="${CC}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, com recortes e cores ajustadas.</p>
  <details class="bloco"><summary>Créditos das fotos de veículos</summary><p class="fontes">São fotos dos veículos reais que inspiraram os do jogo, segundo o <a href="${imagens.fonteModelos}" target="_blank" rel="noopener noreferrer">GTA Point</a>. Todas foram recortadas; as CC BY-SA continuam sob a mesma licença.</p><ul class="notas">${Object.values(imagens.carros).map(c => `<li>${esc(c.real)}<small><a href="${esc(c.pagina)}" target="_blank" rel="noopener noreferrer">${esc(c.autor)}</a>, <a href="${esc(c.licencaUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.licenca)}</a></small></li>`).join('')}</ul></details>
  <p class="fontes">Projeto de fã, sem ligação com a Rockstar Games. Marcas e jogo pertencem aos seus donos.</p>`;
  $('#mapa-offline').addEventListener('click', () => { const s = navigator.serviceWorker?.controller; if (!s) { avisar('Abra o guia de novo e tente outra vez.'); return; } s.postMessage('mapa'); avisar('Baixando o mapa. Deixe o guia aberto.'); });
  $('#cap').addEventListener('change', e => trocarCap(e.target as HTMLSelectElement));
  const texto = () => exportar(estado), quantosMeus = () => { const n = Object.keys(estado.pinos).length; return n === 1 ? '1 marcador' : `${n} marcadores`; };
  const nenhum = () => { const n = !Object.keys(estado.pinos).length; if (n) avisar('Você ainda não criou marcadores no mapa.'); return n; };
  $('#baixar').addEventListener('click', () => {
    if (nenhum()) return;
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([texto()], { type: 'application/json' }));
    a.href = u; a.download = `guia-marcadores-${new Date().toLocaleDateString('sv-SE')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  });
  $('#copiar').addEventListener('click', async () => {
    if (nenhum()) return;
    try { await navigator.clipboard.writeText(texto()); avisar('Marcadores copiados.'); }
    catch { const c = $<HTMLTextAreaElement>('#colar'); c.value = texto(); c.select(); avisar('Selecione e copie o texto da caixa.'); }
  });
  const receber = (t: string) => {
    try { estado.pinos = { ...importar(t), ...estado.pinos }; if (salvar()) { desenhar(); avisar(`Importado. ${quantosMeus()} no total.`); } }
    catch { avisar('Não achei marcadores do mapa aí. Nada foi alterado.'); }
  };
  $('#importar').addEventListener('click', () => receber($<HTMLTextAreaElement>('#colar').value));
  $('#arq').addEventListener('change', async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) receber(await f.text()); });
}

const TIPOS: [string, string][] = [['', 'Todos'], ['veiculos', 'Carros'], ['moto', 'Motos'], ['aviao', 'Aeronaves'], ['barco', 'Barcos']];
let tipo = '';
function garagem() {
  const todos = visiveis().filter(i => i.categoria === 'veiculos' && i.id !== 'vei-como-guardar'), dica = visiveis().find(i => i.id === 'vei-como-guardar');
  const l = todos.filter(i => !tipo || tipoVeiculo(i) === tipo).sort((a, b) => Number(!foto(a)) - Number(!foto(b)));
  tela.innerHTML = duas(`<div class="topo"><h1>Garagem</h1><span class="guia" id="placar-gar">${l.length === 1 ? '1 veículo' : `${l.length} veículos`}</span></div>
  <div class="chips linha" role="group" aria-label="Tipo">${TIPOS.filter(([k]) => !k || todos.some(i => tipoVeiculo(i) === k)).map(([k, t]) => `<label class="chip"><input type="radio" name="tipo" value="${k}" ${tipo === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  ${dica ? `<ul class="lista">${cartao(dica)}</ul>` : ''}
  <p class="guia">As fotos são dos veículos reais que inspiraram os do jogo.</p>
  <ul class="vitrine">${l.map(i => { const g = foto(i); return `<li><button type="button" data-ficha="${i.id}">${g ? `<img src="${g.src}" alt="${esc(g.alt)}" width="400" height="250" loading="lazy" decoding="async">` : `<span class="sem-foto">${icone(tipoVeiculo(i))}</span>`}<strong>${esc(semSpoiler(i.nome))}</strong><small>${esc(i.local ?? i.regiao)}</small></button></li>`; }).join('')}</ul>`);
  manter(l);
  tela.querySelectorAll<HTMLInputElement>('[name=tipo]').forEach(r => r.addEventListener('change', () => { tipo = r.value; garagem(); }));
}
/* ---------- mapa ---------- */
let mapaVivo: ReturnType<typeof import('./tela-mapa.ts')['criar']> | null = null;
type Ponto = readonly [number, number];
const PREFS = 'guia-gta6:mapa';
const camadas = { perde: false, nomes: true, semCat: [] as string[], semTipo: [] as string[] };
try { const s = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); for (const k of ['perde', 'nomes'] as const) if (typeof s[k] === 'boolean') camadas[k] = s[k]; for (const k of ['semCat', 'semTipo'] as const) if (Array.isArray(s[k])) camadas[k] = s[k]; } catch { /* usa o padrao */ }
const guardarCamadas = () => { try { localStorage.setItem(PREFS, JSON.stringify(camadas)); } catch { /* so preferencia */ } mapaVivo?.redesenhar(); };
const noMapaAgora = () => visiveis().filter(i => ponto(i) && !camadas.semCat.includes(i.categoria) && (!camadas.perde || i.perdivel));
const nTipos = Object.keys(lugares.tipos).length;
// Lugares so aparecem de perto, a nao ser que poucos tipos estejam ligados.
const lugaresAgora = (z: number) => camadas.perde || z < 2.5 && nTipos - camadas.semTipo.length > 4 ? [] : lugares.lugares.filter(l => !camadas.semTipo.includes(l.tipo));
const pontoDe = (i: TItem) => ponto(i)!.p as Ponto;
const dist = (a: Ponto, b: Ponto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const metros = (d: number) => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
// fixa: rota de coleta, que ja comeca na primeira parada.
let rota: { de: Ponto; l: TItem[]; fixa?: boolean } | null = null;
let grupo: TItem[] = [], posicao = 0;

function previa(html: string, p: Ponto | null) {
  const e = document.querySelector<HTMLElement>('#m-previa'); if (!e) return;
  e.innerHTML = html; e.hidden = !html; e.scrollTop = 0; document.body.classList.toggle('com-previa', !!html); mapaVivo?.marcar(html ? p : null);
}
const botao = (acao: string, ic: string, t: string, classe = 'leve', extra = '') => `<button type="button" class="botao ${classe}" data-mapa="${acao}" ${extra}>${icone(ic)}${t}</button>`;
const cabeca = (t: string, sub: string, meio = '') => `<div class="p-topo"><div class="texto"><strong>${t}</strong>${sub ? `<span class="sub">${sub}</span>` : ''}</div>${meio}<button type="button" class="p-fechar" data-mapa="fechar" aria-label="Fechar">${icone('fechar')}</button></div>`;
function mostrarItem(l = grupo, n = 0) {
  grupo = l; posicao = (n + l.length) % l.length; const i = l[posicao], g = ponto(i)!, f = foto(i), k = rota ? rota.l.indexOf(i) : -1;
  const passar = l.length > 1 ? `<div class="p-passar"><button type="button" data-mapa="antes" aria-label="Item anterior">${icone('antes')}</button><span>${posicao + 1} de ${l.length}</span><button type="button" data-mapa="depois" aria-label="Próximo item">${icone('depois')}</button></div>` : '';
  previa(`<div class="p-item">${f ? `<img src="${f.src}" alt="${esc(f.alt)}">` : `<span class="p-icone${i.perdivel ? ' perde' : ''}">${icone(i.categoria)}</span>`}${cabeca(esc(semSpoiler(i.nome)), `${esc(i.local ?? i.regiao)}${g.exato ? '' : ' <b class="tag duvida">Posição aproximada</b>'}`)}</div>
  <p class="sub">${esc(ganho(i))}</p>
  <div class="p-acoes">${larga.matches ? '' : botao('detalhes', 'guia', 'Como pegar', '')}${k >= 0 ? botao('proxima', 'rota', 'Próxima parada') : botao('perto', 'perto', 'Perto daqui')}</div>${passar}${larga.matches ? `<div class="p-detalhes">${detalhes(i, false)}</div>` : ''}`, pontoDe(i));
}
function mostrarLugar(l: typeof lugares.lugares[number]) {
  lugarAtual = l.p; previa(`<div class="p-item"><span class="servico grande">${icone('l-' + l.tipo)}</span>${cabeca(esc(l.nome), `${esc(lugares.tipos[l.tipo])}${l.entra ? '. Dá para entrar' : ''}`)}</div><p class="sub">Local registrado só pela gtadb.org.</p><div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('novo', 'bandeira', 'Marcar aqui')}</div>`, l.p); grupo = [];
}
let lugarAtual: Ponto = [0, 0], meuAtual = '';
function mostrarPonto(p: Ponto) { lugarAtual = p; grupo = []; previa(`${cabeca('Ponto escolhido', 'O que você quer fazer aqui?')}<div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('novo', 'bandeira', 'Criar marcador')}</div>`, p); }
function mostrarMeu(id: string, foco = false) {
  const q = estado.pinos[id]; if (!q) return; meuAtual = id; lugarAtual = q.p; grupo = [];
  previa(`${cabeca('Meu marcador', '')}<input id="m-nota" type="text" maxlength="80" placeholder="Escreva uma anotação" aria-label="Anotação" value="${esc(q.texto)}"><div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('apagar', 'apagar', 'Apagar')}</div>`, null);
  const n = $<HTMLInputElement>('#m-nota'); n.addEventListener('input', () => { const m = estado.pinos[id]; if (m) { m.texto = n.value; salvar(); } }); if (foco) n.focus();
}
// Rota: os 8 itens exatos mais proximos, sempre indo para o vizinho mais perto. Linha reta, sem seguir ruas.
function tracar(de: Ponto) {
  const cand = noMapaAgora().filter(i => ponto(i)!.exato).sort((a, b) => dist(de, pontoDe(a)) - dist(de, pontoDe(b))).slice(0, 8);
  if (!cand.length) { avisar('Nada com local exato para mostrar. Confira as camadas ligadas.'); return; }
  const l: TItem[] = []; let aqui = de;
  while (cand.length) { cand.sort((a, b) => dist(aqui, pontoDe(a)) - dist(aqui, pontoDe(b))); const i = cand.shift()!; l.push(i); aqui = pontoDe(i); }
  rota = { de, l }; mapaVivo?.rota(de, l); mapaVivo?.caixa([de, ...l.map(pontoDe)]); mostrarRota();
}
function mostrarRota() {
  if (!rota) return; let aqui = rota.de; grupo = [];
  const linhas = rota.l.map((i, k) => { const d = dist(aqui, pontoDe(i)); aqui = pontoDe(i); return `<li><button type="button" data-mapa="parada" data-n="${k}"><b>${k + 1}</b><span>${esc(semSpoiler(i.nome))}</span><small>${rota!.fixa && !k ? 'Início' : metros(d)}</small></button></li>`; }).join('');
  previa(`${cabeca(rota.l.length === 1 ? 'Rota com 1 parada' : `Rota com ${rota.l.length} paradas`, 'A linha mostra a ordem, não o caminho pelas ruas. Distâncias em linha reta')}<ol class="p-rota">${linhas}</ol><div class="p-acoes">${botao('limpar', 'fechar', 'Limpar rota')}</div>`, null);
}
function irAoItem(i: TItem) { mapaVivo?.ir(pontoDe(i), ponto(i)!.exato ? 5 : 3); mostrarItem([i]); }
function acaoMapa(b: HTMLElement) {
  const i = grupo[posicao], a = b.dataset.mapa!;
  if (a === 'fechar') previa('', null);
  else if (a === 'antes' || a === 'depois') mostrarItem(grupo, posicao + (a === 'antes' ? -1 : 1));
  else if (a === 'detalhes') ficha([i]);
  else if (a === 'perto') tracar(i ? pontoDe(i) : lugarAtual);
  else if (a === 'aqui') { const c = mapaVivo?.centro(); if (c) tracar(c); }
  else if (a === 'item') { const x = visiveis().find(v => v.id === b.dataset.id); if (x) irAoItem(x); }
  else if (a === 'novo') { const id = 'm' + Date.now().toString(36); estado.pinos[id] = { p: [...lugarAtual] as [number, number], texto: '' }; salvar(); mapaVivo?.pinos(); mostrarMeu(id, true); }
  else if (a === 'apagar') { if (confirm('Apagar este marcador?')) { delete estado.pinos[meuAtual]; salvar(); mapaVivo?.pinos(); previa('', null); } }
  else if (a === 'limpar') { rota = null; mapaVivo?.rota(null, []); previa('', null); }
  else if (a === 'parada') irAoItem(rota!.l[Number(b.dataset.n)]);
  else if (a === 'proxima') { const p = rota!.l[rota!.l.indexOf(i) + 1]; if (p) irAoItem(p); else { mostrarRota(); avisar('Essa era a última parada.'); } }
  else if (a === 'camadas') painelCamadas();
  else if (a === 'mais' || a === 'menos') mapaVivo?.zoom(a === 'mais' ? 1 : -1);
  else if (a === 'tudo') mapaVivo?.tudo();
  else if (a === 'achou') { const r = achados[Number(b.dataset.n)]; $<HTMLInputElement>('#m-q').value = ''; buscarNoMapa(); r.vai(); }
}
// Painel do PC: o que ha na parte visivel do mapa.
function listaDaArea([o, s, l, n]: number[]) {
  const e = document.querySelector<HTMLElement>('#m-lista'); if (!e || !larga.matches) return;
  const v = noMapaAgora().filter(i => { const [x, y] = pontoDe(i); return x >= o && x <= l && y >= s && y <= n; }).sort((a, b) => Number(b.perdivel) - Number(a.perdivel));
  e.innerHTML = `<h2>Nesta parte do mapa</h2><p class="guia">${itensN(v.length)}${v.length > 60 ? '. Aproxime para ver menos; aqui estão os primeiros 60.' : ''}</p>${v.slice(0, 60).map(i => `<button type="button" data-mapa="item" data-id="${i.id}">${icone(i.categoria)}<span>${esc(semSpoiler(i.nome))}<small>${esc(ganho(i))}</small></span></button>`).join('')}`;
}
let achados: { t: string; s: string; ic: string; vai: () => void }[] = [];
function buscarNoMapa() {
  const texto = $<HTMLInputElement>('#m-q').value, q = norm(texto).split(/\s+/).filter(Boolean), e = $('#m-achados'), tem = (s: string) => { const n = norm(s); return q.every(x => n.includes(x)); };
  achados = !q.length ? [] : [
    ...lugares.nomes.filter(n => tem(n.nome)).slice(0, 4).map(n => ({ t: n.nome, s: 'Região', ic: 'mapa', vai: () => { previa('', null); mapaVivo?.ir(n.p, Math.max(3, Math.min(5, n.z + 1))); } })),
    ...achar(texto).filter(i => ponto(i)).slice(0, 12).map(i => ({ t: semSpoiler(i.nome), s: i.local ?? i.regiao, ic: i.categoria, vai: () => irAoItem(i) })),
    ...lugares.lugares.filter(l => tem(`${l.nome} ${lugares.tipos[l.tipo]}`)).slice(0, 12).map(l => ({ t: l.nome, s: lugares.tipos[l.tipo], ic: 'l-' + l.tipo, vai: () => { mapaVivo?.ir(l.p, 5); mostrarLugar(l); } })),
  ];
  e.hidden = !q.length; if (q.length) previa('', null);
  e.innerHTML = achados.map((r, n) => `<button type="button" data-mapa="achou" data-n="${n}">${icone(r.ic)}<span>${esc(r.t)}<small>${esc(r.s)}</small></span></button>`).join('') || '<p class="guia">Nada encontrado no mapa. O item pode não ter posição conhecida ou ser de um capítulo futuro.</p>';
}
function painelCamadas() {
  const com = visiveis().filter(i => ponto(i)), cats = categorias.filter(c => com.some(i => i.categoria === c.id));
  const op = (g: string, k: string, ic: string, t: string, n: number, on: boolean) => `<label class="camada"><input type="checkbox" data-g="${g}" value="${k}" ${on ? 'checked' : ''}><span class="${g === 'semTipo' ? 'servico' : 'pino solto'}">${icone(ic)}</span><span class="texto">${esc(t)}<small>${n}</small></span></label>`;
  folha.innerHTML = `<div class="puxador"><b>O que mostrar no mapa</b><button type="button" class="redondo" data-fechar aria-label="Fechar">${icone('fechar')}</button></div>
  <div class="secao"><h3>Itens do guia</h3><button type="button" class="elo" data-todas="semCat">Ligar ou desligar tudo</button></div><div class="grade">${cats.map(c => op('semCat', c.id, c.id, c.nome, com.filter(i => i.categoria === c.id).length, !camadas.semCat.includes(c.id))).join('')}</div>
  <div class="secao"><h3>Lojas e serviços</h3><button type="button" class="elo" data-todas="semTipo">Ligar ou desligar tudo</button></div><p class="guia">Aparecem quando você aproxima o mapa. Com até 4 tipos ligados, aparecem sempre.</p><div class="grade">${Object.entries(lugares.tipos).map(([k, t]) => op('semTipo', k, 'l-' + k, t, lugares.lugares.filter(l => l.tipo === k).length, !camadas.semTipo.includes(k))).join('')}</div>
  <label class="camada so"><input type="checkbox" data-g="nomes" ${camadas.nomes ? 'checked' : ''}><span class="texto">Nomes de cidades, bairros e águas</span></label>
  <h3>Como ler o mapa</h3><ul class="legendas"><li><span class="pino solto">${icone('colecionaveis')}</span>Local exato</li><li><span class="pino solto aprox">${icone('colecionaveis')}</span>Posição aproximada</li><li><span class="pino solto perde">${icone('colecionaveis')}</span>Dá para perder</li></ul><p class="guia">Segure o dedo em um ponto do mapa para criar um marcador ou traçar uma rota a partir dali.</p>`;
  if (!folha.open) folha.showModal(); folha.scrollTop = 0;
}
async function telaMapa(alvo?: string) {
  if (alvo) alvo = antigos[alvo] ?? alvo;
  const item = visiveis().find(i => i.id === alvo && ponto(i)), regiao = alvo && !item ? visiveis().filter(i => i.regiao === alvo && ponto(i)) : [];
  if (item) { camadas.semCat = camadas.semCat.filter(c => c !== item.categoria); if (!item.perdivel) camadas.perde = false; }
  if (regiao.length) { camadas.semCat = []; camadas.perde = false; }
  tela.innerHTML = `<h1 class="so-leitor">Mapa</h1><div id="mapa"></div>
  <div class="m-painel"><div class="m-topo"><div class="m-busca">${icone('busca')}<input id="m-q" type="search" placeholder="Buscar no mapa" aria-label="Buscar no mapa" autocomplete="off"></div>
  <div class="chips linha"><button type="button" class="chip" data-mapa="aqui"><span>${icone('perto')}O que tem perto daqui</span></button><label class="chip"><input id="m-perde" type="checkbox" ${camadas.perde ? 'checked' : ''}><span>Perdível</span></label><button type="button" class="chip" data-mapa="camadas"><span>${icone('camadas')}Camadas</span></button></div><div id="m-achados" hidden></div></div>
  <section id="m-previa" aria-label="Selecionado no mapa" hidden></section><div id="m-lista"></div></div>
  <div class="m-lado"><button type="button" data-mapa="mais" aria-label="Aproximar">${icone('mais')}</button><button type="button" data-mapa="menos" aria-label="Afastar">${icone('menos')}</button><button type="button" id="m-tudo" data-mapa="tudo" aria-label="Ver o mapa inteiro">${icone('centro')}</button></div>`;
  const { criar } = await import('./tela-mapa.ts');
  const el = document.querySelector<HTMLElement>('#mapa'); if (!el || el.childElementCount) return;
  mapaVivo = criar(el, { itens: noMapaAgora, lugares: lugaresAgora, nomes: () => camadas.nomes ? lugares.nomes : [], meus: () => Object.entries(estado.pinos), abrir: l => mostrarItem(l), moveu: listaDaArea, larga: larga.matches, lugar: mostrarLugar, meu: id => mostrarMeu(id), segurar: mostrarPonto, vazio: () => { (document.activeElement as HTMLElement | null)?.blur(); if (!$('#m-achados').hidden) { $<HTMLInputElement>('#m-q').value = ''; buscarNoMapa(); } else previa('', null); } });
  el.dataset.pronto = '1';
  if (rota) { rota.l = rota.l.filter(visivel); if (!rota.l.length) rota = null; else mapaVivo.rota(rota.de, rota.l); }
  if (item) irAoItem(item); else if (regiao.length) mapaVivo.caixa(regiao.map(pontoDe)); else if (rota) { mapaVivo.caixa(rota.l.map(pontoDe)); mostrarRota(); }
  $('#m-perde').addEventListener('change', e => { camadas.perde = (e.target as HTMLInputElement).checked; guardarCamadas(); });
  $('#m-q').addEventListener('input', buscarNoMapa);
}
/* Ficha: folha que sobe com um ou mais itens, usada no mapa e na garagem. */
const folha = $<HTMLDialogElement>('#ficha');
function ficha(l: TItem[]) {
  if (l.length === 1) abertos.add(l[0].id);
  folha.innerHTML = `<div class="puxador"><b>${l.length > 1 ? `${l.length} itens aqui` : esc(nomeCat(l[0].categoria))}</b><button type="button" class="redondo" data-fechar aria-label="Fechar">${icone('fechar')}</button></div><ul class="lista">${l.map(cartao).join('')}</ul>`;
  if (!folha.open) folha.showModal(); folha.scrollTop = 0;
}
folha.addEventListener('click', e => { const a = e.target as HTMLElement; if (a === folha || a.closest('[data-fechar]') || a.closest('a[href^="#/"]')) folha.close(); });
folha.addEventListener('close', () => { folha.innerHTML = ''; if (mapaVivo && grupo.length && !document.querySelector<HTMLElement>('#m-previa')?.hidden) mostrarItem(grupo, posicao); });
folha.addEventListener('change', e => {
  const c = e.target as HTMLInputElement, g = c.dataset.g; if (!g) return;
  if (g === 'nomes') camadas.nomes = c.checked; else { const k = g as 'semCat' | 'semTipo'; camadas[k] = camadas[k].filter(x => x !== c.value); if (!c.checked) camadas[k].push(c.value); }
  guardarCamadas();
});
folha.addEventListener('click', e => {
  const k = (e.target as HTMLElement).closest<HTMLElement>('[data-todas]')?.dataset.todas as 'semCat' | 'semTipo' | undefined; if (!k) return;
  const cs = [...folha.querySelectorAll<HTMLInputElement>(`[data-g=${k}]`)], ligar = !cs.some(c => c.checked);
  cs.forEach(c => { c.checked = ligar; }); camadas[k] = ligar ? [] : cs.map(c => c.value); guardarCamadas();
});

/* ---------- eventos ---------- */
let t = 0;
// O recado abre espaco junto do menu, em vez de cobrir o conteudo.
function avisar(m: string) { const a = $('#aviso'); a.textContent = m; document.body.classList.add('com-recado'); clearTimeout(t); t = window.setTimeout(() => { document.body.classList.remove('com-recado'); a.textContent = ''; }, 5000); }
// Outra aba pode ter mudado o capitulo ou os marcadores: usa o que ela salvou.
window.addEventListener('storage', e => { if (e.key === CHAVE && e.newValue) { try { estado = ler(e.newValue); document.body.dataset.tela === 'mapa' ? mapaVivo?.redesenhar() : desenhar(); } catch { /* mantem o atual */ } } });
document.addEventListener('click', e => {
  const v = (e.target as HTMLElement).closest<HTMLElement>('[data-ficha]');
  if (v) { const i = visiveis().find(i => i.id === v.dataset.ficha); if (i) larga.matches && document.querySelector('#detalhe') ? detalhar(i) : ficha([i]); return; }
  const lk = (e.target as HTMLElement).closest<HTMLElement>('[data-link]'); if (lk) { void copiarLink(lk); return; }
  if (larga.matches && !(e.target as HTMLElement).closest('.segredo')) {
    // No PC, tocar num cartao ou num item perto mostra os detalhes na coluna ao lado.
    const s = (e.target as HTMLElement).closest('.col-lista .cartao summary'), ab = (e.target as HTMLElement).closest<HTMLElement>('[data-abrir]'), id = s ? s.closest<HTMLElement>('.cartao')!.dataset.id : ab?.dataset.abrir;
    const i = id && visiveis().find(x => x.id === id);
    if (i && (s || document.querySelector('#detalhe') || mapaVivo && ponto(i))) { e.preventDefault(); mapaVivo ? irAoItem(i) : detalhar(i); return; }
  }
  const mp = (e.target as HTMLElement).closest<HTMLElement>('[data-mapa]');
  if (mp) { acaoMapa(mp); return; }
  const b = (e.target as HTMLElement).closest<HTMLElement>('.segredo');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const s = document.createElement('span'); s.className = 'revelado'; s.textContent = b.dataset.real!; b.replaceWith(s);
});
document.addEventListener('change', e => { const c = e.target as HTMLInputElement; if (c.matches('[data-semcap]')) { estado.semCapitulo = c.checked; salvar(); desenhar(); } });
document.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement;
  if (!(d instanceof HTMLDetailsElement)) return;
  if (d.matches('.grupo')) { const c = d.dataset.cat!, ul = d.querySelector('ul')!; if (d.open && !ul.children.length) ul.innerHTML = grupos.get(c)!.map(cartao).join(''); d.open ? gruposAbertos.add(c) : gruposAbertos.delete(c); return; }
  const id = d.closest<HTMLElement>('.cartao')?.dataset.id; if (!id) return;
  const corpo = d.querySelector<HTMLElement>('[data-corpo]');
  if (d.open) { abertos.add(id); if (corpo && !corpo.childElementCount) corpo.innerHTML = detalhes(itens.find(i => i.id === id)!); } else abertos.delete(id); }, true);
const telas: Record<string, (alvo?: string) => unknown> = { inicio, avancar, item: telaItem, rotas, dinheiro: telaDinheiro, cheats: telaCheats, guia, mapa: telaMapa, garagem, cobertura, ajustes };
let atual = '';
function desenhar() {
  const [r, bruto] = location.hash.slice(2).split('/'), alvo = bruto && decodeURIComponent(bruto), nome = telas[r] ? r : 'inicio';
  if (folha.open) folha.close();
  mapaVivo?.fim(); mapaVivo = null; document.body.classList.remove('com-previa');
  document.body.dataset.tela = nome;
  if (nome !== 'guia') alvoGuia = '';
  telas[nome](alvo);
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === `#/${{ cobertura: 'ajustes', avancar: 'inicio', rotas: 'inicio', dinheiro: 'inicio', cheats: 'inicio', item: 'guia' }[nome] ?? nome}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (nome !== atual || nome === 'item') { scrollTo(0, 0); atual = nome; }
}
window.addEventListener('hashchange', desenhar);
larga.addEventListener('change', desenhar);
desenhar();
// Primeira abertura: pergunta o capitulo. Pular, ou fechar de qualquer jeito, fica no 1.
if (estado.capitulo === null) {
  const d = $<HTMLDialogElement>('#pergunta');
  d.addEventListener('close', () => { estado.capitulo = d.returnValue === 'ok' ? Number(d.querySelector<HTMLInputElement>('input:checked')!.value) : 1; salvar(); desenhar(); });
  d.showModal();
}
navigator.storage?.persist?.().catch(() => {});
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) avisar('Guia atualizado. Feche e abra para ver as novidades.'); });
  navigator.serviceWorker.addEventListener('message', e => { if (typeof e.data === 'string') avisar(e.data); });
  // As imagens para uso offline so baixam depois que a tela ja abriu.
  navigator.serviceWorker.ready.then(s => setTimeout(() => s.active?.postMessage('midia'), 6000));
  navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
}
