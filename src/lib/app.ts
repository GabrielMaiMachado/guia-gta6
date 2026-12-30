import { imagens, lugares, itens, fontes, categorias, marcos, capitulos, novidades, meta, antigos } from './dados.ts';
import type { TItem, TNota } from './esquema.ts';
import { BASE, CC, foto, icone, miniMapa, noMapa, pino, ponto, recorte, tipoVeiculo } from './visual.ts';
import { CHAVE, vazio, ler, migrar, juntar, type Estado } from './progresso.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const tela = $('#tela');
const TERMINOU = 6;

/* ---------- estado ---------- */
let estado: Estado = vazio();
let leituraFalhou = false;
function carregar() {
  const bruto = localStorage.getItem(CHAVE);
  if (!bruto) return;
  try { estado = migrar(ler(bruto), antigos); }
  catch { leituraFalhou = true; localStorage.setItem(CHAVE + ':copia-' + Date.now(), bruto); }
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); return true; }
  catch { avisar('O navegador não deixou salvar. Exporte seu progresso em Ajustes.'); return false; }
}
try { carregar(); } catch { leituraFalhou = true; }
const cap = () => estado.capitulo ?? 1;

/* ---------- filtro anti-spoiler: tudo passa por aqui ---------- */
const liberado = (c: number | null) => c === null || c <= cap();
const visiveis = () => itens.filter(i => liberado(i.capitulo));

/* ---------- texto ---------- */
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const MARCA = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;
const semSpoiler = (s: string) => s.replace(MARCA, '$1');
const rico = (s: string) => esc(s).replace(MARCA, (_, neutro, real) =>
  `<button type="button" class="segredo" data-real="${real}"><span>${neutro}</span> <i aria-hidden="true"></i><small>toque para revelar</small></button>`);
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dataBr = (d: string) => d.split('-').reverse().join('/');
const num = (n: number) => n.toLocaleString('pt-BR');
const nomeCat = (id: string) => categorias.find(c => c.id === id)?.nome ?? id;

/* ---------- cartao ---------- */
const CONF = { 'confirmado': '', 'nao-confirmado': 'Não confirmado', 'divergente': 'Fontes divergem' } as const;
const feito = (i: TItem) => !!estado.marcados[i.id];
const abertos = new Set<string>();

function links(l: { fonte: string; url: string }[]) {
  return l.map(c => `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(fontes.get(c.fonte)!.nome)}</a>`).join(', ');
}
function cartao(i: TItem) {
  const p = i.progresso, dolar = p?.unidade === 'US$';
  const alvo = p ? `${dolar ? 'US$ ' : ''}${num(p.meta)}${p.total && p.total !== p.meta ? ` de ${num(p.total)}` : ''}` : '';
  const tags = [
    i.perdivel ? '<b class="tag perde">Perdível</b>' : '',
    p ? `<b class="tag">${alvo}</b>${p.peso ? `<b class="tag">vale ${num(p.peso)}%</b>` : ''}` : '',
    i.trofeu === 'sim' && i.categoria !== 'trofeus' ? '<b class="tag">Troféu</b>' : '',
    i.trofeu === 'divergente' ? '<b class="tag alerta">Pode afetar troféu</b>' : '',
    i.soUltimate ? '<b class="tag">Só Ultimate Edition</b>' : '',
    CONF[i.confianca] ? `<b class="tag duvida">${CONF[i.confianca]}</b>` : '',
  ].join('');
  const linha = (t: string, v: string | null) => v ? `<dt>${t}</dt><dd>${v}</dd>` : '';
  const conta = i.contaPara100 === 'sim' ? 'Sim' : i.contaPara100 === 'nao' ? 'Não é necessário' : 'Fontes divergem';
  const f = foto(i);
  const onde = i.local ?? (i.regiao === 'Não informada' ? '' : i.regiao), ganha = p ? '' : semSpoiler(i.recompensa ?? '');
  return `<li class="cartao${feito(i) ? ' feito' : ''}${f ? ' com-foto' : ''}" data-id="${i.id}">
  <label class="marca"><input type="checkbox" ${feito(i) ? 'checked' : ''} aria-label="${esc(semSpoiler(i.nome))}"><span aria-hidden="true"></span></label>
  <details ${abertos.has(i.id) ? 'open' : ''}><summary><span class="texto"><strong>${rico(i.nome)}</strong>${onde ? `<span class="sub onde">${icone('pino')}${esc(onde)}</span>` : ''}${ganha ? `<span class="sub">${esc(ganha)}</span>` : ''}<span class="tags">${tags}</span></span>${f ? `<img class="thumb" src="${f.src}" alt="" width="84" height="62" loading="lazy" decoding="async">` : ''}</summary>
  <div class="corpo" data-corpo="${i.id}">${abertos.has(i.id) ? visuais(i) : ''}</div>
  ${i.alerta ? `<p class="aviso">${rico(i.alerta)}</p>` : ''}
  <ul class="passos">${i.comoChegar.map(t => `<li>${rico(t)}</li>`).join('')}</ul>
  ${p && p.meta > 1 && !dolar ? `<p class="conta"><label>Já fiz <input type="number" inputmode="numeric" min="0" max="${p.total ?? 9999}" value="${estado.contagens[i.id] ?? 0}"></label> de ${num(p.meta)}</p>` : ''}
  <dl>${linha('Onde', esc(i.local ? i.regiao === 'Não informada' ? i.local : `${i.local} (${i.regiao})` : i.regiao))}${linha('Desde', i.desde && rico(i.desde))}${linha('Até', i.prazo && rico(i.prazo.texto))}${linha('Se passar', i.depois && rico(i.depois))}${linha('Recompensa', i.recompensa && rico(i.recompensa))}${linha('Para os 100%', conta)}${linha('No jogo', i.nomeNoJogo ? esc(i.nomeNoJogo) : null)}${linha('Capítulo', i.capitulo ? String(i.capitulo) : 'Início não confirmado')}</dl>
  ${i.divergencias.length ? `<div class="diverge"><h4>Onde as fontes discordam</h4><ul>${i.divergencias.map(t => `<li>${rico(t)}</li>`).join('')}</ul></div>` : ''}
  <p class="fontes">Fontes: ${links(i.fontes)}. Verificado em ${dataBr(i.verificadoEm)}.</p></details></li>`;
}
// Foto e mapa so entram quando o cartao abre: a lista longa continua leve.
function visuais(i: TItem) {
  const f = foto(i);
  return `${f ? `<figure><img src="${f.src}" alt="${esc(f.alt)}" width="640" height="400" loading="lazy"><figcaption>${f.credito}</figcaption></figure>` : ''}${miniMapa(i)}`;
}
const barra = (f: number, t: number, rotulo: string) => `<div class="medidor"><p><span>${rotulo}</span><b>${f} de ${t}</b></p><div class="barra"><i style="width:${t ? f / t * 100 : 0}%"></i></div></div>`;
const contar = (l: TItem[]) => [l.filter(feito).length, l.length] as const;

/* ---------- telas ---------- */
const opcoesCap = () => [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${cap() === n ? 'selected' : ''}>Capítulo ${n}</option>`).join('') + `<option value="6" ${cap() === TERMINOU ? 'selected' : ''}>Terminei a história</option>`;
const idade = () => { const [a, m, d] = meta.ultimaChecagem.split('-').map(Number); const h = new Date(); return Math.round((Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) - Date.UTC(a, m - 1, d)) / 864e5); };
const notas = (l: TNota[]) => `<ul class="notas">${l.map(n => `<li>${rico(n.texto)}${CONF[n.confianca] ? ` <b class="tag duvida">${CONF[n.confianca]}</b>` : ''}<small>${links(n.fontes)}</small></li>`).join('')}</ul>`;

// Mapa da abertura: o que falta neste capitulo, centrado onde ha mais coisa.
function vista(l: TItem[]) {
  const tem = l.filter(i => ponto(i)), falta = tem.filter(i => !feito(i)), us = falta.length ? falta : tem, z = 2;
  const med = (k: 0 | 1) => us.map(i => ponto(i)!.p[k]).sort((a, b) => a - b)[us.length >> 1];
  const c = us.length ? [med(0), med(1)] : [-1100, 600], vistos = new Set<string>();
  const pinos = us.map(i => { const [x, y] = noMapa(ponto(i)!.p, z), k = `${Math.round(x / 26)},${Math.round(y / 26)}`; if (vistos.has(k)) return ''; vistos.add(k); return pino(ponto(i)!.p, c, z, i.categoria, i.perdivel && !feito(i) ? 'perde' : ''); }).join('');
  return `<a class="vista" href="#/mapa" aria-label="Abrir o mapa">${recorte(c, z, 430, 190, pinos)}</a>`;
}
// Placa de distancias, com o que falta em cada regiao no lugar dos quilometros.
function placaRegioes() {
  const l = visiveis().filter(i => ponto(i) && !['Leonida inteira', 'Não informada'].includes(i.regiao)), regs = [...new Set(l.map(i => i.regiao))].map(r => [r, l.filter(i => i.regiao === r && !feito(i)).length] as const).sort((a, b) => b[1] - a[1]);
  return `<h2>Quanto falta em cada região</h2><p class="guia">Toque em uma para abrir no mapa.</p><ul class="distancias">${regs.map(([r, n]) => `<li><a href="#/mapa/${encodeURIComponent(r)}"><span>${esc(r)}</span><b>${n || 'Pronto'}</b></a></li>`).join('')}</ul>`;
}
function inicio() {
  const c = capitulos.find(x => x.numero === cap());
  const doCap = visiveis().filter(i => i.prazo && i.capitulo === cap());
  const reqs = visiveis().filter(i => i.categoria === 'requisitos-100');
  const nov = novidades.filter(n => liberado(n.capitulo)).slice(0, 5);
  let corpo: string;
  if (c?.disponivel && c.pontoSemVolta) {
    const trilha = marcos.filter(m => m.capitulo === cap()).sort((a, b) => a.ordem - b.ordem).map(m => {
      const l = doCap.filter(i => i.prazo!.marco === m.id);
      const [f, t] = contar(l);
      if (!t) return '';
      return `<section class="marco${m.semVolta ? ' corte' : ''}${f === t ? ' completo' : ''}" data-marco="${m.id}"><h3>${rico(m.titulo)} <span class="placar">${f}/${t}</span></h3>${f === t ? '<details class="passou"><summary>Ver o que já foi feito</summary>' : ''}${m.semVolta ? `<p class="semvolta"><b>Ponto sem volta.</b> ${rico(c.pontoSemVolta!.texto)} ${rico(c.pontoSemVolta!.dica)}</p>` : ''}<ul class="lista">${l.map(cartao).join('')}</ul>${f === t ? '</details>' : ''}</section>`;
    }).join('');
    corpo = `<h2>Antes de avançar</h2><p class="guia">Em ordem de jogo: cada parada fecha os itens dela. Faça de cima para baixo.</p><div class="trilha">${trilha}</div>
    <details class="bloco"><summary>O que se perde para sempre</summary>${notas(c.perde)}</details><details class="bloco"><summary>O que dá para pegar depois</summary>${notas(c.depois)}</details>`;
  } else if (cap() === TERMINOU) corpo = `<h2>História concluída</h2><p class="guia">Agora é só completar o que falta. Use o filtro “Falta pegar” no Guia.</p>`;
  else corpo = `<h2>Antes de avançar</h2><p class="aviso">Este capítulo ainda não foi preenchido. Crie um save manual separado antes de cada missão principal.</p>`;
  const d = idade();
  const [fc, tc] = contar(doCap.length ? doCap : visiveis());
  tela.innerHTML = `<header class="abertura">${vista(doCap)}<div class="placa"><span class="escudo" aria-hidden="true"><svg viewBox="0 0 48 50"><path d="M24 2c5 4 12 5 17 2l5 8c-3 5-3 9-1 14 2 11-8 18-21 22C11 44 1 37 3 26c2-5 2-9-1-14l5-8c5 3 12 2 17-2Z"/></svg><b>${cap() === TERMINOU ? '★' : cap()}</b></span><h1>Guia 100%</h1><label class="cap"><select id="cap" aria-label="Capítulo em que estou">${opcoesCap()}</select></label><p id="placar-cap"><b>${fc}</b> de ${tc} prontos</p></div></header>
  ${leituraFalhou ? '<p class="aviso">Não consegui ler o progresso salvo. Guardei uma cópia dele no navegador; você pode importar um backup em Ajustes.</p>' : ''}
  ${d > 9 ? `<p class="aviso" id="velho">Última atualização há ${d} dias. Pode haver mudanças no jogo que não estão aqui.</p>` : ''}
  <div class="medidores">${barra(...contar(reqs), 'Requisitos dos 100% já liberados')}</div>
  ${corpo}
  ${placaRegioes()}
  <h2>Novidades</h2><ul class="notas">${nov.map(n => `<li>${rico(n.texto)}<small>${dataBr(n.data)}</small></li>`).join('')}</ul>
  <p class="fontes">Atualizado em ${dataBr(meta.ultimaChecagem)}. Versão do jogo: ${esc(meta.versaoJogo)}.</p>`;
  $('#cap').addEventListener('change', e => trocarCap(e.target as HTMLSelectElement));
}
function trocarCap(s: HTMLSelectElement) {
  const n = Number(s.value);
  if (n > cap() && !confirm(`Mostrar o conteúdo ${n === TERMINOU ? 'do jogo inteiro' : `até o capítulo ${n}`}? Só avance se você já chegou lá.`)) { s.value = String(cap()); return; }
  estado.capitulo = n; salvar(); desenhar();
}

const filtro = { q: '', cat: '', reg: '', cap: '', perde: false, rec: false, cem: false, falta: false };
function resultado() {
  const termos = norm(filtro.q).split(/\s+/).filter(Boolean);
  return visiveis().filter(i => {
    if (filtro.cat && i.categoria !== filtro.cat || filtro.reg && i.regiao !== filtro.reg || filtro.cap && String(i.capitulo) !== filtro.cap) return false;
    if (filtro.perde && !i.perdivel || filtro.rec && !i.recompensa || filtro.cem && i.contaPara100 !== 'sim' || filtro.falta && feito(i)) return false;
    // A busca so olha o texto neutro: um nome borrado nunca aparece como resultado.
    const t = norm(semSpoiler([i.nome, i.nomeNoJogo ?? '', i.regiao, i.local ?? '', nomeCat(i.categoria), i.recompensa ?? '', ...i.comoChegar].join(' ')));
    return termos.every(x => t.includes(x));
  });
}
let grupos = new Map<string, TItem[]>();
const gruposAbertos = new Set<string>();
// Grupos fechados nao criam cartoes: a lista completa abre rapido no celular.
function lista() {
  const r = resultado(); grupos = new Map();
  const tudo = r.length <= 60 || filtro.cat !== '';
  for (const i of r) grupos.set(i.categoria, [...grupos.get(i.categoria) ?? [], i]);
  $('#total').textContent = r.length === 1 ? '1 item' : `${r.length} itens`;
  $('#resultado').innerHTML = [...grupos].map(([c, l]) => { const [f, t] = contar(l); const ab = tudo || gruposAbertos.has(c); return `<details class="grupo" data-cat="${c}" ${ab ? 'open' : ''}><summary>${icone(c)}<h3>${esc(nomeCat(c))} <span class="placar">${f}/${t}</span></h3><i class="avanco" style="--f:${f / t}"></i></summary><ul class="lista">${ab ? l.map(cartao).join('') : ''}</ul></details>`; }).join('')
    || '<p class="guia">Nada encontrado. Tire algum filtro, ou o item pode ser de um capítulo que você ainda não alcançou.</p>';
}
function guia() {
  const v = visiveis(), op = (l: [string, string][], a: string) => l.map(([x, t]) => `<option value="${esc(x)}" ${x === a ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const cats = categorias.filter(c => v.some(i => i.categoria === c.id)), regs = [...new Set(v.map(i => i.regiao))].sort((a, b) => a.localeCompare(b, 'pt'));
  const caps = [...new Set(v.map(i => i.capitulo).filter(x => x !== null))].sort();
  if (!caps.map(String).includes(filtro.cap)) filtro.cap = '';
  if (!regs.some(r => r === filtro.reg)) filtro.reg = '';
  if (!cats.some(c => c.id === filtro.cat)) filtro.cat = '';
  const chip = (k: 'perde' | 'rec' | 'cem' | 'falta', t: string) => `<label class="chip"><input type="checkbox" data-f="${k}" ${filtro[k] ? 'checked' : ''}><span>${t}</span></label>`;
  tela.innerHTML = `<div class="topo"><h1>Guia</h1><span id="total" role="status"></span></div>
  <input id="q" type="search" placeholder="Buscar item, lugar ou recompensa" aria-label="Buscar" value="${esc(filtro.q)}" autocomplete="off">
  <div class="chips linha">${chip('falta', 'Falta pegar')}${chip('perde', 'Perdível')}${chip('cem', 'Conta para 100%')}${chip('rec', 'Dá recompensa')}</div>
  <div class="selects"><select data-f="cat" aria-label="Categoria"><option value="">Categoria</option>${op(cats.map(c => [c.id, c.nome]), filtro.cat)}</select>
  <select data-f="reg" aria-label="Região"><option value="">Região</option>${op(regs.map(r => [r, r]), filtro.reg)}</select>
  <select data-f="cap" aria-label="Capítulo"><option value="">Capítulo</option>${op(caps.map(c => [String(c), `Capítulo ${c}`]), filtro.cap)}</select></div>
  <div id="resultado"></div>`;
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
  <h2>Backup do progresso</h2><p class="guia">Suas marcações e seus marcadores no mapa ficam só neste navegador. Exporte de vez em quando e guarde o arquivo.</p>
  <div class="botoes"><button id="baixar" class="botao">Exportar arquivo</button><button id="copiar" class="botao leve">Copiar texto</button></div>
  <h2>Importar</h2><p class="guia">Importar soma ao que já está marcado. Nada é apagado.</p>
  <label class="botao leve arquivo">Escolher arquivo<input id="arq" type="file" accept=".json,application/json,text/plain"></label>
  <textarea id="colar" rows="3" placeholder="Ou cole aqui o texto copiado" aria-label="Texto do backup"></textarea>
  <button id="importar" class="botao">Importar texto</button>
  <h2>Usar sem internet</h2><p class="guia">Abra o menu do navegador e escolha “Adicionar à tela inicial”. Instale antes de começar a marcar: no iPhone, o ícone guarda um progresso separado do Safari.</p>
  <button id="mapa-offline" class="botao leve">Baixar o mapa detalhado (40 MB)</button>
  <h2>Sobre o guia</h2><p><a href="#/cobertura">Ver o que está completo e o que falta</a></p>
  <p class="fontes">Mapa, posições e fotos dos lugares: <a href="https://map.gtadb.org" target="_blank" rel="noopener noreferrer">gtadb.org e colaboradores</a>, <a href="${CC}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, com recortes e cores ajustadas.</p>
  <details class="bloco"><summary>Créditos das fotos de veículos</summary><p class="fontes">São fotos dos veículos reais que inspiraram os do jogo, segundo o <a href="${imagens.fonteModelos}" target="_blank" rel="noopener noreferrer">GTA Point</a>. Todas foram recortadas; as CC BY-SA continuam sob a mesma licença.</p><ul class="notas">${Object.values(imagens.carros).map(c => `<li>${esc(c.real)}<small><a href="${esc(c.pagina)}" target="_blank" rel="noopener noreferrer">${esc(c.autor)}</a>, <a href="${esc(c.licencaUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.licenca)}</a></small></li>`).join('')}</ul></details>
  <p class="fontes">Projeto de fã, sem ligação com a Rockstar Games. Marcas e jogo pertencem aos seus donos.</p>`;
  $('#mapa-offline').addEventListener('click', () => { const s = navigator.serviceWorker?.controller; if (!s) { avisar('Abra o guia de novo e tente outra vez.'); return; } s.postMessage('mapa'); avisar('Baixando o mapa. Deixe o guia aberto.'); });
  $('#cap').addEventListener('change', e => trocarCap(e.target as HTMLSelectElement));
  const texto = () => JSON.stringify(estado);
  $('#baixar').addEventListener('click', () => {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([texto()], { type: 'application/json' }));
    a.href = u; a.download = `guia-progresso-${new Date().toLocaleDateString('sv-SE')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  });
  $('#copiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(texto()); avisar('Progresso copiado.'); }
    catch { const c = $<HTMLTextAreaElement>('#colar'); c.value = texto(); c.select(); avisar('Selecione e copie o texto da caixa.'); }
  });
  const importar = (t: string) => {
    try { estado = juntar(estado, migrar(ler(t), antigos)); if (salvar()) { desenhar(); const n = Object.keys(estado.marcados).length; avisar(`Importado. ${n === 1 ? '1 item marcado' : `${n} itens marcados`} no total.`); } }
    catch { avisar('Este backup não pôde ser lido. Nada foi alterado.'); }
  };
  $('#importar').addEventListener('click', () => importar($<HTMLTextAreaElement>('#colar').value));
  $('#arq').addEventListener('change', async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) importar(await f.text()); });
}

const TIPOS: [string, string][] = [['', 'Todos'], ['veiculos', 'Carros'], ['moto', 'Motos'], ['aviao', 'Aeronaves'], ['barco', 'Barcos']];
let tipo = '';
function garagem() {
  const todos = visiveis().filter(i => i.categoria === 'veiculos' && i.id !== 'vei-como-guardar'), dica = itens.find(i => i.id === 'vei-como-guardar');
  const l = todos.filter(i => !tipo || tipoVeiculo(i) === tipo).sort((a, b) => Number(!foto(a)) - Number(!foto(b))), [f, n] = contar(l);
  tela.innerHTML = `<div class="topo"><h1>Garagem</h1><span class="guia" id="placar-gar">${f} de ${n}</span></div>
  <div class="chips linha" role="group" aria-label="Tipo">${TIPOS.filter(([k]) => !k || todos.some(i => tipoVeiculo(i) === k)).map(([k, t]) => `<label class="chip"><input type="radio" name="tipo" value="${k}" ${tipo === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
  ${dica ? `<ul class="lista">${cartao(dica)}</ul>` : ''}
  <p class="guia">As fotos são dos veículos reais que inspiraram os do jogo.</p>
  <ul class="vitrine">${l.map(i => { const g = foto(i); return `<li><button type="button" data-ficha="${i.id}" class="${feito(i) ? 'feito' : ''}">${g ? `<img src="${g.src}" alt="${esc(g.alt)}" width="400" height="250" loading="lazy" decoding="async">` : `<span class="sem-foto">${icone(tipoVeiculo(i))}</span>`}<strong>${esc(semSpoiler(i.nome))}</strong><small>${esc(i.local ?? i.regiao)}</small></button></li>`; }).join('')}</ul>`;
  tela.querySelectorAll<HTMLInputElement>('[name=tipo]').forEach(r => r.addEventListener('change', () => { tipo = r.value; garagem(); }));
}
/* ---------- mapa ---------- */
let mapaVivo: ReturnType<typeof import('./tela-mapa.ts')['criar']> | null = null;
type Ponto = readonly [number, number];
const PREFS = 'guia-gta6:mapa';
const camadas = { falta: true, perde: false, nomes: true, semCat: [] as string[], semTipo: [] as string[] };
try { const s = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); for (const k of ['falta', 'perde', 'nomes'] as const) if (typeof s[k] === 'boolean') camadas[k] = s[k]; for (const k of ['semCat', 'semTipo'] as const) if (Array.isArray(s[k])) camadas[k] = s[k]; } catch { /* usa o padrao */ }
const guardarCamadas = () => { try { localStorage.setItem(PREFS, JSON.stringify(camadas)); } catch { /* so preferencia */ } mapaVivo?.redesenhar(); };
const noMapaAgora = () => visiveis().filter(i => ponto(i) && !camadas.semCat.includes(i.categoria) && (!camadas.falta || !feito(i)) && (!camadas.perde || i.perdivel));
const nTipos = Object.keys(lugares.tipos).length;
// Lugares so aparecem de perto, a nao ser que poucos tipos estejam ligados.
const lugaresAgora = (z: number) => camadas.perde || z < 2.5 && nTipos - camadas.semTipo.length > 4 ? [] : lugares.lugares.filter(l => !camadas.semTipo.includes(l.tipo));
const pontoDe = (i: TItem) => ponto(i)!.p as Ponto;
const dist = (a: Ponto, b: Ponto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const metros = (d: number) => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
let rota: { de: Ponto; l: TItem[] } | null = null;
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
  previa(`<div class="p-item">${f ? `<img src="${f.src}" alt="${esc(f.alt)}">` : `<span class="p-icone${i.perdivel && !feito(i) ? ' perde' : ''}">${icone(i.categoria)}</span>`}${cabeca(esc(semSpoiler(i.nome)), `${esc(i.local ?? i.regiao)}${g.exato ? '' : ' <b class="tag duvida">Posição aproximada</b>'}`)}</div>
  ${i.recompensa ? `<p class="sub">${esc(semSpoiler(i.recompensa))}</p>` : ''}
  <div class="p-acoes">${botao('feito', 'certo', feito(i) ? 'Pronto' : 'Marcar', feito(i) ? 'pronto' : '', `aria-pressed="${feito(i)}"`)}${botao('detalhes', 'guia', 'Como pegar')}${k >= 0 ? botao('proxima', 'rota', 'Próxima parada') : botao('perto', 'perto', 'Perto daqui')}</div>${passar}`, pontoDe(i));
}
function mostrarLugar(l: typeof lugares.lugares[number]) {
  lugarAtual = l.p; previa(`<div class="p-item"><span class="servico grande">${icone('l-' + l.tipo)}</span>${cabeca(esc(l.nome), `${esc(lugares.tipos[l.tipo])}${l.entra ? '. Dá para entrar' : ''}`)}</div><p class="sub">Local registrado só pela gtadb.org.</p><div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('novo', 'bandeira', 'Marcar aqui')}</div>`, l.p); grupo = [];
}
let lugarAtual: Ponto = [0, 0], meuAtual = '';
function mostrarPonto(p: Ponto) { lugarAtual = p; grupo = []; previa(`${cabeca('Ponto escolhido', 'O que você quer fazer aqui?')}<div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('novo', 'bandeira', 'Criar marcador')}</div>`, p); }
function mostrarMeu(id: string, foco = false) {
  const q = estado.pinos[id]; if (!q) return; meuAtual = id; lugarAtual = q.p; grupo = [];
  previa(`${cabeca('Meu marcador', '')}<input id="m-nota" type="text" maxlength="80" placeholder="Escreva uma anotação" aria-label="Anotação" value="${esc(q.texto)}"><div class="p-acoes">${botao('perto', 'perto', 'Itens perto daqui', '')}${botao('apagar', 'apagar', 'Apagar')}</div>`, null);
  const n = $<HTMLInputElement>('#m-nota'); n.addEventListener('input', () => { q.texto = n.value; salvar(); }); if (foco) n.focus();
}
// Rota: os 8 itens exatos mais proximos, sempre indo para o vizinho mais perto. Linha reta, sem seguir ruas.
function tracar(de: Ponto) {
  const cand = noMapaAgora().filter(i => !feito(i) && ponto(i)!.exato).sort((a, b) => dist(de, pontoDe(a)) - dist(de, pontoDe(b))).slice(0, 8);
  if (!cand.length) { avisar('Nada com local exato para pegar. Confira as camadas ligadas.'); return; }
  const l: TItem[] = []; let aqui = de;
  while (cand.length) { cand.sort((a, b) => dist(aqui, pontoDe(a)) - dist(aqui, pontoDe(b))); const i = cand.shift()!; l.push(i); aqui = pontoDe(i); }
  rota = { de, l }; mapaVivo?.rota(de, l); mapaVivo?.caixa([de, ...l.map(pontoDe)]); mostrarRota();
}
function mostrarRota() {
  if (!rota) return; let aqui = rota.de; grupo = [];
  const linhas = rota.l.map((i, k) => { const d = dist(aqui, pontoDe(i)); aqui = pontoDe(i); return `<li><button type="button" data-mapa="parada" data-n="${k}" class="${feito(i) ? 'feito' : ''}"><b>${k + 1}</b><span>${esc(semSpoiler(i.nome))}</span><small>${metros(d)}</small></button></li>`; }).join('');
  previa(`${cabeca(rota.l.length === 1 ? 'Rota com 1 parada' : `Rota com ${rota.l.length} paradas`, 'Distância em linha reta entre uma e outra')}<ol class="p-rota">${linhas}</ol><div class="p-acoes">${botao('limpar', 'fechar', 'Limpar rota')}</div>`, null);
}
function irAoItem(i: TItem) { mapaVivo?.ir(pontoDe(i), ponto(i)!.exato ? 5 : 3); mostrarItem([i]); }
function acaoMapa(b: HTMLElement) {
  const i = grupo[posicao], a = b.dataset.mapa!;
  if (a === 'fechar') previa('', null);
  else if (a === 'antes' || a === 'depois') mostrarItem(grupo, posicao + (a === 'antes' ? -1 : 1));
  else if (a === 'feito') { marcarItem(i, !feito(i)); mostrarItem(grupo, posicao); $('#m-previa [data-mapa=feito]').focus(); }
  else if (a === 'detalhes') ficha([i]);
  else if (a === 'perto') tracar(i ? pontoDe(i) : lugarAtual);
  else if (a === 'novo') { const id = 'm' + Date.now().toString(36); estado.pinos[id] = { p: [...lugarAtual] as [number, number], texto: '' }; salvar(); mapaVivo?.pinos(); mostrarMeu(id, true); }
  else if (a === 'apagar') { if (confirm('Apagar este marcador?')) { delete estado.pinos[meuAtual]; salvar(); mapaVivo?.pinos(); previa('', null); } }
  else if (a === 'limpar') { rota = null; mapaVivo?.rota(null, []); previa('', null); }
  else if (a === 'parada') irAoItem(rota!.l[Number(b.dataset.n)]);
  else if (a === 'proxima') { const l = rota!.l, k = l.indexOf(i), p = [...l.slice(k + 1), ...l.slice(0, k)].find(x => !feito(x)); if (p) irAoItem(p); else { mostrarRota(); avisar('Rota concluída.'); } }
  else if (a === 'camadas') painelCamadas();
  else if (a === 'mais' || a === 'menos') mapaVivo?.zoom(a === 'mais' ? 1 : -1);
  else if (a === 'tudo') mapaVivo?.tudo();
  else if (a === 'achou') { const r = achados[Number(b.dataset.n)]; $<HTMLInputElement>('#m-q').value = ''; buscarNoMapa(); r.vai(); }
}
let achados: { t: string; s: string; ic: string; vai: () => void }[] = [];
function buscarNoMapa() {
  const q = norm($<HTMLInputElement>('#m-q').value).split(/\s+/).filter(Boolean), e = $('#m-achados'), tem = (s: string) => { const n = norm(s); return q.every(x => n.includes(x)); };
  achados = !q.length ? [] : [
    ...lugares.nomes.filter(n => tem(n.nome)).slice(0, 4).map(n => ({ t: n.nome, s: 'Região', ic: 'mapa', vai: () => { previa('', null); mapaVivo?.ir(n.p, Math.max(3, Math.min(5, n.z + 1))); } })),
    ...visiveis().filter(i => ponto(i) && tem(semSpoiler(`${i.nome} ${i.nomeNoJogo ?? ''} ${i.local ?? ''} ${nomeCat(i.categoria)}`))).slice(0, 12).map(i => ({ t: semSpoiler(i.nome), s: i.local ?? i.regiao, ic: i.categoria, vai: () => irAoItem(i) })),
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
  <h3>Como ler o mapa</h3><ul class="legendas"><li><span class="pino solto">${icone('colecionaveis')}</span>Local exato</li><li><span class="pino solto aprox">${icone('colecionaveis')}</span>Posição aproximada</li><li><span class="pino solto perde">${icone('colecionaveis')}</span>Dá para perder</li><li><span class="pino solto ok">${icone('colecionaveis')}</span>Já peguei</li></ul><p class="guia">Segure o dedo em um ponto do mapa para criar um marcador ou traçar uma rota a partir dali.</p>`;
  if (!folha.open) folha.showModal(); folha.scrollTop = 0;
}
async function telaMapa(alvo?: string) {
  const item = visiveis().find(i => i.id === alvo && ponto(i)), regiao = alvo && !item ? visiveis().filter(i => i.regiao === alvo && ponto(i)) : [];
  if (item) { camadas.semCat = camadas.semCat.filter(c => c !== item.categoria); if (feito(item)) camadas.falta = false; if (!item.perdivel) camadas.perde = false; }
  if (regiao.length) { camadas.semCat = []; camadas.perde = false; }
  const chip = (k: 'falta' | 'perde', t: string) => `<label class="chip"><input type="checkbox" data-m="${k}" ${camadas[k] ? 'checked' : ''}><span>${t}</span></label>`;
  tela.innerHTML = `<h1 class="so-leitor">Mapa</h1><div id="mapa"></div>
  <div class="m-topo"><div class="m-busca">${icone('busca')}<input id="m-q" type="search" placeholder="Buscar no mapa" aria-label="Buscar no mapa" autocomplete="off"></div>
  <div class="chips linha">${chip('falta', 'Falta pegar')}${chip('perde', 'Perdível')}<button type="button" class="chip" data-mapa="camadas"><span>${icone('camadas')}Camadas</span></button></div><div id="m-achados" hidden></div></div>
  <div class="m-lado"><button type="button" data-mapa="mais" aria-label="Aproximar">${icone('mais')}</button><button type="button" data-mapa="menos" aria-label="Afastar">${icone('menos')}</button><button type="button" id="m-tudo" data-mapa="tudo" aria-label="Ver o mapa inteiro">${icone('centro')}</button></div>
  <section id="m-previa" aria-label="Selecionado no mapa" hidden></section>`;
  const { criar } = await import('./tela-mapa.ts');
  const el = document.querySelector<HTMLElement>('#mapa'); if (!el || el.childElementCount) return;
  mapaVivo = criar(el, { itens: noMapaAgora, lugares: lugaresAgora, nomes: () => camadas.nomes ? lugares.nomes : [], meus: () => Object.entries(estado.pinos), feito, abrir: l => mostrarItem(l), lugar: mostrarLugar, meu: id => mostrarMeu(id), segurar: mostrarPonto, vazio: () => { (document.activeElement as HTMLElement | null)?.blur(); if (!$('#m-achados').hidden) { $<HTMLInputElement>('#m-q').value = ''; buscarNoMapa(); } else previa('', null); } });
  el.dataset.pronto = '1';
  if (rota) { rota.l = rota.l.filter(i => liberado(i.capitulo)); mapaVivo.rota(rota.de, rota.l); }
  if (item) irAoItem(item); else if (regiao.length) mapaVivo.caixa(regiao.map(pontoDe));
  tela.querySelectorAll<HTMLInputElement>('[data-m]').forEach(c => c.addEventListener('change', () => { camadas[c.dataset.m as 'falta' | 'perde'] = c.checked; guardarCamadas(); }));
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
function avisar(m: string) { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(t); t = window.setTimeout(() => { a.hidden = true; }, 4000); }
// Outra aba pode ter marcado algo: junta em vez de sobrescrever.
window.addEventListener('storage', e => { if (e.key === CHAVE && e.newValue && document.body.dataset.tela !== 'mapa') { try { estado = migrar(ler(e.newValue), antigos); desenhar(); } catch { /* mantem o atual */ } } });
document.addEventListener('click', e => {
  const v = (e.target as HTMLElement).closest<HTMLElement>('[data-ficha]');
  if (v) { ficha([itens.find(i => i.id === v.dataset.ficha)!]); return; }
  const mp = (e.target as HTMLElement).closest<HTMLElement>('[data-mapa]');
  if (mp) { acaoMapa(mp); return; }
  const b = (e.target as HTMLElement).closest<HTMLElement>('.segredo');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const s = document.createElement('span'); s.className = 'revelado'; s.textContent = b.dataset.real!; b.replaceWith(s);
});
document.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement;
  if (!(d instanceof HTMLDetailsElement)) return;
  if (d.matches('.grupo')) { const c = d.dataset.cat!, ul = d.querySelector('ul')!; if (d.open && !ul.children.length) ul.innerHTML = grupos.get(c)!.map(cartao).join(''); d.open ? gruposAbertos.add(c) : gruposAbertos.delete(c); return; }
  const id = d.closest<HTMLElement>('.cartao')?.dataset.id; if (!id) return;
  const corpo = d.querySelector<HTMLElement>('[data-corpo]');
  if (d.open) { abertos.add(id); if (corpo && !corpo.childElementCount) corpo.innerHTML = visuais(itens.find(i => i.id === id)!); } else abertos.delete(id); }, true);
document.addEventListener('change', e => {
  const el = e.target as HTMLInputElement, c = el.closest<HTMLElement>('.cartao');
  if (!c) return;
  const id = c.dataset.id!, item = itens.find(i => i.id === id)!;
  if (el.type === 'number') {
    const n = Math.max(0, Math.floor(Number(el.value) || 0)); estado.contagens[id] = n; el.value = String(n);
    if (n >= item.progresso!.meta && !feito(item)) { estado.marcados[id] = new Date().toISOString(); avisar('Requisito concluído.'); }
  } else if (el.checked) estado.marcados[id] = new Date().toISOString(); else delete estado.marcados[id];
  marcou(item);
});
function marcarItem(i: TItem, sim: boolean) { if (sim) estado.marcados[i.id] = new Date().toISOString(); else delete estado.marcados[i.id]; marcou(i); }
function marcou(item: TItem) {
  const id = item.id; salvar();
  document.querySelectorAll<HTMLElement>(`.cartao[data-id="${id}"]`).forEach(k => { k.classList.toggle('feito', feito(item)); k.querySelector<HTMLInputElement>('.marca input')!.checked = feito(item); });
  document.querySelector(`[data-ficha="${id}"]`)?.classList.toggle('feito', feito(item));
  mapaVivo?.pinos();
  placares();
}
function placares() {
  document.querySelectorAll<HTMLElement>('.grupo').forEach(g => { const [f, n] = contar(grupos.get(g.dataset.cat!)!); g.querySelector('.placar')!.textContent = `${f}/${n}`; g.querySelector<HTMLElement>('.avanco')!.style.setProperty('--f', String(f / n)); });
  document.querySelectorAll<HTMLElement>('section.marco').forEach(s => { const p = s.querySelector('.placar'); if (!p) return; const l = s.querySelectorAll('.cartao'), f = s.querySelectorAll('.cartao.feito'); p.textContent = `${f.length}/${l.length}`; if (s.matches('.marco')) s.classList.toggle('completo', f.length === l.length); });
  const m = document.querySelectorAll<HTMLElement>('.medidor'); if (!m.length) return;
  const doCap = visiveis().filter(i => i.prazo && i.capitulo === cap()), reqs = visiveis().filter(i => i.categoria === 'requisitos-100');
  const pc = $('#placar-cap b'); if (pc) pc.textContent = String(contar(doCap.length ? doCap : visiveis())[0]);
  [reqs].forEach((l, n) => { const [f, q] = contar(l); m[n].querySelector('b')!.textContent = `${f} de ${q}`; m[n].querySelector<HTMLElement>('i')!.style.width = `${f / q * 100}%`; });
}
const telas: Record<string, (alvo?: string) => unknown> = { inicio, guia, mapa: telaMapa, garagem, cobertura, ajustes };
let atual = '';
function desenhar() {
  const [r, bruto] = location.hash.slice(2).split('/'), alvo = bruto && decodeURIComponent(bruto), nome = telas[r] ? r : 'inicio';
  if (folha.open) folha.close();
  mapaVivo?.fim(); mapaVivo = null; document.body.classList.remove('com-previa');
  document.body.dataset.tela = nome;
  telas[nome](alvo);
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === `#/${nome === 'cobertura' ? 'ajustes' : nome}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (nome !== atual) { scrollTo(0, 0); atual = nome; }
}
window.addEventListener('hashchange', desenhar);
desenhar();
navigator.storage?.persist?.().catch(() => {});
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) avisar('Guia atualizado. Feche e abra para ver as novidades.'); });
  navigator.serviceWorker.addEventListener('message', e => { if (typeof e.data === 'string') avisar(e.data); });
  // As imagens para uso offline so baixam depois que a tela ja abriu.
  navigator.serviceWorker.ready.then(s => setTimeout(() => s.active?.postMessage('midia'), 6000));
  navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
}
