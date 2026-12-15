import { useState } from 'react'
import { growthView } from '../../game/cultivation'
import {
  GUARDIAN_RESPONSES, TALENTS, THUNDER_HITS, guardianAt, nextThunder, previewAscension, previewReturn,
  rehearseThunder, suggestThunder, talentCost, type Inheritance, type Talent,
} from '../../game/heaven'
import { personalView, trialPending } from '../app/personal'
import { heavenOf, setupOf } from '../app/personalHeaven'
import { Action, Acts, Heading, Line, quantity } from './controls'
import type { SceneProps } from './sceneTypes'

function orders({ run, canWrite }: SceneProps) {
  return (id: string, action: string, label: string, primary = false, blocked = false) =>
    <Action key={id} name={'p-heaven-' + id} data-testid={'p-heaven-' + id} primary={primary}
      disabled={!canWrite || blocked} onClick={() => void run({ kind: 'personal', action: '天门:' + action })}>{label}</Action>
}

function Threshold(props: SceneProps) {
  const { game, go, run, canWrite } = props
  const p = game.personal
  const { growth: g, road } = p.self
  const view = growthView(g)
  const button = orders(props)
  if (road && road.status !== 'recovered') return <Acts>
    <Action name="p-heaven-road" onClick={() => go('rebirth')}>回因果镜 · 择命复境</Action></Acts>
  if (g.r !== 10 || g.s !== 2 || !view.atGate) return <>
    <p className="lj-lead">先证大乘圆满，再以一件实事明证身、地、时三变。</p>
    <Acts><Action name="p-heaven-grow" onClick={() => go('cultivation')}>去修行</Action></Acts>
  </>
  if (!p.witness) return <>
    <h2>一船药，三处交付</h2>
    <p className="lj-lead">药船每程各得五、零、三份，要给三、二、三份。岸上断供，潮又早到，乘客一次只接得住两份。</p>
    <p className="lj-quiet">你可以留药到下一程，也可以把一程的交付分两次给。</p>
    <Acts>{button('direct', '直给', '每程只交一次')}{button('witness', '合证', '首尾分交，留二渡堤', true)}</Acts>
  </>
  if (view.availableMind < 32_400) {
    const ms = Math.ceil((32_400 - view.availableMind) * 1e9 / view.mindRateMicro)
    return <Acts><Action name="p-heaven-recover" disabled={!canWrite} onClick={() => void run({ kind: 'advance', ms })}>
      调息至三万二千四百识</Action></Acts>
  }
  const setup = setupOf(p)
  const path = suggestThunder(setup)
  const preview = path && rehearseThunder(setup, path)
  return <>
    <p className="lj-lead">身、地、时三变已明。九击各自应法，离席后可续。</p>
    {preview && path && <>
      <Line label="无耗预演" value={path.join(' · ')} />
      <Line label="预演身、地、时余量" value={preview.hp.join(' / ')} />
    </>}
    <p className="lj-quiet">引劫只预留神识，实应每击才扣。退劫解留，实耗不退。</p>
    <Acts>{button('start', '引劫', '正式引劫', true)}</Acts>
  </>
}

function Inherit(props: SceneProps) {
  const [choice, choose] = useState<Inheritance | null>(null)
  const s = heavenOf(props.game)
  const q = choice && previewAscension(s, choice)
  return <>
    <h2>一份纪元传承</h2>
    <p className="lj-lead">登临后纪元加一，世数不变。未带的私财留在人间，交割不可撤回。</p>
    <Acts>{(['空行', '空核', '铭器'] as const).map(k =>
      <Action key={k} name={'p-heaven-pick-' + k} aria-pressed={choice === k} onClick={() => choose(k)}>{k}</Action>)}</Acts>
    {q && <>
      <Line label="当次新得" value={q.gain + ' 仙源'} />
      {q.mapped && <Line label="空核映射 · 气 / 识 / 锻" value={[q.mapped.qi, q.mapped.spirit, q.mapped.forge].join(' / ')} />}
      <p className="lj-quiet">登临太初真仙：四千二百万气、九千五百识、三万石。</p>
      {q.blocked.map(b => <p key={b} className="lj-cost">{b}</p>)}
      <Acts><Action name="p-heaven-cancel" onClick={() => choose(null)}>暂缓</Action>
        {orders(props)('ascend', '确认登临:' + choice, '确认登临 · ' + choice, true, !!q.blocked.length)}</Acts>
    </>}
  </>
}

function Storm(props: SceneProps) {
  const p = props.game.personal
  const t = p.trial
  const button = orders(props)
  if (!t || !trialPending(p)) return <Threshold {...props} />
  if (t.status === 'ready') return <Inherit {...props} />
  const hit = THUNDER_HITS[t.steps.length]
  return <>
    <h2>{hit.group} · 第 {t.steps.length + 1} 击{t.status === 'paused' ? ' · 已挂起' : ''}</h2>
    <Line label="身、地、时余量" value={t.hp.join(' / ')} />
    <Line label="已耗神识" value={quantity(t.spent) + ' · 尚余 ' + t.remaining + ' 份'} />
    <p className="lj-lead">{hit.signal}</p>
    <p className="lj-quiet">此击落{hit.from}，可引向{hit.to}。下列依次为身、地、时所受损耗。</p>
    {t.status === 'paused' ? <Acts>{button('resume', '续劫', '继续当前一击', true)}</Acts> : <>
      {(['承', '引', '消'] as const).map(a => {
        const quote = nextThunder(t, a)
        return <div className="lj-line" key={a}>
          {button(a, a, a + ' · ' + quantity(quote.cost * t.unit) + ' 识', false, quote.cost > t.remaining)}
          <span>{quote.damage.join(' / ')}</span>
        </div>
      })}
      <Acts>{button('pause', '挂起', '挂起，稍后再应')}</Acts>
    </>}
    <Acts>{button('withdraw', '退劫', '退劫 · 实耗不返')}</Acts>
  </>
}

function Above(props: SceneProps) {
  const [leaving, leave] = useState(false)
  const button = orders(props)
  const s = heavenOf(props.game)
  const guard = guardianAt(s.rank)
  const q = previewReturn(s)
  if (!s.read) return <>
    <h2>登临纸</h2>
    <Line label="一份传承" value={s.heritage ?? '无'} />
    <Line label="气 · 识 · 石" value={[s.qi, s.spirit, s.stones].map(n => quantity(n)).join(' · ')} />
    <Acts>{button('read', '登临纸', '读罢，入上界', true)}</Acts>
  </>
  return <>
    <Line label="混沌深渊" value={'第 ' + s.floor + ' 层 · 旧峰 ' + s.peak} />
    <Line label="仙源" value={quantity(s.source)} />
    {guard && s.floor === guard.at ? <>
      <h2>{guard.name} · 胜进{guard.rankName}</h2>
      <p className="lj-quiet">{guard.patterns}。{guard.cue}</p>
      <Acts>{GUARDIAN_RESPONSES.map(r => button('duel-' + r, '应法:' + r, r))}</Acts>
    </> : <Acts>{button('next', '下一层', '下一层')}
      {button('abyss', '入渊', guard ? '闯至' + guard.name + '前' : '无尽再进十五层', true)}</Acts>}
    <h2>仙源天赋</h2>
    {(Object.keys(TALENTS) as Talent[]).map(id => {
      const t = TALENTS[id], level = s.talents[id], cost = talentCost(id, level)
      const full = t.max === level
      return <div key={id} className="lj-line">
        {button('talent-' + id, '天赋:' + id, id + ' ' + level + ' · ' + (full ? '已满' : cost + ' 源'),
          false, full || cost > s.source)}<span className="lj-quiet">{t.effect}</span></div>
    })}
    {leaving ? <>
      <h2>归凡前一看</h2>
      <Line label="当世新结" value={q.gain + ' 道果'} />
      <p className="lj-lead">空行回凡，世数加一，纪元不变。仙财留业，新身初资七十五石。不会重领仙源，也不带上界攻击。确认后不可撤回。</p>
      {q.blocked.map(b => <p key={b} className="lj-cost">{b}</p>)}
      <Acts><Action name="p-heaven-stay" onClick={() => leave(false)}>再留一程</Action>
        {button('return', '确认回凡', '确认回凡', true, !!q.blocked.length)}</Acts>
    </> : <Acts><Action name="p-heaven-preview-return" onClick={() => leave(true)}>预览回凡</Action></Acts>}
  </>
}

export function Heaven(props: SceneProps) {
  const p = props.game.personal
  const view = personalView(props.game)
  const upper = p.self.growth.r === 11
  return <>
    <Heading mark={view.realm + ' · 第 ' + p.epoch + ' 纪元'} title={upper ? '上界 · 混沌深渊' : '九霄仙劫'} />
    <p className="lj-quiet" role="status">{p.note}</p>
    {upper ? <Above {...props} /> : <Storm {...props} />}
  </>
}
