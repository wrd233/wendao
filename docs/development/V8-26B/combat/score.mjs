// Recompute from *physical* accepted event streams. No victory is attributed to a contributor by default.
import assert from 'node:assert/strict'
export function score26(x){
 const {trail,log,flow}=x,consumed=new Set(),byRoot=new Map(),actualByTick=new Map(),reasons={}
 for(const [i,h] of log.entries()){
  if(h.actual<0||h.target<=0)continue
  const k=[h.tick,h.kind,h.target].join('/'),a=actualByTick.get(k)??[]
  a.push([i,h]);actualByTick.set(k,a)
 }
 let contacts=0,zeroDebit=0,damage=0,pressure=0,turn=0,movedTurn=0,split=0,pinned=0,banked=0,reflected=0,shieldPaid=0,newTyped=0
 const lineage=new Map(),branches=new Set(),begun=new Map()
 for(const e of trail){
  const group=[e.lane,e.root,e.strand].join('/'),family=[e.lane,e.root].join('/')
  if(e.phase==='launch'){assert(!lineage.has(group),'duplicate-strand');lineage.set(group,e);if(e.strand>0)branches.add(family)}
  const start=lineage.get(group);assert(start&&e.tick>=start.tick,'orphaned-child')
  if(e.phase==='hit'){
   assert(e.target!=null,'no-victim');const k=[e.tick,e.mechanism,e.target].join('/')
   const match=(actualByTick.get(k)??[]).find(([n,h])=>!consumed.has(n)&&h.actual===e.amount)
   assert(match,'trail not matched by one unclaimed real HP debit: '+k);consumed.add(match[0])
   if(e.amount>0)contacts++;else zeroDebit++;damage+=e.amount
   byRoot.set(family,(byRoot.get(family)??0)+1)
   if(e.pressure25){assert.equal(e.pressure25.poise,match[1].poise);assert.equal(e.pressure25.broken,match[1].broken);pressure+=match[1].poise}
  }
  if(!e.study26)continue
  assert.equal(e.objectId,x.original);assert.equal(e.study26.recipientId,e.objectId)
  assert.notEqual(e.study26.originId,e.objectId);assert.equal(x.lanes[e.lane].study26?.key,e.study26.key)
  if(e.phase==='hit'&&e.amount>0)newTyped++
  if(e.phase==='launch')begun.set(group,e)
  if(e.why==='recall-to-moving-grip'){
   turn++;if(e.to.x!==start.from.x||e.to.y!==start.from.y)movedTurn++
   assert(Math.abs(e.to.x-start.from.x)<=2.401&&Math.abs(e.to.y-start.from.y)<=2.401)
  }
  if(e.why==='inside-sealed-area')split++
  if(e.why==='intercepted-locked-threat')pinned++
  if(e.why==='cached-real-contacts'&&e.strand===0)banked++
  if(e.why==='reflected-contact'&&e.strand===0)reflected++
  if(e.why==='shield-paid-answer'&&e.strand===0)shieldPaid++
  reasons[e.why]=(reasons[e.why]??0)+1
 }
 const seenGuard=new Set()
 for(const h of log.filter(e=>e.intercept26)){
  const w=h.intercept26
  assert.equal(w.objectId,x.original);assert.equal(w.tick,h.tick);assert.equal(w.enemy,h.source);assert.equal(h.actual,0)
  assert(w.incoming>0&&w.hp>0);assert.equal(w.wouldDebit,Math.min(w.hp,Math.max(0,Math.round((w.incoming-Math.min(w.shield,w.incoming))*1e4)/1e4)))
  assert(!seenGuard.has(h.tick),'same guard returned multiple impacts');seenGuard.add(h.tick)
 }
 if(x.rescue){
  assert(log.some(h=>JSON.stringify(h.intercept26)===JSON.stringify(x.rescue)),'unobserved-rescue')
  assert(x.rescue.wouldDebit>0&&Math.round((x.rescue.hp-x.rescue.wouldDebit)*1e4)===0,'nonlethal-not-rescue')
 }
 assert(flow.peak<=9,'flight-budget')
 const maxPerRoot=Math.max(0,...byRoot.values());assert(maxPerRoot<=12,'unbounded recursive hits')
 return {contacts,zeroDebit,hpDebit:Math.round(damage*1e4)/1e4,pressure:Math.round(pressure*1e4)/1e4,newTyped,turn,movedTurn,
   split,pinned,banked,reflected,intercepts:seenGuard.size,shieldPaid,branches:branches.size,maxPerRoot,peak:flow.peak,reasons}
}
