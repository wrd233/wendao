// A real negative encountered during the study. No input is replaced to manufacture twenty cases.
import assert from 'node:assert/strict'
import {specimens,E,get,reset} from './specimens.mjs'
import {tapeFor,seedFor,round,sha} from './protocol.mjs'
const {g,p}=specimens(0,'post').local.get('fan'),rows=[]
for(const rep of [5,19]){
 reset(g);const setup=get().beginInk(p,54);assert(setup&&get().launchInk(setup))
 const a=E.createArena(setup),seed=seedFor('public',54,'occasional',rep),t=tapeFor(seed,'occasional'),positions=[]
 let i=0
 while(a.status==='running'){
  while(t[i]?.tick===a.tick+1)E.queueInput(a,t[i++].input)
  E.stepArena(a)
  if([1,12,24,48,96,144,200,300,400,500].includes(a.tick))positions.push({tick:a.tick,x:a.player.x,y:a.player.y})
 }
 const z=E.inkResult(a);rows.push({rep,seed,positions,used:i,applied:t.slice(0,i),won:z.won,ticks:z.ticks,hp:z.hp,logic:sha(a.log)})
}
const [a,b]=rows,xy=r=>[r.x,r.y],twelve=r=>r.positions.find(p=>p.tick===12)
assert.deepEqual(xy(twelve(a)).map(round),xy(twelve(b)).map(round))
assert.notDeepEqual(xy(twelve(a)),xy(twelve(b)))
assert.notEqual(sha(a.applied),sha(b.applied));assert.notEqual(a.logic,b.logic)
const distances=a.positions.flatMap(p=>{const q=b.positions.find(s=>s.tick===p.tick);return q?[{tick:p.tick,worldUnits:Math.hypot(p.x-q.x,p.y-q.y)}]:[]})
assert(distances.some(v=>v.worldUnits>.1),'differences did not produce materially separate local paths')
console.log(JSON.stringify({scope:'the distinct controls originally conflated by 4-decimal position rounding',rows,distances}))
