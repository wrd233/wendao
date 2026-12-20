import assert from 'node:assert/strict'
import {reopen,e,T,s,mount,save,clone,inventory,book,get,tx,grow,life,now,write,sha,wood,old} from './runtime.mjs'
export async function controls(natural,out){
 now(T);const start=reopen(natural,T);assert(start)
 mount(start);const initial=sha(save()),pursuit={type:'growth',action:{kind:'smith',species:wood,method:'directed',target:'twin',keep:'all'}}
 for(let i=0;i<60;i++){
  const q=e.previewOriginalAction23(pursuit);assert(q.ok);assert.equal(q.preview.reveal,'on-commit');assert(!('receipt' in q.preview))
  assert(!e.readOriginalDebit24(q.ticket));assert(e.cancelOriginalAction23(q.ticket))
 }
 assert.equal(sha(save()),initial);const a=tx(pursuit);assert(a.ok)
 const paid=save();mount(reopen(paid,T));const b=tx(pursuit);assert(b.ok&&b.receipt.serial===a.receipt.serial+1)
 const phase=clone(s()),oid=b.receipt.target
 assert.equal(e.dissolveIdleRelic(s(),wood),null);assert.equal(e.dissolveIdleMinorRelics(s(),null,[wood]),null)
 const sub=grow('enhance',wood);assert(!sub.ok&&sub.reason==='unknown-or-ambiguous')
 const invalid=e.previewOriginalAction23({type:'growth',action:{...pursuit.action,target:'the-best'}});assert(!invalid.ok)
 const forge={type:'forge',id:old,shape:{payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}}
 const stamp=tx(forge);assert(stamp.ok);const effective=save()
 const equal=tx({...forge,shape:{...forge.shape,tether:false},sourceIds:[]});assert(!equal.ok&&equal.reason==='unchanged')
 assert.equal(save(),effective);mount(reopen(effective,T));assert.deepEqual(tx(forge),equal)
 const negative=tx({...forge,shape:{...forge.shape,payload:'thunder'},sourceIds:['not-a-witness']});assert(!negative.ok)
 // Material cost and either a body OR a rebate, never both; no free path through reloading or the retired bulk sale.
 const caps={...e.createInitialState(T,e.seededRandom(17)),realmIndex:2,spiritStones:12*390,herbs:{green_spirit_grass:390},relicEssence:0}
 const make={kind:'smith',species:wood,method:'plain',keep:'all'};let stock=caps
 for(let i=0;i<383;i++){const m=e.applyGrowth(stock,make);assert(m.ok);stock={...stock,...m.patch}}
 assert.equal(stock.relicLifetime.items.length,384);const pre=sha(save(stock)),boundary=e.applyGrowth(stock,make)
 assert.deepEqual(boundary,{ok:false,reason:'collection-full'});assert.equal(sha(save(stock)),pre)
 const keep=e.readLifetime(stock).items[1],sale=e.applyGrowth(stock,{kind:'star',objectId:old,donor:keep.id});assert(!sale.ok&&sale.reason==='materials')
 assert.equal(sha(save(stock)),pre)
 const results={blindCancelled:60,before:initial,first:a,second:b,afterReload:sha(paid),bulkAvailable:false,selectedBySpecies:sub,namedDonorUnfunded:sale,
  fromSameBudget:{singleNewSerial:a.receipt.serial,nextSerial:b.receipt.serial},badWish:invalid,forge:{first:stamp,same:equal,afterReload:equal,borrowedThunder:negative},
  collection:{seed:17,policy:'constructed exact existing native price budget: 390 plain bamboo',initial:inventory(caps),end:inventory(stock),accepted:383,refused:boundary}}
 await write(out,'economic-negative-controls.json',results)
 return {cancelled:60,mode:invalid.reason,cap:boundary.reason,paidCapacity:383,wrongSibling:sub.reason,repeatForge:equal.reason,unearned:negative.reason}
}
