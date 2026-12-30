// Busca em portugues e ingles, sem acento e com pequenos erros de digitacao.
// So recebe texto neutro: quem chama tira o nome real dos trechos borrados antes.
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palavras = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
const GRUPOS = `carro car veiculo vehicle|arma gun weapon|pistola pistol handgun|revolver|fuzil rifle|escopeta shotgun|submetralhadora smg|metralhadora machinegun|cofre safe|roubo assalto robbery heist|dinheiro money cash grana|carta card|barco boat lancha|aviao plane aircraft|helicoptero helicopter chopper|oculos glasses shades sunglasses|chapeu bone hat cap|mascara mask|capacete helmet|relogio watch|revista magazine|livro book|trofeu trophy conquista achievement|garagem garage|naufragio shipwreck wreck afundado|submarino underwater|mergulho diving scuba|pesca peixe fishing fish|caca hunting|sinuca pool bilhar billiards|minigolfe golf golfe minigolf|tiro shooting|corrida race racing|banco bank|joalheria joia jewelry jewel|penhor pawn|loja store shop|roupa clothes clothing outfit|moto motorcycle bike|cheat trapaca macete|codigo code senha password|perdivel missable|faca knife|jaqueta jacket|camisa camiseta shirt tee|segredo secret|tanque tank|jato jet|musica music|meditacao meditation|acrobacia stunt|salto jump|academia gym|basquete basketball|missao mission|colecionavel collectible|esconderijo hideout|torre tower|hotel motel|fazenda farm|ilha island|praia beach|pantano swamp|farol lighthouse|recompensa reward|requisito requirement|imovel property|tatuagem tattoo|cabana cabin|laboratorio lab`.split('|').map(g => g.split(' '));
const singular = (p: string) => p.replace(/(?<=.{3})(oes|aes)$/, 'ao').replace(/(?<=.{3})s$/, '');
const SIN = new Map<string, string[]>(); for (const g of GRUPOS) for (const p of g) SIN.set(p, g);
// Distancia de edicao, contando letras trocadas de lugar como um erro so.
function dist(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let ant: number[] = [], lin = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) {
      nova[j] = Math.min(lin[j] + 1, nova[j - 1] + 1, lin[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) nova[j] = Math.min(nova[j], ant[j - 2] + 1);
    }
    ant = lin; lin = nova;
  }
  return lin[b.length];
}
export interface Indice<T> { l: { v: T; nome: string; t: string; ps: string[] }[]; vocab: Set<string> }
export function indexar<T>(l: T[], nome: (v: T) => string, resto: (v: T) => string): Indice<T> {
  const vocab = new Set<string>();
  return { l: l.map(v => { const n = norm(nome(v)), t = `${n} ${norm(resto(v))}`, ps = [...new Set(palavras(t))]; ps.forEach(p => vocab.add(p)); return { v, nome: n, t, ps }; }), vocab };
}
// Devolve os que batem com todas as palavras, com os que batem no nome primeiro.
export function buscar<T>({ l, vocab }: Indice<T>, q: string): T[] {
  const termos = palavras(q); if (!termos.length) return l.map(x => x.v);
  const testes = termos.map(t => {
    const s = SIN.get(t) ?? SIN.get(singular(t)), formas = s && new Set(s);
    // Palavra conhecida: vale inteira e no singular, para "car" nao trazer "carta".
    if (formas) return (x: Indice<T>['l'][number]) => x.ps.some(p => formas.has(p) || formas.has(singular(p)));
    if (l.some(x => x.t.includes(t))) return (x: Indice<T>['l'][number]) => x.t.includes(t);
    const max = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0; if (!max) return () => false;
    const perto = new Set([...vocab].filter(p => dist(t, p, max) <= max)); for (const [p, g] of SIN) if (dist(t, p, max) <= max) g.forEach(x => perto.add(x));
    return (x: Indice<T>['l'][number]) => x.ps.some(p => perto.has(p) || perto.has(singular(p)));
  });
  const tq = termos.join(' ');
  const nota = (n: string) => n === tq ? 0 : n.startsWith(tq) ? 1 : termos.every(t => n.includes(t)) ? 2 : 3;
  return l.filter(x => testes.every(f => f(x))).map(x => ({ v: x.v, n: nota(x.nome) })).sort((a, b) => a.n - b.n).map(x => x.v);
}
