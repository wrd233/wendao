import {describe,expect,it} from 'vitest'
import {seededRandom} from '../../../utils/random'
import {createInitialState} from '../../saveEngine'
import {collectRelics} from '../../equipmentCollection'
import {equipRelicSlot} from '../../gearSetEngine'
import {makeHordeSetup,type TowerPlan} from '../../towerFusion'
import {ARENA_LIMIT,createArena,inkResult,queueInput,runInkDuel,stepArena} from '../../towerInk'
import {HERBS} from '../../../data/herbs'
import {RELIC_MAP} from '../../../data/relicsAndTechniques'
import {CARRIERS,previewShape,type CarrierWitness,type Shape,type Species} from './shaping'
import {checkpoint,finishReplay,replayTower,restoreReplay,startReplay,stepReplay} from './replay'
import {compareOldEnemy} from './compare'
import {FLIGHT_CAP} from './trajectory'

const wood='relic_wooden_sword',blade='relic_iron_cleaver',silk='relic_silk_sword'
const basePlan:TowerPlan={form:'sword',stance:'A',auto:false}
const basic:Shape={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:0,tether:false}
function lab(spec:Species=wood){
 const game=createInitialState(812,seededRandom(812))
 Object.assign(game,collectRelics(game,[...new Set([wood,silk,blade,spec])]))
 if(RELIC_MAP[spec].slot==='ornament') game.realmIndex=5
 if(RELIC_MAP[spec].slot==='armor') game.realmIndex=4
 Object.assign(game,equipRelicSlot(game,RELIC_MAP[spec].slot,spec))
 game.herbs={...game.herbs,green_spirit_grass:3,corrosive_vine:2}
 const item:CarrierWitness={objectId:'control:'+spec,speciesId:spec,form:spec,owner:'host',holder:'host',
   activeThunderSources:['unit-source']} // explicit stub for unit isolation; audit regenerates events from real paid rites.
 return {game,item}
}
function trial(spec:Species=wood,shape:Shape=basic){
 const {game,item}=lab(spec)
 const c=previewShape(game,item,'host',['silk-tether'],shape)
 if(!c.ok)throw Error(c.issues.join('/'))
 return {game,item,build:c.build}
}
describe('与生产引擎逐拍同源，而非第二张伤害表',()=>{
 it.each([1,5])('第 %i 层无炼法的每拍身体、判定、血量与末局完全一致',floor=>{
  const {game}=lab(),plan={...basePlan,auto:true}
  const s=startReplay(game,{floor,plan}),original=createArena(makeHordeSetup(game,plan,floor))
  while(original.status==='running'){
    stepArena(original);stepReplay(s)
    // All tactical state every tick; no sampling of HP or strike/defeat events.
    expect(s.arena.tick).toBe(original.tick)
    expect(s.arena.player).toEqual(original.player)
    expect(s.arena.enemies.map(e=>[e.id,e.hp,e.poise,e.x,e.y,e.openUntil])).toEqual(original.enemies.map(e=>[e.id,e.hp,e.poise,e.x,e.y,e.openUntil]))
    expect(s.arena.log.length).toBe(original.log.length)
  }
  expect(s.arena).toEqual(original)
  expect(finishReplay(s).result).toEqual(runInkDuel(makeHordeSetup(game,plan,floor)))
 })
 it('有录入：同一次按键在同一拍进正式队列；读仪器不改角色及战局',()=>{
   const {game}=lab(),before=structuredClone(game),plan={...basePlan},tape=[{tick:93,input:{type:'aim' as const,x:1,y:2}},{tick:278,input:{type:'guard' as const}}]
   const a=replayTower(game,{floor:5,plan,tape}),s=createArena(makeHordeSetup(game,plan,5))
   while(s.status==='running'){for(const x of tape.filter(x=>x.tick===s.tick+1))queueInput(s,x.input);stepArena(s)}
   expect(a.result).toEqual(inkResult(s));expect(a.log).toEqual(s.log);expect(game).toEqual(before)
 })
 it('逐项锁定：不把换形、甲乙、输入或托管偷算成换装',()=>{
   const {game}=lab(),r={floor:1,plan:{...basePlan,auto:true}}
   const x=compareOldEnemy(game,r,{kind:'equipment',slot:'weapon',item:blade});expect(x.ok).toBe(true)
   if(x.ok){expect(x.before.result.won&&x.after.result.won).toBe(true);expect(x.betterOutcome).toBe('faster');expect(x.before.contract.form).toBe(x.after.contract.form)}
   const impossible=compareOldEnemy(game,r,{kind:'equipment',slot:'natal',item:blade});expect(impossible.ok).toBe(false)
   for(const c of [{kind:'operator',auto:false},{kind:'form',form:'blade'},{kind:'stance',stance:'B'},{kind:'input',tape:[{tick:7,input:{type:'dash'}}]}] as const){
     const ab=compareOldEnemy(game,r,c);expect(ab.ok).toBe(true)
     if(ab.ok)expect(ab.before.contract.roster).toEqual(ab.after.contract.roster)
   }
 })
})
describe('有证材料、相容边界和不可递归的塑形',()=>{
 it('候选不靠流派白名单；所有成物、部位、草材都从真实表取',()=>{
  for(const id of Object.keys(CARRIERS))expect(RELIC_MAP[id]?.name).toBeTruthy()
  const {game,item}=lab();const before=structuredClone(game)
  // Unlisted mix: staggered outbound hook, one branch, seeking incoming threat, held one beat.
  const newRecipe={...basic,trigger:'outward' as const,aim:'threat' as const,hold:1 as const,branches:1 as const,tether:true}
  const v=previewShape(game,item,'host',['silk-tether'],newRecipe);expect(v.ok).toBe(true)
  expect(v.required).toEqual({green_spirit_grass:1,corrosive_vine:1})
  expect(Object.keys(v.required).every(id=>HERBS.some(h=>h.id===id))).toBe(true)
  expect(previewShape(game,item,'host',[],newRecipe)).toMatchObject({ok:false,issues:['unlearned']})
  expect(game).toEqual(before)
 })
 it('拒绝无取雷、铁长木枝、分击自触发、超承载、缺材、借剑与炉形',()=>{
  const {game,item}=lab();const heavy=lab(blade)
  expect(previewShape(game,{...item,activeThunderSources:[]},'host',[],basic)).toMatchObject({ok:false,issues:['no-storm']})
  expect(previewShape(game,{...item,form:'crucible'},'host',[],basic)).toMatchObject({ok:false,issues:['wrong-form']})
  expect(previewShape(game,{...item,holder:'pupil'},'host',[],basic)).toMatchObject({ok:false})
  expect(previewShape(game,item,'host',[],{...basic,trigger:'child-impact'})).toMatchObject({ok:false,issues:['self-trigger']})
  expect(previewShape(heavy.game,heavy.item,'host',[],{...basic,trigger:'impact',branches:1})).toMatchObject({ok:false,issues:['no-flex']})
  expect(previewShape(game,item,'host',['silk-tether'],{...basic,tether:true,hold:2,branches:2})).toMatchObject({ok:false,issues:['no-room']})
  expect(previewShape({...game,herbs:{}},item,'host',[],{...basic,branches:1})).toMatchObject({ok:false,issues:['material']})
  expect(previewShape(game,{...item,activeThunderSources:['one','one']},'host',[],basic)).toMatchObject({ok:false,issues:['bad-source']})
 })
 it.each([[wood,'return','sword'],[silk,'outward','sword'],[blade,'impact','blade'],
  ['relic_water_mirror','reflection','sword'],['relic_venom_gourd','reservoir','sword'],['relic_earth_seal','ward','sword']] as const)(
    '%s 同一来源也必须到本器的时机、有真实血量变化',(spec,trigger,form)=>{
    const {game,build}=trial(spec,{...basic,trigger})
    const r=replayTower(game,{floor:spec==='relic_water_mirror'?45:5,plan:{...basePlan,form,auto:true},build})
    const hits=r.trace.filter(e=>e.phase==='hit')
    expect(hits.length).toBeGreaterThan(0)
    for(const hit of hits)expect(r.log.some(h=>h.tick===hit.tick&&h.target===hit.target&&h.actual===hit.amount&&h.kind===hit.mechanism)).toBe(true)
 })
 it('青竹慢雷会错过移动敌人；原性守枝不含任何实验雷源',()=>{
   const {game,build}=trial()
   const req={floor:26,plan:basePlan}
   const original=replayTower(game,req),rescue=replayTower(game,{...req,build})
   const greedy=replayTower(game,{...req,build:trial(wood,{...basic,hold:2}).build})
   const plain=trial(wood,{...basic,payload:'native',trigger:'ward',aim:'threat',tether:true,branches:1})
   const woodGuard=replayTower(plain.game,{...req,build:plain.build})
   expect([original.result.won,rescue.result.won,greedy.result.won,woodGuard.result.won]).toEqual([false,true,false,true])
   expect(woodGuard.metrics.interceptedThreats).toBeGreaterThan(0);expect(plain.build.sources).toEqual([])
   expect(woodGuard.trace.some(e=>e.mechanism.includes('雷'))).toBe(false)
   expect(greedy.trace.some(e=>e.phase==='miss')).toBe(true)
 })
 it('暂停没有副作用，改变敌手/录入/绑定不能冒认旧断点，读档重播无损',()=>{
  const {game,build}=trial(),req={floor:3,plan:basePlan,build},r=startReplay(game,req)
  stepReplay(r,89);const seal=checkpoint(r)
  stepReplay(r,0);expect(checkpoint(r)).toEqual(seal)
  const restored=restoreReplay(game,req,JSON.parse(JSON.stringify(seal)))
  expect(finishReplay(stepReplay(restored,ARENA_LIMIT))).toEqual(finishReplay(stepReplay(r,ARENA_LIMIT)))
  expect(()=>restoreReplay(game,{...req,floor:5},seal)).toThrow()
  expect(()=>restoreReplay(game,{...req,tape:[{tick:7,input:{type:'dash'}}]},seal)).toThrow()
  expect(()=>replayTower({...game,...equipRelicSlot(game,'weapon',blade)},req)).toThrow()
 })
 it('实场目标死亡、空放、终局在途消散可复核；九份雷不生枝且伤害不九倍',()=>{
  const {game,item}=lab(),high=previewShape(game,{...item,activeThunderSources:Array.from({length:9},(_,i)=>'s'+i)},'host',[],basic)
  if(!high.ok)throw Error('high')
  const s=startReplay(game,{floor:2,plan:basePlan,build:high.build})
  stepReplay(s,ARENA_LIMIT);const r=finishReplay(s)
  expect(r.trace.some(e=>e.why==='target-died')).toBe(true)
  expect(r.trace.every(e=>e.strand===0)).toBe(true)
  const a=replayTower(game,{floor:5,plan:{...basePlan,auto:true},build:trial().build}),b=replayTower(game,{floor:5,plan:{...basePlan,auto:true},build:high.build})
  expect(b.trace.find(e=>e.phase==='hit')!.amount/a.trace.find(e=>e.phase==='hit')!.amount).toBeLessThan(1.35)
 })
 it('出场空阵和终局未到之器势不伤亡灵；独立天生雷不能冒充同渡炼雷',()=>{
   const {game,build,item}=trial()
   const r=startReplay(game,{floor:5,plan:basePlan,build})
   while(!r.channel.flights.length&&r.arena.status==='running')stepReplay(r)
   expect(r.channel.flights.length).toBeGreaterThan(0)
   // Deliberately isolated edge case: remove the occupants only after a real launch.
   r.arena.enemies=[];const pre=r.channel.log.length;stepReplay(r)
   const late=r.channel.log.slice(pre);expect(late.some(x=>x.why==='arena-closed')).toBe(true)
   expect(late.some(x=>x.phase==='hit')).toBe(false)
   const state={...game,...collectRelics(game,['relic_thunder_box'])}
   Object.assign(state,equipRelicSlot(state,'artifact','relic_thunder_box'))
   const clean={...item,activeThunderSources:[]}
   expect(previewShape(state,clean,'host',[],basic)).toMatchObject({ok:false,issues:['no-storm']})
   const native=previewShape(state,clean,'host',[],{...basic,payload:'native'})
   if(!native.ok)throw Error(native.issues.join('/'))
   const actual=replayTower(state,{floor:24,plan:basePlan,build:native.build})
   expect(actual.log.some(h=>h.kind==='链雷'&&h.actual>0)).toBe(true)
   expect(actual.trace.some(e=>e.mechanism.includes('雷'))).toBe(false)
 })
 it('弯轨按每拍扫掠位置判定，路径导通耗用自身份额，不能击中未来身体',()=>{
   const {game,build}=trial(wood,{...basic,aim:'crowd',branches:1,tether:true,route:'crossing'})
   const r=replayTower(game,{floor:24,plan:basePlan,build})
   const crossed=r.trace.filter(h=>h.why==='crossed-trajectory')
   expect(crossed.length).toBeGreaterThan(0)
   for(const h of crossed){
     expect(h.enemyAt).toBeDefined()
     expect(Math.hypot(h.enemyAt!.x-h.at.x,h.enemyAt!.y-h.at.y)).toBeLessThan(.9)
     expect(r.log.some(x=>x.tick===h.tick&&x.target===h.target&&x.actual===h.amount)).toBe(true)
   }
   expect(new Set(crossed.map(e=>e.root+':'+e.strand)).size).toBe(crossed.length)
 })
 describe('低功耗不改判定或逻辑轨迹；单层含四潮，极值下物理队列有界',()=>{
  const {game,build}=trial(wood,{...basic,trigger:'outward',aim:'crowd',branches:2,tether:true})
  const req={floor:44,plan:{...basePlan,auto:true,stance:'B' as const},build}
  let rich: ReturnType<typeof replayTower>
  const reference=()=> rich ??= replayTower(game,{...req,profile:'rich'})
  it('完整特效下四潮与队列上限',()=>{
   const a=reference()
   expect(a.metrics.peakFlights).toBeLessThanOrEqual(FLIGHT_CAP)
   expect(a.contract.roster.length).toBe(36)
  })
  it.each(['eco','still'] as const)('%s 逐帧复核',profile=>{
   const a=reference(), b=replayTower(game,{...req,profile})
   expect(b.result).toEqual(a.result)
   expect(b.trace).toEqual(a.trace)
   if(profile==='still') expect(b.view.frames.every(f=>f.events.length<=3&&f.events.every(e=>e.phase!=='pass'))).toBe(true)
  })
 })
})
