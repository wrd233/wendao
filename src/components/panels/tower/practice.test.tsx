import { afterEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createGrandInitialState, serializeSave } from '../../../engine/saveEngine'
import { createArena, inkResult, stepArena, ARENA_LIMIT, queueInput, currentExamResponse } from '../../../engine/towerInk'
import { makeHordeSetup } from '../../../engine/towerFusion'
import { useWorldStore as store } from '../../../store/worldStore'
import { saveSession } from '../../../store/saveSession'
import { defeatReading, listenToBattle } from '../../towerInk/battleReport'
import { PracticeEntry } from './PracticeEntry'
import { beginPractice, reviewPractice } from './PracticeRoom'

const before=store.getState()
const now=1767571200000
afterEach(()=>{store.setState(before);vi.restoreAllMocks()})

it.each([15,30,45,65,95,145,80,50])('F%i 战败只显示这一局的一句诊断与同敌入口',floor=>{
  const state=createGrandInitialState(now)
  const plan={auto:false,form:'sword',stance:'A',ecology:true} as const
  const setup=makeHordeSetup(state,plan,floor,undefined,undefined,false,73)
  const arena=createArena(setup)
  const {rows,context}=listenToBattle(arena,17)
  const result=inkResult(stepArena(arena,ARENA_LIMIT))
  expect(result.won).toBe(false)
  const reading=defeatReading(rows,floor,plan,73,result,context)
  expect(reading.diagnosis.id).not.toMatch(/^NONE/)
  const html=renderToStaticMarkup(<PracticeEntry floor={floor} prior={reading} plan={plan}/>)
  expect(html.split(reading.diagnosis.text)).toHaveLength(2)
  expect(html).toContain('data-testid="practice-entry"')
  expect(html).not.toContain('战力不足')
  expect(defeatReading([],floor,plan,73,result).diagnosis.id).toBe('NONE_INVALID')
})

it('试演双人借卡、换式、真实输入带复核和退场不结算、不写档',()=>{
  const state=createGrandInitialState(now)
  state.realmIndex=4
  state.daoTiers.alchemy_sage=2
  state.bestTowerWave=state.towerPeakWave=149
  state.battlePillSlots=['battle_fury','battle_life']
  state.pills.battle_fury=state.pills.battle_life=1
  store.setState({...state,saveStatus:'ready',saveEpoch:33})
  const original=store.getState(), bytes=serializeSave(original,now)
  const writes=vi.spyOn(saveSession,'write')
  // The public hook narrows Zustand's API. Verify its listener at runtime.
  if (!('subscribe' in store) || typeof store.subscribe !== 'function') throw new Error('缺少状态订阅')
  const notify=vi.fn(),unsubscribe=store.subscribe(notify)
  try {
    const trial=beginPractice(145,{guardians:['wu_yong','feng_jiuge'],auto:false,form:'blade',stance:'B'},73)!
    expect(trial.initial.guardians).toEqual(['wu_yong','feng_jiuge'])
    expect(trial.setup.pills.length).toBe(2)
    const s=createArena(trial.setup)
    listenToBattle(s,33,trial.options.attemptID,false)
    stepArena(s,192)
    const input=currentExamResponse(s)!
    expect(input.attemptID).toEqual(trial.options.attemptID)
    queueInput(s,input)
    const result=inkResult(stepArena(s,ARENA_LIMIT))
    expect(reviewPractice(trial,result)?.summary.ticks).toBe(result.ticks)
    expect(reviewPractice(trial,{...result,tape:[],ticks:result.ticks+1})).toBeUndefined()
    expect(notify).not.toHaveBeenCalled()
    expect(writes).not.toHaveBeenCalled()
    expect(store.getState()).toBe(original)
    expect(serializeSave(store.getState(),now)).toBe(bytes)
  } finally {unsubscribe()}
},20000)
