import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {E,get,mount,snap,tx,equip,wallet,json,dump,closureId} from './runtime.mjs'
import {stages,holdout,seedList,plan,when,key,hash} from './protocol.mjs'
import {tape,fight} from './fight.mjs'
import {records} from './verify.mjs'
const out=resolve(process.argv.at(-1)),dir=join(out,'occupied-seat'),forms=['venom_gourd','earth_seal','jiuxiao_armor','water_mirror']
if(process.argv.includes('--full')){
 let equivalents=0,total=0;const diffs=[]
 for(const family of forms)for(const stage of stages){
  Date.now=()=>when;Math.random=E.seededRandom(27543)
  const x=json(join(out,'stock',family+'-'+stage+'.json')),p=x.parts.plain,sp=x.species,slot=E.RELIC_MAP[sp].slot
  assert(['armor','artifact'].includes(slot));const alternate={...x,parts:{...x.parts}},occupied=[]
  for(const i of [1,2]){
   mount(p.save);const name='facet'+i,newId=x.stock[i].id,prior=E.readLifetime(get()).slots[slot],before=wallet(get())
   assert.equal(prior,p.uid);const offer=E.readTreasureChoices27(get(),{sourceId:newId,keeperId:x.old}).equip
   assert(offer.ok);assert(offer.displacedOriginals.includes(prior),'actual incumbent not reported')
   equip(newId);assert.deepEqual(wallet(get()),before);const raw=snap(),after=E.parseSave(raw,when),orig=E.parseSave(x.parts[name].save,when)
   alternate.parts[name]={...x.parts[name],save:raw};occupied.push({seat:slot,prior,newId,displaced:offer.displacedOriginals})
   for(const floor of holdout)for(const mode of ['normal','manual','entrusted']){
    const open=(s)=>mode==='entrusted'?E.autoHordeSetup(s,plan,floor):E.makeHordeSetup(s,{...plan,auto:mode!=='manual'},floor)
    const a=open(after),b=open(orig);total++;if(hash(a)===hash(b))equivalents++;else diffs.push({family,stage,i,floor,mode,fields:Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])),oldPlayer:b.player,newPlayer:a.player})
   }
  }
  mount(p.save);const before=wallet(get()),source=x.donor,keeper=x.old
  const q=E.readTreasureChoices27(get(),{sourceId:source,keeperId:keeper}).borrow;assert(q.ok&&q.action)
  tx(q.action);const later=wallet(get());assert.deepEqual([before.stones-later.stones,before.essence-later.essence],[48,4])
  assert.equal(E.readLifetime(get()).slots[slot],p.uid);assert.equal(E.readLifetime(get()).slots.weapon,x.old)
  alternate.parts.borrow={...x.parts.borrow,save:snap()}
  const rows=[];for(const floor of holdout)for(const policy of ['stand','read'])for(const rep of seedList){
   const k=key(family,stage,floor,policy,rep),controls=tape(x,floor,policy,rep),res=Object.fromEntries(['borrow','facet1','facet2'].map(n=>[n,fight(alternate,n,floor,policy,rep,controls)]))
   assert.equal(new Set(Object.values(res).map(r=>r.roster)).size,1);rows.push({k,input:hash(controls),res})
  }
  dump(join(dir,family+'-'+stage+'.json'),{family,stage,source,seat:slot,incumbent:p.uid,keeper,occupied,stock:Object.fromEntries(['facet1','facet2','borrow'].map(k=>[k,alternate.parts[k].save])),rawRows:rows,engine:closureId})
 }
 const summary={equalNativeOpenings:equivalents,comparisons:total,actualBattles:forms.length*stages.length*holdout.length*2*seedList.length*3,engine:closureId,diffs}
 dump(join(dir,'source-checks.json'),summary);console.log(JSON.stringify({...summary,diffs:diffs.length}))
}
if(process.argv.includes('--check')){
 const m=records(out);const facts={},updown=(a,b)=>a.reason==='won'&&b.reason!=='won'?'up':a.reason!=='won'&&b.reason==='won'?'down':'same'
 for(const f of forms)for(const s of stages){
  const a=json(join(dir,f+'-'+s+'.json'));const v=facts[f]??={facet1:{up:0,down:0,same:0},facet2:{up:0,down:0,same:0}}
  for(const t of a.rawRows){const orig=m.get(t.k);assert.equal(t.input,orig.input);for(const y of Object.values(t.res))assert.equal(y.roster,orig.rows[0].roster)
   for(const i of [1,2])v['facet'+i][updown(t.res['facet'+i],t.res.borrow)]++}
 }
 console.log(JSON.stringify(facts));if(process.argv.includes('--write-summary'))dump(join(dir,'comparison.json'),facts)
}
