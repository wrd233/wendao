// Replays only anonymous locally generated states. Pick the checkout by working directory.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,relative} from 'node:path'
import {pathToFileURL} from 'node:url'
const [mode,outpath]=process.argv.slice(2),out=resolve(outpath??'.')
if(!['legacy','candidate'].includes(mode)||!relative(process.cwd(),out).startsWith('..'))throw Error('external output and legacy|candidate required')
if(typeof window!=='undefined'||typeof localStorage!=='undefined')throw Error('requires fresh anonymous Node')
process.on('uncaughtException',e=>{console.error(e.message,(e.stack??'').split('\n').filter(l=>l.includes('rights.mjs')).slice(0,2).join('\n'));process.exit(1)})
mkdirSync(out,{recursive:true})
const write=(k,v)=>writeFileSync(resolve(out,k),JSON.stringify(v,null,2)+'\n'),sha=s=>createHash('sha256').update(s).digest('hex')
const {engine}=await import(pathToFileURL(resolve('docs/development/V8-22B/combat/api.mjs')))
const E=await engine(`
export * from './docs/development/V8-22B/identity/rites'
export * from './src/engine/natalCraft/lifetime/core'
export * from './src/engine/natalCraft/lifetime/rites'
export * from './src/engine/natalCraft/lifetime/actions'
export * from './src/engine/natalCraft/lifetime/journey'
export * from './src/store/natalCraft/index'
export * from './src/engine/prestigeEngine'
export {recordBattleUse} from './src/engine/natalCraft/lifetime/battle'
export {grantTreasure} from './src/engine/gachaEngine'
export {startTribulation} from './src/engine/tribulationEngine'
export {useGameStore as store} from './src/store/useGameStore'
`)
const id='old:'+E.wood,yes={deliberate:true},now=1798471800000
Date.now=()=>now;Math.random=E.seededRandom(42424)
const raw=s=>E.serializeSave(s,now),round=s=>{const n=E.parseSave(raw(s),now);assert(n,'V21 round trip');return n}
const view=s=>E.readOriginalJourney24(s,id)
const saved=(k,s)=>writeFileSync(resolve(out,k),raw(s))
function api(state){
 let s;const commit=resolve=>{const p=resolve(s);if(!p)return false;s={...s,...p};return true}
 s={...state,saveEpoch:1,saveStatus:'ready',chronicleAction:commit}
 const gate=E.createOriginalApi23(()=>s,()=>false)
 const req=(kind,rite,o=id)=>({type:'life',action:{kind,id:o,rite}})
 return {live:()=>s,gate,can:(kind,rite,o)=>gate.previewOriginalAction23(req(kind,rite,o)),
 do(kind,rite,o){const q=gate.previewOriginalAction23(req(kind,rite,o));assert(q.ok,kind+': '+q.reason)
  const paid=gate.commitOriginalAction23(q.ticket,yes);assert(paid.ok&&!paid.duplicate)
  assert.deepEqual(gate.commitOriginalAction23(q.ticket,yes),{ok:true,duplicate:true})
 }}
}
let n=E.createNineStormRun(),s=round(n.game),ledger=n.ledger
const riteIds=view(s).rites.map(x=>x.id);assert.equal(riteIds.length,9)
const next=(g,l,nth)=>E.performRite(E.prepareWorld(g,'breakthrough',3),l,n.objectId,E.wood,'r2-storm-'+nth,{kind:'breakthrough',guard:'manual',withReload:nth===10})
let real=[]
for(let k=10;k<=12;k++){const t=next(s,ledger,k);s=round(t.game);ledger=t.ledger
 const stamp=t.started.tribulation.companion23
 real.push({n:k,w:stamp,inputs:t.rows,midway:k===10,firstMirror:t.mirror,journey:view(s)})
 if(k===10){assert.equal(E.parseSave(t.midway.v21,now).tribulation.companion23.id,stamp.id);if(mode==='candidate')write('in-progress-save.json',JSON.parse(t.midway.v21))}
}
if(mode==='legacy'){
 const scars=view(s).rites;assert.equal(scars.length,12)
 const f=api(s);for(const x of scars.slice(0,10))f.do('take',x.id);f.do('defer',scars[10].id)
 saved('legacy-twelve-v21.json',f.live());write('legacy-sources.json',real.map(z=>z.w));console.log('real prior-engine file: 12 issued, 10 taken, 1 later, 1 open');process.exit(0)
}
assert.equal(view(s).rights.issued,9);assert.equal(view(s).encounterFacts.count,12)
assert.deepEqual(view(s).rights,{issued:9,remaining:0,legacyExcess:0,open:9,deferred:0,declined:0,taken:0,installed:0})
assert.deepEqual(view(s).encounterFacts.byKind,{breakthrough:12,refinery:0,ascension:0})
const table=[],frozen=round(s),totals={defer:0,choose:0,failedTake:0,closed:0,duplicate:0}
for(let mask=0;mask<512;mask++){
 const f=api(frozen);const before=[f.live().spiritStones,f.live().relicEssence]
 // Reserve all nine even if every choice is deferred, attempt the unissued tenth first.
 for(const r of riteIds){f.do('defer',r);totals.defer++;totals.duplicate++}
 for(const row of real){assert.deepEqual(f.can('take',row.w.id),{ok:false,reason:'no-witness'});totals.failedTake++}
 for(let k=0;k<9;k++){
  const i=(5*k+mask)%9,kind=mask&(1<<i)?'take':'decline',r=riteIds[i]
  f.do(kind,r);totals.choose++;totals.duplicate++
  assert.deepEqual(f.can('take',r),{ok:false,reason:'closed-choice'});totals.closed++
 }
 const end=round(f.live()),v=view(end),count=riteIds.filter((_,i)=>mask&(1<<i)).length
 assert.equal(v.rights.taken,count);assert.equal(v.rights.remaining,0);assert.equal(v.encounterFacts.count,12)
 assert.deepEqual([before[0]-end.spiritStones,before[1]-end.relicEssence],[count*2,count])
 table.push({mask,issued:v.rights.issued,encounters:v.encounterFacts.count,permutation:Array.from({length:9},(_,k)=>(5*k+mask)%9),
  chosen:v.rites.map(r=>r.choice==='taken'?1:0),stones:count*2,essence:count,sha:sha(raw(end))})
 if([0,73,511].includes(mask))saved('rights-mask-'+mask+'.json',end)
}
write('choice-matrix.json',table);write('native-10-to-12.json',real);write('nine-origins.json',n.actions)
const prior=E.parseSave(readFileSync(resolve(out,'legacy-twelve-v21.json'),'utf8'),now);assert(prior,'old save must load')
const inherited=api(round(prior)),v0=view(prior);assert.equal(v0.rights.legacyExcess,3);assert.equal(v0.rights.taken,10);assert.equal(v0.rights.deferred,1);assert.equal(v0.rights.open,1)
for(const r of v0.rites.filter(x=>x.choice==='open'||x.choice==='later'))inherited.do('take',r.id)
const legacy13=next(round(inherited.live()),ledger,13),end=round(legacy13.game),after13=view(end)
assert.equal(after13.rights.taken,12);assert.equal(after13.encounterFacts.count,13);assert.equal(after13.rights.issued,12)
assert.deepEqual(api(end).can('take',legacy13.started.tribulation.companion23.id),{ok:false,reason:'no-witness'})
saved('legacy-confirmed-after-13.json',end)
const summary={newborn:view(E.createInitialState(now,E.seededRandom(42))),baseNine:view(n.game),newAfterTwelve:view(frozen),legacyBefore:v0,legacyAfter:after13,matrices:table.length,totals,states:['new','nine','excess','mid-rite','deferred-through-rebirth']}
// Funded rebirth fixtures; all generations pass through real reset, carry projection,
// fixed candidate redemption, native Store breakthrough and a fresh V21 parse.
// This is *not* a natural-duration 100-life playthrough.
const get=E.store.getState,initial=get();let game=E.createInitialState(now,E.seededRandom(17)),rows=[]
const time=fn=>{const ns=process.hrtime.bigint(),ret=fn();return [Number(process.hrtime.bigint()-ns)/1e6,ret]}
const measure=(n,fn)=>{const vals=Array.from({length:n},()=>time(fn)[0]).sort((a,b)=>a-b);return {n,median:vals[Math.floor(n*.5)],p95:vals[Math.ceil(n*.95)-1]}}
for(let life=1;life<=100;life++){
 const g=E.prepareWorld(game,'breakthrough',1);E.store.setState({...initial,...g,saveStatus:'ready',saveEpoch:life,saveNow:()=>{},soundEnabled:false},true)
 assert.notEqual(get().attemptBreakthrough(),'blocked');assert(get().tribulation)
 for(let h=0;h<24&&get().tribulation;h++){
  let t=get().tribulation;get().tick(Math.max(0,t.strikeTimeLeft-.39));get().guardTribulation('spirit');t=get().tribulation
  assert(t.guard==='spirit');get().tick(t.strikeTimeLeft+.000001)
 }
 assert(!get().tribulation);game=round(get())
 let v=view(game);assert.equal(v.encounterFacts.count,life);assert.equal(v.rights.issued,Math.min(9,life))
 if(life===1){const d=api(game);d.do('defer',v.rites[0].id);game=round(d.live())}
 if(life===10){const d=api(game);assert.equal(view(game).rights.deferred,1);d.do('take',v.rites[0].id);game=round(d.live())}
 if([1,10,50,100].includes(life)){
  // Pressure the settlement reducer with already-verified participant identities,
  // not 2,000 invented live battles. The measured save is never fed to the next life.
  let pressure=game;const ticks=2000,used=view(game).uses
  for(let i=0;i<ticks;i++)pressure={...pressure,...E.recordBattleUse(pressure,pressure,[id],1)}
  const pre=raw(game),post=raw(pressure),pv=view(round(pressure))
  assert.equal(pv.uses,used+ticks);assert.equal(pv.encounterFacts.count,life);assert.equal(pv.rights.issued,v.rights.issued);assert(pv.events.length<=12)
  rows.push({life,bytes:Buffer.byteLength(pre),ledgerBytes:Buffer.byteLength(JSON.stringify(game.relicLifetime)),parseMs:measure(25,()=>E.parseSave(pre,now)),queryMs:measure(101,()=>view(game)),
   repeatedNativeReducerCalls:ticks,addBytes:Buffer.byteLength(post)-Buffer.byteLength(pre),stressBytes:Buffer.byteLength(post),usedBefore:used,usedAfter:pv.uses,
   rights:view(game).rights,encounters:view(game).encounterFacts,sha:sha(pre),journalEntriesAfter:pv.events.length})
  saved('life-'+life+'.json',game)
 }
 if(life===100)break
 // An eligible realm and the roll are supplied, not the fruit, the identity or rights.
 const owner={...game,realmIndex:5,pendingDestinyChoices:[],tribulationResult:null,realmCelebration:null}
 const named=E.applyLifetime(owner,{kind:'carry',id});assert(named.ok,named.reason)
 const carry={...owner,...named.patch};assert(E.canReincarnate(carry))
 const projected=E.resetMortalLife(carry,E.createInitialState(now,E.seededRandom(life)),null,0)
 const boxed=round(projected);assert.equal(E.readLifetime(boxed).items.find(o=>o.id===id).phase,'projection')
 const reward=E.grantTreasure(boxed,{kind:'relic',itemId:E.wood,rarity:'rare'});assert(reward.result.brokePhantom)
 game=round({...boxed,...reward.nextState})
 assert.equal(view(game).phase,'body');assert.equal(view(game).rights.issued,Math.min(9,life))
}
E.store.setState(initial,true);write('hundred-lives.json',rows);summary.long=rows
const f=api(frozen),forged=structuredClone(frozen);forged.relicLifetime.items[0].afterNinth.breakthrough[0]++
assert.equal(E.parseSave(JSON.stringify(forged),now),null);summary.rejected='post-ninth count exceeding distinct witnessed sequence range'
write('rights-summary.json',summary);console.log('512 permutations, 12 / 9; legacy 13 / 12 grandfathered; 99 actual reset transitions, 100 official rites:',JSON.stringify(rows.map(r=>[r.life,r.bytes,r.ledgerBytes,r.addBytes])))
