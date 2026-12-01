// Usage: node smoke-diff.mjs base.json after.json
import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const key = (p) => `${p.market} ${p.page}`;
const bm = new Map(b.pages.map((p) => [key(p), p]));
let n = 0;
for (const p of a.pages) {
  const q = bm.get(key(p));
  const lines = [];
  if (!q) lines.push('  missing in after');
  else {
    for (const f of ['status', 'title', 'h1', 'hydrated', 'productCards', 'error'])
      if (p[f] !== q[f]) lines.push(`  ${f}: ${JSON.stringify(p[f])} -> ${JSON.stringify(q[f])}`);
    const cp = (x) => JSON.stringify(x.cartPanel ?? null);
    if (cp(p) !== cp(q)) lines.push(`  cartPanel: ${cp(p)} -> ${cp(q)}`);
    const sa = new Set(p.signature), sb = new Set(q.signature);
    for (const s of sa) if (!sb.has(s)) lines.push(`  only in base: ${s}`);
    for (const s of sb) if (!sa.has(s)) lines.push(`  only in after: ${s}`);
  }
  console.log(`${key(p)}: ${lines.length ? '' : 'ok'}`);
  lines.forEach((l) => console.log(l));
  n += lines.length;
}
for (const p of b.pages) if (!a.pages.some((x) => key(x) === key(p))) { console.log(`${key(p)}: missing in base`); n++; }
console.log(n ? `DIFFERENCES: ${n}` : 'IDENTICAL');
