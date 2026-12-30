// Rota de coleta: primeiro os perdiveis, na ordem em que se perdem; depois o resto. Sempre para o vizinho mais perto.
import type { TItem } from './esquema.ts';
type P = readonly [number, number];
const DE_PEGAR = new Set(['armas', 'roupas', 'itens-unicos', 'dinheiro', 'colecionaveis', 'easter-eggs', 'veiculos']);
// Receptadores (rec-) compram coisas: nao ha o que pegar la.
export const naColeta = (i: TItem) => !i.id.startsWith('rec-') && i.premios.length > 0 && (DE_PEGAR.has(i.categoria) || i.perdivel);
const d = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function vizinhos(l: TItem[], de: P | null, p: (i: TItem) => P) {
  if (!l.length) return [];
  // Sem ponto de partida, comeca na ponta mais ao norte.
  const resta = [...l], r: TItem[] = []; let aqui = de ?? p(l.reduce((a, b) => p(b)[1] > p(a)[1] ? b : a));
  while (resta.length) { let m = 0; resta.forEach((x, k) => { if (d(aqui, p(x)) < d(aqui, p(resta[m]))) m = k; }); const [x] = resta.splice(m, 1); r.push(x); aqui = p(x); }
  // Desfaz cruzamentos: inverte um trecho sempre que isso encurta o total.
  const ant = (k: number) => k ? p(r[k - 1]) : de;
  for (let v = 0, mudou = true; mudou && v < 30; v++) { mudou = false;
    for (let a = 0; a < r.length - 1; a++) for (let b = a + 1; b < r.length; b++) {
      const x = ant(a), y = r[b + 1] && p(r[b + 1]), antes = (x ? d(x, p(r[a])) : 0) + (y ? d(p(r[b]), y) : 0), depois = (x ? d(x, p(r[b])) : 0) + (y ? d(p(r[a]), y) : 0);
      if (depois < antes - 1) { r.splice(a, b - a + 1, ...r.slice(a, b + 1).reverse()); mudou = true; }
    } }
  return r;
}
export function rotaDeColeta(l: TItem[], p: (i: TItem) => P, prazo: (i: TItem) => number) {
  const r: TItem[] = [], fim = () => r.length ? p(r[r.length - 1]) : null, chave = (i: TItem) => i.capitulo! * 1000 + prazo(i);
  const perd = l.filter(i => i.prazo);
  for (const k of [...new Set(perd.map(chave))].sort((a, b) => a - b)) r.push(...vizinhos(perd.filter(i => chave(i) === k), fim(), p));
  r.push(...vizinhos(l.filter(i => !i.prazo), fim(), p));
  return r;
}
