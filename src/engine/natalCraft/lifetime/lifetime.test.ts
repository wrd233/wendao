import {describe,expect,it,vi} from 'vitest'
import {RELICS,RELIC_MAP} from '../../../data/relicsAndTechniques'
import {createInitialState,parseSave,serializeSave,encodeSave,decodeSave,resumeCultivation,SAVE_KEY} from '../../saveEngine'
import {readGameBackup} from '../../historicalSave'
import {readLifetime,projectLifetime,newOriginal,resolveOriginal,ambiguous23,noteAward23} from './core'
import {applyLifetime,type LifeAction23} from './actions'
import {recordBattleUse} from './battle'
import {startTribulation} from '../../tribulationEngine'
import {breakthroughReserve} from '../../progressionEngine'
import {equipRelicSlot} from '../../gearSetEngine'
import {freshTwinState,apply,wood,now,first} from './testKit'
import {actLives,readLives} from '../../chronicle/lives'
import {collectRelics} from '../../equipmentCollection'
import {grantTreasure} from '../../gachaEngine'
import {applyGrowth} from '../growth'
import {createSaveSession} from '../../../store/saveSession'
import {validEpochInheritance} from '../../ascensionEngine'
import {clearPlannedGift} from '../../chronicle/livesCarry'
import {canInheritRelic,resetMortalLife} from '../../prestigeEngine'
import {prepareWorld} from '../../../../docs/development/V8-22B/identity/rites'
import {advanceIdleProduction,calculateOfflineProgress} from '../../offlineEngine'
import {validLifetime23} from './validate'
import type {GameState} from '../../../types/game'

const issue=(s:GameState,a:LifeAction23)=>{const t=applyLifetime(s,a);return t.ok?{...s,...t.patch}:null}
const reload=(s:GameState)=>parseSave(serializeSave(s,now),now)!
describe('V21 compact original property',()=>{
 it('49 species migrate without invented past or changing old investment; read-only identity is stable',()=>{
  const s={...createInitialState(now),ownedRelics:RELICS.map(r=>r.id),relicStars:{[wood]:5},relicSpiritExp:{[wood]:108.5}}
  const before=serializeSave(s,now),b=readLifetime(s)
  expect(b.items).toHaveLength(49);expect(b.items.every(i=>i.source==='unknown'&&!i.scars.length)).toBe(true)
  expect(resolveOriginal(b,wood)).toMatchObject({stars:5,spirit:108.5});expect(serializeSave(s,now)).toBe(before)
  const next=reload({...s,...projectLifetime(s,b)});expect(readLifetime(next)).toEqual(readLifetime(reload(next)))
  expect(decodeSave(encodeSave(serializeSave(next,now)))?.relicLifetime).toEqual(next.relicLifetime)
 })
 it('three bamboo: physical use, swaps, rename, lock, individual stars and warm training stay isolated',()=>{
  let s=freshTwinState();const ids=s.relicLifetime!.items.map(o=>o.id)
  expect(new Set(ids).size).toBe(3);expect(resolveOriginal(readLifetime(s),wood)).toBeNull();expect(ambiguous23(s,wood)).toBe(true)
  expect(issue(s,{kind:'rename',id:wood,name:'盗名'})).toBeNull()
  for(const [i,id] of ids.entries()){
   if(i)s=apply(s,{kind:'equip',id})
   s=apply(s,{kind:'rename',id,name:'器'+i});s=apply(s,{kind:'lock',id})
   s={...s,...recordBattleUse(s,s,[id,ids[(i+1)%3]])}
   expect(s.equippedBySlot.weapon).toBe(wood);expect(readLifetime(s).slots.weapon).toBe(id)
  }
  const o=readLifetime(reload(s)).items
  expect(o.map(x=>[x.name,x.used,x.stars,x.forge,x.spirit,x.locked])).toEqual([['器0',1,1,0,1,true],['器1',1,3,2,221,true],['器2',1,5,3,551,true]])
  expect(equipRelicSlot(s,'weapon',wood)).toBeNull()
  expect(issue(s,{kind:'gift',id:ids[1],to:'1:qingxuan'})).toBeNull()
 })
 it('gift shows actual selected object; reacquisition of a body or meeting the pupil never steals it back',()=>{
  let s=freshTwinState(),id=s.relicLifetime!.items[1].id
  s={...s,...actLives(s,{type:'admit',id:'1:qingxuan'})}
  s=apply(s,{kind:'rename',id,name:'寸心'})
  s=apply(s,{kind:'gift',id,to:'1:qingxuan'})
  expect(s.ownedRelics).toContain(wood);expect(reload(s)?.lives?.students[0].gift).toMatchObject({originalId:id,stars:3,forge:2})
  expect(issue(s,{kind:'rename',id,name:'无权'})).toBeNull()
  const next=reload(resetMortalLife(s,createInitialState(now),null,0))
  const alive={...next,pendingDestinyChoices:[]},echo=readLives(alive).echoes.find(x=>x.student.gift?.originalId===id)!
  const met=reload({...alive,...actLives(alive,{type:'visit',id:echo.id})})
  expect(met.lives?.visits[echo.id]).toBeDefined()
  const grant=grantTreasure(met,{kind:'relic',itemId:wood,rarity:RELIC_MAP[wood].rarity},{source:'tower',sourceId:'5',eventKey:'2:5:reward:1'})
  const received=reload({...met,...grant.nextState}),b=readLifetime(received),old=b.items.find(o=>o.id===id)!
  expect(old).toMatchObject({name:'寸心',owner:'pupil:1:qingxuan',stars:3,phase:'body'})
  const live=resolveOriginal(b,wood)!;expect(live.id).not.toBe(id);expect(live.name).toBeUndefined();expect(live.scars).toHaveLength(0)
 })
 it('a loan has distinct owner and holder; cancellation of wear does not cancel a contract; an unused body cannot bind',()=>{
  let s=freshTwinState();const b=readLifetime(s),id=b.items[1].id;s={...s,...actLives(s,{type:'admit',id:'1:qingxuan'})}
  expect(issue(s,{kind:'bind',id})).toBeNull()
  s=apply(s,{kind:'equip',id});s={...s,...recordBattleUse(s,s,[id])};s=apply(s,{kind:'bind',id})
  s=apply(s,{kind:'unwear',id});expect(s.relicLifetime!.contract).toBe(id)
  s=apply(s,{kind:'release',id});s=apply(s,{kind:'lend',id,to:'1:qingxuan'});expect(issue(s,{kind:'bind',id})).toBeNull()
  expect(readLifetime(reload(s)).items.find(x=>x.id===id)?.holder).toBe('pupil:1:qingxuan')
  s=apply(s,{kind:'return',id});s=apply(s,{kind:'renew',id})
  expect(s.relicLifetime!.contract).toBe(id)
 })
 it('reshape keeps the named original/history but severs the old shape strengths even via a legacy slot call',()=>{
  let s={...createInitialState(now),realmIndex:6,spiritStones:20,relicEssence:10} as GameState
  s={...s,...recordBattleUse(s,s,[first])};s=apply(s,{kind:'bind',id:first});s=apply(s,{kind:'rename',id:first,name:'有痕'})
  s=reload(apply(s,{kind:'reshape',id:first}));expect(s.natalWeaponId).toBeNull();expect(s.equippedRelics).not.toContain(wood)
  expect(equipRelicSlot(s,'weapon',wood)).toBeNull();expect(readLifetime(s).items[0]).toMatchObject({name:'有痕',used:1,form:'crucible'})
  s=apply(s,{kind:'reshape',id:first});expect(equipRelicSlot(s,'weapon',wood)).not.toBeNull()
 })
 it('change of species mirror cannot weaken compact contract authority or transfer unrelated investment',()=>{
  const s=freshTwinState(),b=readLifetime({...s,natalWeaponId:wood,relicStars:{[wood]:4}})
  expect(b.contract).toBeNull();expect(b.items.map(x=>x.stars)).toEqual([1,3,5])
 })
 it('no old history is inferred from a legacy witness-free strike or a realm jump; switching away and back voids start evidence',()=>{
  const base=prepareWorld(freshTwinState(),'breakthrough',1),trial=startTribulation(base)
  let s={...base,tribulation:{...trial,strike:8} as GameState['tribulation']}
  const original=trial.companion23!.objects[0]
  expect(breakthroughReserve(s).relicLifetime?.items.find(o=>o.id===original)?.scars.length).toBe(1)
  s={...s,...equipRelicSlot(s,'weapon',null)}
  expect(s.tribulation!.companion23!.objects).toEqual([])
  s={...s,equippedBySlot:base.equippedBySlot}
  expect(breakthroughReserve(s).relicLifetime?.items.find(o=>o.id===original)?.scars.length??0).toBe(0)
  expect(breakthroughReserve({...base,tribulation:null}).relicLifetime).toBeUndefined()
  expect(breakthroughReserve({...base,tribulation:{...trial,strike:8,companion23:undefined}}).relicLifetime).toBeUndefined()
 })
 it('legacy replica, phantom, actual redemption, historical unknown and cap-safe failures',()=>{
  const blank=createInitialState(now)
  let old={...blank,realmIndex:6,historicalRelics:[wood,'relic_silk_sword'],starterReplicaIds:[wood],relicStars:{[wood]:5}}
  const b=readLifetime(old);expect(b.items).toHaveLength(1);expect(b.items[0]).toMatchObject({phase:'replica',stars:1,source:'unknown'})
  const patch={starterReplicaIds:[],phantomRelicIds:[]},x=noteAward23({...old,...projectLifetime(old,b)},patch,[wood])
  expect(x.relicLifetime!.items[1].id).not.toBe(b.items[0].id)
  const s=freshTwinState();const bytes=serializeSave(s,now);expect(parseSave(bytes,now)).not.toBeNull()
  const bad=(fn:(s:GameState)=>void)=>{const c=JSON.parse(bytes) as GameState;fn(c);expect(parseSave(JSON.stringify(c),now)).toBeNull()}
  bad(c=>{c.relicLifetime!.items[1].id=first});bad(c=>{c.relicLifetime!.slots.weapon='missing'})
  bad(c=>{c.relicLifetime!.items[1].owner='pupil:unknown'});bad(c=>{c.relicLifetime!.items[1].scars=[{id:'invented',kind:'breakthrough',life:1,target:'2',choice:'taken'}]});bad(c=>{c.relicLifetime!.items[1].source='a'.repeat(1024*1024)})
  bad(c=>{c.schemaVersion=20});bad(c=>{c.relicLifetime!.slots.natal=first})
  const legacy={...blank,schemaVersion:20};expect(readGameBackup(JSON.stringify(legacy),now)?.state.schemaVersion).toBe(21)
  expect(readLifetime(resumeCultivation(reload(s),now+120000)).items.map(x=>x.id)).toEqual(readLifetime(s).items.map(x=>x.id))
 })
 it('real idle sword-pool heat follows only the worn twin with no focus fallback, online = offline',()=>{
  const s=freshTwinState(),b=readLifetime(s);s.caveGrid[2][2]={row:2,col:2,buildingId:'sword_pool'}
  const on={...s,...advanceIdleProduction(s,180)},off={...s,...calculateOfflineProgress(s,180).nextState}
  const hi=readLifetime(on).items[0].spirit
  expect(hi).toBeGreaterThan(0);expect(readLifetime(off).items[0].spirit).toBeCloseTo(hi,8)
  const swapped=apply(on,{kind:'equip',id:b.items[1].id})
  expect(swapped.relicSpiritExp[wood]).toBe(220)
  const next={...swapped,...advanceIdleProduction(swapped,180)}
  expect(readLifetime(next).items[1].spirit).toBeGreaterThan(220)
  expect(readLifetime(next).items[0].spirit).toBe(hi)
  expect(readLifetime(reload(next)).items[2].spirit).toBe(550)
 })
 it('the second equipped bamboo cannot borrow the first bamboo’s natal passive, even though the oath survives',()=>{
  let s=freshTwinState()
  s={...s,...recordBattleUse(s,s,[first])};s=apply(s,{kind:'bind',id:first})
  expect(s.natalWeaponId).toBe(wood)
  s=apply(s,{kind:'equip',id:s.relicLifetime!.items[1].id})
  expect(s.relicLifetime!.contract).toBe(first);expect(s.natalWeaponId).toBeNull()
  s=apply(reload(s),{kind:'equip',id:first});expect(s.natalWeaponId).toBe(wood)
 })
 it('a genuine receipt delivered again after gifting cannot produce a second body, star, or material',()=>{
  let s:GameState={...createInitialState(now),realmIndex:6,bestTowerWave:5}
  const k='relic_iron_cleaver',origin={source:'tower' as const,sourceId:'5',eventKey:'one-paid-chest'}
  s={...s,...collectRelics(s,[k],origin)}
  const id=resolveOriginal(readLifetime(s),k)!.id
  s={...s,...actLives(s,{type:'admit',id:'1:qingxuan'})};s=apply(s,{kind:'gift',id,to:'1:qingxuan'})
  const repeat=reload({...s,...collectRelics(s,[k],origin)});expect(repeat.ownedRelics).not.toContain(k)
  expect(readLifetime(repeat).items.filter(o=>o.species===k)).toHaveLength(1)
  const twice=grantTreasure(repeat,{itemId:k,kind:'relic',rarity:'rare'},origin)
  expect(twice.nextState).toEqual({})
 })
 it('carry unwearable sibling by id: old code would silently copy the other’s three growth tables',()=>{
  let s=freshTwinState();const id=s.relicLifetime!.items[1].id
  s=apply(s,{kind:'carry',id});const xb=resolveOriginal(readLifetime(s),id)!
  const cross=reload(resetMortalLife(s,createInitialState(now),null,0))
  const xc=resolveOriginal(readLifetime(cross),id)!
  expect([xc.stars,xc.refine,xc.spirit,xc.forge,xc.phase]).toEqual([xb.stars,xb.refine,xb.spirit,xb.forge,'projection'])
  expect(cross.relicStars[wood]).toBe(xb.stars);expect(xc.id).toBe(xb.id)
 })
 it('legacy bag/epoch/sect requests never choose an ambiguous original; a named inscribed body can cross the epoch',()=>{
  let s=freshTwinState();const k='relic_thunder_box',b=readLifetime(s)
  const a=newOriginal(b,k,'a');b.seq++;b.items.push(a)
  const c=newOriginal(b,k,'c');b.seq++;b.items.push(c);c.inscription={id:'storm_etch',tierId:'violet'}
  s={...s,...projectLifetime(s,b)}
  expect(canInheritRelic(s,k)).toBe(false);expect(canInheritRelic(s,k,c.id)).toBe(true)
  expect(()=>clearPlannedGift(s,k)).toThrow('ambiguous-original')
  expect(validEpochInheritance(s,{kind:'relic',id:k})).toBeNull()
  expect(issue(s,{kind:'epoch',id:a.id})).toBeNull()
  s=apply(s,{kind:'epoch',id:c.id});expect(reload(s).relicLifetime!.epochOriginal).toBe(c.id)
  expect(validEpochInheritance(s,s.epochInheritance,c.id)).toEqual({kind:'relic',id:k})
  s=apply(s,{kind:'unepoch',id:c.id});expect(reload(s).epochInheritance).toBeNull()
 })
 it('persistent faults, stale contexts, reset, replace, historical rollback retain the bytes of the original save',()=>{
  const files=new Map<string,string>(), clock=Date.now(), bytes=serializeSave(freshTwinState(),clock)
  let fail=false
  vi.stubGlobal('window',{});vi.stubGlobal('localStorage',{getItem:(k:string)=>files.get(k)??null,setItem:(k:string,v:string)=>{if(fail&&k===SAVE_KEY)throw Error('disk full');files.set(k,v)}})
  try{
   files.set(SAVE_KEY,bytes);const a=createSaveSession(),b=createSaveSession()
   expect(a.load().saveStatus).toBe('ready');expect(b.load().saveStatus).toBe('ready')
   const updated=serializeSave(apply(freshTwinState(),{kind:'rename',id:first,name:'续篁'}),clock)
   fail=true;expect(a.write(updated)).toBe('unavailable');expect(files.get(SAVE_KEY)).toBe(bytes)
   fail=false;expect(a.write(updated)).toBe('ready');expect(b.write(bytes)).toBe('stale');expect(files.get(SAVE_KEY)).toBe(updated)
   const empty=serializeSave(createInitialState(clock),clock)
   expect(a.write(empty,true)).toBe('ready');expect(a.beforeReplace()).toBe(updated);expect(readLifetime(a.load().state).items).toHaveLength(1)
   const code=encodeSave(updated), restored=decodeSave(code)!;expect(readLifetime(restored).items).toHaveLength(3)
   expect(a.write(serializeSave(restored,clock),true)).toBe('ready')
   const err=JSON.parse(updated);err.relicLifetime.items[1].id=first;const damaged=JSON.stringify(err)
   files.set(SAVE_KEY,damaged);expect(a.load().saveStatus).toBe('invalid');expect(a.write(empty)).toBe('invalid');expect(files.get(SAVE_KEY)).toBe(damaged)
   expect(a.write(empty,true)).toBe('ready');expect(files.get(SAVE_KEY+':damaged')).toBe(damaged)
  }finally{vi.unstubAllGlobals()}
 })
 it('a crowded collection reserves 128 real awards; the 513th award is refused atomically before a full tower grant',async()=>{
  const {useGameStore:g}=await import('../../../store/useGameStore'),{runInkDuel}=await import('../../towerInk')
  const src={...createInitialState(now),realmIndex:4,bestTowerWave:4,towerPeakWave:90,spiritStones:6800,relicEssence:80}
  const b=readLifetime(src);for(let i=1;i<512;i++){
   const o=newOriginal(b,wood,'synthetic:capacity:'+i);b.items.push(o);b.seq++
   if(b.items.length===384){
    const at={...src,...projectLifetime(src,b),herbs:{...src.herbs,green_spirit_grass:30}}
    expect(applyGrowth(at,{kind:'smith',species:wood,method:'plain',keep:'all'})).toMatchObject({ok:false,reason:'collection-full'})
    expect(at.spiritStones).toBe(6800);expect(at.relicLifetime!.items.length).toBe(384)
   }
  }
  const s={...src,...projectLifetime(src,b)},old=g.getState(),get=g.getState
  expect(validLifetime23(s)).toBe(true);let raw=''
  try{
   g.setState({...s,saveStatus:'ready',saveEpoch:old.saveEpoch+9,saveNow:()=>{raw=serializeSave(get(),now)}})
   const start=get().beginInk({form:'sword',stance:'B',auto:true},5)!;expect(start).toBeTruthy();expect(get().launchInk(start)).toBe(true)
   const result=runInkDuel(start,[{tick:1,input:{type:'q'}}]);expect(result.won).toBe(true)
   const pre=raw,wallet=get().spiritStones;expect(get().settleInk(start,result)).toBe(false)
   expect(raw).toBe(pre);expect(get().bestTowerWave).toBe(4);expect(get().spiritStones).toBe(wallet)
   expect(get().ownedRelics).not.toContain('relic_iron_cleaver');expect(parseSave(raw,now)?.relicLifetime?.items).toHaveLength(512)
  }finally{g.setState(old,true)}
 })
 it('invalid imports cannot manufacture an equipped or contractual right; malformed origin has no paid side effect',()=>{
  const s=freshTwinState(),b=readLifetime(s);b.contract='never-existed';expect(validLifetime23({...s,relicLifetime:b})).toBe(false)
  const x=newOriginal(b,'relic_silk_sword','gift:absent');expect(x.scars).toEqual([])
 })
})
