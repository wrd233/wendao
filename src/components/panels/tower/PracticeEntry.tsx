import { lazy, Suspense, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TowerPlan } from '../../../engine/towerFusion'
import { encounterId, type DefeatReading } from '../../towerInk/battleReport'
import { lookupFloor } from '../../../data/v15Combat'
import { cues } from '../../../../docs/design/v15-combat/c5-audiovisual-lexicon.json'
import { ARTS } from './approach'
import './practice.css'

const Room = lazy(()=>import('./PracticeRoom'))
export type PracticeProps = { floor:number; plan:TowerPlan; prior?:DefeatReading }

export function PracticeEntry(props:PracticeProps) {
  const [open,setOpen]=useState(false)
  const trigger=useRef<HTMLButtonElement>(null)
  const {floor,prior}=props
  const cue=cues.find(c=>c.cueId===lookupFloor(floor)?.cueId)
  const action=prior?.diagnosis.action
  return <div className="exam-entry">
    {prior ? <div data-testid="defeat-diagnosis" data-encounter-id={encounterId(floor)}>
      <strong>第 {floor} 关 · {prior.ticks} 刻 · 敌余气血 {Math.ceil(prior.enemyHp)}</strong>
      <p>{prior.diagnosis.text}</p>
      {action?.kind==='offerSameEnemyPractice' && <small>可试 {ARTS[action.roster.form].name} · {action.text}</small>}
    </div> : cue && <span>{cue.opening.seal} · {cue.states.open.label}（T）</span>}
    <button type="button" ref={trigger} data-testid="practice-entry" onClick={()=>setOpen(true)}>免费同敌试演</button>
    {open && createPortal(<Suspense fallback={<div className="practice-shade">铺开演武场…</div>}>
      <Room {...props} close={()=>{
        setOpen(false)
        queueMicrotask(()=>trigger.current?.focus({preventScroll:true}))
      }}/>
    </Suspense>,document.body)}
  </div>
}
