import { useState } from 'react'
import { BookOpen, CirclePause, Flame, Sparkles, Undo2, Wind, Zap } from 'lucide-react'
import {
  THUNDER_AXES, THUNDER_HITS, nextThunder, rehearseThunder, suggestThunder,
  type ThunderAction, type ThunderState,
} from '../../../game/heaven'
import type { PageProps } from './useHeaven'
import { Sheet, Vista } from './Ornament'

const moves = [
  { action: '承', key: 'bear', Icon: Flame },
  { action: '引', key: 'guide', Icon: Wind },
  { action: '消', key: 'clear', Icon: Sparkles },
] as const
export const number = (n: number) => n.toLocaleString('zh-CN')

function Transcript({ state, close }: { state: ThunderState; close: () => void }) {
  return <Sheet title={state.status === 'preview' ? '预演记录' : '九霄劫簿'} close={close}>
    <p>三处只要有一处归零，本次即止。实助只护最终落处；引出的余雷须有作品承接，过关才结。</p>
    <table>
      <thead><tr><th>击</th><th>应</th><th>耗识</th><th>身</th><th>地</th><th>时</th><th>余份</th></tr></thead>
      <tbody>{state.steps.map(step =>
        <tr key={step.hit}><td>{step.hit}</td><td>{step.action}</td><td>{number(step.paid)}</td>
          {step.hp.map((hp, i) => <td key={i}>{hp}</td>)}<td>{step.remaining}</td></tr>)}</tbody>
    </table>
    {state.setup.collector && <p>本次动用护符 {state.steps.filter(step => step.aid).length} 张。
      {state.status === 'active' || state.status === 'paused'
        ? '盏中暂存余雷 ' + state.steps.reduce((n, step) => n + step.stored, 0) + '，未结。' : ''}</p>}
    <p>{state.status === 'preview' ? '仅试算，不授证、不耗识。' : '实耗神识 ' + number(state.spent) + '，结得余雷 ' + state.captured + '。'}</p>
  </Sheet>
}

function Responses({ state, answer, locked, advised }: {
  state: ThunderState; answer: (action: ThunderAction) => void; locked: boolean; advised?: ThunderAction
}) {
  return <div className="h15-responses">
    {moves.map(({ action, key, Icon }) => {
      const { cost, damage, axis } = nextThunder(state, action)
      const exhausted = damage.some((d, i) => d >= state.hp[i])
      const over = cost > state.remaining
      return <button key={action} data-action={key} disabled={locked || over}
        data-advised={action === advised} data-risk={!over && exhausted} onClick={() => answer(action)}>
        <b><Icon size={17} />{action}</b>
        <span>{axis ? axis + ' −' + Math.max(...damage) : '三处无损'}</span>
        <small>{over ? '识不足' : cost ? cost + ' 份识' : '不耗识'}{!over && exhausted ? ' · 断' : ''}</small>
      </button>
    })}
  </div>
}

type Props = PageProps & {
  draft: readonly ThunderAction[] | null
  change: (actions: readonly ThunderAction[] | null) => void
}

export function Trial({ view, locked, run, go, draft, change }: Props) {
  const { trial, ascension: s, setup } = view
  const [sheet, show] = useState<'abort' | 'steps' | null>(null)
  const [advice, advise] = useState<readonly ThunderAction[] | null>(null)
  const preview = draft !== null
  const before = !trial && !preview
  const state = preview ? rehearseThunder(setup, draft) : trial ?? rehearseThunder(setup, [])
  const i = state.steps.length
  const lost = Math.min(...state.hp) <= 0
  const ended = state.status === 'withdrawn' || state.status === 'failed'
  const success = !lost && i === THUNDER_HITS.length
  const active = !lost && !success && (state.status === 'active' || preview)
  const paused = state.status === 'paused'
  const hit = THUNDER_HITS[Math.min(i, THUNDER_HITS.length - 1)]
  const initial = rehearseThunder(setup, [])
  const previous = state.steps.at(-1)
  const needsRest = ended && s.spirit < setup.spirit
  const pinned = advice?.length && advice.slice(0, i).join('') === state.steps.map(step => step.action).join('')
  const crossed = s.plane === '上界'
  const title = crossed ? '九劫旧录' : success ? (preview ? '九击可过' : '天门已开')
    : ended || lost ? (lost ? '一势已断' : '已退劫') : hit.group
  const caption = crossed ? '此为登临前的亲历，重读不会再耗神识。'
    : success ? (preview ? '此为试演，不会耗去一份神识。' : '去留由你。只要尚未过门，便能留在人间。')
    : paused || ended || lost ? state.hint : hit.signal
  const tag = preview ? '预演' : before ? '临劫' : ended ? '退劫' : paused ? '挂起' : success ? '已证' : '实渡'
  return <>
    <Vista tag={tag} stars={i} title={title} caption={caption} />
    <section className="h15-desk" aria-label="九霄仙劫应法">
      <div className="h15-heading">
        <div><small>{preview ? '演法 · 不入史册' : '九霄仙劫'}</small>
          <h2>{before ? '大乘圆满' : success || lost || ended ? '已应 ' + i + ' 击' : '第 ' + (i + 1) + ' 击'}
            {!before && !success && !ended && !lost && <span> / 九</span>}</h2></div>
        <div className="h15-credit">
          <span>余识 <b>{state.remaining}</b> / {initial.remaining} 份</span>
          <small>每份 {number(state.unit)} 神识</small>
        </div>
      </div>
      <div className="h15-gauges" aria-label="三处剩余耐受">
        {THUNDER_AXES.map((axis, j) => <div key={axis} data-axis={axis}>
          <div><span>{axis}</span><b>{state.hp[j]}</b></div>
          <meter min={0} max={initial.hp[j]} value={state.hp[j]} aria-label={axis + '处耐受'} />
        </div>)}
      </div>
      {before && <>
        <div className="h15-story">
          <h3><Zap />第一击 · {hit.from}受，能引向{hit.to}</h3>
          <p>三变已解，{setup.collector ? '护符 ' + (setup.aids?.length ?? 0) + ' 张，凝雷盏摄雷。' : '无外助。'}身、地、时任一归零即退劫。</p>
          <p>先锁 {initial.remaining} 份识，逐击扣用。可挂起，出劫解封。</p>
        </div>
        <div className="h15-pair">
          <button data-action="rehearse" onClick={() => change([])}><Sparkles />先预演</button>
          <button className="h15-gold" data-action="start" disabled={locked} onClick={() => run({ type: 'start' })}>正式引劫</button>
        </div>
      </>}
      {active && <>
        <div className="h15-omen">
          <span>雷势 <b>{hit.force}</b></span><span>{hit.change}变 · {setup.solved.includes(hit.change) ? '已解' : '未解'}</span>
          <span>由{hit.from}入，可引至{hit.to}</span>
        </div>
        <Responses state={state} locked={!preview && locked} advised={pinned ? advice?.[i] : undefined}
          answer={action => draft ? change([...draft, action]) : run({ type: 'strike', action })} />
      </>}
      {i > 0 && <div className="h15-history">
        <button data-action="steps" aria-label="查看逐击记录" onClick={() => show('steps')}><BookOpen size={17}/>
          <span>{state.steps.map(step => step.action).join('')}</span></button>
        {previous && <small>{previous.axis ? previous.axis + '受 ' + Math.max(...previous.damage) : '消尽'} · {previous.paid ? '耗识 ' + number(previous.paid) : '未耗识'}</small>}
      </div>}
      {preview && <>
        <div className="h15-pair h15-minor">
          <button data-action="undo" disabled={i === 0} onClick={() => change(draft.slice(0, -1))}><Undo2 />改上击</button>
          <button data-action="suggest" onClick={() => {
            const plan = suggestThunder(setup)
            if (plan) { advise(plan); change(plan) }
          }}>推演生路</button>
          <button data-action="cancel-rehearsal" onClick={() => change(null)}>退出预演</button>
        </div>
      </>}
      {!preview && (active || paused) && <div className="h15-pair h15-minor">
        <button data-action="abort" disabled={locked} onClick={() => show('abort')}>退劫</button>
        {paused ? <button className="h15-gold" data-action="resume" disabled={locked} onClick={() => run({ type: 'resume' })}>续上此击</button>
          : <button data-action="pause" disabled={locked} onClick={() => run({ type: 'pause' })}><CirclePause />挂起</button>}
      </div>}
      {!preview && success && <button className="h15-gold" data-action="to-gate" onClick={() => go('gate')}>{crossed ? '重读登临纸' : '查看天门交割'}</button>}
      {ended && (needsRest
        ? <button className="h15-gold" data-action="rest" disabled={locked} onClick={() => { advise(null); void run({ type: 'rest' }, '静养已毕，神识已恢复。') }}>静养回识 · 补 {number(setup.spirit - s.spirit)}</button>
        : <button className="h15-gold" data-action="start" disabled={locked} onClick={() => run({ type: 'start' })}>重新引劫</button>)}
    </section>
    {sheet === 'steps' && <Transcript state={state} close={() => show(null)} />}
    {sheet === 'abort' && <Sheet title="当真要退劫？" close={() => show(null)}>
      <p>已用 {number(state.spent)} 识不退，余下 {state.remaining} 份解封。此次余雷散去，灵气不损。若只想暂离，可改为挂起。</p>
      <div className="h15-pair">
        <button data-action="cancel-abort" onClick={() => show(null)}>留下</button>
        <button data-action="confirm-abort" disabled={locked} onClick={() => { show(null); void run({ type: 'withdraw' }) }}>确认退劫</button>
      </div>
    </Sheet>}
  </>
}
