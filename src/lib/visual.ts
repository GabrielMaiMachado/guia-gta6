// Icones, recortes do mapa e fotos usados nas telas.
import { CarFront, CircleDollarSign, Crosshair, Egg, Gamepad2, Gem, ListChecks, MapPin, Percent, Shirt, Star, Target, Trophy, UserRound, Vault, Warehouse, House, BookOpen, Map as Mapa, Settings2, Search, X, LocateFixed, Bike, Plane, Ship, Paintbrush, Scissors, PenTool, Fuel, ShoppingBasket, Utensils, Beer, Music, HandCoins, Watch, Smartphone, Landmark, Cross, Shield, TrainFront, Anchor, Gift, Wrench, Flag, Layers, Plus, Minus, Route, TriangleAlert, Link2, Navigation, Trash2, Camera, ChevronLeft, ChevronRight, type IconNode } from 'lucide';
import type { TItem } from './esquema.ts';
import { mapa, imagens } from './dados.ts';

const NOS: Record<string, IconNode> = {
  'requisitos-100': Percent, preparacao: ListChecks, 'missoes-secundarias': UserRound, atividades: Target, colecionaveis: Gem, armas: Crosshair, roupas: Shirt,
  'itens-unicos': Star, dinheiro: CircleDollarSign, roubos: Vault, veiculos: CarFront, 'easter-eggs': Egg, imoveis: Warehouse, trofeus: Trophy, cheats: Gamepad2,
  pino: MapPin, inicio: House, guia: BookOpen, mapa: Mapa, garagem: CarFront, ajustes: Settings2, busca: Search, fechar: X, centro: LocateFixed, moto: Bike, aviao: Plane, barco: Ship,
  'l-armas': Crosshair, 'l-oficina': Wrench, 'l-pintura': Paintbrush, 'l-roupa': Shirt, 'l-cabelo': Scissors, 'l-tatuagem': PenTool, 'l-posto': Fuel, 'l-mercado': ShoppingBasket, 'l-comida': Utensils, 'l-bebida': Beer, 'l-noite': Music, 'l-penhor': HandCoins, 'l-joias': Watch, 'l-eletronicos': Smartphone, 'l-banco': Landmark, 'l-hospital': Cross, 'l-policia': Shield, 'l-transporte': TrainFront, 'l-marina': Anchor, 'l-lembranca': Gift, 'l-marco': Camera,
  alerta: TriangleAlert, elo: Link2, presente: Gift,
  bandeira: Flag, camadas: Layers, mais: Plus, menos: Minus, rota: Route, perto: Navigation, apagar: Trash2, antes: ChevronLeft, depois: ChevronRight,
};
export const icone = (n: string) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(NOS[n] ?? MapPin).map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;

export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const ponto = (i: TItem) => mapa[i.id];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/* ---------- mapa: 32768 m de lado, blocos de 256 px, nivel 0 = 4x4 blocos ---------- */
export const noMapa = ([x, y]: number[], z: number) => { const m = 1024 * 2 ** z / 32768; return [(x + 16384) * m, (16384 - y) * m] as const; };
// Recorte parado do mapa, centrado no ponto. Cobre meiaL x meiaA pixels para cada lado.
export function recorte(centro: number[], z: number, meiaL: number, meiaA: number, pinos: string) {
  const [cx, cy] = noMapa(centro, z), n = 4 * 2 ** z; let b = '';
  for (let y = Math.floor((cy - meiaA) / 256); y <= Math.floor((cy + meiaA) / 256); y++)
    for (let x = Math.floor((cx - meiaL) / 256); x <= Math.floor((cx + meiaL) / 256); x++) {
      if (x + 1 < n * .15 || x > n * .66 || y + 1 < n * .15 || y > n * .8) continue;
      b += `<img src="${BASE}mapa/${z}/${y}-${x}.jpg" alt="" width="256" height="256" loading="lazy" decoding="async" style="left:${Math.round(x * 256 - cx)}px;top:${Math.round(y * 256 - cy)}px">`;
    }
  return `<div class="recorte"><div class="blocos">${b}</div><div class="pinos">${pinos}</div></div>`;
}
export const pino = (p: number[], centro: number[], z: number, cat: string, classe = '') => { const a = noMapa(p, z), c = noMapa(centro, z); return `<span class="pino ${classe}" style="left:${Math.round(a[0] - c[0])}px;top:${Math.round(a[1] - c[1])}px">${icone(cat)}</span>`; };
export function miniMapa(i: TItem) {
  const g = ponto(i); if (!g) return '';
  const z = g.exato ? 4 : 2;
  return `<a class="mini" href="#/mapa/${i.id}" aria-label="Abrir no mapa">${recorte(g.p, z, 340, 90, g.exato ? pino(g.p, g.p, z, i.categoria) : '<span class="zona"></span>')}<span class="legenda">${g.exato ? 'Abrir no mapa' : 'Posição aproximada. Abrir no mapa'}</span></a>`;
}

/* ---------- fotos ---------- */
export interface Foto { src: string; alt: string; credito: string; curto: string }
export const CC = 'https://creativecommons.org/licenses/by/4.0/';
export function foto(i: TItem): Foto | null {
  const k = imagens.itens[i.id], c = k ? imagens.carros[k] : undefined;
  if (c) return { src: `${BASE}img/carros/${k}.webp`, alt: `Foto de ${c.real}`, curto: c.real,
    credito: `Carro real que inspirou o modelo: <b>${esc(c.real)}</b>. A pintura no jogo é outra. <a href="${esc(c.pagina)}" target="_blank" rel="noopener noreferrer">Foto: ${esc(c.autor)}</a>, <a href="${esc(c.licencaUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.licenca)}</a>, recortada.`.replace('Carro real', i.recompensa?.startsWith('Carro') ? 'Carro real' : 'Veículo real') };
  const f = mapa[i.id]?.foto;
  return f ? { src: `${BASE}img/lugares/${f}.webp`, alt: 'Foto do lugar no jogo', curto: 'O lugar no jogo', credito: `O lugar no jogo. Foto: <a href="https://map.gtadb.org" target="_blank" rel="noopener noreferrer">gtadb.org</a>, <a href="${CC}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, recortada.` } : null;
}
export const tipoVeiculo = (i: TItem) => { const r = i.recompensa ?? ''; return /^(Moto)/.test(r) ? 'moto' : /Barco/.test(r) ? 'barco' : /Avi|Heli|Hidro|Caça|jato/i.test(r) ? 'aviao' : 'veiculos'; };
