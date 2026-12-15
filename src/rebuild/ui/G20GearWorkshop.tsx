import { useRef, useState } from 'react'
import {
  AFFIXES, CUSTOM_QUOTE, THUNDER_INSCRIPTIONS, THUNDER_TRIALS, WASH_MODES,
  affixEffect, inscriptionEffect, previewThunder, washQuote,
  type AffixName, type AffixPair, type ThunderMark, type ThunderTier, type WashMode,
} from '../../game/content'
import { BATTLE_FORMS } from '../../game/tower'
import type { GearForm } from '../../game/treasures'
import {
  forgeCatalog, forgeCost, forgePreview, forgeStock, materialPlan, swatch,
  type ForgePiece, type ForgeRequest,
} from '../app/g20-forge'
import { personalPaused } from '../app/personal'
import { Action } from './controls'
import type { SceneProps } from './sceneTypes'

const tiers = Object.keys(THUNDER_TRIALS) as ThunderTier[]
const grades = Object.keys(WASH_MODES) as WashMode[]
const strikes = Array.from({ length: 9 }, (_, i) => i + 1)
const lines = (pair: AffixPair | null) => pair ? pair.map(a => a.grade + '·' + a.name + (a.form ?? '')).join(' / ') : '素纹'
const imprint = (mark: ThunderMark | null) => mark ? mark.name + ' · ' + mark.tier : '未铭'
const points = (values: Record<string, number>) => Object.entries(values).map(([k, v]) => k + ' +' + v).join('、')

function Candidate({ pair, form }: { pair: AffixPair; form: GearForm }) {
  return <><small>以{form}对王试算 · 未择新前仍用旧效</small>{pair.map(affix => {
    const c = affixEffect(affix, { form, opponent: '王' })
    return <p key={c.name}><b>{c.grade} · {c.name}{c.form ?? ''}</b>　{points(c.points)}，{c.scope}{c.active ? '' : '（此场不生效）'}</p>
  })}</>
}

function Inscription({ piece, mark, setMark, guards, guard }: {
  piece: ForgePiece; mark: ThunderMark; setMark: (n: ThunderMark) => void
  guards: number[]; guard: (n: number[]) => void
}) {
  const trial = previewThunder(piece.item, mark.tier, guards)
  const rule = THUNDER_TRIALS[mark.tier]
  const effect = inscriptionEffect(mark)
  return <>
    <div className="g20-row">
      <select aria-label="选铭" data-qa="gear-marks" value={mark.name} onChange={e =>
        setMark({ ...mark, name: THUNDER_INSCRIPTIONS.find(m => m.name === e.target.value)!.name })}>
        {THUNDER_INSCRIPTIONS.map(m => <option key={m.id} value={m.name}>{m.name}印</option>)}
      </select>
      <select aria-label="雷阶" value={mark.tier} onChange={e => setMark({ ...mark, tier: tiers.find(t => t === e.target.value)! })}>
        {tiers.map(t => <option key={t} value={t}>{t} · {THUNDER_TRIALS[t].percent}%</option>)}
      </select>
    </div>
    <p className="g20-entry"><strong>{mark.name}</strong>　{effect.wildcard ? '真三件可代四，不添缺器之性' :
      points(effect.points)}{effect.connection && '，须实接' + effect.connection}</p>
    <div className="g20-thunder" aria-label="逐击护雷">
      {strikes.map(i => {
        const on = guards.includes(i)
        const hit = trial.hits[i - 1]
        return <Action key={i} name={'forge-guard-' + i} aria-pressed={on}
          aria-label={`第 ${i} 击，雷强 ${rule.blows[i - 1]}，${on ? '已许护' : '不护'}`}
          onClick={() => guard(on ? guards.filter(n => n !== i) : [...guards, i].sort((a, b) => a - b))}>
          <small>{i} · {rule.blows[i - 1]} {on ? '护' : '受'}</small>
          <b>{hit ? hit.remaining + (hit.passed ? ' ✓' : ' ×') : '未至'}</b></Action>
      })}
    </div>
    <p className="lj-quiet">真抗 {trial.resistance} · 试过 {trial.passed}/9 击。点每击切换护法，护则削 12。须可用识 {rule.minFocus}，预留 {trial.reserved}，实费 {trial.spent}，余 {trial.unlocked} 释放。</p>
  </>
}

type Props = SceneProps & { room: ForgeRequest['craft']; focus: string; inspect: (id: string) => void }

export function WorkshopPane({ game, room, focus, inspect, canWrite, run }: Props) {
  const { pieces, rack } = forgeCatalog(game)
  const piece = pieces.find(p => p.id === (game.forge?.job?.id ?? focus)) ?? pieces.find(p => p.item.pending) ?? pieces[0]
  const [mode, wash] = useState<WashMode>('普通')
  const [form, shape] = useState<GearForm>(rack.form)
  const [lock, hold] = useState<0 | 1 | null>(null)
  const [pair, setPair] = useState<[AffixName, AffixName]>(['归元', '专劲'])
  const [mark, setMark] = useState<ThunderMark>({ name: '千锋', tier: '清霆' })
  const [guards, guard] = useState(strikes)
  const [proposal, review] = useState<{ source: typeof game; offer: ReturnType<typeof forgePreview> } | null>(null)
  // A reread or takeover invalidates even a visually identical offer.
  const offer = proposal?.source === game ? proposal.offer : null
  const [notice, tell] = useState('')
  const busy = useRef(false)
  const stock = forgeStock(game)
  const job = game.forge?.job
  const blocked = !canWrite || personalPaused(game)
  const stockText = <p data-qa="forge-stock" className="g20-stock"
    data-stones={stock.stones} data-focus={stock.focus} data-sand={stock.sand} data-wash={stock.washStones}>
    可动 {stock.stones} 石 · {stock.focus} 识<br/>洗练石 {stock.washStones} · 业砂 {stock.sand} · 仙纹余材 {stock.residue}
  </p>
  if (!piece) return <>{stockText}
    <p className="g20-entry">没有可交付的本人真器。候潮若已借出，须先向清玄请还。公架与图样不可开工。</p>
    {room === '铭雷' ? <label className="g20-select">十二印
      <select data-qa="gear-marks" value={mark.name} onChange={ev => setMark({ ...mark,
        name: THUNDER_INSCRIPTIONS.find(m => m.name === ev.target.value)!.name })}>
        {THUNDER_INSCRIPTIONS.map(m => <option key={m.id} value={m.name}>{m.name} · {points(m.points) || '三代四'}</option>)}
      </select>
    </label> : <label className="g20-select">后天纹
      <select data-qa="gear-affixes" value={pair[0]} onChange={ev =>
        setPair([AFFIXES.find(m => m.name === ev.target.value)!.name, pair[1]])}>
        {AFFIXES.map(a => <option key={a.name} value={a.name}>{a.name} · {a.scope} · {points(a.points)}</option>)}
      </select>
    </label>}
    <p className="lj-quiet">只读图谱 · {room === '铭雷' ? '清霆' : '天档'}基准，不作在身加成。</p>
  </>
  const { item, id, auth } = piece
  const pending = item.pending
  const request: ForgeRequest = room === '洗练' ? { craft: room, mode, form, lock }
    : room === '定作' ? { craft: room, pair, form } : { craft: room, mark, guards }
  const trial = previewThunder(item, mark.tier, guards)
  const rule = THUNDER_TRIALS[mark.tier]
  const cost = room === '洗练' ? { ...washQuote(mode, lock !== null), sand: 0 }
    : room === '定作' ? { ...CUSTOM_QUOTE, sand: 0, residue: 0 }
      : { focus: trial.spent, sand: rule.sand, stones: rule.stones, washStones: 0, residue: 0 }
  const quantity = room === '铭雷' ? cost.sand - stock.sand : cost.washStones - stock.washStones
  const supply = { count: quantity, material: room === '铭雷' ? '业砂' as const : '洗练石' as const }
  const duration = room === '定作' ? CUSTOM_QUOTE.seconds : room === '铭雷' ? rule.seconds : 0
  const stage = (intent: Parameters<typeof forgePreview>[2]) => {
    try { tell(''); return forgePreview(game, id, intent) }
    catch (error) {
      tell(error instanceof Error ? error.message.replace('：stones', '：灵石').replace('：focus', '：神识')
        .replace('：sand', '：业砂').replace('：residue', '：仙纹余材').replace('：washStones', '：洗练石') : '请重读工单')
      return null
    }
  }
  async function submit(quote: ReturnType<typeof forgePreview> | null) {
    if (!quote || busy.current || blocked) return
    busy.current = true
    try {
      const ok = await run(quote.action)
      tell(ok ? '' : '未能交割，请重读当前器物与余料。')
      review(null)
      if (ok) hold(null)
    } finally { busy.current = false }
  }
  const readOnly = blocked || !!piece.blocked
  const choose = <label className="g20-select">专劲偏好
    <select value={form} onChange={e => shape(BATTLE_FORMS.find(f => f === e.target.value)!)}>
      {BATTLE_FORMS.map(f => <option key={f}>{f}</option>)}
    </select></label>
  return <>
    {pieces.length > 1 && !job && !offer && <label className="g20-select">择真器
      <select aria-label="择真器" value={id} onChange={ev => { inspect(ev.target.value); hold(null); tell('') }}>
        {pieces.map(p => <option value={p.id} key={p.id}>{p.name} · {p.item.pending ? '待决' : p.seat ?? '在手'}</option>)}
      </select>
    </label>}
    <div data-qa="forge-item" className="g20-physical" data-id={item.id} data-revision={item.revision}
      data-pair={lines(item.pair)} data-mark={imprint(item.mark)}>
      <div><strong>{piece.name}</strong>　{piece.seat ?? '在手未佩'} · 真 {item.trueStars} 星 {item.trueTemper} 淬</div>
      <p>{lines(item.pair)}　|　{imprint(item.mark)}</p>
    </div>
    {stockText}
    {piece.blocked && <p className="g20-warning">{piece.blocked}</p>}
    {job ? <section className="g20-order" data-qa="forge-order" data-remaining={job.remainingMs}>
      <b>{job.kind === '备料' ? '制' + job.plan.material + '×' + job.plan.count : job.kind} · 余 {Math.ceil(job.remainingMs / 1000)} 工秒</b>
      <p>已开工，回卷照旧续办。推进时山中各事也随时间流逝。</p>
      <Action name="forge-advance" primary disabled={blocked}
        onClick={() => void run({ kind: 'advance', ms: job.remainingMs })}>受控推进至本单工时</Action>
    </section> : pending && pending.kind !== '定作' ? <section className="g20-order" data-qa="forge-pending">
      <b>{pending.kind}已付 · 此刻仍用旧效</b>
      {pending.kind === '洗练' ? <Candidate pair={pending.pair} form={rack.form} /> :
        <p>九击已过，新铭 {imprint(pending.mark)}。保旧不退工费。</p>}
      <div className="g20-row">
        <Action name="forge-keep" disabled={readOnly} onClick={() => void submit(stage({ craft: '保旧' }))}>保旧</Action>
        <Action name="forge-swap" primary disabled={readOnly} onClick={() => void submit(stage({ craft: '换新' }))}>换新</Action>
      </div>
    </section> : offer ? <section className="g20-order" data-qa="forge-preview">
      <b>{room}预览 · 尚未交割</b>
      {room === '铭雷' ? <p>{imprint(item.mark)} → {imprint(mark)}。试过 {offer.plan.passed} / 9 击，
        {trial.mayReplace ? '完工再择新旧。' : '此法不能过雷，开工仍实耗。'}</p> :
        offer.plan.item.pending && offer.plan.item.pending.kind !== '铭雷' &&
          <Candidate pair={offer.plan.item.pending.pair} form={rack.form} />}
      <p>{forgeCost(offer.plan.cost)}{duration > 0 && ' · ' + duration + ' 工秒'}。
        {room === '定作' ? '完工依此单直刻。' : '确认即付，保旧不退。'}</p>
      <div className="g20-row">
        <Action name="forge-cancel" onClick={() => review(null)}>取消预览</Action>
        <Action name="forge-commit" primary disabled={readOnly} onClick={() => void submit(offer)}>确认落笔</Action>
      </div>
    </section> : <>
      {room === '洗练' && <>
        <div className="g20-row">{grades.map(key => <Action key={key} name={'forge-mode-' + key}
          aria-pressed={mode === key} onClick={() => wash(key)}>{key}</Action>)}</div>
        {mode === '仙纹' && !stock.residue && <p className="lj-quiet">须有上界实交的仙纹余材；洗练石不能抵作余材。</p>}
        <p className="lj-quiet">灵 / 玄 / 天占比 {Object.values(WASH_MODES[mode].weights).join(' / ')}。洗练只换后天双纹，不碰铭印。</p>
        {choose}
        {item.pair && <div className="g20-row">
          {item.pair.map((a, i) => <Action key={a.name} name={'forge-lock-' + i} disabled={!auth.soulLockedId}
            onClick={() => hold(lock === i ? null : i === 0 ? 0 : 1)} aria-pressed={lock === i}>锁{a.name}</Action>)}
        </div>}
        {item.pair && <p className="lj-quiet">{auth.soulLockedId ? '锁一纹后石识乘 1.45，向上取整。' : '须本人已锁魂的本命真器才可锁纹。'}</p>}
      </>}
      {room === '定作' && <>
        <p className="lj-quiet">自选两种不同的天纹，先比较适用与失效，不必等洗练碰运气。</p>
        {choose}
        {pair.map((name, i) => {
          const sample = swatch(name, form)
          const traced = !!game.forge?.observations[sample.key]
          return <div key={i} className="g20-test">
            <div className="g20-row">
              <select aria-label={i ? '第二纹' : '第一纹'} data-qa={i ? 'gear-second' : 'gear-affixes'}
                value={name} onChange={e => {
                  const next = AFFIXES.find(a => a.name === e.target.value)!.name
                  setPair(i ? [pair[0], next] : [next, pair[1]])
                }}>{AFFIXES.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}</select>
              <Action name={'forge-study-' + i} disabled={traced || readOnly}
                onClick={() => void submit(stage({ craft: '试纹', name, form }))}>{traced ? '已试此纹' : '对照试纹'}</Action>
            </div>
            <small>{sample.success}；{sample.failure}</small>
          </div>
        })}
      </>}
      {room === '铭雷' && <Inscription piece={piece} mark={mark} setMark={setMark} guards={guards} guard={guard} />}
      <p className="g20-cost">{forgeCost(cost)}{duration > 0 && ' · ' + duration + ' 工秒'}</p>
      {quantity > 0 && <div className="g20-row">
        <Action name="forge-supply" disabled={readOnly || auth.realm < 2}
          onClick={() => void submit(stage({ craft: '备料', plan: supply }))}>
          公坡采制 {quantity} {supply.material} · {materialPlan(supply).seconds} 工秒</Action>
      </div>}
      <div className="g20-row">
        <Action name="forge-preview" primary disabled={readOnly} onClick={() => {
          const next = stage(request)
          review(next && { source: game, offer: next })
        }}>预览{room}</Action>
      </div>
      {auth.realm < (room === '铭雷' ? rule.realm : auth.soulLockedId ? 2 : 4) &&
        <p className="lj-quiet">{room === '铭雷' ? '化神始开铭雷，业火须化神圆满。' : '金丹开公砧洗练，筑基锁魂本命可提前。'}</p>}
    </>}
    {proposal && !offer && !busy.current && <p role="status" className="g20-warning">卷册已重读，请再看一次报价。</p>}
    {notice && <p role="status" className="g20-warning">{notice}</p>}
    {game.forge?.note && <p data-qa="forge-note" className="lj-quiet">{game.forge.note}</p>}
  </>
}
