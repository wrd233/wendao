import { describe, it, expect } from 'vitest'
import { createInitialState,parseSave,serializeSave } from '../../saveEngine'
import { gearSlots,activeGearSets,equipRelicSlot } from '../../gearSetEngine'
import { computeDerivedStats } from '../../modifierEngine'
import { chooseRelicReforge,canDissolveRelic,dissolveIdleRelic,dissolveIdleMinorRelics,setNatalWeapon,startRelicReforge,upgradeNatalWeapon } from '../../gearDepthEngine'
import { REFINING_TIERS } from '../../../data/refining'
import { canBeginRefining,startRefining,advanceRefining,guardRefining } from '../../refiningEngine'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { GEAR_SETS } from '../../../data/gearSets'
import type {GameState} from '../../../types/game'
import {applyLifetime} from '../lifetime/actions'
import {newOriginal,projectLifetime,readLifetime} from '../lifetime/core'
import type {Original23} from '../lifetime/types'
import {applyGrowth,catalogueFit,originalGrade,sacrificeBarriers,type GrowthCommand} from './index'
import {readGrowthBattle,originalMaturity,type FreeLink} from './battle'
import {forgeRoll} from './smith'
const bamboo='relic_wooden_sword',silk='relic_silk_sword',heavy='relic_iron_cleaver',seal='relic_earth_seal',mirror='relic_water_mirror'
const world=(salt=811):GameState=>({...createInitialState(salt),realmIndex:6,spiritStones:50000,relicEssence:1500,spirit:4000,
  herbs:{green_spirit_grass:140,corrosive_vine:250,crimson_ginseng:300,jade_dew_orchid:250,scorpion_grass:200}})
function grow(s:GameState,c:GrowthCommand){const g=applyGrowth(s,c);if(!g.ok)throw Error(g.reason);return {s:{...s,...g.patch},r:g.receipt}}
function wear(s:GameState,id:string,slot?:'natal'){const g=applyLifetime(s,{kind:'equip',id,slot});if(!g.ok)throw Error(g.reason);return {...s,...g.patch}}
function smith(s:GameState,method:'plain'|'directed'|'field'='plain'){
 return grow(s,{kind:'smith',species:bamboo,method,keep:'all',...(method==='directed'?{target:'twin'}:{})})
}
function event(s:GameState,id:string,fn:(o:Original23)=>void){const b=readLifetime(s);fn(b.items.find(x=>x.id===id)!);return {...s,...projectLifetime(s,b)}}
function identify(s:GameState,id:string){return readLifetime(s).items.find(x=>x.id===id)!}
function bearing(s:GameState,species:string,trait:string){
 const b=readLifetime(s),o=newOriginal(b,species,'test-fixture',trait);b.items.push(o);b.seq++
 const state={...s,...projectLifetime(s,b)}
 return {s:wear(state,o.id),id:o.id}
}
describe('炉口：真正入库、稳定种源、交易预览不使另一件冒领',()=>{
 it('一式平锻永出普通竹；一人所持三原物有真正不同的账，重读不再生一件',()=>{
  let s=createInitialState(832);s.herbs={green_spirit_grass:4}
  const p=smith(s);s=p.s
  expect(p.r.cost).toEqual({stones:12,essence:0,herbs:{green_spirit_grass:1}})
  expect(s.spiritStones).toBe(63);expect(s.herbs.green_spirit_grass).toBe(3);expect(p.r.trait).toBe('ordinary')
  s=smith(s).s;const items=readLifetime(s).items.filter(x=>x.species===bamboo)
  expect(items.length).toBe(3);expect(new Set(items.map(x=>x.id)).size).toBe(3)
  expect(s.ownedRelics).toEqual([bamboo]);expect(new Set(items.map(x=>x.source)).size).toBe(3)
  const text=serializeSave(s,900);const back=parseSave(text,900)!;expect(back).not.toBeNull();expect(readLifetime(back)).toEqual(readLifetime(s))
 })
 it('定向每次真实耗材，同候选复取/存读不洗点，有限坏运气保底，不收拾已有物品',()=>{
  let worst=0,fields=0,seek=0
  for(let seed=1;seed<=40;seed++){
   let s=world(seed),n=0
   for(;n<12;n++){
    const cmd={kind:'smith',species:bamboo,method:'directed',keep:'special',target:'twin'} as const
    const before=structuredClone(s),a=grow(s,cmd),b=grow(parseSave(serializeSave(s,100),100)!,cmd)
    expect(a.r).toEqual(b.r);expect(s).toEqual(before);s=a.s
    if(a.r.target){expect(a.r.trait).toBe('twin');n++;break}
    expect(a.r.essenceReturned).toBe(2);expect(s.relicLifetime!.items).toHaveLength(1)
   }
   expect(s.relicLifetime!.items.at(-1)?.innate).toBe('twin');worst=Math.max(worst,n)
   for(let i=0;i<12;i++){fields+=+(forgeRoll({seed,n:i},bamboo,'field').trait==='twin')
    if(i<6)seek+=+(forgeRoll({seed,n:i},bamboo,'directed','twin').trait==='twin')}
  }
  expect(worst).toBeLessThanOrEqual(12);expect(seek).toBeGreaterThan(fields)
 })
 it('对未经得知名器、错误材料或境界拒绝，不读取授奖 RNG',()=>{
  const a=createInitialState(1),test=(cmd:GrowthCommand)=>applyGrowth(a,cmd)
  expect(test({kind:'smith',species:silk,method:'plain',keep:'all'})).toEqual({ok:false,reason:'unknown-pattern'})
  expect(test({kind:'smith',species:bamboo,method:'directed',target:'twin',keep:'all'})).toEqual({ok:false,reason:'realm'})
  expect(test({kind:'smith',species:bamboo,method:'field',target:'twin',keep:'all'}).ok).toBe(false)
  expect(applyGrowth({...a,herbs:{}},{kind:'smith',species:bamboo,method:'plain',keep:'all'})).toEqual({ok:false,reason:'materials'})
  expect(catalogueFit()).toHaveLength(49);expect(catalogueFit().filter(x=>x.reuse==='native-trajectory')).toHaveLength(6)
 })
})
describe('传统投资与真物处分',()=>{
 it('逐格 1至5星、普通材料精炼至10，所有花费可加总；另两把原物不被吞/沿用',()=>{
  let s=world(),p=smith(s);s=p.s;const id=p.r.target!,old='old:'+bamboo;s=smith(s).s
  let cost=0
  for(let n=2;n<=5;n++){const a=grow(s,{kind:'star',objectId:id});s=a.s;expect(a.r.after).toBe(n);cost+=a.r.cost.essence}
  expect(cost).toBe(42);expect(applyGrowth(s,{kind:'star',objectId:id})).toEqual({ok:false,reason:'star-cap'})
  for(let n=1;n<=10;n++)s=grow(s,{kind:'refine',objectId:id}).s
  expect(applyGrowth(s,{kind:'refine',objectId:id})).toEqual({ok:false,reason:'refine-cap'})
  expect(identify(s,old).stars).toBe(1);expect(identify(s,id).refine).toBe(10);expect(s.relicLifetime!.items).toHaveLength(3)
  const next=wear(s,id);expect(next.relicStars[bamboo]).toBe(5);expect(next.relicRefineLevels[bamboo]).toBe(10)
  const back=wear(next,old);expect(back.relicStars[bamboo]).toBe(1);expect(back.relicRefineLevels[bamboo]??0).toBe(0)
  expect(applyGrowth(s,{kind:'star',objectId:bamboo}).ok).toBe(false)
 })
 it('可辨识的普通同源，列出实际牺牲、半魄价格；其余对象不得暗中代扣',()=>{
  const first=smith(world()),s=first.s,donor=first.r.target!,o='old:'+bamboo,c={kind:'star',objectId:o,donor} as const
  const r=grow(s,c);expect(r.r.forfeited?.id).toBe(donor);expect(r.r.forfeited?.source).toBe(first.r.source)
  expect(r.r.cost.essence).toBe(3);expect(identify(r.s,o).stars).toBe(2);expect(s.relicLifetime!.items).toHaveLength(2)
  expect(r.s.relicLifetime!.items).toHaveLength(1);expect(applyGrowth(r.s,c).ok).toBe(false)
  for(const patch of [{used:1},{bonded:true},{name:'留青'},{locked:true as const},{source:'tower:5:first:1'}, {holder:'pupil:1'}, {phase:'projection' as const},
    {swordSpirit:'sword_spirit_1'},{spirit:23},{forge:1},{stars:2},{enhance:1},{innate:'twin'},{carryWitness:true}]){
   const b=readLifetime(s),d={...b.items.find(x=>x.id===donor)!,...patch} as Original23
   expect(sacrificeBarriers(s,b,d).length).toBeGreaterThan(0)
  }
  expect(canDissolveRelic(s,bamboo)).toBe(false);expect(dissolveIdleMinorRelics(s,null)).toBeNull()
  expect(dissolveIdleRelic(s,bamboo)).toBeNull();expect(startRelicReforge(s,bamboo,false)).toBeNull()
  expect(setNatalWeapon(s,bamboo)).toBeNull();expect(upgradeNatalWeapon(s,bamboo)).toBeNull();expect(canBeginRefining(s,bamboo,REFINING_TIERS[0],'stones')).toBe(false)
 })
 it('旧档未迁移时的批量选中不是弃物同意；换世与引雷准备中也不能绕过保护',()=>{
  const raw={...world(),ownedRelics:[bamboo,silk],relicStars:{[bamboo]:1,[silk]:1}}
  expect(canDissolveRelic(raw,silk)).toBe(true)
  expect(dissolveIdleMinorRelics(raw,null)).toBeNull()
  expect(dissolveIdleMinorRelics(raw,null,[silk,silk])).toBeNull()
  expect(dissolveIdleMinorRelics(raw,null,[silk])?.ownedRelics).toEqual([bamboo])
  for(const protection of [{inheritedRelicIds:[silk]},{starterReplicaIds:[silk]},{phantomRelicIds:[silk]}, {relicSpiritExp:{[silk]:1}},
   {relicStars:{[silk]:2}},{relicRefineLevels:{[silk]:1}},{trials:{...raw.trials,activeId:'lone_sword'}}]){
   const s={...raw,...protection};expect(canDissolveRelic(s,silk)).toBe(false);expect(dissolveIdleRelic(s,silk)).toBeNull()
  }
  const s={...raw,pendingRelicRoll:{relicId:bamboo,affixes:[{id:'fury',grade:1},{id:'wind',grade:0}]} } as GameState
  expect(applyGrowth(s,{kind:'smith',species:bamboo,method:'plain',keep:'all'})).toEqual({ok:false,reason:'unsettled-reforge'})
  const p=smith(raw);expect(applyGrowth({...p.s,trials:{...raw.trials,activeId:'lone_sword'}},{kind:'star',objectId:'old:'+bamboo,donor:p.r.target!})).toEqual({ok:false,reason:'protected-donor'})
 })
 it('合法旧洗练从开炉就点名；同种另一件在中途获奖及存读不能冒领词缀，旧无名歧义不能猜',()=>{
  const raw=world(),paid=startRelicReforge(raw,bamboo,false,()=>.2,1000)
  expect(paid).not.toBeNull();expect(paid!.pendingRelicRoll.original23).toBe('old:'+bamboo)
  const before={...raw,...paid},b=readLifetime(before),spare=newOriginal(b,bamboo,'tower:6:first:1','ordinary')
  b.items.push(spare);b.seq++
  const added={...before,...projectLifetime(before,b)},s=parseSave(serializeSave(added,1000),1000)!
  expect(s).not.toBeNull();const chosen=chooseRelicReforge(s,true);expect(chosen).not.toBeNull()
  const end={...s,...chosen};expect(identify(end,'old:'+bamboo).affixes).toEqual(paid!.pendingRelicRoll.affixes)
  expect(identify(end,spare.id).affixes).toBeUndefined();expect(end.spiritStones).toBe(before.spiritStones)
  const legacy={...s,pendingRelicRoll:{...s.pendingRelicRoll!,original23:undefined}}
  expect(chooseRelicReforge(legacy,true)).toBeNull();expect(chooseRelicReforge(legacy,false)?.relicAffixes).toEqual(s.relicAffixes)
 })
 it.each([bamboo,'relic_roaring_sword'])('预览/真实蜕变不洗原材质或改稀见：%s',id=>{
  let s=world();const row=bearing(s,id,'ordinary');s=row.s
  s=event(s,row.id,o=>{o.used=1;o.stars=3;o.enhance=2})
  const before=structuredClone(s),a=applyGrowth(s,{kind:'quality',objectId:row.id})
  expect(s).toEqual(before);expect(a.ok).toBe(true);if(!a.ok)return
  const next={...s,...a.patch},x=identify(s,row.id),y=identify(next,row.id)
  expect(originalGrade(y)).toBe(originalGrade(x)+1);expect(y.source).toBe(x.source);expect(y.innate).toBe(x.innate);expect(y.stars).toBe(3)
  expect(originalMaturity(next).edge).toBeGreaterThan(originalMaturity(s).edge);expect(computeDerivedStats(next).swordDamage).toBeGreaterThan(computeDerivedStats(s).swordDamage)
  if(RELIC_MAP[id].rarity==='mythic')expect(applyGrowth(next,{kind:'quality',objectId:row.id})).toEqual({ok:false,reason:'grade-cap'})
 })
 it('旧抽取的原有权益可点名划给一把，绝不先用同名原物或收第二份钱',()=>{
  let s=smith(world()).s;const id=s.relicLifetime!.items.at(-1)!.id
  s={...s,relicLifetime:{...s.relicLifetime!,legacyStars:{[bamboo]:1},legacyRefine:{[bamboo]:1}}}
  const g=grow(s,{kind:'allocate-star',objectId:id});expect(g.r.cost).toEqual({stones:0,essence:0,herbs:{}})
  expect(g.s.spiritStones).toBe(s.spiritStones);expect(identify(g.s,id).stars).toBe(2);expect(applyGrowth(g.s,{kind:'allocate-star',objectId:id}).ok).toBe(false)
  expect(applyGrowth(g.s,{kind:'allocate-refine',objectId:id}).ok).toBe(false)
  const h=grow(event(g.s,id,o=>{o.stars=5}),{kind:'allocate-refine',objectId:id});expect(identify(h.s,id).refine).toBe(1)
 })
 it('分别淬铭：同类旧入口歧义拒绝。点名未佩二剑承九击，保存中途再接，非目标原物绝不沾上铭文',()=>{
  const base=smith(world()),id=base.r.target!,o='old:'+bamboo
  expect(startRefining(base.s,bamboo,'silver','stones')).toBeNull()
  const a=grow(base.s,{kind:'inscribe',objectId:id,tier:'silver',payment:'stones'});let s=a.s
  expect(s.refiningTrial!.companion23!.objects).toEqual([id])
  for(let i=0;i<9;i++){
   const tr=s.refiningTrial!,p=advanceRefining(s,tr.strikeTimeLeft-.15);s={...s,...p.nextState}
   const g=guardRefining(s,'spirit');expect(g).not.toBeNull();s={...s,...g}
   s={...s,...advanceRefining(s,s.refiningTrial!.strikeTimeLeft).nextState}
   if(i===2)s=parseSave(serializeSave(s,1000),1000)!
  }
  expect(identify(s,id).inscription).toBeDefined();expect(identify(s,id).scars.length).toBe(1);expect(identify(s,o).inscription).toBeUndefined()
  expect(s.relicInscriptions[bamboo]).toBeUndefined();expect(s.refiningTrial).toBeNull()
 })
})
function fixture(kind:FreeLink){
 const cfg=kind==='storm-redirect'?[bamboo,'storm-knot',mirror,'near']:
  kind==='wood-ward'?[bamboo,'stout',mirror,'near']:[heavy,'anvil',seal,'field']
 const a=bearing(world(),cfg[0],cfg[1]), b=bearing(a.s,cfg[2],cfg[3]);return {a,b,cfg}
}
describe('自由共鸣与老套装互不冒领',()=>{
 it.each(['storm-redirect','wood-ward','ground-seal'] as const)('%s 单件/成形/拆装/同胚不同先天/在藏/不兼容/同时成套',kind=>{
  const {a,b,cfg}=fixture(kind);expect(readGrowthBattle(a.s).links).not.toContain(kind)
  const kit=readGrowthBattle(b.s);expect(kit.links).toContain(kind);expect(kit.contributors[kind]).toEqual([a.id,b.id])
  const unequip=applyLifetime(b.s,{kind:'unwear',id:b.id});if(!unequip.ok)throw Error(unequip.reason)
  const spare={...b.s,...unequip.patch};expect(readGrowthBattle(spare).links).not.toContain(kind)
  const switched=bearing(b.s,cfg[0],'ordinary');expect(readGrowthBattle(switched.s).links).not.toContain(kind)
  const wrong=event(b.s,a.id,o=>{o.holder='pupil:fake'});expect(readGrowthBattle(wrong).links).not.toContain(kind)
  let s=b.s;for(const id of [cfg[2]===mirror?'relic_qingming_case':'relic_qingming_robe','relic_qingming_mark'])s=bearing(s,id,'ordinary').s
  expect(activeGearSets(s).some(x=>x.id==='qingming'&&x.two)).toBe(true);expect(readGrowthBattle(s).links).toContain(kind)
  expect(readGrowthBattle(s).links.filter(x=>x===kind)).toHaveLength(1)
 })
 it('九套、通配、孤剑、虚影和第五实位仍由旧引擎决定；低阶没有伪装反应',()=>{
  expect(GEAR_SETS).toHaveLength(9)
  for(const set of GEAR_SETS){
   let s:GameState={...world(),daoTiers:{gear_soul:4}};for(const [id] of set.pieces)s=bearing(s,'relic_'+id,'ordinary').s
   const old=activeGearSets(s).find(x=>x.id===set.id);expect(old?.count).toBe(4);expect(old?.four).toBe(true)
   const stages={...s,realmIndex:0,daoTiers:{}};expect(gearSlots(stages,[])).not.toContain('natal');expect(activeGearSets(stages).filter(x=>x.four)).toEqual([])
  }
  const empty=world();expect(equipRelicSlot({...empty,realmIndex:0},'natal',bamboo)).toBeNull()
 })
})
