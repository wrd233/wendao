import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Circle } from 'lucide-react'
import { growthView } from '../../../game/cultivation'
import { FATES, designationPrice, fateEffects, type Fate, type Rebirth } from '../../../game/rebirth'
import type { View } from '../../runtime'
import { Button, Sheet, duration, number } from './controls'
import { readTurning, realm, turningAction, type Carry } from './journey'

type Props = { self: Rebirth; busy: boolean; close: () => void; send: (action: string) => void }

export function Turning({ self, busy, close, send }: Props) {
  const [page, move] = useState(1)
  const [carry, choose] = useState<Carry>('leave')
  const [early, start] = useState(false)
  const preview = useMemo(() => readTurning(self, carry, early), [self, carry, early])
  const part = preview.pages[page - 1]
  return <Sheet title={part.title} page={page} busy={busy} close={close} footer={<>
    {page > 1 && <Button action="previous" disabled={busy} onClick={() => move(page - 1)}>
      <ChevronLeft size={17}/>上一页</Button>}
    {page < 4
      ? <Button main action="next" onClick={() => move(page + 1)}>下一页 <ChevronRight size={17}/></Button>
      : <Button main action="confirm" disabled={busy || !preview.canConfirm}
        onClick={() => send(turningAction(carry, early))}>{busy ? '落笔中…' : '确认兵解'}</Button>}
  </>}>
    {part.lines.map((line, i) => <p key={i}>{line}</p>)}
    {page === 1 && <ol className="g11-trail">
      {self.gates.history.map((record, i) => <li key={i}>
        <time>{duration(record.atMs)}</time>
        {record.mirror?.detail ?? '亲承九雷。'}{record.thunder && ' 道基余 ' + record.thunder.remaining}
      </li>)}
    </ol>}
    {page === 3 && <>
      <small>选择一项去向；到最后一页仍可返回更改。</small>
      <div className="g11-line">{(['leave', 'stones', 'jade'] as const).map(value =>
        <Button key={value} action="carry" data-carry={value} aria-pressed={carry === value}
          onClick={() => choose(value)}>
          {value === carry && <Check size={16}/>}
          {value === 'leave' ? '均留世' : value === 'jade' ? '携玉' : '携 ' + preview.maxStones + ' 石'}
        </Button>)}
      </div>
    </>}
    {page === 4 && <>
      <strong>本次新得 {preview.gain} 道果</strong>
      <Button action="early" role="checkbox" aria-checked={early} disabled={busy} onClick={() => start(!early)}>
        {early ? <Check size={18}/> : <Circle size={16}/>}先照旧路修，醒来再定命
      </Button>
    </>}
  </Sheet>
}

export function Adjust({ self, busy, close, send }: Props) {
  const fate = self.fate!
  const [retain, setRetain] = useState<number | null>(null)
  const [designated, choose] = useState<Fate | null>(null)
  const [circle, setCircle] = useState<Fate[]>([])
  const price = designated ? designationPrice(fate, designated) : 0
  const others = FATES.filter(name => !fate.seats.some(seat => seat.fate === name))
  return <Sheet title="改择今生命格" busy={busy} close={close}>
    <h3>重推　{fate.rerolls} / 2 次</h3>
    {fate.rerolls === 0 && <>
      <p>第一次可留一席。未选则三席全换，仍可能遇见原命格。</p>
      <div className="g11-line">{fate.seats.map((seat, i) =>
        <Button action="retain" key={seat.kind} data-seat={i} aria-pressed={retain === i} disabled={busy}
          onClick={() => setRetain(retain === i ? null : i)}>{retain === i && '留 '}{seat.kind}</Button>)}
      </div>
    </>}
    <Button action="reroll" disabled={busy || fate.rerolls >= 2 || self.fruit < 5}
      onClick={() => send('重推:' + (retain ?? '全'))}>花五果重推{retain !== null && ' · 保留' + fate.seats[retain].fate}</Button>
    <h3>直接指定　余 {self.fruit} 果</h3>
    <div className="g11-options">{others.map(item =>
      <Button key={item} action="nominate" data-fate={item} aria-pressed={item === designated} disabled={busy}
        onClick={() => choose(item)}>{item} · {designationPrice(fate, item)} 果</Button>)}
    </div>
    {designated && <>
      <p>{fateEffects(designated).description}</p>
      <Button action="designate" main disabled={busy || self.fruit < price}
        onClick={() => send('指定:' + designated)}>花 {price} 果定「{designated}」</Button>
    </>}
    {fate.seen.length >= 6 && !fate.circled.length && <>
      <h3>已见六种，另圈两席</h3>
      <p>从席外圈定两种，各按十果指定。圈定本身不扣果。</p>
      <div className="g11-options">{others.map(item =>
        <Button key={item} action="circle" data-fate={item} aria-pressed={circle.includes(item)}
          disabled={busy || (circle.length === 2 && !circle.includes(item))}
          onClick={() => setCircle(circle.includes(item) ? circle.filter(v => v !== item) : [...circle, item])}>
          {circle.includes(item) && <Check size={16}/>}{item}
        </Button>)}</div>
      <Button action="circled" disabled={busy || circle.length !== 2}
        onClick={() => send('圈定:' + circle.join(':'))}>确认圈定</Button>
    </>}
  </Sheet>
}

export function History({ self, busy, close, view }: Omit<Props, 'send'> & { view: View }) {
  const { growth, road, archive } = self
  const stats = growthView(growth)
  const entries = view.snapshot.world.receipts.flatMap(r => r.result.facts).filter(f => f.kind === 'control')
  return <Sheet title="山中行迹" busy={busy} close={close}>
    <h3>{realm(growth)} · 第 {self.life} 世</h3>
    <p>已凝 {number(stats.condensed)} 气，当前 {number(growth.qi)} 气。底蕴 {number(growth.foundation)}，
      自然锤炼 {stats.naturalCount} 淬。神识可用 {number(stats.availableMind)}，已锁 {stats.lockedMind}。</p>
    <p>随身 {stats.stoneCount} 石，开局凝露 {stats.starterDew} 滴，同阶凝露 {stats.dewCount} 滴。</p>
    {archive.map(entry => {
      const { next, moves, steward } = entry.estate
      const cargo = moves.filter(move => move.to === next)
        .map(move => move.stone ? move.quantity.value + ' 石' : move.subject.slice(5))
      return <p key={entry.life}>第 {entry.life} 世结得 {entry.gain} 果，落笔后余 {entry.fruitAfter} 果。
        {cargo.length ? '随身带走' + cargo.join('、') + '，' : '未携旧物，'}其余由{steward.slice(7)}接手。
        {self.seal && '真器尚封，复至旧境始解。'}</p>
    })}
    {road && <>
      <h3>熟路 · 已行 {duration(road.elapsedMs)}</h3>
      <ol className="g11-trail">{road.steps.map((step, i) =>
        <li key={i}><time>{duration(step.elapsedMs)}</time>
          {step.kind} · {realm({ ...growth, ...step.to })}，凝入 {number(step.qi)} 气
        </li>)}</ol>
    </>}
    <h3>落笔回看</h3>
    <ol className="g11-trail">{entries.reverse().map(fact => <li key={fact.event}>
      <time>{duration(Number(fact.at.value))}</time>{fact.effect}
    </li>)}</ol>
    <small>独立试玩卷 · 仅按所选时长推进 · 此浏览器内保存</small>
  </Sheet>
}
