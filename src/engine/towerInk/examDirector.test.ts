import { expect,it } from 'vitest'
import { LIVE, lookupFloor, lookupWindow } from '../../data/v15Combat'
import { combatFixture } from './combatFixtures'
import { currentExamResponse,queueInput,stepArena } from './index'
import { offset,point } from './geometry'
import { tactics } from './tactics'

function quiet(floor:number,form:'blade'|'star'='blade',stance:'A'|'B'='B') {
  const f=combatFixture([],floor,form,stance)
  const {s}=f
  s.mode='manual'
  s.config.frequency=1
  s.config.attack=10
  s.enemies[0].maxHp=s.enemies[0].hp=1e9
  s.obstacles=[]
  return f
}
it.each(LIVE.exams.map(e=>e.floor))('F%i 原生编队、共享总血、实体现身与首次预告',floor=>{
  const exam=lookupFloor(floor)!
  const {s,rows}=quiet(floor)
  expect(s.exam).toMatchObject({questionId:exam.questionId,formationUntil:120,cueId:exam.cueId})
  stepArena(s)
  const count=exam.formation.reduce((n,r)=>n+r.count,0)
  expect(s.enemies).toHaveLength(count)
  expect(new Set(s.enemies.map(e=>e.id)).size).toBe(count)
  expect(s.enemies.reduce((n,e)=>n+e.hp,0)).toBe(1e9)
  let i=0
  for(const g of exam.formation) for(let j=0;j<g.count;j++){
    const e=s.enemies[i++]
    expect(e.bossId??e.archetype).toBe(g.kind==='boss'?g.bossId:g.archetypeId)
    expect(e.hp).toBeCloseTo(1e9*g.hpShareBps/10000/g.count,5)
  }
  stepArena(s,exam.timing.firstTellTick-1)
  const r=s.exam!.redCircle!,win=lookupWindow(exam.questionId)!
  expect(r.state).toBe('tell')
  expect(r.openTick-s.tick).toBe(win.openTick)
  expect(r.closeTick-r.openTick).toBe(win.windowTicks)
  expect(rows.some(o=>o.origin==='native'&&o.castUID===r.castUID)).toBe(true)
  const input=currentExamResponse(s)!
  stepArena(s,win.openTick)
  expect(s.exam!.redCircle?.state).toBe('open')
  expect(currentExamResponse(s)).toEqual(input)
})

// Fix one real beat relative to the window for edge and forgery probes.
function setup(floor:number,at:'open'|'early'|'last'|'closed'='open') {
  const f=quiet(floor)
  const {s}=f
  stepArena(s,lookupFloor(floor)!.timing.firstTellTick)
  const r=s.exam!.redCircle!,input=currentExamResponse(s)!
  const tick=({open:r.openTick,early:r.openTick-1,last:r.closeTick-1,closed:r.closeTick})[at]
  stepArena(s,tick-s.tick-1)
  const e=s.enemies.find(m=>m.lastCastTick===r.tellTick)!
  if(floor===15)for(const [i,m] of s.enemies.entries())Object.assign(m,{x:r.to.x+.7+i*.1,y:r.to.y})
  else if(floor!==50)Object.assign(s.player,offset(e,r.normal,1.1))
  if(floor===45)e.poise=1
  if(floor===145)e.hp=1
  s.config.frequency=100
  s.beatOrigin=tick+36-180
  return {...f,tick,r,e,input}
}
it.each([15,30,45,65,95,145,80,50])('F%i 接真实出手，付一张同根券才写后件',floor=>{
  const {s,input,rows,r,tick}=setup(floor)
  if(floor===50)Object.assign(s.player,point(s.shots[0]))
  queueInput(s,input)
  queueInput(s,input)
  stepArena(s,1+lookupWindow(s.exam!.questionId)!.followthrough)
  const evidence=rows.filter(o=>o.rootEventID===input.rootEventID)
  const paid=evidence.filter(o=>o.type==='ticket'&&o.accepted)
  expect(paid).toHaveLength(1)
  expect(paid[0].tick).toBe(tick)
  expect(evidence.some(o=>o.type===lookupWindow(s.exam!.questionId)!.witness&&o.castUID===r.castUID&&o.before!==o.after)).toBe(true)
  expect(s.exam!.redCircle!.state).toBe('answered')
  expect(s.nextPart).toBe(floor===50?0:1)
  if(floor!==50){
    stepArena(s,tick+36-s.tick)
    expect(s.nextPart).toBe(1)
  }
})
it.each(['early','open','last','closed'] as const)('Q4 %s 闭开、延迟反断、无替身',at=>{
  const {s,input,rows}=setup(65,at)
  queueInput(s,input)
  stepArena(s,25)
  const n=Number(at==='open'||at==='last')
  expect(rows.filter(o=>o.type==='exam.ambush.reversed')).toHaveLength(n)
  expect(rows.filter(o=>o.type==='ticket'&&o.accepted)).toHaveLength(n)
})
it.each(['waveID','attemptID','phaseID','castUID','rootEventID','targetUID','partUID','windowId'])('不接受换过 %s 的输入',key=>{
  const {s,input,rows}=setup(95)
  queueInput(s,{...input,[key]:key==='waveID'?100:'fake'})
  stepArena(s)
  expect(rows.some(o=>o.type==='ticket')).toBe(false)
  expect(s.nextPart).toBe(0)
})
it('Q5 同一拍托管正常出手，手动留拍提前36刻命中，无额外一刀',()=>{
  const auto=setup(95),manual=setup(95)
  for(const f of [auto,manual]) {
    f.s.mode='auto'
    if(f===manual) queueInput(f.s,f.input)
    stepArena(f.s,37)
    expect(f.s.nextPart).toBe(1)
    expect(f.s.exam?.passed).toBe(false)
  }
  expect(auto.s.exam!.lastAnswerTick!-manual.s.exam!.lastAnswerTick!).toBe(36)
})
it.each(['blade','star'] as const)('Q5 %s 100 频率两相原生节拍',form=>{
  const {s,rows}=quiet(95,form,'A')
  s.config.frequency=100
  const delay=form==='blade'?144:132
  for(const phase of [0,960]){
    stepArena(s,240+phase-s.tick)
    const r=s.exam!.redCircle!
    Object.assign(s.player,offset(s.enemies[0],r.normal,form==='blade'?1.4:1.9))
    stepArena(s,delay)
    expect(s.exam!.passed).toBe(phase>0)
  }
  expect(rows.filter(o=>o.type==='exam.phase.exposed').map(o=>o.tick)).toEqual([240+delay,1200+delay])
})
it.each([15,30,45,65,95,145,80,50])('F%i 缺接触、未真破或换体不得付票',floor=>{
  const {s,input,e,rows,r}=setup(floor)
  if(floor===15)for(const m of s.enemies.slice(2))Object.assign(m,{x:8,y:3})
  if(floor===30)tactics(s).casts.delete(e)
  if(floor===45)e.poise=10
  if(floor===65)Object.assign(e,{x:8,y:3})
  if(floor===95)Object.assign(s.player,offset(e,r.normal,-1))
  if(floor===145)e.hp=1000
  if(floor===80)tactics(s).casts.delete(e)
  if(floor===50)s.shots=[]
  queueInput(s,input)
  stepArena(s)
  expect(rows.some(o=>o.type==='ticket'&&o.accepted)).toBe(false)
  expect(s.exam!.responseReadyAt).toBe(0)
})
it('Q8 拦截后换核，原弹已消耗但不能倒填返核命中',()=>{
  const {s,rows,input}=setup(50)
  Object.assign(s.player,point(s.shots[0]))
  queueInput(s,input)
  stepArena(s)
  tactics(s).core=undefined
  stepArena(s,18)
  expect(rows.filter(o=>o.type==='ticket'&&o.accepted)).toHaveLength(1)
  expect(rows.some(o=>o.type==='exam.return.contact')).toBe(false)
})
