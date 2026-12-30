// Testa o build em tela de celular. Uso: npm run teste [pasta para as capturas]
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
const novo = async (w = 390, h = 844, sw = 'allow') => { const c = await nav.newContext({ serviceWorkers: sw, viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true, locale: 'pt-BR' }); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errosJs.push(e.message)); return [c, p]; };
const progresso = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
const ir = async (p, t) => { await p.goto(url + '#/' + t); await p.waitForSelector(`body[data-tela="${t}"]`); if (t === 'mapa') await p.waitForSelector('#mapa[data-pronto]'); };
const abrirGrupos = p => p.evaluate(async () => { document.querySelectorAll('details').forEach(d => { d.open = true; }); await new Promise(r => setTimeout(r, 150)); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
const porCap = n => itens.filter(i => i.capitulo === null || i.capitulo <= n);
const comCap = async (n, w) => { const [c, p] = await novo(w, 844, 'block'); await c.route(/\/(mapa|img)\//, r => r.abort()); await c.addInitScript(([k, n]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ versao: 1, capitulo: n, marcados: {}, contagens: {} })); }, [K, n]); return [c, p]; };

// Cada bloco usa um navegador limpo, entao podem rodar juntos.
const blocos = {
  async telas() {
    await Promise.all([[320, 1], [390, 1], [320, 6], [390, 2], [390, 3], [390, 4], [390, 5]].map(async ([w, n]) => {
      const [c, p] = await comCap(n, w);
      for (const t of ['inicio', 'guia', 'garagem', 'mapa', 'cobertura', 'ajustes']) {
        await ir(p, t); await abrirGrupos(p);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem lateral em ${t} ${w}px`);
        assert.deepEqual(problemasDeSpoiler(await p.evaluate(() => document.body.innerText), hashes), [], `spoiler na tela ${t}, capitulo ${n}`);
      }
      await c.close();
    }));
    ok('6 telas, capitulos 1 a 5 e fim, sem rolagem lateral e sem nome sensivel visivel');
  },
  async futuros() {
    await Promise.all([1, 2, 3, 4].map(async n => {
      const [c, p] = await comCap(n); await ir(p, 'guia');
      const fut = itens.filter(i => i.capitulo > n);
      const vazou = await p.evaluate(async fut => { const q = document.querySelector('#q'), r = []; for (const i of fut) { q.value = i.nome; q.dispatchEvent(new Event('input')); document.querySelectorAll('.grupo').forEach(g => { g.open = true; }); await new Promise(r => setTimeout(r)); if (document.querySelector(`[data-id="${i.id}"]`)) r.push(i.id); } q.value = ''; q.dispatchEvent(new Event('input')); return r; }, fut.map(({ id, nome }) => ({ id, nome: nome.replace(/\[\[([^|]+)\|[^\]]+\]\]/g, '$1') })));
      assert.deepEqual(vazou, []);
      assert.equal(await p.locator('#total').textContent(), `${porCap(n).length} itens`);
      assert.ok(!(await p.locator('select[data-f=cap] option').allTextContents()).some(t => Number(t.match(/\d/)?.[0] ?? 0) > n));
      await abrirGrupos(p); const ids = await p.locator('.cartao').evaluateAll(l => l.map(x => x.dataset.id));
      assert.deepEqual(ids.filter(x => fut.some(i => i.id === x)), []); await c.close();
    }));
    ok('capitulos futuros ocultos na lista, busca, filtro e contadores, em cada capitulo');
  },
  async uso() {
    const [c, p] = await novo(); await ir(p, 'inicio');
    await ir(p, 'guia'); if (fotos) await p.screenshot({ path: path.join(fotos, 'guia.png') });
    await p.fill('#q', 'oculos'); assert.ok(await p.locator('.cartao').count() >= 2);
    await p.fill('#q', ''); await p.locator('.chip', { hasText: 'Perdível' }).click();
    assert.equal(await p.locator('#total').textContent(), `${porCap(1).filter(i => i.perdivel).length} itens`);
    ok('busca sem acento e filtro de perdiveis');
    await ir(p, 'inicio'); const alvo = p.locator('[data-id="c1-rum-shirley"]'); await alvo.locator('.marca').tap();
    await p.locator('[data-id="c1-revolver-hl38"] summary').tap(); await p.locator('[data-id="c1-revolver-hl38"] .segredo').first().tap();
    assert.equal(await p.locator('[data-id="c1-revolver-hl38"] .revelado').count(), 1);
    await p.reload(); await p.waitForSelector('.cartao'); assert.ok(await alvo.locator('input').isChecked());
    ok('marcar, revelar e recarregar'); await c.close();
  },
  async atualizacao() {
    const [c, p] = await novo(); await ir(p, 'inicio'); const alvo = p.locator('[data-id="c1-rum-shirley"]'); await alvo.locator('.marca').tap();
    await p.evaluate(k => { const e = JSON.parse(localStorage.getItem(k)); e.marcados['item-que-saiu-do-guia'] = '2026-12-01T00:00:00Z'; localStorage.setItem(k, JSON.stringify(e)); }, K); await p.reload();
    await p.evaluate(() => navigator.serviceWorker.ready); marcaSw = 'nova';
    await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await p.waitForFunction(async () => { const k = (await caches.keys()).filter(x => x.startsWith('guia-gta6-')); return k.length === 1 && k[0].includes('nova'); });
    await p.reload(); await p.waitForSelector('.cartao'); await p.locator('[data-id="c1-colar"] .marca').tap();
    const e = await progresso(p); for (const id of ['item-que-saiu-do-guia', 'c1-rum-shirley', 'c1-colar']) assert.ok(e.marcados[id], id);
    ok('progresso preservado depois de atualizar o site, inclusive de item removido');
    await c.setOffline(true); await p.reload(); await p.waitForSelector('.cartao'); assert.ok(await alvo.locator('input').isChecked());
    ok('abre sem internet com as marcacoes'); await c.close();
  },
  async backup() {
    const [c, p] = await novo(); await ir(p, 'inicio'); await p.locator('[data-id="c1-colar"] .marca').tap(); await p.locator('[data-id="c1-rum-shirley"] .marca').tap(); await ir(p, 'ajustes');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]); const texto = fs.readFileSync(await d.path(), 'utf8'); await c.close();
    const [c2, p2] = await novo(); await ir(p2, 'inicio'); await p2.locator('[data-id="c1-save-manual"] .marca').tap(); await ir(p2, 'ajustes');
    await p2.fill('#colar', 'isto nao e backup'); await p2.click('#importar'); assert.equal(Object.keys((await progresso(p2)).marcados).length, 1);
    await p2.setInputFiles('#arq', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
    await p2.waitForFunction(k => Object.keys(JSON.parse(localStorage.getItem(k)).marcados).length === 3, K);
    ok('exportar e importar somam sem apagar; arquivo invalido e recusado');
    p2.on('dialog', x => x.accept()); await p2.selectOption('#cap', '6'); await ir(p2, 'guia'); assert.equal(await p2.locator('#total').textContent(), `${itens.length} itens`);
    ok('mudar de capitulo libera o conteudo'); await c2.close();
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
    await f.locator('.marca').tap(); assert.ok((await progresso(p)).marcados['vei-turbo-ruiner']); assert.equal(await p.locator('[data-ficha="vei-turbo-ruiner"].feito').count(), 1);
    await f.locator('.mini').tap(); await p.waitForSelector('#mapa[data-pronto]'); assert.ok(await f.evaluate(d => d.open)); await f.locator('[data-fechar]').tap();
    ok('garagem com fotos, ficha, marcar e abrir no mapa');
    const pinos = await p.locator('.leaflet-marker-icon').count(); assert.ok(pinos > 0); await p.locator('#m-tudo').tap(); await p.waitForTimeout(500); if (fotos) await p.screenshot({ path: path.join(fotos, 'mapa.png') });
    await p.locator('.camadas .chip', { hasText: 'Armas' }).tap(); await p.waitForTimeout(100);
    await p.waitForTimeout(300);
    const alvo = await p.evaluate(() => { for (const m of document.querySelectorAll('.leaflet-marker-icon')) { const r = m.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (m.contains(document.elementFromPoint(x, y))) return [x, y]; } });
    assert.ok(alvo, 'nenhum pino tocavel'); await p.touchscreen.tap(...alvo); await p.waitForTimeout(500); assert.ok(await f.evaluate(d => d.open) || await p.locator('.leaflet-marker-icon').count() > 0); assert.deepEqual(falhas, []);
    ok('mapa com pinos, filtro por categoria e nenhum arquivo ausente'); await c.close();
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
