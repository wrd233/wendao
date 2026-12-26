import type { DeckId } from '../../data/marketDao/decks.ts'
import type { Stake } from '../../data/marketDao/stakes.ts'
import type { Voucher, VoucherId } from '../../data/marketDao/vouchers.ts'
import type { Action, Pattern, Relic, School, Session, Spell } from './pokerTypes.ts'

export interface V3Setup {
  deck: DeckId
  stake: Stake
  school?: School
  challenge?: number
}
export interface Artifact extends Relic {
  bound?: boolean
  fragile?: number
  rental?: boolean
}
export interface V3Session extends Session, V3Setup {
  edition: 'spirit_v3'
  ante: number
  market: 0 | 1 | 2
  choosing: boolean
  vouchers: Partial<Record<VoucherId, number>>
  voucher?: Voucher
  relics: Artifact[]
  offers: Artifact[]
  gifts: Artifact[]
  extras: Spell[]
  rerolls: number
  skips: number
  spent: number
  plays: number
  discards: number
  used: Pattern[]
  concealed: string[]
  forced?: string
  muted?: number
  tribute: number
  free: ('free' | 'rare')[]
  half: boolean
  broken: boolean
  extraInterest: number
  spring: number
}
export type V3Action = Action | { type: 'enter' } | { type: 'skip' } | { type: 'endless' } |
  { type: 'voucher'; id: VoucherId } | { type: 'refresh' } | { type: 'sell'; slot: number } |
  { type: 'take'; slot: number }
export function isV3(s: Session): s is V3Session {
  return 'edition' in s && s.edition === 'spirit_v3'
}
export const hidden = (s: Session, id: string) => isV3(s) && (s.concealed.includes(id) || s.forced === id)
export const spellLimit = (s: Session) => isV3(s) ? (s.deck === 'mirage' ? 3 : 2) + (s.vouchers.spell ?? 0) : 2
export const seatLimit = (s: Session) => !isV3(s) ? 5 : s.challenge === 7 ? 0 : s.challenge === 3 ? 2 :
  (s.deck === 'vault' ? 6 : s.deck === 'mirage' ? 4 : 5) + (s.vouchers.seat ?? 0)
export const hasRule = (s: Session, id: string) => s.rules.some(rule => rule.id === id)
