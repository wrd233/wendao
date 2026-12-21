import { describe, expect, it } from 'vitest'
import { createInitialState, parseSave, serializeSave } from '../saveEngine'
import { readLifetime, newOriginal, projectLifetime } from './lifetime/core'
import { applyGrowth } from './growth'
import { readOriginalProtection27 } from '../treasures27/choice'
import { readVault28, applyVault28 } from './vault28'
import { drawTreasurePool, exchangeHeavenShards } from '../gachaEngine'
import { collectWithOrigin, awardOrigin23 } from '../battleRewards/origin23'
import { validLifetime23 } from './lifetime/validate'
import { seededRandom } from '../../utils/random'
import type { GameState } from '../../types/game'
import { crossLife23 } from './lifetime/carry'
const wood='relic_wooden_sword', now=1798471800000
const seed=()=>{
 const t=createInitialState(now,seededRandom(1907));return {...t,realmIndex:4,bestTowerWave:4,towerPeakWave:20,
  unlockedSystems:[...new Set([...t.unlockedSystems,'market' as const])],spiritStones:100000,herbs:{...t.herbs,green_spirit_grass:500},relicEssence:11}
}
const raw=(s:GameState)=>serializeSave(s,now)
function fill(n:number){
 let s:GameState=seed()
 if(n===0){s={...s,ownedRelics:[],equippedBySlot:{...s.equippedBySlot,weapon:null},equippedRelics:[],natalWeaponId:null}}
 const b=readLifetime(s)
 while(b.items.length<n){const o=newOriginal(b,wood,'pressure:'+b.seq);b.seq++;b.items.push(o)}
 return {...s,...projectLifetime(s,b)}
}
const grow=(s:GameState)=>applyGrowth(s,{kind:'smith',species:wood,method:'field',keep:'all'})
function field(n:number){let s:GameState=seed()
 for(let i=0;i<n;i++){const p=grow(s);if(!p.ok)throw Error(p.reason);s={...s,...p.patch}}
 return s
}
const released=(s:GameState,id:string)=>{const p=applyVault28(s,id,'release');if(!p.ok)throw Error(p.reason);return {...s,...p.patch}}
describe('owner-directed vault capacity, distinct bodies, actual incentives',()=>{
 it.each([0,1,382,383,384,512])('counts actual obligations with %d rows; owner may wait without a claim side effect',n=>{
  const s=fill(n),t=raw(s),r=readVault28(s)
  expect([r.used,r.remaining,r.awardRemaining]).toEqual([n,Math.max(0,384-n),512-n]);expect(raw(s)).toBe(t)
  const p=grow(s);expect(p.ok).toBe(n<384);expect(validLifetime23(s)).toBe(true)
  if(n===384)expect(r.exit).toBe('natural-award-reserve')
  if(n===512)expect(r.exit).toBe('seal-one-or-retain-claim')
 })
 it('a genuine acquired twin rare forged facet becomes a deliberate choice, never a silent or last-of-variant sale',()=>{
  let s=field(260);const rows=readVault28(s).items,spare=rows.find(o=>!o.protected&&o.aspect===2)!
  expect(spare).toBeDefined();expect(readOriginalProtection27(s,spare.id)).toMatchObject({ok:true,reclaim:{allowed:false}})
  expect(spare.replacement).not.toBe(spare.id);const peer=s.relicLifetime!.items.find(o=>o.id===spare.replacement)
  expect(applyVault28(s,spare.species,'release')).toMatchObject({ok:false,reason:'missing-exact-original'})
  const before=s.relicEssence,oldSeq=s.relicLifetime!.seq,locked=applyVault28(s,spare.id,'protect');if(!locked.ok)throw Error(locked.reason)
  const protectedSave=parseSave(raw({...s,...locked.patch}),now)!;expect(applyVault28(protectedSave,spare.id,'release')).toMatchObject({ok:false,reason:'locked'})
  const unlock=applyVault28(protectedSave,spare.id,'unprotect');if(!unlock.ok)throw Error(unlock.reason)
  s=released({...protectedSave,...unlock.patch},spare.id);expect(s.relicLifetime!.seq).toBe(oldSeq);expect(s.relicEssence).toBe(before+2)
  expect(s.relicLifetime!.items.find(o=>o.id===spare.replacement)).toEqual(peer);expect(s.relicLifetime!.items.find(o=>o.id===spare.id)).toBeUndefined()
  expect(applyVault28(s,spare.id,'release')).toMatchObject({ok:false})
  for(const other of readVault28(s).items.filter(o=>o.species===wood&&o.id!==spare.replacement&&o.aspect===spare.aspect&&o.innate===spare.innate&&!o.protected)){s=released(s,other.id)}
  expect(applyVault28(s,spare.replacement!,'release')).toMatchObject({ok:false,reason:'last-of-variant'})
  const rebuilt=parseSave(raw(s),now)!;expect(readVault28(rebuilt).used).toBe(s.relicLifetime!.items.length)
 })
 it('named, studied, invested, worn, witnessed, locked, promised, unknown and borrowed copies are not spares',()=>{
  const s=field(20),target=readVault28(s).items.find(o=>!o.protected)!,uid=target.id
  for(const [patch,why] of [[{name:'青衫'},'keepsake'],[{bonded:true},'bond'],[{used:1},'keepsake'],[{locked:true},'locked'],
   [{enhance:1},'invested'],[{carryWitness:true},'heirloom'],[{source:'unknown'},'unique-or-unknown-source']] as const){
   const b=readLifetime(s);Object.assign(b.items.find(o=>o.id===uid)!,patch)
   const r=readVault28({...s,relicLifetime:b}).items.find(o=>o.id===uid)!;expect(r.barriers).toContain(why)
  }
  expect(readVault28({...s,inheritedRelicIds:[wood]}).items.find(o=>o.id===uid)!.barriers).toContain('heirloom')
  const b=readLifetime(s);b.items.find(o=>o.id===uid)!.holder='pupil:test'
  expect(readVault28({...s,relicLifetime:b}).items.find(o=>o.id===uid)!.barriers).toContain('awaiting-return')
  expect(readVault28(s).items[0].barriers).toContain('worn')
 })
 it('an intentionally forgiven spent record has no second salvage value and cannot dodge an ancient vow',()=>{
  const s=field(12),base=createInitialState(now,seededRandom(8)),next=crossLife23(s,{...base,reincarnationCount:s.reincarnationCount+1},[])
  const blank=readVault28(next).items.find(o=>o.phase==='absent'&&!o.protected)
  expect(blank).toBeDefined();const m=released(next,blank!.id);expect(m.relicEssence).toBe(next.relicEssence)
  expect(applyVault28(m,blank!.id,'release')).toMatchObject({ok:false,reason:'missing-exact-original'})
 })
 it('382/383/384 paid batch admission is before RNG and before debit, never last-roll peeking',()=>{
  for(const n of [382,383,384,512]){const s=fill(n),bytes=raw(s);let pulls=0
   expect(drawTreasurePool(s,10,'stones',()=>{pulls++;return .4})).toBe(null);expect(pulls).toBe(0)
   const choice=drawTreasurePool(s,1,'stones',()=>{pulls++;return .4})
   expect(!!choice).toBe(n<384);expect(raw(s)).toBe(bytes);if(n>=384)expect(pulls).toBe(0)
  }
 })
 it('full paid book can use existing owned bodies/no-slot projections, cannot smuggle a new body or charge for it',()=>{
  const full=fill(384),maxed={...full,gacha:{...full.gacha,heavenShards:9999}}
  expect(exchangeHeavenShards(maxed,'relic','relic_jiuxiao_armor')).toBe(null)
  const key=awardOrigin23(full,'tower','5','king'),one=collectWithOrigin(full,['relic_iron_cleaver'],key),after={...full,...one}
  expect(after.relicLifetime!.items).toHaveLength(385);expect(validLifetime23(after)).toBe(true)
  const twice={...after,...collectWithOrigin(after,['relic_iron_cleaver'],key)};expect(twice.relicLifetime!.items).toEqual(after.relicLifetime!.items)
  const s=fill(511),p=collectWithOrigin(s,['relic_silk_sword','relic_iron_cleaver'],awardOrigin23(s,'tower','5','king'))
  expect(validLifetime23({...s,...p})).toBe(false);expect(s.relicLifetime!.items).toHaveLength(511)
 })
 it('rejects paid batches before RNG when the actual wallet cannot express the quoted debit',()=>{
  const ordinary=seed()
  let samples=0
  const sample=()=>{samples++;return .5}
  for(const count of [1,10] as const)expect(drawTreasurePool({...ordinary,spiritStones:2**60},count,'stones',sample)).toBeNull()
  expect(drawTreasurePool({...ordinary,immortalSeekTokens:2**60},1,'token',sample)).toBeNull()
  expect(samples).toBe(0)
  const upper={...ordinary,ascensionCount:1,gacha:{...ordinary.gacha,heavenShards:2**60}}
  expect(exchangeHeavenShards(upper,'relic','relic_jiuxiao_armor')).toBeNull()
  const allowed=drawTreasurePool({...ordinary,spiritStones:1000.25},1,'stones',sample)
  expect(allowed?.nextState.spiritStones).toBe(700.25)
 })
 it('refuses an already invalid book, exhausted serial or unrepresentable return without mutating the live record',()=>{
  const s=field(12),uid=readVault28(s).items.find(o=>!o.protected)!.id,invalid=fill(513)
  expect(applyVault28(invalid,invalid.relicLifetime!.items[0].id,'protect')).toMatchObject({ok:false,reason:'invalid-original-book'})
  expect(parseSave(raw(invalid),now)).toBeNull()
  expect(applyVault28({...s,relicEssence:2**60},uid,'release')).toMatchObject({ok:false,reason:'unrepresentable-return'})
  const extreme={...s,relicLifetime:{...s.relicLifetime!,seq:Number.MAX_SAFE_INTEGER}}
  expect(grow(extreme)).toMatchObject({ok:false,reason:'collection-full'})
  let samples=0;expect(drawTreasurePool(extreme,1,'stones',()=>{samples++;return 0})).toBeNull();expect(samples).toBe(0)
 })
})
describe('one reversible sleeve, no infinite or free across-life storage',()=>{
 it('all 512 daily originals may be locked. Park exactly one, receive, swap or recall; never delete, double pay, or silently demote the other 511',()=>{
  const f=fill(512),b=readLifetime(f);for(const o of b.items)o.locked=true
  const s={...f,...projectLifetime(f,b)},before=readVault28(s)
  const rows=before.items.filter(o=>o.canKeep),a=rows[3].id,c=rows[4].id
  const prior=structuredClone(b.items.find(o=>o.id===a));expect(before.releasable).toBe(0);expect(before.exit).toBe('seal-one-or-retain-claim')
  expect(applyVault28(s,a,'release')).toMatchObject({ok:false})
  const d=applyVault28(s,a,'keep');if(!d.ok)throw Error(d.reason)
  const sitting={...s,...d.patch};expect(sitting.relicLifetime!.custody28!.original).toEqual(prior);expect(sitting.relicLifetime!.items).toHaveLength(511)
  const projection=parseSave(raw(sitting),now)!;expect(projection).not.toBeNull();expect(readVault28(projection).items.find(o=>o.id===a)).toMatchObject({sealed:true,canUndo:true,canKeep:false})
  const origin=awardOrigin23(projection,'tower','5','king'),parcel=collectWithOrigin(projection,['relic_iron_cleaver'],origin),full={...projection,...parcel}
  expect(validLifetime23(full)).toBe(true);expect(full.relicLifetime!.items).toHaveLength(512);expect(full.relicLifetime!.custody28!.original).toEqual(prior)
  expect(applyVault28(full,a,'undo')).toEqual({ok:false,reason:'return-needs-space-or-swap'})
  const seen=collectWithOrigin(full,['relic_iron_cleaver'],origin);expect(seen.relicLifetime).toBeUndefined()
  expect(applyVault28(full,a,'keep')).toMatchObject({ok:false})
  const swap=applyVault28(full,c,'keep');if(!swap.ok)throw Error(swap.reason)
  const exchanged={...full,...swap.patch};expect(exchanged.relicLifetime!.custody28!.original.id).toBe(c)
  expect(exchanged.relicLifetime!.items.find(x=>x.id===a)).toEqual(prior);expect(exchanged.relicLifetime!.items.length).toBe(512)
  expect(exchanged.relicEssence).toBe(s.relicEssence);expect(exchanged.spiritStones).toBe(s.spiritStones)
  const dup=structuredClone(exchanged);dup.relicLifetime!.custody28!.original=dup.relicLifetime!.items[0]
  expect(validLifetime23(dup)).toBe(false);expect(parseSave(raw(dup),now)).toBeNull()
  const two=structuredClone(exchanged);Object.assign(two.relicLifetime!.custody28!,{extra:prior});expect(validLifetime23(two)).toBe(false)
 })
 it('a seal never turns an unchosen namesake into a free carried body on reincarnation, including an old reader blind-round-trip',()=>{
  const f=fill(384),id=readVault28(f).items.find(o=>o.canKeep)!.id
  const seal=applyVault28(f,id,'keep');if(!seal.ok)throw Error(seal.reason)
  const s={...f,...seal.patch},n=crossLife23(s,{...createInitialState(now,seededRandom(214)),reincarnationCount:1},[])
  expect(readVault28(n).items.find(o=>o.id===id)).toMatchObject({sealed:true,phase:'absent',holder:null})
  const q=applyVault28(n,id,'undo');if(!q.ok)throw Error(q.reason)
  const returned={...n,...q.patch};expect(returned.relicLifetime!.items.find(o=>o.id===id)).toMatchObject({phase:'absent',holder:null})
  expect(returned.relicLifetime!.custody28).toBeUndefined();expect(validLifetime23(returned)).toBe(true)
 })
 it('retirement is owner-armed, no-refund and cannot spend an equipped, last, or bonded object; unrelated vault changes cancel permission',()=>{
  const f=field(22),id=readVault28(f).items.find(o=>!o.protected)!.id
  const b=readLifetime(f),o=b.items.find(x=>x.id===id)!;o.used=2;o.enhance=2;o.name='自存'
  let s={...f,...projectLifetime(f,b)}
  const v=()=>readVault28(s).items.find(x=>x.id===id)!
  expect(v()).toMatchObject({retireEligible:true,retireArmed:false,protected:true,canUnprotect:true})
  expect(applyVault28(s,id,'release').ok).toBe(false)
  let arm=applyVault28(s,id,'unprotect');if(!arm.ok)throw Error(arm.reason);s={...s,...arm.patch}
  expect(v()).toMatchObject({retireArmed:true,returns:0,protected:false})
  const other=applyVault28(s,v().replacement!,'protect');if(!other.ok)throw Error(other.reason);s={...s,...other.patch}
  expect(v().retireArmed).toBe(false);expect(applyVault28(s,id,'release').ok).toBe(false)
  arm=applyVault28(s,id,'unprotect');if(!arm.ok)throw Error(arm.reason);s={...s,...arm.patch}
  const r=applyVault28(s,id,'release');expect(r).toMatchObject({ok:true,returns:0})
  const funded=released(s,id);expect(funded.relicEssence).toBe(s.relicEssence);expect(funded.relicLifetime!.items.some(x=>x.id===id)).toBe(false)
 })
})
it('retiring an expired natural counterfoil needs the real same-facet lineage and distinct consent; a stale native origin cannot pay even after that row leaves',()=>{
 const kind='relic_silk_sword', f=seed()
 const prior=awardOrigin23(f,'tower','4','frontier'),first={...f,...collectWithOrigin(f,[kind],prior)},oid=first.relicLifetime!.items.find(o=>o.species===kind)!.id
 // Distinct genuine admissions in real V21 generations, not relabelled pointers.
 let n=crossLife23(first,{...createInitialState(now,seededRandom(2)),reincarnationCount:1},[])
 let good=false
 for(let i=1;i<=18;i++){
  const next=collectWithOrigin(n,[kind],awardOrigin23(n,'tower','4','frontier'));n={...n,...next}
  if(readVault28(n).items.find(o=>o.id===oid)!.retireEligible){good=true;break}
  n=crossLife23(n,{...createInitialState(now,seededRandom(i+15)),reincarnationCount:i+1},[])
 }
 expect(good).toBe(true);expect(applyVault28(n,oid,'release').ok).toBe(false)
 const q=applyVault28(n,oid,'unprotect');if(!q.ok)throw Error(q.reason)
 const cleared=released({...n,...q.patch},oid),fresh=cleared.relicLifetime!.items.find(o=>o.species===kind&&o.phase==='body')!
 expect(fresh.id).not.toBe(oid);expect(cleared.relicEssence).toBe(n.relicEssence)
 const next=crossLife23(cleared,{...createInitialState(now,seededRandom(25)),reincarnationCount:n.reincarnationCount+1},[])
 const stale=collectWithOrigin(next,[kind],prior)
 expect(stale.ownedRelics).not.toContain(kind);expect(stale.relicLifetime).toBeUndefined()
})
it('no up-front second slot: a consented pair of already owed prizes must actually arrive, same origins and species, to move the named original',()=>{
 const s=fill(512),b=readLifetime(s);for(const o of b.items)o.locked=true
 const start={...s,...projectLifetime(s,b)},pool=readVault28(start).items.filter(x=>x.canKeep)
 let state=start
 const take=(id:string)=>{const a=applyVault28(state,id,'keep');if(!a.ok)throw Error(a.reason);state={...state,...a.patch}}
 const grant=(from:GameState,k:string,batch:string,floor='5')=>({...from,...collectWithOrigin(from,[k],awardOrigin23(from,'tower',floor,batch))})
 take(pool[0].id)
 const option=readVault28(state).items.find(x=>x.id===pool[1].id)!
 expect(option).toMatchObject({custodyMode:'pledge-two-original-parcel',parcelFloor:5,previousDeposit:null})
 take(pool[1].id);expect(state.relicLifetime!.items).toHaveLength(511);expect(state.relicLifetime!.custody28!.second).toBeUndefined()
 expect(readVault28(state).items.find(x=>x.id===pool[1].id)).toMatchObject({canKeep:false,canUndo:true,pledged:true})
 expect(readVault28(state).items.find(x=>x.id===pool[2].id)!.canKeep).toBe(false)
 expect(applyVault28(state,pool[1].id,'release')).toMatchObject({ok:false})
 const cancelled=applyVault28(state,pool[1].id,'undo');expect(cancelled.ok).toBe(true)
 expect(parseSave(raw(state),now)).not.toBeNull()
 const wrong=grant(state,'relic_water_mirror','frontier','31')
 const bad=grant(wrong,'relic_iron_cleaver','king');expect(validLifetime23(bad)).toBe(false);expect(bad.relicLifetime!.custody28!.second).toBeUndefined()
 for(const invalid of ['wrong-shape','relic_silk_sword|tower:5:1:0:tower:5:missed-fourth:0',
   'relic_silk_sword|tower:4:0:0:tower:4:frontier:0','not_a_relic|tower:5:0:0:tower:5:missed-fourth:0']){
  const altered=structuredClone(state)
  altered.relicLifetime!.pledge28!.keys[0]=invalid
  expect(parseSave(raw(altered),now)).toBeNull()
 }
 const silk=grant(state,'relic_silk_sword','missed-fourth')
 expect(silk.relicLifetime!.items).toHaveLength(512);expect(silk.relicLifetime!.custody28!.second).toBeUndefined()
 for(const [kind,key,floor] of [['relic_water_mirror','king','5'],['relic_iron_cleaver','frontier','5'],['relic_iron_cleaver','king','6']]){
  const x=grant(silk,kind,key,floor);expect(validLifetime23(x)).toBe(false);expect(x.relicLifetime!.custody28!.second).toBeUndefined()
 }
 if(!cancelled.ok)throw Error(cancelled.reason)
 const x=grant(grant({...state,...cancelled.patch},'relic_silk_sword','missed-fourth'),'relic_iron_cleaver','king');expect(validLifetime23(x)).toBe(false)
 const accepted=grant(silk,'relic_iron_cleaver','king')
 expect(accepted.relicLifetime!.items).toHaveLength(512);expect(accepted.relicLifetime!.custody28!.second!.original.id).toBe(pool[1].id)
 expect(accepted.relicLifetime!.pledge28).toBeUndefined();expect(parseSave(raw(accepted),now)).not.toBeNull()
 for(const value of [null,false,1,'bad',[],{}])for(const key of ['custody28','pledge28','retire28']){
  const c=structuredClone(state);Object.assign(c.relicLifetime!,{[key]:value});expect(validLifetime23(c)).toBe(false)
 }
 for(const value of [null,false,1,'bad',[],{}]){const c=structuredClone(accepted);Object.assign(c.relicLifetime!.custody28!,{second:value});expect(validLifetime23(c)).toBe(false)}
})
