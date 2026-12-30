// Uso: node scripts/termo.mjs "Nome sensivel"
import fs from 'node:fs';
import { hash } from './spoilers.mjs';
const arq = new URL('../data/termos-sensiveis.json', import.meta.url);
const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
for (const t of process.argv.slice(2)) d.hashes.push(hash(t));
d.hashes = [...new Set(d.hashes)].sort();
fs.writeFileSync(arq, JSON.stringify(d, null, 2) + '\n');
console.log(`${d.hashes.length} termos protegidos`);
