// Mapa interativo. Carregado so quando a tela Mapa abre.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { TItem } from './esquema.ts';
import { BASE, icone, ponto, CC } from './visual.ts';

const crs = L.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1 / 32, 512, -1 / 32, 512) }) as L.CRS;
const Blocos = L.TileLayer.extend({ getTileUrl: (c: L.Coords) => `${BASE}mapa/${c.z}/${c.y}-${c.x}.jpg` }) as unknown as new (u: string, o: L.TileLayerOptions) => L.TileLayer;
const ll = ([x, y]: number[]) => L.latLng(y, x);
let ultima: { c: L.LatLng; z: number } | null = null;

export function criar(el: HTMLElement, op: { itens: () => TItem[]; feito: (i: TItem) => boolean; abrir: (l: TItem[]) => void }) {
  const m = L.map(el, { crs, minZoom: 0, maxZoom: 7, zoomSnap: .5, zoomControl: false, attributionControl: false, maxBoundsViscosity: .8, maxBounds: L.latLngBounds([-10500, -11800], [11800, 5200]) });
  L.control.attribution({ prefix: false, position: 'bottomleft' }).addAttribution(`Mapa: <a href="https://map.gtadb.org" target="_blank" rel="noopener">gtadb.org</a>, <a href="${CC}" target="_blank" rel="noopener">CC BY 4.0</a>`).addTo(m);
  new Blocos('', { minZoom: 0, maxZoom: 7, maxNativeZoom: 5, noWrap: true, bounds: L.latLngBounds([-9800, -11400], [11400, 5200]), errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' }).addTo(m);
  const camada = L.layerGroup().addTo(m);
  // Junta pinos que ficariam um em cima do outro neste zoom.
  function pinos() {
    camada.clearLayers();
    const z = m.getZoom(), grupos: { p: L.Point; l: TItem[] }[] = [];
    for (const i of op.itens()) {
      const g = ponto(i); if (!g) continue;
      const p = m.project(ll(g.p), z), perto = grupos.find(q => Math.abs(q.p.x - p.x) < 34 && Math.abs(q.p.y - p.y) < 34);
      if (perto) perto.l.push(i); else grupos.push({ p, l: [i] });
    }
    for (const g of grupos) {
      const n = g.l.length, falta = g.l.filter(i => !op.feito(i)).length, i = g.l[0], cats = new Set(g.l.map(x => x.categoria));
      const perde = g.l.some(x => x.perdivel && !op.feito(x)), aprox = g.l.every(x => !ponto(x)!.exato);
      L.marker(m.unproject(g.p, z), { title: n > 1 ? `${n} itens` : undefined, alt: n > 1 ? `${n} itens` : 'Item', icon: L.divIcon({ className: '', iconSize: [38, 38], html: `<span class="pino solto${falta ? '' : ' ok'}${perde ? ' perde' : ''}${aprox ? ' aprox' : ''}">${n > 1 && cats.size > 1 ? `<b>${n}</b>` : icone(i.categoria) + (n > 1 ? `<em>${n}</em>` : '')}</span>` }) })
        .on('click', () => {
          const caixa = L.latLngBounds(g.l.map(x => ll(ponto(x)!.p)));
          if (n > 8 && m.getZoom() < 5 && !caixa.getNorthEast().equals(caixa.getSouthWest())) m.fitBounds(caixa.pad(.3), { maxZoom: m.getZoom() + 2 }); else op.abrir(g.l);
        }).addTo(camada);
    }
  }
  m.on('zoomend', pinos).on('moveend', () => { ultima = { c: m.getCenter(), z: m.getZoom() }; });
  const tudo = () => m.fitBounds(L.latLngBounds([-7800, -8900], [9800, 2300]), { paddingTopLeft: [0, 50] });
  if (ultima) m.setView(ultima.c, ultima.z); else tudo();
  pinos();
  return { pinos, tudo, ir: (i: TItem) => { const g = ponto(i); if (g) { m.setView(ll(g.p), g.exato ? 5 : 3, { animate: false }); pinos(); } }, fim: () => m.remove() };
}
