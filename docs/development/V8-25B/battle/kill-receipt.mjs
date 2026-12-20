// Verify one newly acquired fact on a formal store fight. In particular: a completed trial,
// a forged result, a duplicate, and ordinary team victory are each insufficient on their own.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,relative,join} from 'node:path'
import {E,now,get,reset,snapshot} from '../../V8-24B/combat/fixtures.mjs'
const out=resolve(process.argv[2]??'.');assert(relative(process.cwd(),out).startsWith('..'))
const builds=JSON.parse(await readFile(join(out,'experiments/builds-v21.json'),'utf8'))
const report={unknown:null,authenticated:null},old=Date.now;Date.now=()=>now
const picked=(s,id)=>E.readLifetime(s).items.find(o=>o.id===id)?.journal?.find(e=>e[0]==='kill')??null
try{
 for(const name of ['return/on','net/on','wood/on','fold-fan/3']){
  const b=builds.find(r=>r.recipe===name),id=b.read.contract,initial=E.parseSave(JSON.stringify(b.v21),now)
  assert(initial);if(picked(initial,id))continue
  for(const floor of [41,59,72,50,58,1]){
   reset(initial);const setup=get().beginInk(b.plan,floor);assert(setup&&get().launchInk(setup))
   const a=E.createArena(setup);let terminal
   while(a.status==='running'){
    const prev=new Map(a.enemies.map(e=>[e.id,e.hp])),from=a.log.length
    E.stepArena(a)
    const k=a.living?.filter(l=>l.spec.objectId===id&&l.spec.source!=='link'&&l.channel.firstKill25?.[0]===a.tick)
      .map(l=>({id,target:l.channel.firstKill25[1],source:l.spec.source??'forge',lane:a.living.indexOf(l)}))[0]
    if(!k||terminal)continue
    const event=a.living[k.lane].channel.log.find(e=>e.tick===a.tick&&e.phase==='hit'&&e.amount>0&&e.target===k.target&&
       a.enemies.find(t=>t.id===k.target)?.hp===0)
    assert(event,'unwitnessed-lethal')
    const native=a.log.slice(from).filter(h=>h.target===k.target&&h.actual>0)
    const last=native.at(-1);assert.equal(last.kind,event.mechanism);assert.equal(last.actual,event.amount)
    const atContact=prev.get(k.target)-native.slice(0,-1).reduce((sum,h)=>sum+h.actual,0)
    assert(Math.abs(atContact-last.actual)<.0001,'contact was not the terminal debit')
    terminal={...k,tick:a.tick,hpSameTickStart:prev.get(k.target),hpAtContact:Math.round(atContact*1e4)/1e4,
      dropped:last.actual,hpAfter:a.enemies.find(t=>t.id===k.target).hp,event,impactsOnTargetThatTick:native}
   }
   const r=E.inkResult(a)
   assert.equal(picked(get(),id),null,'an isolated simulation wrote history')
   const tamper={...r,ticks:r.ticks+1};assert.equal(get().settleInk(setup,tamper),false)
   assert.equal(picked(get(),id),null,'a rejected result wrote history')
   assert(get().settleInk(setup,r));assert.equal(get().settleInk(setup,r),false)
   const j=picked(snapshot(),id)
   if(terminal){
    assert.equal(j?.[3],['tower',floor,terminal.tick,terminal.target].join(':'))
    if(!report.authenticated)report.authenticated={id,recipe:name,floor,won:r.won,terminal,journal:j,declinedFalse:true,duplicate:false}
   }else{
    assert.equal(j,null)
    if(r.won&&!report.unknown)report.unknown={id,recipe:name,floor,won:true,firstKill:null,note:'won but the original had no direct verified killing contact'}
   }
   if(report.authenticated&&report.unknown)break
  }
  if(report.authenticated&&report.unknown)break
 }
 assert(report.authenticated&&report.unknown,'need both an attributable kill and a won-but-unknown control')
 await writeFile(join(out,'kill-receipt.json'),JSON.stringify(report)+'\n')
 console.log(JSON.stringify({winAlone:report.unknown,actual:report.authenticated.journal}))
}finally{Date.now=old}
