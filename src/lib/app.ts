import { itens, fontes, categorias, marcos, capitulos, novidades, meta, antigos } from './dados.ts';
import type { TItem, TNota } from './esquema.ts';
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
  return `<li class="cartao${feito(i) ? ' feito' : ''}" data-id="${i.id}">
  <label class="marca"><input type="checkbox" ${feito(i) ? 'checked' : ''} aria-label="${esc(semSpoiler(i.nome))}"><span aria-hidden="true"></span></label>
  <details ${abertos.has(i.id) ? 'open' : ''}><summary><strong>${rico(i.nome)}</strong><span class="sub">${[i.local ?? (i.regiao === 'Não informada' ? '' : i.regiao), p ? '' : semSpoiler(i.recompensa ?? '')].filter(Boolean).map(esc).join(' · ')}</span><span class="tags">${tags}</span></summary>
  ${i.alerta ? `<p class="aviso">${rico(i.alerta)}</p>` : ''}
  <ul class="passos">${i.comoChegar.map(t => `<li>${rico(t)}</li>`).join('')}</ul>
  ${p && p.meta > 1 && !dolar ? `<p class="conta"><label>Já fiz <input type="number" inputmode="numeric" min="0" max="${p.total ?? 9999}" value="${estado.contagens[i.id] ?? 0}"></label> de ${num(p.meta)}</p>` : ''}
  <dl>${linha('Onde', esc(i.local ? i.regiao === 'Não informada' ? i.local : `${i.local} (${i.regiao})` : i.regiao))}${linha('Desde', i.desde && rico(i.desde))}${linha('Até', i.prazo && rico(i.prazo.texto))}${linha('Se passar', i.depois && rico(i.depois))}${linha('Recompensa', i.recompensa && rico(i.recompensa))}${linha('Para os 100%', conta)}${linha('No jogo', i.nomeNoJogo ? esc(i.nomeNoJogo) : null)}${linha('Capítulo', i.capitulo ? String(i.capitulo) : 'Início não confirmado')}</dl>
  ${i.divergencias.length ? `<div class="diverge"><h4>Onde as fontes discordam</h4><ul>${i.divergencias.map(t => `<li>${rico(t)}</li>`).join('')}</ul></div>` : ''}
  <p class="fontes">Fontes: ${links(i.fontes)}. Verificado em ${dataBr(i.verificadoEm)}.</p></details></li>`;
}
const barra = (f: number, t: number, rotulo: string) => `<div class="medidor"><p><span>${rotulo}</span><b>${f} de ${t}</b></p><div class="barra"><i style="width:${t ? f / t * 100 : 0}%"></i></div></div>`;
const contar = (l: TItem[]) => [l.filter(feito).length, l.length] as const;

/* ---------- telas ---------- */
const opcoesCap = () => [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${cap() === n ? 'selected' : ''}>Capítulo ${n}</option>`).join('') + `<option value="6" ${cap() === TERMINOU ? 'selected' : ''}>Terminei a história</option>`;
const idade = () => { const [a, m, d] = meta.ultimaChecagem.split('-').map(Number); const h = new Date(); return Math.round((Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) - Date.UTC(a, m - 1, d)) / 864e5); };
const notas = (l: TNota[]) => `<ul class="notas">${l.map(n => `<li>${rico(n.texto)}${CONF[n.confianca] ? ` <b class="tag duvida">${CONF[n.confianca]}</b>` : ''}<small>${links(n.fontes)}</small></li>`).join('')}</ul>`;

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
      return `<section class="marco${m.semVolta ? ' corte' : ''}${f === t ? ' completo' : ''}" data-marco="${m.id}"><h3>${rico(m.titulo)} <span class="placar">${f}/${t}</span></h3>${m.semVolta ? `<p class="semvolta"><b>Ponto sem volta.</b> ${rico(c.pontoSemVolta!.texto)} ${rico(c.pontoSemVolta!.dica)}</p>` : ''}<ul class="lista">${l.map(cartao).join('')}</ul></section>`;
    }).join('');
    corpo = `<h2>Antes de avançar</h2><p class="guia">Em ordem de jogo: cada parada fecha os itens dela. Faça de cima para baixo.</p><div class="trilha">${trilha}</div>
    <details class="bloco"><summary>O que se perde para sempre</summary>${notas(c.perde)}</details><details class="bloco"><summary>O que dá para pegar depois</summary>${notas(c.depois)}</details>`;
  } else if (cap() === TERMINOU) corpo = `<h2>História concluída</h2><p class="guia">Agora é só completar o que falta. Use o filtro “Falta pegar” no Guia.</p>`;
  else corpo = `<h2>Antes de avançar</h2><p class="aviso">Este capítulo ainda não foi preenchido. Crie um save manual separado antes de cada missão principal.</p>`;
  const d = idade();
  tela.innerHTML = `<div class="topo"><h1>Guia 100%</h1><label class="cap"><select id="cap" aria-label="Capítulo em que estou">${opcoesCap()}</select></label></div>
  ${leituraFalhou ? '<p class="aviso">Não consegui ler o progresso salvo. Guardei uma cópia dele no navegador; você pode importar um backup em Ajustes.</p>' : ''}
  ${d > 9 ? `<p class="aviso" id="velho">Última atualização há ${d} dias. Pode haver mudanças no jogo que não estão aqui.</p>` : ''}
  <div class="medidores">${doCap.length ? barra(...contar(doCap), `Capítulo ${cap()}`) : ''}${barra(...contar(reqs), 'Requisitos dos 100% já liberados')}</div>
  ${corpo}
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
  $('#resultado').innerHTML = [...grupos].map(([c, l]) => { const [f, t] = contar(l); const ab = tudo || gruposAbertos.has(c); return `<details class="grupo" data-cat="${c}" ${ab ? 'open' : ''}><summary><h3>${esc(nomeCat(c))} <span class="placar">${f}/${t}</span></h3></summary><ul class="lista">${ab ? l.map(cartao).join('') : ''}</ul></details>`; }).join('')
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
  <div class="chips">${chip('falta', 'Falta pegar')}${chip('perde', 'Perdível')}${chip('cem', 'Conta para 100%')}${chip('rec', 'Dá recompensa')}</div>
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
  tela.innerHTML = `<div class="topo"><h1>Cobertura</h1></div><p class="guia">O que este guia já tem e o que ainda falta.</p>
  <h2>Capítulos</h2><ul class="cobre">${capitulos.map(c => `<li><strong>Capítulo ${c.numero}</strong><b class="tag ${c.disponivel ? 'ok' : 'perde'}">${c.disponivel ? 'Pronto' : 'Falta'}</b></li>`).join('')}</ul>
  <h2>Categorias</h2><ul class="cobre">${categorias.map(c => `<li><strong>${esc(c.nome)}</strong><b class="tag ${c.status === 'completo' ? 'ok' : c.status === 'falta' ? 'perde' : 'duvida'}">${rot[c.status]}</b><small>${esc(c.obs)}</small></li>`).join('')}</ul>
  <h2>Fontes</h2><p class="fontes">${[...fontes.values()].map(f => `<a href="https://${esc(f.dominio)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a>`).join(', ')}. Os sites podem ter spoilers.</p>`;
}
function ajustes() {
  tela.innerHTML = `<div class="topo"><h1>Ajustes</h1></div>
  <label class="cap larga"><span>Estou no</span><select id="cap">${opcoesCap()}</select></label>
  <h2>Backup do progresso</h2><p class="guia">Suas marcações ficam só neste navegador. Exporte de vez em quando e guarde o arquivo.</p>
  <div class="botoes"><button id="baixar" class="botao">Exportar arquivo</button><button id="copiar" class="botao leve">Copiar texto</button></div>
  <h2>Importar</h2><p class="guia">Importar soma ao que já está marcado. Nada é apagado.</p>
  <label class="botao leve arquivo">Escolher arquivo<input id="arq" type="file" accept=".json,application/json,text/plain"></label>
  <textarea id="colar" rows="3" placeholder="Ou cole aqui o texto copiado" aria-label="Texto do backup"></textarea>
  <button id="importar" class="botao">Importar texto</button>
  <h2>Usar sem internet</h2><p class="guia">Abra o menu do navegador e escolha “Adicionar à tela inicial”. Instale antes de começar a marcar: no iPhone, o ícone guarda um progresso separado do Safari.</p>
  <p class="fontes">Projeto de fã, sem ligação com a Rockstar Games.</p>`;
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
    try { estado = juntar(estado, migrar(ler(t), antigos)); if (salvar()) { desenhar(); avisar(`Importado: ${Object.keys(estado.marcados).length} marcações no total.`); } }
    catch { avisar('Este backup não pôde ser lido. Nada foi alterado.'); }
  };
  $('#importar').addEventListener('click', () => importar($<HTMLTextAreaElement>('#colar').value));
  $('#arq').addEventListener('change', async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) importar(await f.text()); });
}

/* ---------- eventos ---------- */
let t = 0;
function avisar(m: string) { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(t); t = window.setTimeout(() => { a.hidden = true; }, 4000); }
// Outra aba pode ter marcado algo: junta em vez de sobrescrever.
window.addEventListener('storage', e => { if (e.key === CHAVE && e.newValue) { try { estado = migrar(ler(e.newValue), antigos); desenhar(); } catch { /* mantem o atual */ } } });
tela.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.segredo');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const s = document.createElement('span'); s.className = 'revelado'; s.textContent = b.dataset.real!; b.replaceWith(s);
});
tela.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement;
  if (d.matches('.grupo')) { const c = d.dataset.cat!, ul = d.querySelector('ul')!; if (d.open && !ul.children.length) ul.innerHTML = grupos.get(c)!.map(cartao).join(''); d.open ? gruposAbertos.add(c) : gruposAbertos.delete(c); return; }
  const id = d.closest<HTMLElement>('.cartao')?.dataset.id; if (id) d.open ? abertos.add(id) : abertos.delete(id); }, true);
tela.addEventListener('change', e => {
  const el = e.target as HTMLInputElement, c = el.closest<HTMLElement>('.cartao');
  if (!c) return;
  const id = c.dataset.id!, item = itens.find(i => i.id === id)!;
  if (el.type === 'number') {
    const n = Math.max(0, Math.floor(Number(el.value) || 0)); estado.contagens[id] = n; el.value = String(n);
    if (n >= item.progresso!.meta && !feito(item)) { estado.marcados[id] = new Date().toISOString(); avisar('Requisito concluído.'); }
  } else if (el.checked) estado.marcados[id] = new Date().toISOString(); else delete estado.marcados[id];
  salvar(); c.classList.toggle('feito', feito(item));
  c.querySelector<HTMLInputElement>('.marca input')!.checked = feito(item);
  placares();
});
function placares() {
  document.querySelectorAll<HTMLElement>('.grupo').forEach(g => { const [f, n] = contar(grupos.get(g.dataset.cat!)!); g.querySelector('.placar')!.textContent = `${f}/${n}`; });
  document.querySelectorAll<HTMLElement>('section').forEach(s => { const p = s.querySelector('.placar'); if (!p) return; const l = s.querySelectorAll('.cartao'), f = s.querySelectorAll('.cartao.feito'); p.textContent = `${f.length}/${l.length}`; if (s.matches('.marco')) s.classList.toggle('completo', f.length === l.length); });
  const m = document.querySelectorAll<HTMLElement>('.medidor'); if (!m.length) return;
  const doCap = visiveis().filter(i => i.prazo && i.capitulo === cap()), reqs = visiveis().filter(i => i.categoria === 'requisitos-100');
  (doCap.length ? [doCap, reqs] : [reqs]).forEach((l, n) => { const [f, q] = contar(l); m[n].querySelector('b')!.textContent = `${f} de ${q}`; m[n].querySelector<HTMLElement>('i')!.style.width = `${f / q * 100}%`; });
}
const telas: Record<string, () => void> = { inicio, guia, cobertura, ajustes };
let atual = '';
function desenhar() {
  const r = location.hash.slice(2), nome = telas[r] ? r : 'inicio';
  telas[nome]();
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === `#/${nome}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (nome !== atual) { scrollTo(0, 0); atual = nome; }
}
window.addEventListener('hashchange', desenhar);
desenhar();
navigator.storage?.persist?.().catch(() => {});
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha) avisar('Guia atualizado. Feche e abra para ver as novidades.'); });
  navigator.serviceWorker.register(import.meta.env.BASE_URL.replace(/\/?$/, '/') + 'sw.js').catch(() => {});
}
