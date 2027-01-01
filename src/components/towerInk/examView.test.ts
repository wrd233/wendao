import { expect, it } from 'vitest'
import { combatFixture } from '../../engine/towerInk/combatFixtures'
import { lookupFloor } from '../../data/v15Combat'
import { stepArena } from '../../engine/towerInk'
import { examFrame, respond, paintExam } from './examView'
import { projection } from './view'
import { PaintBudget } from './clock'

it.each([15,30,45,65,95,145,80,50])('F%i 首秒、前摇、真实开窗与同刻去重', floor => {
  const {s}=combatFixture([],floor)
  s.mode='manual'
  s.config.frequency=1
  s.enemies[0].maxHp=s.enemies[0].hp=1e9
  expect(examFrame(s,false)?.opening?.alpha).toBe(.65)
  stepArena(s,119)
  expect(examFrame(s,true)?.opening).toMatchObject({alpha:1,scale:1})
  stepArena(s)
  expect(examFrame(s,false)?.opening).toBeUndefined()
  stepArena(s,lookupFloor(floor)!.timing.firstTellTick-s.tick)
  const f=examFrame(s,false)!
  if (!('pin' in f)) throw Error('no tell')
  expect(f.pin.phase).toBe('telegraph')
  expect(respond(s,f.pin.context,false)).toBe(false)
  stepArena(s,f.r.openTick-s.tick)
  const a=examFrame(s,true)!
  if (!('pin' in a)) throw Error('no window')
  expect(a.pin).toMatchObject({phase:'open',ready:true,segments:3,arcMotion:false})
  expect(a.r.closeTick-a.r.openTick).toBe(a.cue.windowTicks)
  const budget=new PaintBudget(true,true)
  budget.used.effects=40
  paintExam({} as CanvasRenderingContext2D,projection(true),a,budget)
  expect(a.extra.effects).toBe(0)
  expect(respond(s,a.pin.context,true)).toBe(false)
  expect(respond(s,{...a.pin.context,castUID:'old'},false)).toBe(false)
  expect(respond(s,a.pin.context,false)).toBe(true)
  expect(respond(s,a.pin.context,false)).toBe(false)
  expect(s.inputs.at(-1)?.tick).toBe(s.tick+1)
  expect(s.exam?.lastAnswerTick).toBeUndefined()
})

it('末刻再排队已迟',()=>{
  const {s}=combatFixture([],65)
  s.mode='manual'
  s.config.frequency=1
  stepArena(s,335)
  const f=examFrame(s,false)!
  if (!('pin' in f)) throw Error('no window')
  expect(f.pin.ready).toBe(false)
  expect(respond(s,f.pin.context,false)).toBe(false)
})
