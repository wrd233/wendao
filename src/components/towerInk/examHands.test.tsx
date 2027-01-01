// @vitest-environment jsdom
import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { combatFixture } from '../../engine/towerInk/combatFixtures'
import { stepArena } from '../../engine/towerInk'
import { bindHands } from './hands'
import { ExamRail, type ExamRailHandle } from './ExamRail'
import { examFrame } from './examView'

it('T 不连发、Space 不冲刺、取消触点不出招',()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
  vi.stubGlobal('ResizeObserver',class { observe(){} disconnect(){} })
  const host=document.body.appendChild(document.createElement('div'))
  const root=createRoot(host), ref=createRef<ExamRailHandle>(), answer=vi.fn(), send=vi.fn()
  const {s}=combatFixture([],65)
  s.mode='manual'
  s.config.frequency=1
  s.enemies[0].maxHp=s.enemies[0].hp=1e9
  stepArena(s,240)
  const h=bindHands(document.createElement('canvas'),document.createElement('button'),
    {blocked:()=>false,pause:vi.fn(),send,respond:answer})
  try {
    act(()=>root.render(<ExamRail ref={ref} activate={answer}/>))
    act(()=>ref.current!.show(examFrame(s,true)))
    const button=host.querySelector('button')!
    expect(button.dataset.phase).toBe('open')
    for (const opts of [{code:'KeyT'},{code:'KeyT',repeat:true},{code:'KeyT',ctrlKey:true},{code:'Space'}])
      button.dispatchEvent(new KeyboardEvent('keydown',{...opts,bubbles:true}))
    expect(answer).toHaveBeenCalledTimes(1)
    expect(send).not.toHaveBeenCalled()
    button.dispatchEvent(new Event('pointerdown',{bubbles:true}))
    button.dispatchEvent(new Event('pointercancel',{bubbles:true}))
    button.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))
    expect(answer).toHaveBeenCalledTimes(1)
    button.click()
    expect(answer).toHaveBeenCalledTimes(2)
  } finally {
    h.destroy()
    act(()=>root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})
