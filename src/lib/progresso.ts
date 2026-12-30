// Progresso do jogador. Regra: nada aqui apaga marcacao que o jogador nao desmarcou.
// Ids que o guia nao conhece mais ficam guardados.
export const CHAVE = 'guia-gta6:progresso';
export interface MeuPino { p: [number, number]; texto: string }
export interface Estado { versao: 1; pinos: Record<string, MeuPino>; capitulo: number | null; marcados: Record<string, string>; contagens: Record<string, number> }
export const vazio = (): Estado => ({ versao: 1, capitulo: null, marcados: {}, contagens: {}, pinos: {} });
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function ler(texto: string): Estado {
  const d: unknown = JSON.parse(texto);
  if (!obj(d) || d.versao !== 1 || !obj(d.marcados)) throw new Error('Este texto não é um progresso do guia.');
  const e = vazio();
  if (Number.isInteger(d.capitulo) && (d.capitulo as number) >= 1 && (d.capitulo as number) <= 6) e.capitulo = d.capitulo as number;
  for (const [k, v] of Object.entries(d.marcados)) if (/^[a-z0-9-]+$/.test(k) && typeof v === 'string') e.marcados[k] = v;
  if (obj(d.contagens)) for (const [k, v] of Object.entries(d.contagens)) if (/^[a-z0-9-]+$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) e.contagens[k] = v;
  // Backups antigos nao tem marcadores proprios.
  if (obj(d.pinos)) for (const [k, v] of Object.entries(d.pinos)) if (/^m[a-z0-9]+$/.test(k) && obj(v) && Array.isArray(v.p) && v.p.length === 2 && v.p.every(n => typeof n === 'number' && Math.abs(n) <= 16384)) e.pinos[k] = { p: [v.p[0], v.p[1]], texto: typeof v.texto === 'string' ? v.texto.slice(0, 80) : '' };
  return e;
}
export function migrar(e: Estado, antigos: Record<string, string>): Estado {
  for (const [de, para] of Object.entries(antigos)) {
    if (e.marcados[de] && !e.marcados[para]) e.marcados[para] = e.marcados[de];
    if (e.contagens[de] !== undefined && e.contagens[para] === undefined) e.contagens[para] = e.contagens[de];
  }
  return e;
}
// Importar soma: o que ja estava marcado continua marcado.
export function juntar(a: Estado, b: Estado): Estado {
  const contagens = { ...a.contagens };
  for (const [k, v] of Object.entries(b.contagens)) contagens[k] = Math.max(v, contagens[k] ?? 0);
  return { versao: 1, capitulo: a.capitulo ?? b.capitulo, marcados: { ...b.marcados, ...a.marcados }, contagens, pinos: { ...b.pinos, ...a.pinos } };
}
