// Recomputed exclusively from observed debits. Missing contact never becomes a hit or an inferred saving.
import assert from 'node:assert/strict'
export const sums=(rows,key)=>Math.round(rows.reduce((n,h)=>n+h[key],0)*1e4)/1e4
export function score(log,trail){
 const roots=trail.filter(e=>e.phase==='launch'&&e.strand===0)
 const volley=new Map(),stormKeys=new Set(['霆','余','链雷','导雷','点雷','接雷','踏雷','回雷','香火天威','天劫','影雷','星雷','弟子引雷'])
 for(const h of log)if(h.kind==='分剑'&&h.target&&h.actual){if(!volley.has(h.tick))volley.set(h.tick,new Set());volley.get(h.tick).add(h.target)}
 const contacts=trail.filter(e=>e.phase==='hit'&&e.amount>0)
 const hp=log.filter(h=>h.target&&h.actual>0),received=log.filter(h=>h.source&&h.kind==='来')
 // Consume exact occurrences; two coincident strands cannot claim the very same debit twice.
 const key=(tick,target,kind,n)=>JSON.stringify([tick,target,kind,n])
 const table=new Map()
 for(const h of hp){const k=key(h.tick,h.target,h.kind,h.actual);let list=table.get(k);if(!list)table.set(k,list=[]);list.push(h)}
 const pair=contacts.map(e=>{
   const real=table.get(key(e.tick,e.target,e.mechanism,e.amount))?.shift()
   assert(real,'contact-without-native-debit')
   if(e.pressure25)assert.deepEqual(e.pressure25,{poise:real.poise,broken:real.broken},'false-pressure-witness')
   return {h:real,e}
 })
 const forged=pair.filter(({e})=>e.source==='forge'),wedge=forged.filter(({e})=>e.pressure25)
 const many=forged.filter(({e})=>e.strand!==0),swept=forged.filter(({e})=>e.why==='folded-sweep')
 const sourceRoots=roots.filter(e=>e.source==='forge'),armed=sourceRoots.filter(e=>e.why==='stored-beat-met-threat')
 const armedRoot=new Set(armed.map(e=>e.lane+'/'+e.root))
 const count=(p)=>forged.filter(p).length
 const defused=trail.filter(e=>e.phase==='pass'&&e.source==='forge'&&e.why==='intercepted-locked-threat')
 const sum=(rows,k)=>sums(rows.map(({h})=>h),k)
 // A posthumous break does not benefit anybody. Only count a later *native ordinary* attack on
 // the same target while its shaped opening is still live; never assert the full debit is bonus damage.
 const opened=new Map(),witness=new Set(wedge.filter(({h})=>h.broken).map(({h})=>h))
 let wedgeFollowups=0,wedgeWindowHP=0
 for(const h of log){
   if(h.target>0&&h.phase==='空门'&&h.actual>0&&h.tick<(opened.get(h.target)??0)&&
     h.kind.length===1&&'去回劈扫环束蛊爆霆余'.includes(h.kind)){wedgeFollowups++;wedgeWindowHP+=h.actual}
   if(witness.has(h))opened.set(h.target,h.tick+360)
 }

 return {hpDamage:sums(hp,'actual'),hpTaken:sums(received,'actual'),splitHits:hp.filter(h=>h.kind==='分剑').length,
   splitVolleysTouchingSeveral:[...volley.values()].filter(ids=>ids.size>1).length,
   thunderHP:sums(hp.filter(h=>stormKeys.has(h.kind)||h.kind.includes('留雷')),'actual'),
   coreThunderHP:sums(hp.filter(h=>stormKeys.has(h.kind)),'actual'),flatPrimaryCleaves:hp.filter(h=>h.kind==='劈').length,forgeContacts:forged.length,
   heavyHits:count(({e})=>e.mechanism==='玄铁复响原性'),netSecondaries:many.length,secondaryDamage:sum(many,'actual'),
   returned:swept.length,returnDamage:sum(swept,'actual'),returnedBranches:swept.filter(({e})=>e.strand!==0).length,
   guarded:count(({e})=>e.mechanism==='衣纹原性'),sparedWindups:defused.length,
   wedgeContacts:wedge.length,wedgeUseful:wedge.filter(({h})=>h.poise>0).length,wedgeOpen:wedge.filter(({h})=>h.broken).length,
   wedgeFollowups,wedgeWindowHP:Math.round(wedgeWindowHP*1e4)/1e4,wedgeSpentInOpen:wedge.filter(({h})=>!h.poise&&h.phase==='空门').length,
   sourceRoots:sourceRoots.length,counterReleases:armed.length,counterStrike:count(({e})=>armedRoot.has(e.lane+'/'+e.root)),
   counterInterceptions:defused.filter(e=>armedRoot.has(e.lane+'/'+e.root)).length,
   allOpenFollowups:hp.filter(h=>h.phase==='空门').length,
   forgedPressure:sum(forged,'poise'),forgedBreaks:forged.filter(({h})=>h.broken).length,
   forgedHP:sum(forged,'actual'),actualArcs:forged.length,
   misses:trail.filter(e=>e.source==='forge'&&e.phase==='miss').length,
   endedReason:trail.filter(e=>e.source==='forge'&&e.phase==='miss').reduce((a,e)=>(a[e.why]=(a[e.why]??0)+1,a),{})}
}
export const signal={'sword-fan':'splitHits',heavy:'heavyHits',net:'netSecondaries',return:'returned',
 guard:'guarded',wood:'sparedWindups',wedge:'wedgeUseful',draw:'counterStrike'}
