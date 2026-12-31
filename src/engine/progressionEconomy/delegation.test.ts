import { afterEach, expect, it, vi } from 'vitest'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { REALMS } from '../../data/realms'
import type { GameState } from '../../types/game'
import { advanceIdleProduction, calculateOfflineProgress } from '../offlineEngine'
import { previewWarmOrder, canAutoWarm, finishKiln, startAlchemyBatch, setEntrusted } from '../alchemyEngine'
import { evaluateGameCave } from '../caveGrid'
import { buildCaveCell, captureCaveBlueprint } from '../caveBlueprint'
import { PILL_MAP } from '../../data/pills'
import { planWorldBossBatch, sweepWorldBossPatch } from '../worldBossMetaEngine'
import { saveSession } from '../../store/saveSession'
import { useWorldStore as store } from '../../store/worldStore'
import { previewDelegation, confirmDelegationPatch } from './delegation'
import { withHandProof, authorize } from './authorizationFixture'

const t = 1767571200000
const before = store.getState()
const base = ():GameState => ({...createGrandInitialState(t),realmIndex:4,bestTowerWave:200,towerPeakWave:200,
  unlockedSystems:[...REALMS[4].unlocksSystems],herbs:{green_spirit_grass:26}})
const session = (s:GameState) => ({...s,saveStatus:'ready',saveEpoch:7})
const reload = (s:GameState) => parseSave(serializeSave(s,t),t)!
const order = {kind:'warm',batches:4,reserve:20,offline:true} as const
const off = (s:GameState,n=600) => ({...s,...calculateOfflineProgress(s,n,()=>.99,true).nextState})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  store.setState({...before,delegationReceipt:undefined, invitations:undefined})
})

it('旧开关、图鉴、废丹、武火、分身和自动成丹均无手证，禁止默认投料',()=>{
  const s = base(), id = s.alchemy.selectedRecipeId
  const batch = startAlchemyBatch(PILL_MAP[id],'gentle',s.herbs,0,evaluateGameCave(s))!.batch
  const good = {pillId:id,count:1}
  for (const k of [s.alchemy,finishKiln(s.alchemy,batch,{pillId:'waste_pill',count:1}),
    finishKiln(s.alchemy,{...batch,fireMode:'fierce'},good),finishKiln(s.alchemy,batch,good,true),
    finishKiln(s.alchemy,{...batch,autoWarm:true},good)]) {
    const state = {...s,alchemy:{...k,autoCraft:true}}
    expect(previewWarmOrder(state,order)).toBeNull()
    expect(off(state).herbs).toEqual(s.herbs)
  }
  const proven = withHandProof(s)
  expect(canAutoWarm(setEntrusted(proven.alchemy,true))).toBe(false)
  expect(previewWarmOrder({...proven,spiritFire:'moon'},order)).toBeNull()
  expect(previewWarmOrder({...proven,alchemy:{...proven.alchemy, fireMode:'fierce'}},order)).toBeNull()
  expect(previewWarmOrder(proven,order)?.rows[0]).toMatchObject({need:2,cost:2,owned:26,left:24})
  expect(off(proven).herbs).toEqual(s.herbs)
})

it('文火按实际投料扣次数，在线、离线、读档分段同账，留草/断料/到量不自动复燃',()=>{
  const s = withHandProof(base()), paid = reload(authorize(s,order))
  const away = off(paid)
  let live = paid
  for(let i=0;i<60;i++) {
    live = {...live,...advanceIdleProduction(live,10,true)}
    if (i === 11) live = reload(live)
  }
  expect(away.herbs.green_spirit_grass).toBe(20)
  expect(away.alchemyBrewCount).toBe(3)
  expect(away.alchemy.stopped).toBe('reserve')
  expect(live.herbs).toEqual(away.herbs)
  expect(live.alchemy).toEqual(away.alchemy)
  expect(live.alchemyBrewCount).toBe(3)
  expect(off({...live,herbs:s.herbs}).herbs).toEqual(s.herbs)
  const stock = off({...paid, herbs:{green_spirit_grass:1}})
  expect(stock.alchemy.stopped).toBe('stock')
  expect(stock.pills).toEqual(s.pills)
  for (const limits of [{...order,target:1},{...order,batches:1}]) {
    const done = off(authorize(s,limits))
    expect(done.alchemy.stopped).toBe('complete')
    expect(done.alchemyBrewCount).toBe(1)
    expect(done.herbs.green_spirit_grass).toBe(24)
  }
  expect(off(authorize(s,{...order,offline:false})).alchemy.stopped).toBe('offline')
  expect(off({...paid,reincarnationCount:1}).alchemy.stopped).toBe('changed')
  expect(off({...paid,unlockedSystems:['combat']}).alchemy.stopped).toBe('changed')
  expect(off({...paid,alchemy:{...paid.alchemy,fireMode:'demonic'}}).herbs).toEqual(s.herbs)
  const bad = {...paid.alchemy.order!,remaining:-1}
  expect(parseSave(serializeSave({...paid,alchemy:{...paid.alchemy,order:bad}},t),t)).toBeNull()
})

it('撤授权保留在制，换方换火与旧回调不能再投',async()=>{
  const s = withHandProof(base())
  store.setState({...s,saveEpoch:23,saveStatus:'ready',delegationReceipt:undefined})
  const g = store.getState
  const q = g().previewDelegation(order)!
  expect(await g().confirmDelegation(q)).toBe(true)
  g().tick(1)
  expect(g().alchemy.batch?.autoWarm).toBe(true)
  expect(g().revokeWarmOrder()).toBe(true)
  expect(g().alchemy.batch?.autoWarm).toBe(true)
  await g().confirmDelegation(q)
  expect(g().alchemy.order).toBeUndefined()
  g().tick(300)
  expect(g().herbs.green_spirit_grass).toBe(24)
  expect(g().alchemyBrewCount).toBe(1)
  expect(await g().confirmDelegation(g().previewDelegation(order)!)).toBe(true)
  g().setFireMode('fierce')
  g().setFireMode('gentle')
  g().toggleAutoCraft()
  expect(g().alchemy.order).toBeUndefined()
  expect(await g().confirmDelegation(g().previewDelegation(order)!)).toBe(true)
  g().selectRecipe(Object.values(PILL_MAP).find(p=>!p.isWaste && !p.hidden && !p.basePillId && p.id!==s.alchemy.selectedRecipeId)!.id)
  expect(g().alchemy.order).toBeUndefined()
})

function cave() {
  const s = base()
  s.daoUpgrades.dao_cave_blueprint = 1
  s.caveGrid[0][0] = buildCaveCell(0,0,'meditation_mat',t)
  s.caveGrid[0][1] = buildCaveCell(0,1,'herb_plot',t)
  s.caveGrid[0][2] = buildCaveCell(0,2,'spirit_spring',t)
  s.caveBlueprint = captureCaveBlueprint(s)
  s.caveGrid = base().caveGrid
  s.caveGrid[0][2] = buildCaveCell(0,2,'herb_plot',t)
  s.caveGrid[0][2].farm!.keptSec = 9
  s.spiritStones = 10000
  return s
}

it('复原只付这一组，冲突、保护与额度复核，不替人轮收留养',()=>{
  const s = cave(), input = session(s), bytes = serializeSave(s,t)
  const request = {kind:'cave',reserve:100} as const
  const q = previewDelegation(input,request,t)!
  if (!q.placements || q.cost === undefined) throw Error()
  expect(q.placements).toHaveLength(2)
  expect(q.conflicts).toBe(1)
  expect(serializeSave(s,t)).toBe(bytes)
  expect(previewDelegation({...input,spiritStones:q.cost+99},request,t)).toBeNull()
  expect(previewDelegation({...input,spiritStones:q.cost-1},request,t)).toBeNull()
  const changed = cave()
  changed.caveGrid[0][0] = buildCaveCell(0,0,'spirit_spring',t)
  expect(confirmDelegationPatch(session(changed),q,t)).toBeNull()
  expect(confirmDelegationPatch({...input,saveEpoch:9},q,t)).toBeNull()
  expect(confirmDelegationPatch({...input,reincarnationCount:1},q,t)).toBeNull()
  const result = confirmDelegationPatch(input,q,t)
  if (!result || result==='already') throw Error()
  const paid = reload({...s,...result})
  expect(paid.spiritStones).toBe(s.spiritStones-q.cost)
  expect(paid.caveGrid[0][2]).toEqual(s.caveGrid[0][2])
  expect(confirmDelegationPatch(session(paid),q,t)).toBe('already')
  expect(previewDelegation(session(paid),request,t)).toBeNull()
  const held = off({...paid,caveCare:undefined},28800)
  expect(held.herbs).toEqual(paid.herbs)
  expect(held.caveGrid[0][1].farm!.progressSec).toBeGreaterThan(0)
  const gathered = off({...paid,caveCare:{...paid.caveCare!,autoGather:true}},28800)
  expect(gathered.herbs.green_spirit_grass).toBeGreaterThan(paid.herbs.green_spirit_grass)
  expect(gathered.caveGrid[0][2].farm!.keptSec).toBe(28809)
})

const boss = 'red_furnace_lord'
function raids():GameState {
  return {...base(), worldBoss:{tickets:2,lastTicketAt:t,crystals:0,lifeRebirthSeals:0,
    records:{[boss]:{bestBarsBroken:8,claimedBarMilestones:[1,3,5,8],totalRaids:1,lifeSlain:false,everSlain:false}}}}
}
it('二令逐令按旧八管的九成打七管，共四晶与原材料，不升纪录、不授课、不发真杀',()=>{
  const s = raids()
  const quote = planWorldBossBatch(s,boss,2,t)!
  expect(quote.quote).toMatchObject({bars:7,crystals:4,tickets:2,left:0,count:2,essence:6,materials:{guMortal:12}})
  const once = {...s,...sweepWorldBossPatch(s,boss,t)}
  const twice = {...once,...sweepWorldBossPatch(once,boss,t)}
  const now = {...s,...quote.patch}
  expect(now).toEqual(twice)
  expect(now.worldBoss!.records[boss]).toEqual({...s.worldBoss!.records[boss],totalRaids:3})
  expect(now.daoMastery).toBe(s.daoMastery)
  expect(reload(now).worldBoss).toEqual(now.worldBoss)
  expect(planWorldBossBatch(s,boss,undefined,t)!.quote.count).toBe(1)
  expect(planWorldBossBatch(s,boss,'all',t)!.quote).toEqual(quote.quote)
  for(const n of [-1,0,.5,3,Infinity,NaN]) expect(planWorldBossBatch(s,boss,n,t)).toBeNull()
  expect(planWorldBossBatch(s,'nether_bone_emperor',1,t)).toBeNull()
  s.worldBoss!.records[boss]!.bestBarsBroken=1
  expect(planWorldBossBatch(s,boss,1,t)!.quote.bars).toBe(1)
})

it('批扫确认前只读，令/报价变化整批失败，落盘失败不发布，成功只写一次',async()=>{
  vi.spyOn(Date,'now').mockReturnValue(t)
  store.setState({...raids(),saveEpoch:14,saveStatus:'ready',delegationReceipt:undefined})
  const g = store.getState
  vi.stubGlobal('window',{})
  vi.stubGlobal('navigator',{locks:{request:(_:string,_o:unknown,fn:(lock:unknown)=>boolean)=>fn({})}})
  const write = vi.spyOn(saveSession,'write').mockReturnValue('unavailable')
  const q = g().previewDelegation({kind:'boss',bossId:boss,count:2})!
  expect(write).not.toHaveBeenCalled()
  if (!('crystals' in q)) throw Error()
  expect(await g().confirmDelegation({...q,crystals:8})).toBe(false)
  expect(confirmDelegationPatch(g(),q,t+43200000)).toBeNull()
  expect(write).not.toHaveBeenCalled()
  expect(await g().confirmDelegation(q)).toBe(false)
  expect(g().worldBoss).toEqual(raids().worldBoss)
  write.mockClear().mockReturnValue('ready')
  store.setState({saveStatus:'ready'})
  expect(await g().confirmDelegation(q)).toBe(true)
  expect(await g().confirmDelegation(q)).toBe(true)
  expect(await g().confirmDelegation({...q,crystals:10})).toBe(false)
  expect(write).toHaveBeenCalledTimes(1)
  expect(parseSave(write.mock.calls[0][0],t)?.worldBoss).toEqual(g().worldBoss)
  expect(g().worldBoss?.crystals).toBe(4)
})

it('一次奇观凭证未点名不得代付，阵图换版或凭证被用先重报',()=>{
  const s = cave()
  s.daoTiers.cave_world = 1
  s.carriedProofId='cave_world'
  s.caveBlueprint![1][0]='sword_corridor'
  const request={kind:'cave',reserve:0} as const
  expect(previewDelegation(session(s),request,t)).toBeNull()
  const paid=previewDelegation(session(s),{...request,useProof:true},t)!
  if (!paid?.placements) throw Error('奇观没有报价')
  expect(paid.placements.some(p=>p.carriedWonder)).toBe(true)
  expect(confirmDelegationPatch(session({...s,daoEvidence:{carriedProofSpent:true}}),paid,t)).toBeNull()
  const next=authorize(s,{...request,useProof:true})
  expect(next.daoEvidence.carriedProofSpent).toBe(true)
  expect(next.caveGrid[1][0].carriedWonder).toBe(true)
  s.caveBlueprint![2][3]='meditation_mat'
  expect(confirmDelegationPatch(session(s),paid,t)).toBeNull()
})

it('授权已存但开下一炉时存储失效，保留料和在制，不对外发布扣费',()=>{
  const s=authorize(withHandProof(base()),order)
  store.setState({...s,saveStatus:'ready',saveEpoch:347})
  vi.stubGlobal('window',{})
  const write=vi.spyOn(saveSession,'write').mockReturnValue('stale')
  store.getState().tick(1)
  const after=store.getState()
  expect(write).toHaveBeenCalledTimes(1)
  expect(after.herbs).toEqual(s.herbs)
  expect(after.alchemy).toMatchObject({stopped:'save',autoCraft:false,batch:null})
  expect(after.alchemy.order).toBeUndefined()
  expect(after.saveStatus).toBe('stale')
})
