import { useState } from 'react'
import { hasRule, hidden, isV3, spellLimit } from '../../../engine/marketDao/pokerV3Types'
import { sortCards, suits } from '../../../data/marketDao/poker'
import { castSpell } from '../../../engine/marketDao/magic'
import { appraise } from '../../../engine/marketDao/pokerScore'
import type { Lesson } from '../../../engine/marketDao/pokerLesson'
import type { Action, Cast, Session, Suit } from '../../../engine/marketDao/pokerTypes'
import { AntiqueSpell } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { cardLabel, cardName, Sigil, SpiritCard } from './SpiritCard'
import { sound } from './inkSound'
import { useDirectTouch } from './useDirectTouch'

interface MagicProps {
  run: Session
  send: (a: Action) => void
  blocked: boolean
  selected?: string[]
  lesson?: Lesson | null
}

function CastSheet({ slot, run, lesson, selected = [], send, blocked, close }: MagicProps & {
  slot: number; close: () => void
}) {
  const spell = run.spells[slot]
  const tap = useDirectTouch()
  const [ids, pick] = useState<string[]>(() => !lesson && selected.length <= spell.max ? selected : [])
  const [suit, make] = useState<Suit>()
  const [choice, change] = useState<Cast['choice']>()
  const shop = run.phase === 'shop'
  const cards = shop ? sortCards(run.stock, 'suit') : run.hand
  const action: Cast = { type: 'cast', ids, slot, ...(suit && { suit }), ...(choice && { choice }) }
  const after = castSpell(run, action)
  const allow = after !== run && (!lesson || (ids.length === 1 && ids[0] === lesson.odd && suit === lesson.suit))
  const next = !ids.some(id => hidden(run, id)) && !selected.some(id => hidden(run, id)) && spell.id !== 'destroy' && after !== run && selected.length && selected.every(id => after.hand.some(c => c.id === id))
    ? appraise(after, selected) : null
  const odd = cards.find(c => c.id === lesson?.odd)
  const status = lesson && odd && !allow ? '选中' + cardName(odd) + '，改成' + lesson.suit + '。' :
    ids.length < spell.min ? '还请挑 ' + (spell.min - ids.length) + ' 张。' :
      spell.choice === 'suit' && !suit ? '选个花色。' : spell.choice === 'gold' && !choice ? '选一种手艺。' :
        !allow ? spell.id === 'revive' ? '须在本市落槌后、过关前使用。' :
          spell.id === 'swap' ? '回案再用。' : spell.id === 'destroy' ? '须留足十二张。' : '此刻施术无效。' :
          spell.id === 'revive' ? '余 ' + after.hammers + ' 槌 · 复刻' + cardName(after.stock.at(-1)!) :
          spell.id === 'swap' ? '本市还能换 ' + after.swaps + ' 次。' :
          spell.id === 'silver' ? run.silver + ' 两 → ' + after.silver + ' 两' :
          next ? '施术后 · ' + next.pattern + '　估 ' + next.total :
            spell.id === 'destroy' ? '焚毁后，今夜还剩 ' + after.stock.length + ' 张。' :
              ids.some(id => hidden(run, id)) ? '暗牌修改后，出牌时揭晓' : ids.map(id => after.stock.find(c => c.id === id)).filter(c => !!c).map(cardLabel).join('、')
  function toggle(id: string) {
    const rest = ids.filter(i => i !== id)
    if (ids.includes(id)) pick(rest)
    else if (spell.max === 1) pick([id])
    else if (ids.length < spell.max) pick([...ids, id])
    else return
    sound('place', ids.length)
  }
  function cast() {
    if (!allow || blocked) return
    close()
    send(action)
  }
  return <AppraisalSheet title={spell.name + ' · 奇术'} close={close}>
    <div className="ad-cast" data-casting={spell.id}>
      <div className="ad-index"><div><AntiqueSpell spell={spell} /></div>
        <p>{spell.text}</p></div>
      {!!spell.max && <div className="ad-targets" data-local-scroll data-full={shop}>
        {cards.map(card => {
          const held = ids.includes(card.id)
          return <button type="button" key={card.id} data-target={card.id} data-suit={hidden(run, card.id) ? undefined : card.suit}
            data-rank={hidden(run, card.id) ? undefined : card.rank} aria-label={hidden(run, card.id) ? '暗牌' : cardLabel(card)} aria-pressed={held}
            data-practice-target={lesson?.odd === card.id || undefined} {...tap(() => toggle(card.id))}
            disabled={blocked || (!!lesson && lesson.odd !== card.id) || (!held && spell.max > 1 && ids.length >= spell.max)}>
            <SpiritCard card={card} hidden={hidden(run, card.id)} />
          </button>
        })}
      </div>}
      {spell.choice === 'suit' && <div className="ad-choices">
        {suits.map(t => <button type="button" key={t} data-choice={t} data-face={t} aria-pressed={suit === t}
          disabled={!!lesson && lesson.suit !== t} {...tap(() => make(t))}><Sigil suit={t} />{t}</button>)}
      </div>}
      {spell.choice === 'gold' && <div className="ad-choices">
        {(['鎏金', '血契红印'] as const).map(t => <button type="button" key={t}
          data-choice={t} aria-pressed={choice === t} {...tap(() => change(t))}>{t}
          <small>{t === '鎏金' ? '倍率 ×1.5 · 可能碎裂' : '计分时再响一次'}</small></button>)}
      </div>}
      {status && <p role="status">{status}</p>}
      <div className="ad-row">
        <button type="button" onClick={close}>暂不施术</button>
        <button type="button" data-cast className="ad-gilded" disabled={blocked || !allow} onClick={cast}>
          {spell.id === 'destroy' ? '确认焚毁' : '施展' + spell.name}
        </button>
      </div>
    </div>
  </AppraisalSheet>
}

export function MagicSeats(props: MagicProps) {
  const { run, lesson, blocked } = props
  const [slot, choose] = useState<number | null>(null)
  // Open only on a completed click. A touch-up opens the native dialog
  // before Chromium retargets its click, accidentally selecting a card.
  return <>
    {Array.from({ length: spellLimit(run) }, (_, i) => {
      const spell = run.spells[i]
      const locked = blocked || isV3(run) && hasRule(run, 'lock') || (!!lesson && (lesson.step !== 4 || lesson.gilded || spell?.id !== 'recolor'))
      return spell ? <button type="button" key={i} className="ad-spell" data-spell={i} data-spell-id={spell.id}
        disabled={locked} aria-label={spell.name + '，' + spell.text} onClick={() => choose(i)}>
        <span><AntiqueSpell spell={spell} /></span><b>{spell.name}</b>
      </button> : <span key={i} className="ad-spell ad-spell-empty" data-spell={i}><i>法</i><b>法宝空席</b></span>
    })}
    {slot !== null && run.spells[slot] &&
      <CastSheet {...props} slot={slot} close={() => choose(null)} />}
  </>
}
