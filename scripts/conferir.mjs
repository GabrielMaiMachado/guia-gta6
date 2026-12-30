// Confere uma atualizacao antes de publicar: so /data mudou, data de hoje, ids e remocoes.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('..', import.meta.url)), ref = 'origin/main';
const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8' });
const mudou = [...git('diff', '--name-only', ref).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean);
const erros = mudou.filter(f => !f.startsWith('data/')).map(f => `fora de /data: ${f}`);
const hoje = new Date().toLocaleDateString('sv-SE'), ler = f => JSON.parse(fs.readFileSync(raiz + f, 'utf8'));
if (ler('data/meta.json').ultimaChecagem !== hoje) erros.push('data/meta.json: ultimaChecagem nao e de hoje');
const nov = ler('data/novidades.json').map(n => n.id);
for (const n of JSON.parse(git('show', `${ref}:data/novidades.json`))) if (!nov.includes(n.id)) erros.push(`novidade antiga apagada: ${n.id}`);
const lista = r => git('ls-tree', '--name-only', r, 'data/itens/').split('\n').filter(f => f.endsWith('.json')).flatMap(f => JSON.parse(git('show', `${r}:${f}`)));
const velhos = new Map(lista(ref).map(i => [i.id, JSON.stringify(i)]));
const novos = fs.readdirSync(raiz + 'data/itens').filter(f => f.endsWith('.json')).flatMap(f => ler('data/itens/' + f));
console.log(`Corrigidos: ${novos.filter(i => velhos.has(i.id) && velhos.get(i.id) !== JSON.stringify(i)).length}`);
try { execFileSync(process.execPath, ['scripts/validar.mjs', '--contra', ref, ...process.argv.slice(2)], { cwd: raiz, stdio: 'inherit' }); } catch { erros.push('validacao dos dados falhou'); }
if (erros.length) { console.error('REPROVADO\n' + erros.join('\n')); process.exit(1); }
console.log('Atualizacao conferida.');
