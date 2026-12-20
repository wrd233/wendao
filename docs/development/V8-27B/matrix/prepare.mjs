import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

import {E,get,tx,equip,grow,row,mount,snap,wallet,json,dump,lock} from './runtime.mjs'
import {families,stages,arms,spec,plan,when,hash} from './protocol.mjs'
const wood='old:relic_wooden_sword'
const condition=(g,extra={})=>({...g,...extra,realmIndex:5,spiritStones:90000,relicEssence:4000,bestTowerWave:99,towerPeakWave:99,
 herbs:{...g.herbs,...Object.fromEntries(Object.values(E.ore).map(k=>[k,4096]))},unlockedSystems:[...new Set([...g.unlockedSystems,'combat','market'])],battlePillSlots:[null,null],soundEnabled:false})
const use=f=>{const start=get().beginInk(plan,f,'chosen');assert(start&&get().launchInk(start),'Store start F'+f);const r=E.runInkDuel(start);assert(get().settleInk(start,r),'Store settle F'+f);return {floor:f,won:r.won,ticks:r.ticks,used:row(wood)?.used??null}}
function frontier(seed){
 Math.random=E.seededRandom(seed);Date.now=()=>when;const s=E.createInitialState(when,E.seededRandom(seed))
 mount({...s,realmIndex:2,spiritStones:2000,relicEssence:100,unlockedSystems:[...new Set([...s.unlockedSystems,'combat'])]})
 const turns=[];for(let i=1;i<=31;i++){turns.push(use(i));assert(turns.at(-1).won);if(i===5)tx({type:'life',action:{kind:'bind',id:wood}})}
 return {raw:snap(),turns}
}
function across(raw){
 mount(condition(E.parseSave(raw,when)));const from=get().reincarnationCount,initial=row(wood)
 tx({type:'life',action:{kind:'carry',id:wood}})
 assert(get().performReincarnation());if(get().pendingDestinyChoices.length)get().chooseDestiny(get().pendingDestinyChoices[0]);assert.equal(get().reincarnationCount,from+1)
 assert.equal(row(wood)?.phase,'projection')
 // Isolated announced wallet/access only. A missing wish remains a paid miss. Never set phase, item UID or mark.
 mount(condition(E.parseSave(snap(),when)));Math.random=E.seededRandom(251722)
 get().setTreasureUp('relic','relic_wooden_sword')
 const receipts=[];for(let i=0;i<24&&row(wood)?.phase!=='body';i++){const before=wallet(get()),d=get().drawTreasurePool(10,'stones');assert.equal(d.length,10);receipts.push({before:before.stones,after:get().spiritStones,ids:d.map(t=>t.itemId),phase:row(wood)?.phase})}
 assert.equal(row(wood)?.phase,'body');assert.equal(row(wood).id,initial.id)
 if(!Object.values(E.readLifetime(get()).slots).includes(wood))equip(wood)
 if(E.readLifetime(get()).contract!==wood)tx({type:'life',action:{kind:'bind',id:wood}})
 return {raw:snap(),from,to:get().reincarnationCount,uid:wood,receipts,usedBefore:initial.used,usedAfter:row(wood).used}
}
function stock(raw,family,stage){
 mount(condition(E.parseSave(raw,when)));Math.random=E.seededRandom(27543)
 const species='relic_'+family,ledger=[],ids=[null,null,null],native=E.readLifetime(get()).items.find(x=>x.species===species&&x.phase==='body')
 // Patterns which this world originally obtained are legal even after a new life; do not recreate an old body.
 assert(get().ownedRelics.includes(species)||get().historicalRelics.includes(species),'missing real historical pattern '+species)
 const start=wallet(get()),record=(cmd)=>{const r=grow(cmd);const b=r.receipt;assert(b);ledger.push({kind:b.action,id:b.target,src:b.source??null,aspect:b.aspect27??0,trait:b.trait??null,cost:b.cost,serial:b.serial??null});return b}
 ids[0]=record({kind:'smith',species,method:'plain',keep:'all'}).target
 if(native?.aspect27)ids[native.aspect27]=native.id
 for(let i=0;i<260&&ids.some(x=>!x);i++){const r=record({kind:'smith',species,method:'field',keep:'special'});if(r.aspect27&&!ids[r.aspect27])ids[r.aspect27]=r.target}
 assert(ids.every(id=>row(id)?.species===species),'stock unavailable '+family);assert.deepEqual(ids.map(id=>row(id).aspect27??0),[0,1,2])
 // Costs for the three possible recipients AND the keeper are already paid on the one common fork.
 for(const id of new Set([...ids,wood]))for(let n=0;n<({first:0,formed:3,reunion:5}[stage]);n++)record({kind:'enhance',objectId:id})
 if(!Object.values(E.readLifetime(get()).slots).includes(wood))equip(wood)
 if(E.readLifetime(get()).contract!==wood)tx({type:'life',action:{kind:'bind',id:wood}})
 let donor=ids[1];if(family==='wooden_sword'){
   let silk=E.readLifetime(get()).items.find(o=>o.species==='relic_silk_sword'&&o.phase==='body')
   // A legitimate plain smith restores a physical donor from a pattern learned in the first life.
   if(!silk){const b=record({kind:'smith',species:'relic_silk_sword',method:'plain',keep:'all'});silk=row(b.target)}
   donor=silk.id
 }
 const purse=wallet(get()),common=snap(),parts={}
 for(const arm of arms){
  mount(common);const ix=arm.endsWith('2')?2:arm.endsWith('1')?1:0
  const pre=wallet(get()),view=arm==='borrow'?E.readTreasureChoices27(get(),{sourceId:donor,keeperId:wood}).borrow:null
  if(arm==='borrow'){
   assert(view.ok,JSON.stringify(view));tx(view.action)
  }else if(arm!=='old'&&!Object.values(E.readLifetime(get()).slots).includes(ids[ix]))equip(ids[ix])
  const end=wallet(get()),debit=[pre.stones-end.stones,pre.essence-end.essence];assert.deepEqual(debit,arm==='borrow'?[48,4]:[0,0]);assert.deepEqual(pre,purse)
  const all=E.readLifetime(get()),uid=['old','borrow'].includes(arm)?wood:ids[ix]
  assert(all.items.find(o=>o.id===uid)?.phase==='body')
  parts[arm]={save:snap(),uid,src:row(uid).source,facet:row(uid).aspect27??0,study:row(uid).study26?.fitted??null,donor:arm==='borrow'?donor:null,debit,ablate:arm.startsWith('without'),innate:row(uid).innate}
 }
 return {family,stage,species,stock:ids.map(id=>{mount(common);return row(id)}),birth:get().reincarnationCount,old:wood,donor,nativeSource:native?.source??null,start,purse,ledger,common,parts}
}
export async function prepare(out){
 lock(out,true);dump(join(out,'preregistration.json'),spec)
 const base=frontier(8);dump(join(out,'frontier.json'),base)
 const next=across(base.raw);dump(join(out,'reunion.json'),next)
 for(const f of families)for(const s of stages){const x=stock(s==='reunion'?next.raw:base.raw,f,s);dump(join(out,'stock',f+'-'+s+'.json'),x);console.log(f,s,x.ledger.length,x.stock.map(z=>[z.id,z.innate,z.aspect27??0]),x.purse.stones,x.birth)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await prepare(resolve(process.argv.at(-1)))
