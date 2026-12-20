// Opportunity-cost stress, separate from the new-file cohort: all five arms have identical earned
// old Mahayana bytes and clocks. Money/ingredients are never assigned; only native actions debit them.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {cross,oldRoutes,epoch,D,H,sought} from './design.mjs'
const [bin,dir,out]=process.argv.slice(2);let t=epoch,r=17,disk=new Map()
const sha=s=>createHash('sha256').update(s).digest('hex')
Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
const io={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
globalThis.localStorage=io;globalThis.window={localStorage:io,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(resolve(bin)));g.inkSynth.enabled=false
const get=g.store.getState
const data=[]
function compact(){const s=get(),b=g.readLifetime(s);return {stones:s.spiritStones,essence:s.relicEssence,herbs:{...s.herbs},
  relics:b.items.filter(x=>x.owner==='self'&&x.phase==='body').length,smithSerial:b.smith?.n??0,qi:s.qi}}
function run(seed,route,policy){
  const c=JSON.parse(gunzipSync(readFileSync(join(dir,seed+'-'+route+'.json.gz')))),origin=epoch+c.atMs,raw=c.bytes
  t=origin;r=c.rng;disk=new Map([[g.SAVE_KEY,raw]]);const session=g.saveSession.load();assert.equal(session.saveStatus,'ready')
  g.store.setState({...session.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1,soundEnabled:false});r=c.rng
  if(get().realmCelebration)get().dismissRealmCelebration();if(get().tribulationResult)get().dismissTribulationResult()
  const ctl=new AbortController(),j=g.createHuntJourney27(get,{signal:ctl.signal,subscribe:g.store.subscribe})
  const paid=[],tries=[],frames=[],start=compact();let active=0
  function emit(e,v={}){tries.push({e,at:t-origin,active,...v})}
  function duel(n,goal){
    const id=sought[n];assert(j.track(id,goal));const offer=j.read()
    if(offer.primary?.kind!=='challenge'){emit('declined-door',{id,reason:offer.reason??offer.primary?.kind});return false}
    const manual=n===26,plan={form:'sword',stance:'A',auto:!manual},b=j.begin(plan)
    if(!b||!b.launch()){emit('not-launched',{id});return false}
    const z=g.runInkDuel(b.setup),ms=Math.round(z.ticks*1000/120);t+=ms;active+=ms;get().tick(ms/1000)
    const got=b.settle(z);assert(got,'live native hunt refused its own terminal')
    emit('fight',{id,goal,won:z.won,ticks:z.ticks,damageTaken:b.setup.player.hp-z.hp,objects:got.originals,manual})
    return z.won
  }
  function smith(n,kind){
    const id=sought[n],details=j.details()
    const want={method:kind,keep:'all',...(kind==='directed'?{target:details.resources.field?.targets.at(-1)}:{})}
    const a=compact(),q=j.previewForge(want)
    if(!q.ok){emit('decline-recipe',{id,reason:q.reason});return false}
    // A second inspection conveys no new sample; only confirm calls the paid native smith.
    assert.deepEqual(j.previewForge(want).cost,q.cost)
    const fresh=j.previewForge(want),silent=fresh.confirm(false);assert(!silent.ok)
    assert.equal(compact().smithSerial,a.smithSerial)
    const ok=fresh.confirm(true);assert(ok.ok,JSON.stringify(ok))
    const b=compact(),dup=fresh.confirm(true);assert(!dup.ok);assert.equal(compact().smithSerial,b.smithSerial)
    assert.equal(b.smithSerial-a.smithSerial,1);assert.equal(a.stones-b.stones,q.cost.stones)
    assert.equal((a.herbs[q.cost.material]??0)-(b.herbs[q.cost.material]??0),q.cost.units)
    const newId=g.readLifetime(get()).items.filter(x=>x.source.startsWith('smith:')).at(-1)
    assert(newId?.species===id&&newId.phase==='body')
    const row={id,at:t-origin,method:kind,cost:q.cost,before:a,after:b,serial:b.smithSerial,uid:newId.id,trait:newId.innate,duplicateReason:dup.reason,displacesPass:q.breakthroughBudget.displaced}
    paid.push(row);return true
  }
  for(let day=0;day<=30;day++){
    const at=origin+day*D
    if(at>t){const before=t;t=at;get().resumeFromBackground(before);if(get().pendingOfflineSummary)get().dismissOfflineSummary()}
    frames.push([day,compact()]);if(day===30)break
    if(policy==='quiet')continue
    const n=policy==='switch'?[23,26,31][Math.floor(day/3)%3]:23,body=g.readLifetime(get()).items.find(x=>x.species===sought[n]&&x.phase==='body'&&x.holder==='self')
    if(!body){duel(n,'first');continue}
    if(policy==='first-only')continue
    const limit=policy==='burst'&&day===1?35:policy==='burst'?0:day%3===0?1:0
    for(let attempt=0;attempt<limit;attempt++){
      if(!duel(n,'encounter'))break
      if(!smith(n,policy==='directed'?'directed':'field'))break
    }
  }
  ctl.abort()
  const end=compact(),saved=g.serializeSave(get(),t);const loaded=g.parseSave(saved,t);assert(loaded&&g.readLifetime(loaded).smith?.n===get().relicLifetime.smith?.n)
  return {seed,route,policy,origin:sha(raw),start,end,frames,tries,paid,active,wall:t-origin,terminal:sha(saved)}
}
const flags=process.argv.slice(5),opt=(name,defaultValue)=>flags.includes(name)?flags[flags.indexOf(name)+1]:defaultValue
const seeds=opt('--seeds',cross.join(',')).split(',').map(Number),policies=opt('--policies','quiet,first-only,directed,switch,burst').split(',')
assert(seeds.every(k=>cross.includes(k))&&policies.length&&policies.every(k=>['quiet','first-only','directed','switch','burst'].includes(k)))
for(const seed of seeds)for(const policy of policies){const row=run(seed,'traditional',policy);data.push(row)
 writeFileSync(out+'.next',gzipSync(JSON.stringify(data)));renameSync(out+'.next',out);console.log(JSON.stringify({complete:policy,seed,paid:row.paid.length}))}
console.log(JSON.stringify({routes:data.length,days:30,commits:data.reduce((n,r)=>n+r.paid.length,0),rejectedDuplicates:data.flatMap(r=>r.paid).filter(x=>x.duplicateReason).length}))
