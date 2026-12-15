/** Derive metrics from the preserved raw JSON without rounding it first. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const r = JSON.parse(readFileSync(process.argv[2], 'utf8'));
assert(!r.failure, r.failure);
const endpoint = (rows, n) => rows.length ? rows[Math.min(rows.length-1, Math.ceil(n*rows.length)-1)] : null;
function distribution(values) {
  const rows = values.filter(x=>Number.isFinite(x) && x >= 0).sort((a,b)=>a-b);
  const middle = (rows.length - 1) / 2;
  const p50 = rows.length ? (rows[Math.floor(middle)] + rows[Math.ceil(middle)]) / 2 : null;
  return { n:rows.length, min:rows[0] ?? null, p50, p90:endpoint(rows,0.9), max:rows.at(-1) ?? null };
}
const group = new Map();
for (const x of r.rows) {
  const key = [x.version, x.name, x.route, x.delay].join(',');
  if (!group.has(key)) group.set(key, []);
  group.get(key).push(x);
}
const categories = { js:/\.js$/, css:/\.css$/, images:/\.(svg|webp|png|jpe?g|avif|ico)$/ };
const out = { ...r, rows: undefined, stats: {} };
for (const [key, rows] of group) {
  assert.equal(rows.length,r.pairs,key);
  const noAction = rows[0].route === 'fresh' || rows[0].route === 'advanced';
  const f = fn => distribution(rows.map(fn));
  const time = (field, start) => f(x => x[field] > 0 && (!start || x[start] > 0) ? Math.max(0,x[field] - (start ? x[start] : 0)) : null);
  const sum = (x, pattern, landmark, field) => x.resources.filter(p => p.end <= landmark+1 && p.transfer && pattern.test(p.path))
      .reduce((total,p)=>total+p[field],0);
  const data = out.stats[key] = {
    seat:time('seat'), fcp:time('fcp'),
    ...(noAction ? { art:time('art'), cold:{} } : {
      mounted:time('mounted','interaction'), interactive:time('scene','interaction'), settledFromNavigation:time('scene'),
      bytesBeforeClick:f(x=>sum(x,/./,x.interaction,'encoded')),
    }),
    longTasksToSeat:f(x=>x.tasks.filter(t=>t[0] <= x.seat).length),
  };
  if (noAction) {
    for (const [category, pattern] of Object.entries(categories))
      data.cold[category] = {
        encodedToSeat:f(x=>sum(x,pattern,x.seat,'encoded')),
        encodedToArt:f(x=>sum(x,pattern,x.art,'encoded')),
        wireToArt:f(x=>sum(x,pattern,x.art,'transfer')),
        decodedToArt:f(x=>sum(x,pattern,x.art,'decoded')),
      };
    data.cold.firstModulesAt = f(x=>Math.min(...x.resources.filter(t=>/\/(?:mount|world-data|world-rules|world-core)(?:-|\.)/.test(t.path)).map(t=>t.start)));
  }
}
console.log(JSON.stringify(out,null,2));
