import { v3Relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { price } from '../../data/marketDao/poker.ts'
import { vouchers } from '../../data/marketDao/vouchers.ts'
import type { Craft, Pattern, Session, Spell } from './pokerTypes.ts'
import { craft, equip, priceRaise, shuffle, stream } from './pokerSession.ts'
import { isV3, seatLimit, spellLimit, type Artifact, type V3Action, type V3Session } from './pokerV3Types.ts'

const discount = (s: Session, value: number) => Math.ceil(value / (isV3(s) && s.half ? 2 : 1))
export const craftCost = (s: Session, c: Craft) => discount(s, price[c] / 2 ** (isV3(s) ? s.vouchers.craft ?? 0 : 0))
export const raiseCost = (s: Session, p: Pattern) => discount(s, priceRaise(s, p))
export const voucherCost = (s: V3Session) => discount(s, 10)
export const refreshCost = (s: V3Session) => discount(s, (3 + s.rerolls - (s.vouchers.refresh ?? 0)) *
  (s.challenge === 14 ? 2 ** s.hits : 1))
export const sale = (item: Artifact) => Math.floor(item.price / 2)
export const interestCap = (s: V3Session) => s.challenge === 2 ? 0 : (s.deck === 'vault' ? 10 : 5) * 2 ** (s.vouchers.interest ?? 0)
export const tagsOf = (r: Artifact) => [r.fragile === 0 ? '已失效' : r.fragile && '易碎·余' + r.fragile + '市',
  r.bound && '绑死', r.rental && '租赁·每市扣3两'].filter(Boolean).join(' / ')

export function voucherFor(s: V3Session) {
  const options = vouchers.filter(v => v.tier === (s.vouchers[v.id] ?? 0) + 1 &&
    !(s.challenge === 2 && v.id === 'interest') && !(s.challenge === 4 && v.id === 'hammer') &&
    !(s.challenge === 16 && v.id === 'swap') && !([3, 7].includes(s.challenge ?? 0) && v.id === 'seat') &&
    !(s.challenge === 7 && ['stock', 'rare'].includes(v.id)))
  return shuffle(options, stream(s.seed, s.ante, 41))[0]
}

export function addSpells(s: V3Session, gifts: Spell[]): V3Session {
  if (s.challenge === 15) return s
  const all = [...s.spells, ...s.extras, ...gifts]
  return { ...s, spells: all.slice(0, spellLimit(s)), extras: all.slice(spellLimit(s)) }
}

export function addArtifact(s: V3Session, r: Artifact): V3Session {
  if (!seatLimit(s)) return s
  return s.relics.length < seatLimit(s) ? { ...s, relics: [...s.relics, r] } : { ...s, gifts: [...s.gifts, r] }
}

function stockShop(s: V3Session): V3Session {
  const random = stream(s.seed, s.watch, 2000 + s.rerolls)
  const pool = shuffle(v3Relics.filter(r => (!r.legendary || s.unlocked.includes(r.id)) &&
    !s.relics.some(a => a.id === r.id)), random)
  const offers: Artifact[] = []
  const extra = Number(s.stake >= 3)
  function offer(rare: boolean, free: boolean, familiar = false, legend = false) {
    const special = legend && pool.some(r => r.legendary)
    const index = pool.findIndex(r => special ? r.legendary : rare ? r.rarity === 3 : !familiar || r.school === s.route)
    const item: Artifact = { ...pool.splice(Math.max(0, index), 1)[0] }
    const fragile = s.stake >= 4 && random() < .3
    const bound = s.stake >= 6 && random() < .3
    const rental = s.stake >= 7 && random() < .25
    if (fragile || s.challenge === 20 && !rental) item.fragile = 5
    if (bound) item.bound = true
    if (rental) item.rental = true
    item.price = free ? 0 : rental ? 1 : discount(s, (item.price + extra) / (item.fragile ? 2 : 1))
    offers.push(item)
  }
  if (seatLimit(s)) {
    for (const gift of s.free) offer(true, true, false, gift === 'rare')
    for (let i = 0; i < 5 + (s.vouchers.stock ?? 0); i++) offer(random() < (s.vouchers.rare ?? 0) * .25, false, i < 2)
  }
  const spellOffers = s.challenge === 15 ? [] : shuffle(spells, random).slice(0, 3)
    .map(item => ({ ...item, price: discount(s, item.price + extra) }))
  return { ...s, offers, spellOffers, free: [] }
}

export function openShop(s: V3Session): V3Session {
  return stockShop({ ...s, phase: 'shop', choosing: false, rerolls: 0, muted: undefined, forced: undefined, concealed: [], rules: [] })
}

export function shopAction(s: V3Session, a: V3Action): V3Session {
  const pay = (n: number) => ({ ...s, silver: s.silver - n, spent: s.spent + n })
  switch (a.type) {
    case 'refresh': {
      const cost = refreshCost(s)
      if (cost > s.silver) return s
      return stockShop({ ...pay(cost), rerolls: s.rerolls + 1 })
    }
    case 'voucher': {
      const v = s.voucher
      if (!v || a.id !== v.id || s.silver < voucherCost(s)) return s
      return addSpells({ ...pay(voucherCost(s)), vouchers: { ...s.vouchers, [v.id]: v.tier }, voucher: undefined }, [])
    }
    case 'sell': {
      const item = s.relics[a.slot]
      if (!item || item.bound) return s
      return { ...s, silver: s.silver + sale(item), relics: s.relics.filter((_, i) => i !== a.slot) }
    }
    case 'take': {
      const item = s.gifts[a.slot]
      if (!item || s.relics.length >= seatLimit(s)) return s
      return { ...s, relics: [...s.relics, item], gifts: s.gifts.filter((_, i) => i !== a.slot) }
    }
    case 'buy': {
      const item = s.offers.find(r => r.id === a.id)
      if (!item || item.price > s.silver || (a.replace !== undefined && s.relics[a.replace]?.bound)) return s
      const relics = equip(s.relics, item, seatLimit(s), a.replace)
      return relics ? { ...pay(item.price), relics, offers: s.offers.filter(r => r !== item) } : s
    }
    case 'buySpell': {
      const item = s.spellOffers.find(r => r.id === a.id)
      if (!item || item.price > s.silver) return s
      const slots = equip(s.spells, item, spellLimit(s), a.replace)
      return slots ? { ...pay(item.price), spells: slots, spellOffers: s.spellOffers.filter(r => r !== item) } : s
    }
    case 'craft': {
      const cost = craftCost(s, a.craft)
      const result = craft(s, a.id, a.craft, cost)
      return result === s ? s : { ...s, ...result, spent: s.spent + cost }
    }
    case 'raise': {
      const cost = raiseCost(s, a.pattern)
      return cost > s.silver ? s : { ...pay(cost), levels: { ...s.levels, [a.pattern]: (s.levels[a.pattern] ?? 0) + 1 } }
    }
    default: return s
  }
}
