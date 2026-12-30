// Testa o build em tela de celular e de PC. Uso: npm run teste [pasta para as capturas]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { problemasDeSpoiler } from './spoilers.mjs';
const raiz = fileURLToPath(new URL('..', import.meta.url)), dist = path.join(raiz, 'dist'), fotos = process.argv[2];
const ler = f => JSON.parse(fs.readFileSync(path.join(raiz, 'data', f), 'utf8'));
const hashes = new Set(ler('termos-sensiveis.json').hashes), itens = fs.readdirSync(path.join(raiz, 'data/itens')).flatMap(f => ler('itens/' + f));
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let marcaSw = '';
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname.replace(/^\/guia-gta6\//, ''), f = path.join(dist, u || 'index.html');
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return; }
  let c = fs.readFileSync(f);
  if (u === 'sw.js') c = Buffer.from(c.toString().replace("C=PRE+'", `C=PRE+'${marcaSw}`));
  r.writeHead(200, { 'content-type': tipos[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(c);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${srv.address().port}/guia-gta6/`;
let nav; for (const channel of ['chrome', 'msedge']) try { nav = await chromium.launch({ channel }); break; } catch { /* tenta o proximo */ }
if (!nav) throw new Error('Chrome ou Edge nao encontrado');
const passos = []; const ok = m => { passos.push(m); console.log('ok  ' + m); };
const K = 'guia-gta6:progresso', errosJs = [];
// salvo: o que ja esta guardado no aparelho. null = primeira abertura.
const novo = async (w = 390, h = 844, sw = 'allow', salvo = { versao: 1, capitulo: 1 }) => { const c = await nav.newContext({ serviceWorkers: sw, viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: true, deviceScaleFactor: w < 1000 ? 2 : 1, acceptDownloads: true, locale: 'pt-BR' }); if (salvo) await c.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [K, JSON.stringify(salvo)]); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errosJs.push(e.message)); return [c, p]; };
const salvoEm = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
const ir = async (p, t) => { await p.goto(url + '#/' + t); await p.waitForSelector(`body[data-tela="${t}"]`); if (t === 'mapa') await p.waitForSelector('#mapa[data-pronto]'); };
const abrirGrupos = p => p.evaluate(async () => { document.querySelectorAll('details').forEach(d => { d.open = true; }); await new Promise(r => setTimeout(r, 150)); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
const nomeNeutro = i => i.nome.replace(/\[\[([^|]+)\|[^\]]+\]\]/g, '$1');
const porCap = n => itens.filter(i => n === 6 || i.capitulo !== null && i.capitulo <= n);
const comCap = async (n, w) => { const [c, p] = await novo(w, 844, 'block', { versao: 1, capitulo: n }); await c.route(/\/(mapa|img)\//, r => r.abort()); return [c, p]; };

// Cada bloco usa um navegador limpo, entao podem rodar juntos.
const blocos = {
  async telas() {
    await Promise.all([[320, 1], [390, 1], [1280, 1], [1280, 6], [320, 6], [390, 2], [390, 3], [390, 4], [390, 5]].map(async ([w, n]) => {
      const [c, p] = await comCap(n, w);
      for (const t of ['inicio', 'guia', 'garagem', 'mapa', 'cobertura', 'ajustes']) {
        await ir(p, t); await abrirGrupos(p); if (t === 'mapa') await p.evaluate(() => document.querySelector('[data-mapa=camadas]').click());
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem lateral em ${t} ${w}px`);
        const texto = await p.evaluate(() => document.body.innerText);
        assert.deepEqual(problemasDeSpoiler(texto, hashes), [], `spoiler na tela ${t}, capitulo ${n}`);
        assert.doesNotMatch(texto, /já fiz|já peguei|falta pegar|\bprontos\b/i, `sobra de progresso em ${t}`); assert.equal(await p.locator('.cartao input, .barra').count(), 0); assert.ok(!(await p.locator('.placar').allTextContents()).some(x => x.includes('/')));
      }
      await c.close();
    }));
    ok('6 telas em 320, 390 e 1280 px, capitulos 1 a 5 e fim: sem rolagem lateral, nome sensivel ou sobra de progresso');
  },
  async futuros() {
    await Promise.all([1, 2, 3, 4].map(async n => {
      const [c, p] = await comCap(n); await ir(p, 'guia');
      const fut = itens.filter(i => i.capitulo === null || i.capitulo > n);
      const vazou = await p.evaluate(async fut => { const q = document.querySelector('#q'), r = []; for (const i of fut) { q.value = i.nome; q.dispatchEvent(new Event('input')); document.querySelectorAll('.grupo').forEach(g => { g.open = true; }); await new Promise(r => setTimeout(r)); if (document.querySelector(`[data-id="${i.id}"]`)) r.push(i.id); } q.value = ''; q.dispatchEvent(new Event('input')); return r; }, fut.map(({ id, nome }) => ({ id, nome: nome.replace(/\[\[([^|]+)\|[^\]]+\]\]/g, '$1') })));
      assert.deepEqual(vazou, []);
      assert.equal(await p.locator('#total').textContent(), `${porCap(n).length} itens`);
      assert.ok(!(await p.locator('select[data-f=cap] option').allTextContents()).some(t => Number(t.match(/\d/)?.[0] ?? 0) > n));
      await abrirGrupos(p); const ids = await p.locator('.cartao').evaluateAll(l => l.map(x => x.dataset.id));
      assert.deepEqual(ids.filter(x => fut.some(i => i.id === x)), []);
      await ir(p, 'mapa'); const livres = porCap(n).map(i => nomeNeutro(i)), so = fut.map(i => nomeNeutro(i)).filter(x => !livres.includes(x));
      const noMapa = await p.evaluate(so => { const q = document.querySelector('#m-q'), r = []; for (const s of so) { q.value = s; q.dispatchEvent(new Event('input')); for (const b of document.querySelectorAll('#m-achados button span')) if (b.firstChild.textContent === s) r.push(s); } return r.length; }, so);
      assert.equal(noMapa, 0, 'item futuro na busca do mapa');
      await ir(p, 'garagem'); const gar = await p.locator('[data-ficha], .cartao').evaluateAll(l => l.map(x => x.dataset.ficha ?? x.dataset.id)); assert.ok(gar.length); assert.deepEqual(gar.filter(x => fut.some(i => i.id === x)), [], 'item futuro na garagem'); await c.close();
    }));
    ok('capitulos futuros e itens sem capitulo ocultos na lista, mapa, busca, garagem, filtro e totais, em cada capitulo');
  },
  async semCapitulo() {
    const [c, p] = await comCap(1); const nulos = itens.filter(i => i.capitulo === null); await ir(p, 'guia'); const total = n => p.waitForFunction(t => document.querySelector('#total').textContent === t, n + ' itens');
    await total(porCap(1).length); if (nulos.length) { await p.locator('[data-semcap]').check(); await total(porCap(1).length + nulos.length); await p.reload(); await total(porCap(1).length + nulos.length); await p.locator('[data-semcap]').uncheck(); await total(porCap(1).length); }
    ok('itens sem capitulo so aparecem com a opcao ligada'); await c.close();
  },
  async uso() {
    const [c, p] = await novo(); await ir(p, 'inicio');
    await ir(p, 'guia'); if (fotos) await p.screenshot({ path: path.join(fotos, 'guia.png') });
    await p.fill('#q', 'oculos'); assert.ok(await p.locator('.cartao').count() >= 2);
    await p.fill('#q', ''); await p.locator('.chip', { hasText: 'Perdível' }).click();
    assert.equal(await p.locator('#total').textContent(), `${porCap(1).filter(i => i.perdivel).length} itens`);
    ok('busca sem acento e filtro de perdiveis');
    await p.locator('.chip', { hasText: 'Perdível' }).click(); await p.fill('#q', 'flamingos de cocaina'); assert.match(await p.locator('[data-id="req-flamingos"] .tags').textContent(), /Existem 125, os 100% pedem 100/); ok('totais informativos');
    await ir(p, 'inicio');
    await p.locator('[data-id="c1-revolver-hl38"] summary').tap(); await p.locator('[data-id="c1-revolver-hl38"] .segredo').first().tap();
    assert.equal(await p.locator('[data-id="c1-revolver-hl38"] .revelado').count(), 1);
    ok('revelar nome borrado'); await c.close();
  },
  async primeira() {
    const abrir = async w => { const [c, p] = await novo(w, 844, 'block', null); await p.goto(url); await p.waitForSelector('#pergunta[open]'); return [c, p]; };
    const cap = async p => (await salvoEm(p)).capitulo;
    await Promise.all([
      (async () => { const [c, p] = await abrir(320); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (fotos) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(fotos, 'pergunta.png') }); } await p.locator('#pergunta .leve').tap(); await p.waitForSelector('#pergunta', { state: 'hidden' }); assert.equal(await cap(p), 1); await p.reload(); await p.waitForSelector('.cartao'); assert.equal(await p.locator('#pergunta[open]').count(), 0); await c.close(); })(),
      (async () => { const [c, p] = await abrir(390); await p.keyboard.press('Escape'); await p.waitForSelector('#pergunta', { state: 'hidden' }); assert.equal(await cap(p), 1); await c.close(); })(),
      (async () => { const [c, p] = await abrir(390); await p.locator('#pergunta .chip', { hasText: 'Capítulo 3' }).tap(); await p.locator('#pergunta [value=ok]').tap(); await p.waitForSelector('#pergunta', { state: 'hidden' }); assert.equal(await cap(p), 3); await ir(p, 'guia'); assert.equal(await p.locator('#total').textContent(), `${porCap(3).length} itens`);
        p.on('dialog', x => x.accept()); await ir(p, 'ajustes'); await p.selectOption('#cap', '6'); await ir(p, 'guia'); assert.equal(await p.locator('#total').textContent(), `${itens.length} itens`); await c.close(); })(),
    ]);
    ok('primeira abertura pergunta o capitulo; pular ou fechar usa o 1; mudar libera o conteudo');
  },
  // Aparelho que ja usava a versao com marcacoes: nada do que estava salvo pode sumir.
  async atualizacao() {
    const velho = { versao: 1, capitulo: 2, marcados: { 'c1-colar': '2026-12-01T00:00:00Z', 'item-que-saiu-do-guia': '2026-12-01T00:00:00Z' }, contagens: { 'req-flamingos': 12 }, pinos: { mabc: { p: [100, 200], texto: 'meu' } } };
    const [c, p] = await novo(390, 844, 'allow', velho); await ir(p, 'inicio'); assert.equal(await p.locator('#pergunta[open]').count(), 0); assert.equal(await p.locator('#cap').inputValue(), '2');
    await p.evaluate(() => navigator.serviceWorker.ready); marcaSw = 'nova';
    await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await p.waitForFunction(async () => { const k = (await caches.keys()).filter(x => x.startsWith('guia-gta6-')); return k.length === 1 && k[0].includes('nova'); });
    await p.reload(); await p.waitForSelector('.cartao'); await p.selectOption('#cap', '1');
    await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).capitulo === 1, K); assert.deepEqual(await salvoEm(p), { ...velho, capitulo: 1, semCapitulo: false });
    ok('versao antiga: usa o capitulo salvo e guarda marcacoes, contagens e marcadores');
    await c.setOffline(true); await p.reload(); await p.waitForSelector('.cartao'); await ir(p, 'mapa'); assert.equal((await salvoEm(p)).pinos.mabc.texto, 'meu');
    ok('abre sem internet'); await c.close();
  },
  async marcadores() {
    const meu = { versao: 1, capitulo: 1, marcados: { 'c1-colar': 'x' }, pinos: { maaa: { p: [0, 0], texto: 'aqui' } } }, antigo = { versao: 1, capitulo: 5, marcados: { 'c1-save-manual': 'y' }, contagens: {}, pinos: { mbbb: { p: [5, 5], texto: 'de la' } } };
    const [c, p] = await novo(390, 844, 'block', meu); await ir(p, 'ajustes');
    for (const t of ['isto nao e nada', JSON.stringify({ ...antigo, pinos: {} })]) { await p.fill('#colar', t); await p.click('#importar'); assert.deepEqual(await salvoEm(p), meu); }
    await p.setInputFiles('#arq', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(antigo)) });
    await p.waitForFunction(k => Object.keys(JSON.parse(localStorage.getItem(k)).pinos).length === 2, K);
    assert.deepEqual(await salvoEm(p), { ...meu, semCapitulo: false, pinos: { ...antigo.pinos, ...meu.pinos } });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]); assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(await d.path(), 'utf8'))).sort(), ['pinos', 'tipo', 'versao']);
    ok('exportar e importar so marcadores: soma, aceita backup antigo e recusa o resto'); await c.close();
  },
  async imagens() {
    const [c, p] = await novo(); const falhas = []; p.on('response', r => { if (r.status() >= 400) falhas.push(r.url()); });
    await ir(p, 'inicio'); assert.ok(await p.locator('.vista .pino').count() > 0); if (fotos) await p.screenshot({ path: path.join(fotos, 'inicio.png') });
    await ir(p, 'garagem'); await p.locator('.vitrine li').last().scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
    const v = porCap(1).filter(i => i.categoria === 'veiculos' && i.id !== 'vei-como-guardar'); assert.equal(await p.locator('.vitrine li').count(), v.length);
    await p.evaluate(() => scrollTo(0, 0)); if (fotos) await p.screenshot({ path: path.join(fotos, 'garagem.png') });
    await p.locator('[data-ficha="vei-turbo-ruiner"]').tap(); const f = p.locator('#ficha');
    await f.locator('figure img').waitFor(); assert.ok(await f.locator('figure img').evaluate(async i => { await i.decode(); return i.naturalWidth > 0; }));
    if (fotos) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(fotos, 'ficha.png') }); }
    await f.locator('.mini').tap(); await p.waitForSelector('#mapa[data-pronto]'); const pv = p.locator('#m-previa'); await pv.waitFor(); assert.match(await pv.innerText(), /Turbo Ruiner/); assert.equal(await f.evaluate(d => d.open), false);
    if (fotos) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(fotos, 'previa.png') }); }
    ok('garagem com fotos, ficha e abrir no mapa'); assert.deepEqual(falhas, []); await c.close();
  },
  async mapa() {
    const [c, p] = await novo(); const falhas = []; p.on('response', r => { if (r.status() >= 400) falhas.push(r.url()); });
    const pv = p.locator('#m-previa'), f = p.locator('#ficha');
    const tocar = async s => { const xy = await p.evaluate(s => { for (const m of document.querySelectorAll(s)) { const r = m.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (m.contains(document.elementFromPoint(x, y))) return [x, y]; } }, s); assert.ok(xy, 'nada tocavel: ' + s); await p.touchscreen.tap(...xy); };
    await ir(p, 'mapa'); assert.ok(await p.locator('.ponto-item').count() > 0); assert.ok(await p.locator('.nome').count() > 3); assert.equal(await p.locator('.ponto-lugar').count(), 0);
    if (fotos) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(fotos, 'mapa.png') }); }
    // camadas
    await p.locator('[data-mapa=camadas]').tap(); await f.locator('.camada').first().waitFor(); if (fotos) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(fotos, 'camadas.png') }); }
    await f.locator('[data-todas=semCat]').tap(); assert.equal(await p.locator('.ponto-item').count(), 0);
    await f.locator('.camada', { hasText: 'Armas únicas' }).tap(); assert.ok(await p.locator('.ponto-item').count() > 0); await f.locator('[data-todas=semCat]').tap(); await f.locator('[data-todas=semCat]').tap();
    await f.locator('[data-fechar]').tap(); await p.reload(); await p.waitForSelector('#mapa[data-pronto]'); assert.ok(await p.locator('.ponto-item').count() > 5);
    // busca de lugar, rota a partir dele e seguir ate a ultima parada
    await p.fill('#m-q', 'ammu'); await p.locator('#m-achados button').first().tap(); assert.match(await pv.innerText(), /Loja de armas/); assert.ok(await p.locator('.ponto-lugar').count() > 0);
    if (fotos) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(fotos, 'lugar.png') }); }
    await pv.locator('[data-mapa=perto]').tap(); assert.equal(await pv.locator('.p-rota li').count(), 8); assert.equal(await p.locator('.parada').count(), 8);
    if (fotos) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(fotos, 'rota.png') }); }
    await pv.locator('.p-rota button').first().tap(); const um = await pv.locator('strong').innerText();
    await pv.locator('[data-mapa=proxima]').tap(); assert.notEqual(await pv.locator('strong').innerText(), um); await pv.locator('[data-mapa=detalhes]').tap(); await f.locator('.passos').waitFor(); await f.locator('[data-fechar]').tap();
    for (let n = 0; n < 7; n++) await pv.locator('[data-mapa=proxima]').tap(); assert.equal(await pv.locator('.p-rota li').count(), 8);
    await pv.locator('[data-mapa=fechar]').tap(); await p.locator('#m-tudo').tap(); await p.waitForTimeout(500); await tocar('.ponto-item'); await p.waitForTimeout(500);
    // marcador proprio: criar, anotar, recarregar, exportar e apagar
    await p.evaluate(() => { document.querySelector('[data-mapa=fechar]')?.click(); }); const q = await p.evaluate(() => [innerWidth * .15, innerHeight * .75]); await p.mouse.click(...q, { button: 'right' });
    await pv.locator('[data-mapa=novo]').tap(); await p.fill('#m-nota', 'voltar aqui'); await p.reload(); await p.waitForSelector('.ponto-meu');
    assert.equal(Object.values((await salvoEm(p)).pinos)[0].texto, 'voltar aqui'); await ir(p, 'ajustes'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]); const texto = fs.readFileSync(await d.path(), 'utf8');
    await ir(p, 'mapa'); await tocar('.ponto-meu'); p.on('dialog', x => x.accept()); await pv.locator('[data-mapa=apagar]').tap(); assert.equal(await p.locator('.ponto-meu').count(), 0);
    await ir(p, 'ajustes'); await p.setInputFiles('#arq', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(texto) }); await p.waitForFunction(k => Object.keys(JSON.parse(localStorage.getItem(k)).pinos).length === 1, K);
    ok('mapa: camadas, busca, lugares, rota, marcador proprio, exportar e importar');
    // regiao aberta pela placa do inicio
    await ir(p, 'inicio'); await p.locator('.distancias a').first().tap(); await p.waitForSelector('#mapa[data-pronto]'); assert.ok(await p.locator('.ponto-item').count() > 0); assert.deepEqual(falhas, []);
    await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForSelector('.distancias'); await p.locator('.distancias').scrollIntoViewIfNeeded(); if (fotos) await p.screenshot({ path: path.join(fotos, 'placa.png') });
    ok('placa de regioes abre o mapa e nenhum arquivo ausente'); await c.close();
  },
  async semRede() {
    const [c, p] = await novo(); await ir(p, 'inicio');
    await p.evaluate(() => navigator.serviceWorker.ready.then(s => new Promise(ok => { navigator.serviceWorker.addEventListener('message', ok, { once: true }); s.active.postMessage('midia'); })));
    await c.setOffline(true); await p.reload(); await ir(p, 'mapa'); await p.locator('#m-tudo').tap();
    await p.waitForFunction(() => { const l = [...document.querySelectorAll('.leaflet-tile')]; return l.length > 3 && l.filter(i => i.naturalWidth > 1).length > 3; });
    await ir(p, 'garagem'); await p.waitForFunction(() => document.querySelector('.vitrine img')?.naturalWidth > 1);
    ok('mapa e fotos abrem sem internet'); await c.close();
  },
  async aviso() {
    const [c, p] = await novo(); const ult = Date.parse(ler('meta.json').ultimaChecagem + 'T12:00:00');
    await p.clock.setFixedTime(ult + 9 * 864e5); await ir(p, 'inicio'); assert.equal(await p.locator('#velho').count(), 0);
    await p.clock.setFixedTime(ult + 10 * 864e5); await p.reload(); await p.waitForSelector('#velho'); ok('aviso aparece so depois de 9 dias'); await c.close();
  },
};
try {
  const r = await Promise.allSettled(Object.entries(blocos).map(([n, f]) => f().catch(e => { throw new Error(`${n}: ${e.message}`); })));
  const ruins = r.filter(x => x.status === 'rejected'); ruins.forEach(x => console.error('FALHOU  ' + x.reason.message));
  assert.equal(ruins.length, 0); assert.deepEqual(errosJs, []); ok('nenhum erro de JavaScript');
  console.log(`\nPASSOU: ${passos.length} blocos.`);
} finally { await nav.close(); srv.close(); }
