import type { TItem, TCapitulo, TMarco, TFonte, TCategoria, TNovidade, TMeta } from './esquema.ts';
import fontesJson from '../../data/fontes.json';
import categoriasJson from '../../data/categorias.json';
import marcosJson from '../../data/marcos.json';
import capitulosJson from '../../data/capitulos.json';
import novidadesJson from '../../data/novidades.json';
import metaJson from '../../data/meta.json';
import antigosJson from '../../data/ids-antigos.json';
// Os dados ja passaram pelo validador antes do build.
const mods = import.meta.glob('../../data/itens/*.json', { eager: true, import: 'default' });
export const itens = Object.values(mods).flat() as TItem[];
export const fontes = new Map((fontesJson as TFonte[]).map(f => [f.id, f]));
export const categorias = categoriasJson as TCategoria[];
export const marcos = marcosJson as TMarco[];
export const capitulos = capitulosJson as TCapitulo[];
export const novidades = novidadesJson as TNovidade[];
export const meta = metaJson as TMeta;
export const antigos = antigosJson as Record<string, string>;
