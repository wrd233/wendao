// Controlled, exact-UID carry and formal paid reacquisition. Not natural drop or acquisition-rate evidence.
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {E,mount,snap,get,tx,row,equip,json,dump,closureId} from './runtime.mjs'
import {families,plan,when,hash} from './protocol.mjs'
const keep=o=>({id:o.id,species:o.species,source:o.source,innate:o.innate,aspect:o.aspect27,enhance:o.enhance??0,rights:o.scars.map(s=>[s.id,s.choice]),used:o.used})
export function one(x,i,seed){
 const arm='facet'+i,part=x.parts[arm],uid=part.uid,sp=x.species
 Date.now=()=>when;Math.random=E.seededRandom(seed);mount(part.save)
 const g=get(),old=keep(row(uid)),beforeBirth=g.reincarnationCount
 assert.equal(old.aspect,i);tx({type:'life',action:{kind:'carry',id:uid}})
 const named=snap();assert(get().performReincarnation());if(get().pendingDestinyChoices.length)get().chooseDestiny(get().pendingDestinyChoices[0])
 assert.equal(get().reincarnationCount,beforeBirth+1);let o=row(uid);assert(o.phase==='projection'&&o.carryWitness);assert.deepEqual(keep(o),old)
 assert.equal(o.stars,JSON.parse(named).relicLifetime.items.find(x=>x.id===uid).stars);assert.equal(o.refine??0,JSON.parse(named).relicLifetime.items.find(x=>x.id===uid).refine??0);const raw=snap(),world=E.parseSave(raw,when);assert(world)
 // Cost and every drop for each series come from the real Market. Only isolated access and research capital are provided.
 mount({...world,realmIndex:5,spiritStones:90000,unlockedSystems:[...new Set([...world.unlockedSystems,'combat','market'])]})
 const purseBefore=get().spiritStones,receipts=[];get().setTreasureUp('relic',sp)
 for(let n=0;n<24&&row(uid)?.phase!=='body';n++){
  const pre=get().spiritStones,preStars=row(uid).stars,preUse=row(uid).used,preScars=row(uid).scars.length,data=get().drawTreasurePool(10,'stones')
  assert.equal(data.length,10);assert.equal(pre-get().spiritStones,3000);receipts.push({pre,post:get().spiritStones,drops:data,uid,beforeStars:preStars,afterStars:row(uid).stars,beforeUse:preUse,afterUse:row(uid).used,beforeRights:preScars,afterRights:row(uid).scars.length,phase:row(uid).phase})
 }
 o=row(uid);assert.equal(o.phase,'body');assert.deepEqual(keep(o),old);assert(receipts.some(r=>r.drops.some(v=>v.itemId===sp)),'zero evidence for paid reunion')
 const savedBefore=JSON.parse(named).relicLifetime.items.find(a=>a.id===uid),matched=receipts.flatMap(r=>r.drops).filter(d=>d.kind==='relic'&&d.itemId===sp)
 const starDelta=matched.reduce((n,d)=>n+d.toStar-d.fromStar,0),refineDelta=matched.reduce((n,d)=>n+d.toRefine-d.fromRefine,0)
 assert.equal(o.stars-savedBefore.stars,starDelta,'unreceipted change in stars');assert.equal((o.refine??0)-(savedBefore.refine??0),refineDelta,'unreceipted change in refine')
 const after=snap();mount(after);const reread=row(uid);assert.deepEqual(keep(reread),old)
 if(!Object.values(E.readLifetime(get()).slots).includes(uid))equip(uid)
 const pre=get().towerInk.bouts,used=row(uid).used,issued=get().beginInk(plan,1,'chosen');assert(issued&&get().launchInk(issued))
 assert(issued.living.some(l=>l.objectId===uid&&l.aspect27===i),'true returned facet did not seal')
 const bout=E.runInkDuel(issued);assert(get().settleInk(issued,bout));assert.equal(get().towerInk.bouts-pre,1);assert.equal(row(uid).used-used,1)
 return {model:closureId,family:x.family,facet:i,seed,named,projection:raw,after,postBout:snap(),receipt:{uid,sp,original:old,purseBefore,paid:receipts.length*3000,receipts,roll:beforeBirth+'→'+(beforeBirth+1),restored:keep(reread),beforeStars:savedBefore.stars,postStars:reread.stars,beforeRefine:savedBefore.refine??0,postRefine:reread.refine??0,matchedStarDelta:starDelta,matchedRefineDelta:refineDelta,bout:{ticks:bout.ticks,won:bout.won,source:row(uid).source,usage:[used,row(uid).used]}}}
}
export function check(out,redo=false){
 let draws=0,deltas={},total=0;const records=[]
 for(const [idx,f] of families.entries())for(const i of [1,2]){
  const x=json(join(out,'stock',f+'-formed.json')),seed=251722+i*53+idx*19,file=join(out,'carry',f+'-'+i+'.json')
  if(redo)dump(file,one(x,i,seed))
  const r=json(file),d=r.receipt;assert.equal(r.facet,i);assert.equal(d.uid,x.parts['facet'+i].uid);assert.equal(d.original.id,d.restored.id);assert.deepEqual(d.original,d.restored)
  for(const [phase,save] of [['projection',r.projection],['body',r.after]]){const s=E.parseSave(save,when);assert(s);const item=s.relicLifetime.items.find(o=>o.id===d.uid);assert.equal(item.phase,phase);assert.equal(item.aspect27,i)}
  assert.equal(d.receipts.at(-1).phase,'body');assert(d.receipts.some(k=>k.drops.some(a=>a.itemId===d.sp)));const m=d.receipts.flatMap(r=>r.drops).filter(r=>r.kind==='relic'&&r.itemId===d.sp);assert.equal(d.postStars-d.beforeStars,m.reduce((a,b)=>a+b.toStar-b.fromStar,0));assert.equal(d.postRefine-d.beforeRefine,m.reduce((a,b)=>a+b.toRefine-b.fromRefine,0));assert.equal(d.bout.usage[1],d.bout.usage[0]+1);assert.equal(d.paid,d.receipts.length*3000)
  draws+=d.receipts.length;total+=d.paid;deltas[d.postStars-d.beforeStars]=(deltas[d.postStars-d.beforeStars]??0)+1;records.push({family:f,facet:i,uid:d.uid,source:d.original.source,paid:d.paid,starDelta:d.postStars-d.beforeStars})
 }
 return {sets:records.length,draws,total,starDeltas:deltas,records}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const out=resolve(process.argv.at(-1));console.log(JSON.stringify(check(out,process.argv.includes('--full'))))}
