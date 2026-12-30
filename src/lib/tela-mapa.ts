// Mapa interativo. Carregado so quando a tela Mapa abre. Aqui so ha desenho: as regras ficam em app.ts.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { TItem, TLugar, TNome } from './esquema.ts';
import type { MeuPino } from './aparelho.ts';
import { BASE, icone, ponto, CC } from './visual.ts';

const crs = L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1 / 32, 512, -1 / 32, 512) }) as L.CRS;
const Blocos = L.TileLayer.extend({ getTileUrl: (c: L.Coords) => `${BASE}mapa/${c.z}/${c.y}-${c.x}.jpg` }) as unknown as new (u: string, o: L.TileLayerOptions) => L.TileLayer;
const ll = (p: readonly number[]) => L.latLng(p[1], p[0]);
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
let ultima: { c: L.LatLng; z: number } | null = null;

interface Opcoes {
  itens: () => TItem[]; lugares: (z: number) => TLugar[]; nomes: () => TNome[]; meus: () => [string, MeuPino][];
  abrir: (l: TItem[]) => void; lugar: (l: TLugar) => void; meu: (id: string) => void; segurar: (p: [number, number]) => void; moveu: (caixa: number[]) => void; larga: boolean; vazio: () => void;
}
export function criar(el: HTMLElement, op: Opcoes) {
  const m = L.map(el, { crs, minZoom: 0, maxZoom: 7, zoomSnap: .5, zoomControl: false, attributionControl: false, maxBoundsViscosity: .8, maxBounds: L.latLngBounds([-10500, -11800], [11800, 5200]) });
  L.control.attribution({ prefix: false, position: 'bottomleft' }).addAttribution(`Mapa: <a href="https://map.gtadb.org" target="_blank" rel="noopener">gtadb.org</a>, <a href="${CC}" target="_blank" rel="noopener">CC BY 4.0</a>`).addTo(m);
  new Blocos('', { minZoom: 0, maxZoom: 7, maxNativeZoom: 5, noWrap: true, bounds: L.latLngBounds([-9800, -11400], [11400, 5200]), errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' }).addTo(m);
  m.createPane('nomes').style.zIndex = '450';
  const cNomes = L.layerGroup().addTo(m), cRota = L.layerGroup().addTo(m), camada = L.layerGroup().addTo(m), cSel = L.layerGroup().addTo(m);
  let paradas: TItem[] = [], ocupado: number[][] = [];

  function nomes() {
    cNomes.clearLayers(); const z = m.getZoom(), area = m.getBounds().pad(.1), caixas: number[][] = [...ocupado];
    for (const n of op.nomes()) {
      if (n.z > z + .4 || !area.contains(ll(n.p))) continue;
      const p = m.project(ll(n.p), z), l = Math.min(n.nome.length * 7.5, 110) / 2 + 6, a = n.nome.length > 15 ? 20 : 12;
      // Desvia um pouco de pinos e de outros nomes. Sem espaco, espera o proximo zoom.
      const c = [0, 26, -26, 44, -44].map(d => [p.x - l, p.y + d - a, p.x + l, p.y + d + a]).find(c => !caixas.some(q => c[0] < q[2] && c[2] > q[0] && c[1] < q[3] && c[3] > q[1]));
      if (!c) continue; caixas.push(c);
      L.marker(m.unproject([p.x, (c[1] + c[3]) / 2], z), { pane: 'nomes', interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="nome ${n.tipo}">${esc(n.nome)}</span>` }) }).addTo(cNomes);
    }
  }
  function pinos() {
    camada.clearLayers(); ocupado = [];
    const z = m.getZoom(), area = m.getBounds().pad(.15);
    for (const l of op.lugares(z)) if (area.contains(ll(l.p)))
      L.marker(ll(l.p), { title: l.nome, alt: l.nome, zIndexOffset: -1000, icon: L.divIcon({ className: 'ponto-lugar', iconSize: [30, 30], html: `<span class="servico">${icone('l-' + l.tipo)}</span>` }) }).on('click', () => op.lugar(l)).addTo(camada);
    // Junta pinos que ficariam um em cima do outro neste zoom.
    const grupos: { p: L.Point; l: TItem[] }[] = [], naRota = new Set(paradas);
    for (const i of op.itens()) {
      const g = ponto(i); if (!g || naRota.has(i)) continue;
      const p = m.project(ll(g.p), z), perto = grupos.find(q => Math.abs(q.p.x - p.x) < 34 && Math.abs(q.p.y - p.y) < 34);
      if (perto) perto.l.push(i); else grupos.push({ p, l: [i] });
    }
    for (const g of grupos) {
      const onde = m.unproject(g.p, z); if (!area.contains(onde)) continue;
      ocupado.push([g.p.x - 18, g.p.y - 18, g.p.x + 18, g.p.y + 18]);
      const n = g.l.length, i = g.l[0], cats = new Set(g.l.map(x => x.categoria));
      const perde = g.l.some(x => x.perdivel), aprox = g.l.every(x => !ponto(x)!.exato), nome = n > 1 ? `${n} itens` : 'Item';
      L.marker(onde, { title: nome, alt: nome, icon: L.divIcon({ className: 'ponto-item', iconSize: [38, 38], html: `<span class="pino solto${perde ? ' perde' : ''}${aprox ? ' aprox' : ''}">${n > 1 && cats.size > 1 ? `<b>${n}</b>` : icone(i.categoria) + (n > 1 ? `<em>${n}</em>` : '')}</span>` }) })
        .on('click', () => {
          const caixa = L.latLngBounds(g.l.map(x => ll(ponto(x)!.p)));
          if (n > 6 && m.getZoom() < 5 && !caixa.getNorthEast().equals(caixa.getSouthWest())) m.fitBounds(caixa.pad(.3), { maxZoom: m.getZoom() + 2 }); else op.abrir(g.l);
        }).addTo(camada);
    }
    paradas.forEach((i, k) => L.marker(ll(ponto(i)!.p), { title: `Parada ${k + 1}`, alt: `Parada ${k + 1}`, zIndexOffset: 500, icon: L.divIcon({ className: 'ponto-item', iconSize: [38, 38], html: `<span class="pino solto parada"><b>${k + 1}</b></span>` }) }).on('click', () => op.abrir([i])).addTo(camada));
    for (const [id, q] of op.meus()) L.marker(ll(q.p), { title: q.texto || 'Meu marcador', alt: q.texto || 'Meu marcador', zIndexOffset: 400, icon: L.divIcon({ className: 'ponto-meu', iconSize: [34, 42], iconAnchor: [17, 40], html: `<span class="bandeira">${icone('bandeira')}</span>` }) }).on('click', () => op.meu(id)).addTo(camada);
  }
  const redesenhar = () => { pinos(); nomes(); const b = m.getBounds(); op.moveu([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]); };
  m.on('moveend', () => { ultima = { c: m.getCenter(), z: m.getZoom() }; redesenhar(); });
  m.on('contextmenu', e => op.segurar([Math.round(e.latlng.lng), Math.round(e.latlng.lat)]));
  m.on('click', () => op.vazio());
  const tudo = () => { m.fitBounds(L.latLngBounds([-7800, -8900], [9800, 2300]), { paddingTopLeft: [0, op.larga ? 0 : 90] }); };
  if (ultima) m.setView(ultima.c, ultima.z); else tudo();
  redesenhar();
  return {
    pinos, redesenhar, tudo, fim: () => { m.remove(); },
    centro: () => { const c = m.getCenter(); return [Math.round(c.lng), Math.round(c.lat)] as [number, number]; },
    zoom: (d: number) => { m.setZoom(m.getZoom() + d); },
    // Deixa o ponto no terco de cima, porque a previa cobre a parte de baixo.
    ir: (p: readonly number[], z: number) => { const q = m.project(ll(p), z).add([0, op.larga ? 0 : m.getSize().y * .14]); m.setView(m.unproject(q, z), z, { animate: false }); },
    caixa: (l: (readonly number[])[]) => { m.fitBounds(L.latLngBounds(l.map(ll)).pad(.12), { paddingTopLeft: [10, op.larga ? 10 : 110], paddingBottomRight: [10, op.larga ? 10 : Math.round(m.getSize().y * .36)], maxZoom: 5, animate: false }); },
    marcar: (p: readonly number[] | null) => { cSel.clearLayers(); if (p) L.marker(ll(p), { interactive: false, keyboard: false, zIndexOffset: -2000, icon: L.divIcon({ className: '', iconSize: [58, 58], html: '<span class="alvo"></span>' }) }).addTo(cSel); },
    rota: (de: readonly number[] | null, l: TItem[]) => {
      paradas = l; cRota.clearLayers();
      if (de && l.length) { const t = [ll(de), ...l.map(i => ll(ponto(i)!.p))]; L.polyline(t, { color: '#071820', weight: 9, opacity: .85, interactive: false }).addTo(cRota); L.polyline(t, { color: '#ffc83d', weight: 3, dashArray: '10 10', interactive: false }).addTo(cRota); }
      pinos();
    },
  };
}
