import { isV3 } from '../../../engine/marketDao/pokerV3Types'
import { useState } from 'react'
import { cardValue, sortCards, suits } from '../../../data/marketDao/poker'
import type { Card, Session, Suit } from '../../../engine/marketDao/pokerTypes'
import { AppraisalSheet } from './AppraisalSheet'
import { cardName, cardLabel, marks, Sigil, SpiritCard } from './SpiritCard'

export function Loupe({ card, close }: { card: Card; close: () => void }) {
  return <AppraisalSheet title={cardName(card) + ' · 底分 ' + cardValue(card)} close={close}>
    <section className="ad-loupe" data-loupe={card.id}>
      <div><SpiritCard card={card} /></div>
      {card.rank === 1 && <p>太初可接二三四五，也可接十、十一、十二、十三。</p>}
      {card.rank > 10 && <p>杰、凰、尊合称尊阶，能与玄鸟罐共鸣。</p>}
      {card.finish && <p><b>{card.finish}</b>　{marks[card.finish]}</p>}
      {card.seal && <p><b>{card.seal}</b>　{marks[card.seal]}</p>}
      {!card.finish && !card.seal && <p>这张牌还没上镀层，也未盖印。</p>}
      <p>每张牌可留一层镀色和一枚印记。</p>
    </section>
  </AppraisalSheet>
}

// Reveal composition, never the sequence of future draws.
export function SpiritDeck({ run, close }: { run: Session; close: () => void }) {
  const [chosenSuit, choose] = useState<Suit>()
  const [look, inspect] = useState<Card>()
  const blind = isV3(run) && (run.concealed.length || run.forced)
  const deck = sortCards(run.stock.filter(c => !chosenSuit || chosenSuit === c.suit), 'suit')
  return <AppraisalSheet title={'本局牌库 · ' + run.stock.length + ' 张'} close={close}>
    <div className="ad-cast">
      <p>手里 {run.hand.length} 张 · 余牌 {run.reserve.length} 张<br/>点牌细看，长按手牌也可以。</p>
      <div className="ad-choices">
        {suits.map(t => <button type="button" key={t} data-face={t} aria-pressed={chosenSuit === t}
          onClick={() => choose(chosenSuit === t ? undefined : t)}><Sigil suit={t} />{t} {run.stock.filter(c => c.suit === t).length}</button>)}
      </div>
      <div className="ad-targets ad-deck" data-local-scroll data-full="true">
        {deck.map(c => <button key={c.id} onClick={() => inspect(c)} aria-label={cardLabel(c)}>
          <SpiritCard card={c} />
          <small>{blind ? '牌库' : run.hand.some(i => i.id === c.id) ? '在手' : run.reserve.includes(c.id) ? '未摸' : '已出'}</small>
        </button>)}
      </div>
    </div>
    {look && <Loupe card={look} close={() => inspect(undefined)} />}
  </AppraisalSheet>
}
