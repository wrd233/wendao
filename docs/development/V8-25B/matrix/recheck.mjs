// Reissue counterfactuals from the final checkout. Every cell, not just hand-picked victories.
// --all replays every recorded paired input; default replays a declared, fixed 1/20 fraction.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {specimens,E,reset,get} from './specimens.mjs'
import {tiers,sha,tapeFor,round} from './protocol.mjs'
const dest=resolve(process.argv[2]??''),all=process.argv.includes('--all'),keep=17
assert(process.argv[2]);let count=0,win=0,failed=0,timeout=0,checked=0
const saved={}
for(const t of tiers)saved[t]=specimens(t,'post').local
for(const dir of ['post','edge-post']){
 const rows=(await readFile(join(dest,dir,'battles.ndjson'),'utf8')).trim().split('\n').map(s=>JSON.parse(s))
 const begin=count
 for(const r of rows){
  if(!all&&r.rep!==keep)continue
  const {p,g}=saved[r.tier].get(r.build);reset(g)
  const setup=get().beginInk(p,r.floor);assert(setup&&get().launchInk(setup))
  const a=E.createArena(setup),t=tapeFor(r.seed,r.level);let i=0;const path=[];let at12
  while(a.status==='running'){
   while(t[i]?.tick===a.tick+1)E.queueInput(a,t[i++].input)
   E.stepArena(a)
   if(a.tick===12)at12=[a.player.x,a.player.y]
   if([1,12,24,48,96,144].includes(a.tick))path.push([a.player.x,a.player.y])
  }
  const z=E.inkResult(a),trace=E.relicTrail(a)
  const k=[dir,r.tier,r.block,r.floor,r.build,r.level,r.rep].join(':');
  assert.equal(z.reason,r.outcome,k+' outcome');assert.equal(z.hp,r.hp,k+' HP');assert.equal(z.ticks,r.ticks,k+' duration')
  assert.equal(sha(a.log),r.logic,k+' native damage trace');assert.equal(sha(trace),r.effects,k+' physical source trace')
  assert.equal(sha(z.tape),r.prefix);assert.equal(i,r.used);if(r.movement)assert.equal(sha(path),r.movement);else assert.deepEqual(at12.map(round),r.at12)
  assert.equal(round(E.trialBattleFacts24(a).damage),r.damage)
  if(r.rep===keep&&r.build==='wedge'){assert(get().settleInk(setup,z),'native verifier rejected '+k);assert(!get().settleInk(setup,z));checked++}
  count++;if(z.won)win++;else if(z.reason==='slain')failed++;else timeout++
 }
 console.log(JSON.stringify({phase:dir,phaseCases:count-begin}))
}
console.log(JSON.stringify({scope:all?'all-confirmatory-and-supplemental-cases':'one-preregistered-replicate-in-every-cell',replicate:all?'all':keep,
 verified:count,won:win,slain:failed,timeout,nativelySettled:checked}))
