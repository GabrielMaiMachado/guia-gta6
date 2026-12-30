// O que fica guardado no aparelho: o capitulo escolhido e a opcao de ver itens sem capitulo (so servem para esconder spoilers) e os marcadores proprios do mapa.
// A chave e o formato vem da versao antiga, que tambem guardava marcacoes ('marcados' e 'contagens').
// O guia nao usa mais essas marcacoes, mas nunca as apaga: tudo o que nao e nosso volta como estava.
export const CHAVE = 'guia-gta6:progresso';
export interface MeuPino { p: [number, number]; texto: string }
export interface Estado { capitulo: number | null; semCapitulo: boolean; pinos: Record<string, MeuPino> }
export const vazio = (): Estado => ({ capitulo: null, semCapitulo: false, pinos: {} });
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function abrir(texto: string): Record<string, unknown> {
  const d: unknown = JSON.parse(texto);
  if (!obj(d) || d.versao !== 1) throw new Error('Este texto não é do guia.');
  return d;
}
function lerPinos(v: unknown) {
  const l: Estado['pinos'] = {};
  if (obj(v)) for (const [k, q] of Object.entries(v)) if (/^m[a-z0-9]+$/.test(k) && obj(q) && Array.isArray(q.p) && q.p.length === 2 && q.p.every(n => typeof n === 'number' && Math.abs(n) <= 16384)) l[k] = { p: [q.p[0], q.p[1]], texto: typeof q.texto === 'string' ? q.texto.slice(0, 80) : '' };
  return l;
}
export function ler(texto: string): Estado {
  const d = abrir(texto), c = d.capitulo as number;
  return { capitulo: Number.isInteger(c) && c >= 1 && c <= 6 ? c : null, semCapitulo: d.semCapitulo === true, pinos: lerPinos(d.pinos) };
}
// Troca so o capitulo e os marcadores no texto que ja estava salvo.
export function gravar(salvo: string | null, e: Estado): string {
  let base: Record<string, unknown> = { versao: 1, marcados: {} }; // a versao antiga exige 'marcados'
  try { if (salvo) base = abrir(salvo); } catch { /* ilegivel: quem carregou ja guardou uma copia */ }
  return JSON.stringify({ ...base, ...e });
}
export const exportar = (e: Estado) => JSON.stringify({ versao: 1, tipo: 'marcadores', pinos: e.pinos });
// Aceita tambem o backup antigo, mas aproveita so os marcadores dele.
export function importar(texto: string): Estado['pinos'] {
  const l = lerPinos(abrir(texto).pinos);
  if (!Object.keys(l).length) throw new Error('Sem marcadores.');
  return l;
}
