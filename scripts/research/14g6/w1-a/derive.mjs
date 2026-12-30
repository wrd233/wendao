// Disjoint counts: first eligibility for a node, first system ever, and a UI popup
// are three different things. All values below derive from the engine replay.
import { readFileSync } from 'node:fs';
import { strict as a } from 'node:assert';
const data = JSON.parse(readFileSync(process.argv[2] || 'docs/design/14g6/w1-a/density.json','utf8'));
const spec = Object.fromEntries(data.registry.map(n => [n.id,n]));
const round = x => Math.round(x*100)/100;
const bands = Array.from({length:12}, (_,i)=>{
  const lo=i*50+1, hi=lo+49, rows=data.byFloor.filter(r=>r.floor>=lo && r.floor<=hi);
  return {lo,hi,nominal:rows.flatMap(r=>r.nominal).length,pairedFirst:rows.flatMap(r=>r.first).length,teasers:rows.flatMap(r=>r.firstTeaser).length};
});
const profiles=data.profiles.map(p=>{
  const systemFirsts=new Map();
  for(const e of p.firstUnlocks) if(!systemFirsts.has(spec[e.id].system)) systemFirsts.set(spec[e.id].system,e.wallSec);
  const hours=p.hourlyNonzero.map(h=>({
    hour:h.hour,nodes:h.count,distinctSystemsTouched:h.systems,
    firstEverSystems:[...systemFirsts].filter(([,t])=>Math.min(167,Math.floor(t/3600))===h.hour).map(([s])=>s),
    strongEligible:h.T1,ids:h.ids
  }));
  const firstAfter120=p.firstUnlocks.find(e=>e.wallSec>7200)??null;
  const lastBefore120=p.firstUnlocks.filter(e=>e.wallSec<=7200).at(-1);
  const first120=p.snapshots.find(s=>s.label==='120m');
  const firstAwake=p.snapshots.find(s=>s.label==='首夜8h未花');
  const next15=p.snapshots.find(s=>s.label==='醒后15m');
  const ready=p.T1readyFromEligible.map(r=>({id:r.id,eligible:r.unlockedAt,actionable:r.eligibleAt,waitSec:r.eligibleAt===null?null:round(r.eligibleAt-r.unlockedAt),alreadyMastered:r.mastered}));
  a.equal(new Set(p.firstUnlocks.map(e=>e.id)).size,p.firstUnlocks.length);
  a.equal(hours.reduce((n,h)=>n+h.firstEverSystems.length,0),systemFirsts.size);
  a.ok(hours.some(h=>h.nodes>=4 && h.firstEverSystems.length>=4));
  a.equal(first120.floor,firstAwake.floor);
  a.equal(first120.seen,firstAwake.seen);
  a.equal(firstAwake.activeSec,first120.activeSec);
  return {strategy:p.strategy,allNodesByD7:p.firstUnlocks.length,uniqueSystemsByD7:systemFirsts.size,byHour:hours,
    fourPlusNodeHours:hours.filter(h=>h.nodes>=4).map(h=>h.hour),fourPlusFirstEverSystemHours:hours.filter(h=>h.firstEverSystems.length>=4).map(h=>h.hour),
    days:p.days.map(({day,newNodes},i)=>({day,newNodes,firstEverSystems:hours.filter(h=>h.hour>=i*24&&h.hour<(i+1)*24).flatMap(h=>h.firstEverSystems).length})),
    at120:{lastBefore120,firstAfter120,minutesAlreadyQuietBeforeBed:round((7200-lastBefore120.wallSec)/60),
      beyond120WallMinutes:firstAfter120?round((firstAfter120.wallSec-7200)/60):null,
      beyond120ActiveMinutes:firstAfter120?round((firstAfter120.activeSec-7200)/60):null,
      awake15FloorGain:next15.floor-firstAwake.floor,awake15NewNodes:next15.seen-firstAwake.seen},
    ready,reportedLegacyFirsts:p.firstUnlocks.filter(e=>e.reason==='legacy').map(e=>({id:e.id,floor:e.floor,wallSec:e.wallSec})),
    mainQuestCoverage:[...new Set(p.snapshots.map(s=>s.quest))],
    naturalWaveFloorByVisit:p.snapshots.map(({label,wallSec,activeSec,floor,realm,seen})=>({label,wallSec,activeSec,floor,realm,seen}))
  };
});
a.equal(data.registry.length,43);a.equal(data.registry.filter(n=>n.unlockStage>600).length,1);
a.equal(bands.reduce((n,b)=>n+b.nominal,0)+data.byFloor.find(r=>r.floor===0).nominal.length,42);
console.log(JSON.stringify({schema:'14g6-disclosure-signals/1',bands,profiles},null,2));
