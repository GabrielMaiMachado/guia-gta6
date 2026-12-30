// Gera o service worker com a lista de arquivos do build, para funcionar offline.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const arqs = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
  .map(f => path.relative(dist, path.join(f.parentPath, f.name)).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.woff')).sort();
// Imagens e mapa ficam em outro cache, que sobrevive as atualizacoes: nao baixam de novo a cada versao.
// Se trocar uma imagem mantendo o nome, mude o numero em MIDIA.
const ehMidia = f => /^(mapa|img)\//.test(f), nucleo = arqs.filter(f => !ehMidia(f)), ordem = f => f.startsWith('mapa/3') ? 2 : f.startsWith('img') ? 1 : 0,
  midia = arqs.filter(f => /^img\/|^mapa\/[0-3]\//.test(f)).sort((a, b) => ordem(a) - ordem(b));
const detalhe = [4, 5].map(z => { const l = {}; for (const f of arqs) { const m = f.match(new RegExp(`^mapa/${z}/(\\d+)-(\\d+)\\.jpg$`)); if (m) (l[m[1]] ??= []).push(+m[2]); } return [z, l]; });
const h = crypto.createHash('sha256');
for (const f of nucleo) h.update(f).update(fs.readFileSync(path.join(dist, f)));
const lista = ['./', ...nucleo.filter(f => f !== 'index.html')];
fs.writeFileSync(path.join(dist, 'detalhe.json'), JSON.stringify(detalhe));
fs.writeFileSync(path.join(dist, 'sw.js'), `const PRE='guia-gta6-',MIDIA='guia-midia-1',C=PRE+'${h.digest('hex').slice(0, 12)}',L=${JSON.stringify(lista)},M=${JSON.stringify(midia)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.startsWith(PRE)&&x!==C)||(x.startsWith('guia-midia-')&&x!==MIDIA)).map(x=>caches.delete(x)))).then(()=>caches.open(MIDIA)).then(async c=>{const s=self.registration.scope,v=new Set(M.map(u=>s+u));for(const r of await c.keys())if(r.url.startsWith(s+'img/')&&!v.has(r.url))await c.delete(r)}).then(()=>self.clients.claim())));
async function guardar(l){const c=await caches.open(MIDIA),tem=new Set((await c.keys()).map(r=>r.url)),f=l.map(u=>new URL(u,self.registration.scope).href).filter(u=>!tem.has(u)),n=f.length;let ruim=0;
const um=async()=>{for(let u;u=f.shift();){try{const r=await fetch(u);if(r.ok)await c.put(u,r);else ruim++}catch{ruim++}}};await Promise.all(Array.from({length:12},um));return{n,ruim}}
self.addEventListener('message',e=>{if(e.data==='midia')e.waitUntil(guardar(M).then(r=>{if(r.n&&!r.ruim)e.source.postMessage('Guia salvo. Já funciona sem internet.')}));
if(e.data==='mapa')e.waitUntil(fetch('detalhe.json').then(r=>r.json()).then(d=>guardar([...M,...d.flatMap(([z,l])=>Object.entries(l).flatMap(([y,xs])=>xs.map(x=>'mapa/'+z+'/'+y+'-'+x+'.jpg')))])).then(r=>e.source.postMessage(r.ruim?'Faltaram partes do mapa. Toque de novo para continuar.':'Mapa completo salvo no aparelho.'),()=>e.source.postMessage('Sem internet para baixar o mapa.')))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
const p=r.url.slice(self.registration.scope.length);
if(/^(mapa|img)\\//.test(p)){e.respondWith(caches.open(MIDIA).then(c=>c.match(r.url).then(m=>m||fetch(r).then(x=>{if(x.ok)e.waitUntil(c.put(r.url,x.clone()));return x}))));return}
e.respondWith(caches.open(C).then(c=>c.match(r.mode==='navigate'?'./':r)).then(m=>m||fetch(r)))});
`);
console.log(`Offline: ${lista.length} arquivos.`);
