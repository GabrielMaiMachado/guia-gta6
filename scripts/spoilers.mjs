import crypto from 'node:crypto';
export const normalizar = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const hash = s => crypto.createHash('sha256').update(normalizar(s)).digest('hex');
// Tira a parte real de [[neutro|real]]: sobra o que aparece na tela sem tocar.
export const visivel = s => s.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$1');
const PROIBIDAS = /\b(morre|morreu|morrem|morte|mortes|assassinad[oa]s?|trai|traiu|traicao|traidor[a]?|finais|epilogo|sobrevive|sobreviveu|suicidio|funeral|enterro)\b/;
export function problemasDeSpoiler(texto, hashes) {
  const v = normalizar(visivel(texto)), p = v.split(' '), achados = [];
  if (/\[\[|\]\]/.test(visivel(texto))) achados.push('marcacao de spoiler malformada');
  if (PROIBIDAS.test(v)) achados.push('palavra que revela historia');
  for (let i = 0; i < p.length; i++) for (let n = 1; n <= 6 && i + n <= p.length; n++)
    if (hashes.has(hash(p.slice(i, i + n).join(' ')))) achados.push('nome sensivel sem borrar');
  return achados;
}
