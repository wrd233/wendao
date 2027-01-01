import { useLayoutEffect, useRef, useState } from 'react'
import { STAR_GUARDIANS, type GuardianId } from '../../../data/starGuardians'
import { readStarGuardians, unlockedGuardianSlots } from '../../../engine/starGuardians/engine'
import { EXAM_PRODUCER } from '../../../engine/towerInk/diagnoseCombatDefeat'
import { practiceSetup, type PracticeOverrides } from '../../../engine/towerInk/practiceArena'
import type { InkResult } from '../../../engine/towerFusion'
import { useWorldStore } from '../../../store/worldStore'
import { InkDuel } from '../../towerInk/InkDuel'
import { defeatReading, encounterId } from '../../towerInk/battleReport'
import type { ExamTrace } from '../../towerInk/examTrace'
import { ARTS, FORMS, STANCES } from './approach'
import type { PracticeProps } from './PracticeEntry'

let serial=0
export function beginPractice(floor:number, overrides:PracticeOverrides, seed?:number) {
  const state=useWorldStore.getState()
  const options={...EXAM_PRODUCER,attemptID:'practice/'+state.saveEpoch+'/'+(++serial),seed}
  const initial=state.previewPractice(floor,overrides,options)
  if (!initial) return
  const setup=practiceSetup(state,overrides,floor,options)
  return {setup,epoch:state.saveEpoch,options,initial,overrides}
}

type Trial=NonNullable<ReturnType<typeof beginPractice>>
export function reviewPractice(trial:Trial, result:InkResult) {
  const {setup,initial,overrides,options,epoch}=trial
  const state=useWorldStore.getState()
  if (state.saveEpoch!==epoch) return
  const replay=result.tape?.length ? state.previewPractice(setup.floor,overrides,{...options,tape:result.tape}) : initial
  if (!replay || replay.observations[0]?.setupFingerprint!==setup.fingerprint ||
    replay.summary.reason!==result.reason || replay.summary.ticks!==result.ticks ||
    replay.summary.hp!==result.hp || replay.summary.enemyHp!==result.enemyHp) return
  return {summary:replay.summary, diagnosis:result.won ? undefined :
    defeatReading(replay.observations,setup.floor,setup,replay.seed,replay.summary).diagnosis}
}

export default function PracticeRoom({floor,plan,prior,close}:PracticeProps & {close:()=>void}) {
  const [roster]=useState(()=>{
    const s=useWorldStore.getState()
    return {sg:readStarGuardians(s),slots:Math.min(2,unlockedGuardianSlots(s))}
  })
  const [seats,setSeats]=useState<(GuardianId|'')[]>(()=>Array.from({length:2},(_,i)=>
    i<roster.slots ? roster.sg.activeSquad[i] ?? '' : ''))
  const [edited,edit]=useState(false)
  const [form,choose]=useState(plan.form)
  const [stance,switchStance]=useState(plan.stance)
  const [auto,setAuto]=useState(plan.auto)
  const [muted,mute]=useState(false)
  const [trial,setTrial]=useState<Trial>()
  const [result,setResult]=useState<ReturnType<typeof reviewPractice>>()
  const [error,warn]=useState('')
  const [trace,setTrace]=useState<ReturnType<ExamTrace['snapshot']>>()
  const exit=useRef<HTMLButtonElement>(null)
  const running=!!trial && !result && !error
  useLayoutEffect(()=>{
    const root=document.getElementById('root')
    const was=root?.inert
    if (root) root.inert=true
    exit.current?.focus()
    return ()=>{if(root) root.inert=!!was}
  },[])
  useLayoutEffect(()=>{ if(!running) exit.current?.focus() },[running])
  function start(){
    if(trial) return
    warn('')
    try {
      const overrides={form,stance,auto,attachedDao:plan.attachedDao,
        guardians:edited ? seats.filter((id):id is GuardianId=>!!id) : undefined}
      const next=beginPractice(floor,overrides,prior?.seed)
      if (next) setTrial(next)
      else warn('当前会话不可用，请退回战报。')
    } catch { warn('当前阵容无法试演，请检查可用席位。') }
  }
  function finish(actual:InkResult){
    if (!trial) return
    try {
      const checked=reviewPractice(trial,actual)
      if(checked) { setResult(checked); return }
    } catch { /* A changed snapshot cannot establish a comparison. */ }
    warn('试演已结束，当前快照无法复核，本次不作比较。')
  }
  const recommendation=prior?.diagnosis.action
  const originalNames=roster.sg.activeSquad.map(id=>STAR_GUARDIANS.find(g=>g.id===id)?.name).join('、') || '独战'
  const temporaryNames=seats.filter(Boolean).map(id=>STAR_GUARDIANS.find(g=>g.id===id)?.name).join('、') || '独战'
  return <div className="practice-shade" data-practice-active="true" onClick={e=>{if(e.target===e.currentTarget)close()}}
    onKeyDown={e=>{if(e.key==='Escape' && !running){e.preventDefault();e.stopPropagation();close()}}}>
    <section className="practice-room" role="dialog" aria-modal="true" aria-label="免费同敌试演">
      <header>
        <strong>演武试招<small>零消耗 · 零首通 · 不落档</small></strong>
        <button ref={exit} type="button" data-testid="practice-exit" onClick={close}>退出试演</button>
      </header>
      {!trial ? <div className="practice-page" data-local-scroll="" data-testid="practice-ready" data-encounter-id={encounterId(floor)}>
        <h2>第 {floor} 关 · 同敌试演</h2>
        <p>只在此处换阵，不耗药，不得战利，挂机照常。{prior && '沿用败局种子，按当前整备重新开场。'}</p>
        {recommendation?.kind==='offerSameEnemyPractice' &&
          <button onClick={()=>{choose(recommendation.roster.form);edit(true);setSeats(['',''])}}>
            试用建议 · {ARTS[recommendation.roster.form].name}独战</button>}
        <div className="practice-section">
          <span className="practice-section-label">兵形与招式</span>
          <div className="practice-forms">{FORMS.map(id=><button type="button" key={id} aria-pressed={id===form}
            onClick={()=>choose(id)}>{id==='star'?'周天':ARTS[id].name}</button>)}</div>
          <div className="practice-pair">{(['A','B'] as const).map(id=><button key={id} aria-pressed={stance===id}
            onClick={()=>switchStance(id)}>{STANCES[id]}式 · {ARTS[form][id]}</button>)}</div>
        </div>
        <div className="practice-section">
          <span className="practice-section-label">护道阵位</span>
          {seats.map((id,i)=><label key={i}>护道人{ i===0?'一':'二' }
            <select disabled={i>=roster.slots} value={id}
              onChange={e=>{edit(true);setSeats(seats.map((v,j)=>i===j ? e.target.value as GuardianId|'' : v))}}>
              <option value="">{i>=roster.slots?'当世未开席':'不带护道人'}</option>
              {STAR_GUARDIANS.map(g=><option key={g.id} value={g.id} disabled={seats[1-i]===g.id}>
                {g.name} · {roster.sg.owned[g.id]?'已持有':'试借裸卡'}</option>)}
            </select></label>)}
        </div>
        <div className="practice-section">
          <span className="practice-section-label">操控与声效</span>
          <div className="practice-pair">
            <button data-testid="exam-manual" aria-pressed={!auto} onClick={()=>setAuto(false)}>亲控</button>
            <button data-testid="exam-auto" aria-pressed={auto} onClick={()=>setAuto(true)}>托管</button>
            <button data-testid="exam-local-mute" aria-pressed={muted} onClick={()=>mute(!muted)}>{muted?'已静音':'试演静音'}</button>
          </div>
          <button type="button" data-testid="practice-change-one" onClick={()=>switchStance(stance==='A'?'B':'A')}>只换一式</button>
        </div>
        <details><summary data-testid="practice-diff">查看配装变化</summary>
          {ARTS[plan.form].name}{STANCES[plan.stance]} → {ARTS[form].name}{STANCES[stance]} · {edited ? originalNames+' → '+temporaryNames : originalNames}</details>
        <button className="practice-start" data-testid="practice-start" onClick={start}>开始试演 · 1 倍速</button>
      </div> : <div className="practice-field">
        <InkDuel setup={trial.setup} practiceID={trial.options.attemptID} saveEpoch={trial.epoch} muted={muted}
          onStart={()=>true} onTrace={setTrace} onFinish={finish} onLeave={close} suspended={false} stopped={!running}/>
        {trace && <script type="application/json" data-testid="exam-trace">{JSON.stringify(trace)}</script>}
        {result && <div className="practice-page practice-result" data-testid="practice-result" data-reward="none" data-local-scroll="">
          <h2>{result.summary.won?'试演胜出':result.summary.reason==='timeout'?'时间耗尽 · 未过关':'试演落败'}</h2>
          <p>{ARTS[trial.setup.form].name}{STANCES[trial.setup.stance]} · {edited ? temporaryNames : originalNames}</p>
          <p>{result.summary.won?'击杀':'终局'} {result.summary.ticks} 刻 · 敌余气血 {Math.ceil(result.summary.enemyHp)}</p>
          {result.diagnosis && <p>{result.diagnosis.text}</p>}
          {prior && <details open><summary data-testid="practice-result-review">原局 · {prior.ticks} 刻 · 敌余气血 {Math.ceil(prior.enemyHp)}</summary>
            <p>{prior.diagnosis.text}</p></details>}
          <small>试演不扣药、不结算。挂机仍会照常推进。</small>
          <button onClick={()=>{setTrial(undefined);setResult(undefined);setTrace(undefined)}}>再换一阵</button>
        </div>}
      </div>}
      {error && <p role="alert">{error}</p>}
    </section>
  </div>
}
