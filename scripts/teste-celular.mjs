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
const novo = async (w = 390, h = 844) => { const c = await nav.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true, locale: 'pt-BR' }); const p = await c.newPage(); p.on('pageerror', e => errosJs.push(e.message)); return [c, p]; };
const progresso = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
const ir = async (p, t) => { await p.goto(url + '#/' + t); await p.waitForSelector(`nav a[href="#/${t}"][aria-current]`); };
try {
  for (const w of [320, 390]) {
    const [c, p] = await novo(w);
    for (const t of ['inicio', 'guia', 'cobertura', 'ajustes']) {
      await ir(p, t);
      await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem lateral em ${t} ${w}px`);
      const texto = await p.evaluate(() => document.body.innerText);
      assert.deepEqual(problemasDeSpoiler(texto, hashes), [], `spoiler na tela ${t}`);
    }
    await c.close();
  }
  ok('4 telas em 320 e 390 px, sem rolagem lateral e sem nome sensivel visivel');

  const [c, p] = await novo();
  await ir(p, 'inicio');
  if (fotos) await p.screenshot({ path: path.join(fotos, 'inicio.png') });
  const futuros = itens.filter(i => i.capitulo > 1);
  await ir(p, 'guia');
  assert.equal(await p.locator('.cartao').count(), itens.length - futuros.length);
  for (const i of futuros) { await p.fill('#q', i.nome); assert.equal(await p.locator(`[data-id="${i.id}"]`).count(), 0, i.id); }
  await p.fill('#q', '');
  const futuroNoSelect = await p.locator('select[data-f=cap] option').allTextContents();
  assert.ok(!futuroNoSelect.some(t => /[2-5]/.test(t)));
  ok(`${futuros.length} itens de capitulos futuros ocultos na lista, busca, filtro e contadores`);
  await p.fill('#q', 'oculos'); assert.ok(await p.locator('.cartao').count() >= 2);
  if (fotos) await p.screenshot({ path: path.join(fotos, 'guia.png') });
  await p.fill('#q', ''); await p.locator('.chip', { hasText: 'Perdível' }).click();
  assert.equal(await p.locator('.cartao').count(), itens.filter(i => i.perdivel && !(i.capitulo > 1)).length);
  ok('busca sem acento e filtro de perdiveis');

  await ir(p, 'inicio');
  const alvo = p.locator('[data-id="c1-rum-shirley"]');
  await alvo.locator('.marca').tap();
  await p.locator('[data-id="c1-revolver-hl38"] summary').tap();
  const seg = p.locator('[data-id="c1-revolver-hl38"] .segredo').first();
  await seg.tap(); assert.equal(await p.locator('[data-id="c1-revolver-hl38"] .revelado').count(), 1);
  if (fotos) { await p.locator('[data-id="c1-revolver-hl38"]').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(fotos, 'item.png') }); }
  await p.reload(); await p.waitForSelector('.cartao');
  assert.ok((await progresso(p)).marcados['c1-rum-shirley']); assert.ok(await alvo.locator('input').isChecked());
  ok('marcar, revelar e recarregar');

  // Atualizacao do site: o progresso antigo traz um id que o guia nao tem mais.
  await p.evaluate(k => { const e = JSON.parse(localStorage.getItem(k)); e.marcados['item-que-saiu-do-guia'] = '2026-12-01T00:00:00Z'; localStorage.setItem(k, JSON.stringify(e)); }, K);
  await p.evaluate(() => navigator.serviceWorker.ready); const antes = await p.evaluate(() => caches.keys());
  marcaSw = 'nova'; await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.waitForFunction(async () => { const k = await caches.keys(); return k.length === 1 && k[0].includes('nova'); });
  await p.reload(); await p.waitForSelector('.cartao');
  assert.notDeepEqual(await p.evaluate(() => caches.keys()), antes);
  await p.locator('[data-id="c1-colar"] .marca').tap();
  const e = await progresso(p);
  for (const id of ['item-que-saiu-do-guia', 'c1-rum-shirley', 'c1-colar']) assert.ok(e.marcados[id], id);
  ok('progresso preservado depois de atualizar o site, inclusive de item removido');

  await c.setOffline(true); await p.reload(); await p.waitForSelector('.cartao');
  assert.ok(await alvo.locator('input').isChecked()); await c.setOffline(false);
  ok('abre sem internet com as marcacoes');

  await ir(p, 'ajustes');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]);
  const backup = fs.readFileSync(await d.path(), 'utf8');
  const [c2, p2] = await novo(); await ir(p2, 'inicio'); await p2.locator('[data-id="c1-save-manual"] .marca').tap(); await ir(p2, 'ajustes');
  await p2.fill('#colar', 'isto nao e backup'); await p2.click('#importar'); assert.equal(Object.keys((await progresso(p2)).marcados).length, 1);
  await p2.setInputFiles('#arq', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await p2.waitForFunction(k => Object.keys(JSON.parse(localStorage.getItem(k)).marcados).length === 4, K);
  ok('exportar e importar somam sem apagar; arquivo invalido e recusado');
  p2.on('dialog', x => x.accept()); await p2.selectOption('#cap', '6'); await ir(p2, 'guia');
  assert.equal(await p2.locator('.cartao').count(), itens.length);
  ok('mudar de capitulo libera o conteudo'); await c2.close();

  const [c3, p3] = await novo(); const ult = Date.parse(ler('meta.json').ultimaChecagem + 'T12:00:00');
  await p3.clock.setFixedTime(ult + 9 * 864e5); await ir(p3, 'inicio'); assert.equal(await p3.locator('#velho').count(), 0);
  await p3.clock.setFixedTime(ult + 10 * 864e5); await p3.reload(); await p3.waitForSelector('#velho');
  ok('aviso aparece so depois de 9 dias'); await c3.close();
  assert.deepEqual(errosJs, []); ok('nenhum erro de JavaScript');
  console.log(`\nPASSOU: ${passos.length} blocos.`);
} finally { await nav.close(); srv.close(); }
