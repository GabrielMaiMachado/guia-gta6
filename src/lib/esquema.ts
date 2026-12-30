import { z } from 'zod';
const data = z.iso.date();
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const texto = z.string().trim().min(1);
const citacao = z.strictObject({ fonte: id, url: z.url({ protocol: /^https$/ }) });
const triplo = z.enum(['sim', 'nao', 'divergente']);
const confianca = z.enum(['confirmado', 'nao-confirmado', 'divergente']);

export const REGIOES = ['Vice City e arredores', 'Leonida Keys', 'Port Gellhorn e Kelly County', 'Ambrosia', 'Monte Kalaga e Lummox County', 'Grassrivers', 'Leonard County', 'Leonida inteira', 'Não informada'] as const;
const Regiao = z.enum(REGIOES);
export const PREMIOS = ['dinheiro', 'carro', 'arma', 'roupa', 'trofeu', 'outros'] as const;

export const Item = z.strictObject({
  id, nome: texto, nomeNoJogo: texto.optional(), categoria: id, regiao: Regiao, local: texto.optional(),
  comoChegar: z.array(texto).min(1), desde: texto.nullable(),
  // 1 a 5; 6 = so depois de terminar a historia; null = capitulo nao confirmado (o site esconde). capituloBase: de onde veio o capitulo.
  capitulo: z.number().int().min(1).max(6).nullable(), capituloBase: citacao.optional(),
  perdivel: z.boolean(), prazo: z.strictObject({ marco: id, texto }).nullable(), depois: texto.nullable(),
  // premios: tipos de recompensa, para o filtro. levar: o que o item exige, segundo as fontes.
  recompensa: texto.nullable(), premios: z.array(z.enum(PREMIOS)), levar: z.array(texto).min(1).optional(), contaPara100: triplo, trofeu: triplo, alerta: texto.nullable(),
  // Totais do jogo: meta = quantos os 100% pedem; total = quantos existem. Nao e progresso do jogador.
  progresso: z.strictObject({ meta: z.number().positive(), total: z.number().positive().nullable(), peso: z.number().positive().nullable(), unidade: z.string() }).nullable(),
  soUltimate: z.boolean(), spoiler: z.number().int().min(0).max(2),
  fontes: z.array(citacao).min(1), confianca, divergencias: z.array(texto), verificadoEm: data,
});
const Nota = z.strictObject({ texto, fontes: z.array(citacao).min(1), confianca });
export const Capitulo = z.strictObject({
  numero: z.number().int().min(1).max(5), disponivel: z.boolean(),
  pontoSemVolta: z.strictObject({ missao: texto, texto, dica: texto, fontes: z.array(citacao).min(1) }).nullable(),
  perde: z.array(Nota), depois: z.array(Nota),
});
export const Marco = z.strictObject({ id, capitulo: z.number().int().min(1).max(5), ordem: z.number().int(), titulo: texto, semVolta: z.boolean() });
export const Fonte = z.strictObject({ id, nome: texto, dominio: texto, citaFontes: z.array(id) });
export const Categoria = z.strictObject({ id, nome: texto, status: z.enum(['completo', 'parcial', 'falta']), obs: texto });
export const Novidade = z.strictObject({ id, data, capitulo: z.number().int().min(1).max(5).nullable(), texto });
export const Meta = z.strictObject({ ultimaChecagem: data, versaoJogo: texto, dataVersao: data, fonteVersao: z.url() });
export const IdsAntigos = z.record(id, id);
// Posicao no mapa em metros [leste, norte]. exato=false: so a regiao. foto: arquivo em public/img/lugares.
export const Mapa = z.record(id, z.strictObject({ p: z.tuple([z.number().min(-11400).max(5200), z.number().min(-9800).max(11400)]), exato: z.boolean(), foto: z.string().regex(/^L\d+$/).optional() }));
export const Imagens = z.strictObject({
  fonteModelos: z.url(),
  carros: z.record(z.string(), z.strictObject({ real: texto, autor: texto, licenca: texto, licencaUrl: z.url({ protocol: /^https$/ }), pagina: z.url({ protocol: /^https$/ }) })),
  itens: z.record(id, z.string()),
});
// Lugares uteis e nomes no mapa. id: codigo do lugar na gtadb.org.
const xy = z.tuple([z.number().min(-11800).max(5200), z.number().min(-10500).max(11800)]);
export const Lugares = z.strictObject({
  verificadoEm: data, tipos: z.record(id, texto),
  lugares: z.array(z.strictObject({ id: z.string().regex(/^L\d+$/), tipo: id, nome: texto, p: xy, entra: z.boolean() })),
  nomes: z.array(z.strictObject({ nome: texto, tipo: z.enum(['agua', 'cidade', 'area']), p: xy, z: z.number().min(0).max(7) })),
});
// Formas de ganhar dinheiro. valor: o maximo por vez, em US$, so para ordenar. ver: item do guia com mais detalhes.
export const Dinheiro = z.strictObject({
  verificadoEm: data, resumo: z.array(z.strictObject({ capitulo: z.number().int().min(1).max(6), texto, fontes: z.array(citacao).min(1) })),
  formas: z.array(z.strictObject({ id, nome: texto, capitulo: z.number().int().min(1).max(5), abre: texto.nullable(), como: texto, paga: texto, valor: z.number().positive().nullable(), repete: z.boolean(), ver: id.nullable(), fontes: z.array(citacao).min(1), confianca, divergencia: texto.nullable() })),
});
// O que cada cheat faz. Os codigos ficam nos itens ch-*, um por linha: "Nome: setas. Libera com: ...".
export const Cheats = z.record(texto, texto);
export { CODIGO } from './codigo.ts';
export type TDinheiro = z.infer<typeof Dinheiro>;
export type TLugares = z.infer<typeof Lugares>;
export type TLugar = TLugares['lugares'][number];
export type TNome = TLugares['nomes'][number];
export type TMapa = Record<string, z.infer<typeof Mapa>[string] | undefined>;
export type TImagens = z.infer<typeof Imagens>;
export type TItem = z.infer<typeof Item>;
export type TNota = z.infer<typeof Nota>;
export type TCapitulo = z.infer<typeof Capitulo>;
export type TMarco = z.infer<typeof Marco>;
export type TFonte = z.infer<typeof Fonte>;
export type TCategoria = z.infer<typeof Categoria>;
export type TNovidade = z.infer<typeof Novidade>;
export type TMeta = z.infer<typeof Meta>;
