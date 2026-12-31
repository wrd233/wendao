import {expect,it} from 'vitest'
import {combatFixture} from './combatFixtures'
import {createArena,currentExamResponse,queueInput,stepArena} from './index'
import {arenaPhase,attachAttempt} from './observation'
import {TicketLedger} from './ticketLedger'
import {combatRules} from './combatArbiter'

it('关闭观测不改变下一次红圈编号，同一条手动输入带逐刻一致',()=>{
  const {s:on,rows}=combatFixture([],95,'blade')
  const off=createArena(on.setup)
  attachAttempt(off,new TicketLedger('test',arenaPhase(off),combatRules))
  for(const s of [on,off]){
    s.enemies[0].maxHp=s.enemies[0].hp=1e12
    s.config.attack=10
  }
  let submitted=0
  for(let tick=1;tick<=1450;tick++){
    const r=on.exam?.redCircle
    if(r && tick===r.openTick){
      const input=currentExamResponse(on)!
      expect(input).toBeDefined()
      expect(currentExamResponse(off)).toEqual(input)
      for(const s of [on,off])queueInput(s,input)
      submitted++
    }
    stepArena(off)
    stepArena(on)
    expect(off.exam).toEqual(on.exam)
    expect(off.player.hp).toBe(on.player.hp)
  }
  expect(submitted).toBe(2)
  expect(rows.some(r=>r.tick<240&&r.unit==='hp'&&r.origin==='native')).toBe(true)
  expect(off).toEqual(on)
  stepArena(on,7300)
  expect(currentExamResponse(on)).toBeUndefined()
})
it('真实触发及完全拦截都有可追溯的原生根',()=>{
  const {s,rows}=combatFixture(['long_gong','qihai_laozu'],50)
  s.enemies[0].maxHp=s.enemies[0].hp=1e15
  stepArena(s,7300)
  const payments=rows.filter(r=>r.type==='ticket'&&r.accepted)
  expect(payments.length).toBeGreaterThan(0)
  for(const p of payments)expect(rows.some(r=>r.origin==='native'&&r.rootEventID===p.rootEventID&&
    r.phaseID===p.phaseID&&r.tick<=p.tick)).toBe(true)
})
