import { afterEach, expect, it, vi } from 'vitest'
import { previewPractice, useWorldStore as store, buildHomecomingSingleAction as choose } from '../../store/worldStore'
import { saveSession } from '../../store/saveSession'
import { REALMS, realmForState } from '../../data/realms'
import { ALL_MERIDIANS } from '../../data/meridians'
import { makeHordeSetup } from '../towerFusion'
import { runInkDuel } from '../towerInk'
import { createGrandInitialState, resumeCultivation, serializeSave } from '../saveEngine'
import { canUnlockMeridian } from '../meridianEngine'
import { grandCultivationGoal } from '../tribulationEngine'
import { pickSmartNextAction } from '../smartNextAction'
import { gameAttention } from '../attentionEngine'
import { computeDerivedStats } from '../modifierEngine'
import { evaluateGameCave } from '../caveGrid'
import { alchemyPlan } from '../alchemyEngine'
import { PILL_MAP } from '../../data/pills'
import { readLifetime, projectLifetime } from '../natalCraft/lifetime/core'

const t=1767571200000
const before=store.getState
const initial=before()
afterEach(()=>{
  store.setState(initial)
  vi.restoreAllMocks()
})

it('Store 试演与同输入实战一致，借卡、出错、重试零写入且无可结算对象',()=>{
  const s=createGrandInitialState(t)
  s.realmIndex=4
  s.daoTiers.alchemy_sage=2
  s.bestTowerWave=s.towerPeakWave=149
  s.battlePillSlots=['battle_fury','battle_life']
  s.pills.battle_fury=s.pills.battle_life=1
  store.setState({...s,saveEpoch:54,saveStatus:'ready'})
  const state=before(), bytes=serializeSave(state,t)
  const meta={sourceSHA:'abc',srcTree:'def',attemptID:'first',saveEpoch:'spoof'}
  const setup=makeHordeSetup(state,{...state.towerInk, ecology:true},150)
  expect(setup.pills).toHaveLength(2)
  const duel=runInkDuel(setup)
  const write=vi.spyOn(saveSession,'write')
  const clock=vi.spyOn(Date,'now'), random=vi.spyOn(Math,'random')
  const result=previewPractice(150,{},meta)!
  expect(duel).toMatchObject(result.summary)
  expect(result.observations.at(-1)).toMatchObject({saveEpoch:'54',sourceSHA:'abc',srcTree:'def',terminal:true,
    attemptID:'first',encounterMode:'practice',setupFingerprint:setup.fingerprint})
  expect(result).not.toHaveProperty('arena')
  expect(result).not.toHaveProperty('patch')
  const temporary={guardians:['wu_yong','feng_jiuge'],auto:true} as const
  const borrowed=state.previewPractice(150,temporary,{...meta,attemptID:'borrow',seed:17})!
  expect(borrowed.guardians).toEqual(temporary.guardians)
  expect(state.previewPractice(150,temporary,{...meta,attemptID:'again',seed:17})!.summary).toEqual(borrowed.summary)
  expect(()=>state.previewPractice(150,{guardians:['wu_yong','wu_yong']},meta)).toThrow(RangeError)
  expect(()=>state.previewPractice(0,{},meta)).toThrow(RangeError)
  expect(clock).not.toHaveBeenCalled()
  expect(random).not.toHaveBeenCalled()
  expect(write).not.toHaveBeenCalled()
  expect(before()).toBe(state)
  expect(serializeSave(before(),t)).toBe(bytes)
  store.setState({saveStatus:'stale'})
  expect(previewPractice(150,{},meta)).toBeNull()
})

it('本次回单只给一个可兑现动作，影子报价不改境、不扣款、不吞待选',()=>{
  const s=resumeCultivation(createGrandInitialState(t),t+28800000)
  const report=s.pendingOfflineSummary!
  const bytes=serializeSave(s,t)
  const step=choose(s,report)
  if (step.kind!=='meridian') throw Error(JSON.stringify(step))
  expect(canUnlockMeridian(s,ALL_MERIDIANS.find(n=>n.id===step.id)!)).toBe(true)
  expect(serializeSave(s,t)).toBe(bytes)
  expect(choose(s,{...report}).kind).toBe('wait')
  expect(choose({...s,pendingOfflineSummary:null},report).kind).toBe('wait')
  const ready={...s,bestTowerWave:10,towerPeakWave:10}
  expect(grandCultivationGoal(ready).ready).toBe(true)
  expect(choose(ready,report).kind).toBe('breakthrough')
  expect(choose({...ready,pendingDestinyChoices:['a']},report).kind).toBe('wait')
  const short=choose({...ready,qi:0,spiritStones:0},report)
  expect(short).toMatchObject({kind:'wait',reason:expect.stringContaining('360')})
  expect(JSON.stringify(short)).not.toContain('漏')
  const a={...s,realmIndex:10,realmSubStage:2 as const,minorSubStage:3 as const,bestTowerWave:600,towerPeakWave:600}
  const r=realmForState(a)
  Object.assign(a,{qi:r.qiCap,spirit:r.breakthroughReq.spiritMin,spiritStones:r.breakthroughReq.spiritStones})
  expect(choose(a,report)).toMatchObject({kind:'ascension',title:'去照心镜'})
  expect(a.ascensionMirrorCleared).toBe(false)
})

it('同一关、实物、实价并保留破境石款。无报价时不宣传可买',()=>{
  const wake=resumeCultivation(createGrandInitialState(t),t+28800000)
  const s={...wake,realmIndex:3,bestTowerWave:164,towerPeakWave:164,minorSubStage:3 as const,
    realmSubStage:2 as const,daoTiers:{gear_soul:3},spiritStones:265873,qi:0,
    unlockedSystems:[...REALMS[3].unlocksSystems]}
  const book=readLifetime(s)
  Object.assign(book.items.find(o=>o.id===book.slots.weapon)!,{stars:3,enhance:60})
  const state={...s,...projectLifetime(s,book)}
  const bytes=serializeSave(state,t)
  const report=s.pendingOfflineSummary
  expect(choose(state,report)).toMatchObject({kind:'investment',floor:165,id:book.slots.weapon})
  expect(choose({...state,spiritStones:realmForState(state).breakthroughReq.spiritStones!},report).kind).toBe('wait')
  expect(choose({...state,towerInk:{...state.towerInk,auto:false}},report).kind).toBe('wait')
  expect(serializeSave(state,t)).toBe(bytes)
})

it('六百关不为可压炉、无战事与游乐场可用性抢主动作',()=>{
  const s={...createGrandInitialState(t),realmIndex:6,bestTowerWave:300,towerPeakWave:300,spirit:10000,
    unlockedSystems:[...REALMS[6].unlocksSystems]}
  const batch=alchemyPlan(PILL_MAP.qi_gathering_pill,'gentle',0,evaluateGameCave(s))
  s.alchemy.batch={...batch,elapsedSec:batch.durationSec*.9}
  const result=gameAttention(s,computeDerivedStats(s),false)
  expect(result.systems.sect).toBeUndefined()
  expect(result.systems.alchemy).toBeUndefined()
  expect(result.systems.cave).toBeUndefined()
  expect(['alchemy','cave','sect','market']).not.toContain(pickSmartNextAction(s)?.kind)
  expect(JSON.stringify(result)).not.toMatch(/每日|塔防|牌局|宗战|剑匣|星战/)
})
