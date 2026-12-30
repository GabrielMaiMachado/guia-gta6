// O HTML publicado nao pode conter nome de item nem termo sensivel.
import fs from 'node:fs';
import { problemasDeSpoiler } from './spoilers.mjs';
const u = f => new URL(f, import.meta.url);
const html = fs.readFileSync(u('../dist/index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
const p = problemasDeSpoiler(html, new Set(JSON.parse(fs.readFileSync(u('../data/termos-sensiveis.json'), 'utf8')).hashes));
if (p.length) { console.error('REPROVADO: spoiler no HTML'); process.exit(1); }
for (const f of ['sw.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png']) if (!fs.existsSync(u('../dist/' + f))) { console.error('Falta ' + f); process.exit(1); }
console.log('Build conferido.');
