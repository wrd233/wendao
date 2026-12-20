// Read-only: derive visit and decision gaps from routes.mjs trace, no prognostic metadata.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=process.argv[2];
assert(file,'path to a route.jsonl (see GUIDANCE.md)');
const rows=readFileSync(file,'utf8').trim().split('\n').map(x=>JSON.parse(x));assert(rows.length);
const seq=new Map();let last=-1;
for(const r of rows){
 assert(r.seed===rows[0].seed&&r.route===rows[0].route&&Number.isSafeInteger(r.worldMs)&&r.worldMs>=last,'seed/route/clock');
 last=r.worldMs;const key=r.life+':'+r.stage[0],g=seq.get(key)??[];g.push(r);seq.set(key,g);
}
const live=new Set(['native-store','original-commit','verified-TowerRun.settle','actual-duel','confirmed-transaction']);
const facts=[...seq.entries()].map(([stage,events])=>{
 const first=events[0],end=events.at(-1),decisions=events.filter(r=>live.has(r.source)&&r.ok!==false);
 const points=[first,...decisions,end],whole=points.slice(1).map((r,i)=>r.worldMs-points[i].worldMs),
       front=points.slice(1).map((r,i)=>r.activeMs-points[i].activeMs);
 return {lifeRealm:stage,firstWorldMs:first.worldMs,firstForegroundMs:first.activeMs,firstAction:decisions[0]?.event??null,
   firstActionMs:decisions[0]?.worldMs??null,actions:decisions.length,maxClockGapMs:Math.max(...whole),maxActiveGapMs:Math.max(...front)};
});
console.log(JSON.stringify({seed:rows[0].seed,route:rows[0].route,events:rows.length,semantics:'observed logged decisions, not human idle time or a universal bound',facts},null,2));
