import { memo } from 'react'
import type { Card, Suit } from '../../../engine/marketDao/pokerTypes'
import { cuts as honor } from '../../../data/marketDao/poker'
import './spiritCards.css'

export const marks = {
  包浆: '计分时，底分 +50。',
  点翠: '计分时，倍率 +8。',
  鎏金: '计分时倍率×1.5，20%概率碎裂并得6两。',
  玄铁: '留在手中，每手倍率×1.5。',
  灵石: '过关时留在手中，可得三两银。',
  万象: '能配合任意花色。',
  血契红印: '计价时，多计分1次。',
  青灯紫印: '弃掉这张牌，空席可得一件奇术法宝。',
}

export function cardName(card: Card) {
  return card.suit + ' ' + card.rank + (honor[card.rank] ?? '')
}
export function cardLabel(card: Card) {
  return [cardName(card), card.finish, card.seal].filter(Boolean).join('，')
}

// A round flame, a long cutting edge, eight broken trigrams and an angular
// star. The silhouette, not a hue distinction, carries the suit in greyscale.
export function Sigil({ suit }: { suit: Suit }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" className="lp-sigil" fill="currentColor">
    {suit === '赤丹' && <>
      <path d="M8 42Q1 33 9 22Q9 30 15 30Q10 18 23 11Q18 19 23 23Q23 12 35 2Q33 12 41 18L47 24Q51 18 48 13Q60 24 55 33Q60 32 61 26Q64 38 56 46Q56 32 42 28Q29 21 18 31Q10 37 15 51Q9 48 5 39Z"/>
      <circle cx="33" cy="42" r="16"/>
      <path d="M23 40Q26 31 35 32Q28 34 26 42Z" fill="#ffe9b9"/>
      <path d="M1 49Q10 54 18 52L22 56Q13 59 1 49ZM63 47Q54 54 48 52L43 56Q53 59 63 47Z"/>
    </>}
    {suit === '鎏剑' && <>
      <path d="M59 3L54 20L29 41L22 34L44 10ZM8 24L23 30L34 41L40 57L27 45L19 45L18 37ZM15 42L22 49L10 61L3 54Z"/>
      <path d="M54 9L26 36L31 34Z" fill="#fff3cc"/>
      <path d="M4 39Q2 7 40 4Q8 10 4 39ZM26 60Q52 57 60 23Q63 59 26 60Z" opacity=".7"/>
    </>}
    {suit === '青阵' && <>
      {Array.from({ length: 8 }, (_, i) => <g key={i} transform={'rotate(' + i * 45 + ' 32 32)'}>
        <path d="M21 3H43L41 7H23ZM24 10H40L39 14H25Z"/>
        {i % 2 === 0 && <path d="M30 3H34V7H30Z" fill="#0d201e"/>}
        {i % 3 !== 0 && <path d="M30 10H34V14H30Z" fill="#0d201e"/>}
      </g>)}
      <circle cx="32" cy="32" r="15" fill="none" stroke="currentColor" strokeWidth="2.6"/>
      <path d="M32 17A15 15 0 1 0 32 47A7.5 7.5 0 0 1 32 32A7.5 7.5 0 0 0 32 17Z"/>
      <circle cx="32" cy="25" r="2.7" fill="#0d201e"/><circle cx="32" cy="40" r="2.7"/>
    </>}
    {suit === '幽符' && <>
      <path d="M32 0L41 22L63 32L41 41L32 64L23 41L1 32L23 22ZM32 14L25 32L32 49L39 32Z" fillRule="evenodd"/>
      <path d="M31 21H33L35 32L32 42L29 32ZM10 8L21 12L14 21ZM53 7L50 21L43 12ZM10 56L14 43L21 52ZM54 56L43 52L50 43Z"/>
    </>}
  </svg>
}

export const SpiritCard = memo(function SpiritCard({ card, hidden = false }: { card: Card; hidden?: boolean }) {
  if (hidden) return <span aria-hidden className="lp-card lp-backed"><span>封</span></span>
  const { suit, rank, finish, seal } = card
  return <span className="lp-card" data-face={suit} data-finish={finish} data-seal={seal} aria-hidden>
    <span className="lp-ink" />
    <span className="lp-corner">{rank}</span>
    <span className="lp-title">{suit}</span>
    <strong className="lp-number">{rank}</strong>
    {honor[rank] && <span className="lp-honor">{honor[rank]}</span>}
    <Sigil suit={suit} />
    {finish && <span className="lp-metal">{finish}</span>}
    {seal && <span className="lp-stamp">{seal === '血契红印' ? '契' : '灯'}</span>}
  </span>
})
