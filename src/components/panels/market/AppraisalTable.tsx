import { AppraisalSeats } from './AppraisalSeats'
import { stakes } from '../../../data/marketDao/stakes'
import { isV3, hidden } from '../../../engine/marketDao/pokerV3Types'
import { marketName } from '../../../engine/marketDao/pokerV3Route'
import { useState } from 'react'
import { maxShelf, safeAdd } from '../../../engine/marketDao/pokerScore'
import type { Lesson } from '../../../engine/marketDao/pokerLesson'
import type { Action, Beat, Card, Score, Session } from '../../../engine/marketDao/pokerTypes'
import type { PowerMode } from '../../../utils/powerProfile'
import { AntiqueGauge, AntiqueRise } from './AntiqueArt'
import { AntiqueSeats } from './AntiqueSeats'
import { MagicSeats } from './MagicSeats'
import { cardLabel, SpiritCard } from './SpiritCard'
import { Loupe, SpiritDeck } from './SpiritDeck'
import { sound } from './inkSound'
import { useDirectTouch } from './useDirectTouch'

const watches = ['一更 · 子初', '二更 · 子正', '三更 · 丑初', '四更 · 丑正', '五更 · 寅初']
const seats = [0, 1, 2, 3, 4]

export function valueOf(n: number) {
  if (n >= 1e15) return n.toExponential(2)
  if (n >= 1e12) return Number((n / 1e12).toFixed(2)) + '万亿'
  if (n >= 1e8) return Number((n / 1e8).toFixed(2)) + '亿'
  if (n >= 1e6) return Number((n / 1e4).toFixed(2)) + '万'
  const [units, fraction] = n.toString().split('.')
  return units.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (fraction ? '.' + fraction : '')
}

interface TableProps {
  run: Session
  lesson: Lesson | null
  blocked: boolean
  selected: string[]
  select: (ids: string[]) => void
  send: (a: Action) => void
  preview: Score
  info: () => void
  exit: () => void
  again: () => void
  faster: () => void
  beat?: Beat
  sequence: number
  power: PowerMode
  fast: boolean
}

function SpiritFan({ run, selected, select, blocked, lesson, send, preview, beat, sequence, power, fast }: TableProps) {
  const tap = useDirectTouch()
  const [look, inspect] = useState<Card | 'deck'>()
  const max = maxShelf(run)
  const forced = isV3(run) ? run.forced : undefined
  const swappable = selected.filter(id => id !== forced)
  const blind = !beat && selected.some(id => hidden(run, id))
  const capacity = run.stock.length - run.hand.length
  function pick(card: Card) {
    if (blocked) return
    const id = card.id
    const next = selected.includes(id) ? selected.filter(i => i !== id) : [...selected, id]
    if (next.length > max) return
    sound('place', next.length)
    select(next)
  }
  return <>
    <div className="ad-shelf" aria-label="博古架">
      {seats.map(i => {
        const card = run.hand.find(c => c.id === selected[i])
        if (!card) return <div key={'vacant-' + i} className="ad-empty" aria-hidden>{i >= max ? '封' : ''}</div>
        const lit = beat?.kind === 'good' && beat.index === i
        const hits = lit ? preview.beats.slice(0, sequence + 1).filter(t => t.kind === 'good' && t.index === i).length : 0
        const scoring = !blind && preview.scoring.includes(card.id)
        // A shelf removal shifts the next card under the finger. Only react
        // to the completed click, or a single touch can remove two cards.
        return <button type="button" className="ad-lot" data-shelf={i} data-lit={lit} data-scoring={scoring}
          data-repeat={hits} disabled={blocked || !!lesson || card.id === forced} key={'shelf-' + card.id}
          aria-label={'撤下' + (hidden(run, card.id) ? '暗牌' : cardLabel(card)) + (scoring ? '，计价' : '，陪衬')} onClick={() => pick(card)}>
          <span className="ad-print" key={lit ? sequence + 1 : 0}>
            <SpiritCard card={card} hidden={!beat && hidden(run, card.id)} />
            {lit && hits > 1 && <span className="ad-sparks" aria-hidden>
              {Array.from({ length: Math.min(16, hits * 4) }, (_, j) =>
                <i key={j} style={{ rotate: (j * 137.5) + 'deg' }} />)}
            </span>}
          </span>
          {lit && <AntiqueRise key={sequence} beat={beat} fast={fast} power={power} />}
        </button>
      })}
    </div>
    <div className="ad-hand" data-count={run.hand.length} aria-label="手中灵牌">
      {run.hand.map((card, i) => {
        const index = selected.indexOf(card.id)
        const picked = index >= 0
        const lit = beat?.kind === 'held' && beat.index === i
        const practice = lesson?.step === 1 && lesson.pair.includes(card.id)
        const secret = hidden(run, card.id)
        const eaten = !blind && preview.eaten.includes(card.id)
        return <button key={card.id} type="button" className="ad-good" data-good={card.id} data-rank={secret ? undefined : card.rank}
          data-suit={secret ? undefined : card.suit} data-scoring={!blind && preview.scoring.includes(card.id)} data-practice={practice || undefined}
          data-lit={lit} data-eaten={eaten} aria-pressed={picked}
          aria-label={(secret ? forced === card.id ? '必出暗牌' : '暗牌' : cardLabel(card)) + (eaten ? '，首槌将被吞噬' : '')} disabled={blocked || card.id === forced || (!!lesson && !practice)}
          {...tap(() => pick(card), lesson || secret ? undefined : () => inspect(card))}>
          <span className="ad-print" key={lit ? sequence + 1 : 0}><SpiritCard card={card} hidden={!beat && hidden(run, card.id)} /></span>
          {forced === card.id && <span className="ad-devour">必出</span>}
          {picked && <i className="ad-number">{index + 1}</i>}
          {eaten && <span className="ad-devour">将吞</span>}
          {lit && <AntiqueRise key={sequence} beat={beat} fast={fast} power={power} />}
        </button>
      })}
    </div>
    <footer className="ad-dock">
      <div className="ad-tools">
        <button type="button" data-deck disabled={blocked || !!lesson} onClick={() => inspect('deck')}>
          看牌库<small>共 {run.stock.length} 张</small>
        </button>
        <div className="ad-sort" role="group" aria-label="理牌">
          {(['rank', 'suit'] as const).map(by => <button type="button" key={by} data-sort={by}
            aria-label={by === 'rank' ? '按点数理牌' : '按花色理牌'} aria-pressed={run.sort === by}
            disabled={blocked || !!lesson} {...tap(() => { if (run.sort !== by) send({ type: 'sort', by }) })}>
            {by === 'rank' ? '按点数' : '按花色'}
          </button>)}
        </div>
      </div>
      <button type="button" data-hammer className="ad-hammer" {...tap(() => send({ type: 'hammer', ids: selected }))}
        disabled={blocked || !preview.scoring.length || !!lesson && lesson.step !== 2}>
        <span>{forced && !selected.includes(forced) ? '请选必出牌' : selected.length && !preview.scoring.length ? '换种牌型' : '落槌出牌'}</span><small>余 {run.hammers} 槌</small>
      </button>
      <button type="button" data-swap disabled={blocked || !run.swaps || !capacity || !!lesson || swappable.length > capacity}
        {...tap(() => send({ type: 'swap', ids: swappable }))}>
        弃牌换货<small>{run.swaps ? (swappable.length ? '换 ' + swappable.length + ' 张' : forced ? '保留必出牌' : capacity >= run.hand.length ? '全换' : '换前 ' + capacity + ' 张') + ' · 余 ' + run.swaps : '已换尽'}</small>
      </button>
    </footer>
    {look && (look === 'deck' ? <SpiritDeck run={run} close={() => inspect(undefined)} /> :
      <Loupe card={look} close={() => inspect(undefined)} />)}
  </>
}

export function AppraisalTable(props: TableProps) {
  const tap = useDirectTouch()
  const { lesson, run, beat, preview, blocked, selected } = props
  const final = beat?.kind === 'total'
  const blind = !beat && selected.some(id => hidden(run, id))
  const prospective = blind ? run.score : isV3(run) ? run.score + preview.total : safeAdd(run.score, preview.total)
  const total = final ? prospective : run.score
  const view = blind ? undefined : beat ?? preview.beats.at(-1)
  const third = run.watch === 3 ? '大掌柜' : run.watch === 5 ? '名门夜拍' : '行话谱'
  return <div className="ad-play">
    <header className="ad-edge">
      <div className="ad-watch">
        <b>{isV3(run) ? marketName(run) + ' · ' + stakes[run.stake - 1].name : watches[run.watch - 1]}</b>
        <button disabled={blocked || !!lesson} onClick={props.info}>{isV3(run) ? run.rules.map(r => r.name).join(' · ') || '牌型与规则' : run.rules[0]?.name ?? third} 〉</button>
      </div>
      <div className="ad-meter">
        <p><span>得分</span><strong>{valueOf(total)}</strong><span> / {valueOf(run.target)}</span></p>
        <AntiqueGauge score={total} target={run.target} burst={final && total >= run.target} />
      </div>
      <div className="ad-taps">
        <span>{run.silver} 两</span>
        <button {...tap(props.faster)} disabled={!!lesson}>{props.fast ? '疾算 2×' : '常速'}</button>
        <button onClick={props.again} aria-label="重温演练" disabled={blocked || !!lesson}>演练</button>
        <button onClick={props.exit} aria-label="离开" disabled={blocked || !!lesson}>离开</button>
      </div>
    </header>
    {isV3(run) ? <AppraisalSeats {...props} run={run} /> : <AntiqueSeats {...props} />}
    <section className="ad-abacus" data-final={final} data-resonating={beat?.kind === 'relic'}
      data-enough={prospective >= run.target} aria-live="polite">
      <span className="ad-pattern">{blind ? '暗牌' : preview.beats.length ? preview.pattern : '选牌'}</span>
      <span className="ad-base"><small>底分</small><b>{view ? valueOf(view.base) : '—'}</b></span>
      <i>×</i>
      <span className="ad-eye" data-long={view && valueOf(view.eye).length > 7}>
        <b key={props.sequence}>{view ? valueOf(view.eye) : '—'}</b><small>倍率</small>
      </span>
      <span className="ad-note">{blind ? '出牌揭晓' : final ? '+' + valueOf(preview.total) : selected.length ?
        '预计 +' + valueOf(preview.total) : run.last ? '上槌 ' + valueOf(run.last.total) : '请选择'}</span>
      {beat && !final && <span className="ad-receipt">{beat.label}</span>}
    </section>
    {isV3(run) ? <div className="v3-spells" data-local-scroll><MagicSeats {...props} /></div> : <MagicSeats {...props} />}
    <SpiritFan {...props} />
  </div>
}
