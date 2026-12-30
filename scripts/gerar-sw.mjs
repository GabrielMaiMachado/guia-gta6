// Gera o service worker com a lista de arquivos do build, para funcionar offline.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const arqs = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
  .map(f => path.relative(dist, path.join(f.parentPath, f.name)).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.woff')).sort();
const h = crypto.createHash('sha256');
for (const f of arqs) h.update(f).update(fs.readFileSync(path.join(dist, f)));
const lista = ['./', ...arqs.filter(f => f !== 'index.html')];
fs.writeFileSync(path.join(dist, 'sw.js'), `const PRE='guia-gta6-',C=PRE+'${h.digest('hex').slice(0, 12)}',L=${JSON.stringify(lista)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(PRE)&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
e.respondWith(caches.open(C).then(c=>c.match(r.mode==='navigate'?'./':r)).then(m=>m||fetch(r)))});
`);
console.log(`Offline: ${lista.length} arquivos.`);
