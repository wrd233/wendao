import { rightsOf, type BatchId, type PersonId } from '../contracts'
import type { Book } from '../assets'
import { consumeLot, emptyBook, moveLot, receiveLot, requireGear, stock, TREASURE_OWNER } from './ledger'
import {
  PILL_BATCHES, RELICS, REPRESENTATIVES, SLOTS, SOUL, STONE, TRIAL_GEAR,
  type GearForm, type GearSlot, type GearStyle, type Grade, type Qualification, type Relic, type Treasury,
} from './model'

function range(n: number, low: number, high: number) {
  return Number.isInteger(n) && n >= low && n <= high
}

export function createTreasury(initial: Book = emptyBook(), qualification: Qualification = { realm: 6 }): Treasury {
  requireGear(range(qualification.realm, 0, 11), '阶位不存在')
  let book = initial
  for (const item of RELICS) {
    book = receiveLot(book, item.subject, item.name, nature(item), 1, '行囊', item.origin)
  }
  book = receiveLot(book, SOUL, '器魄', '共修实料', 440, '剑池', '共修旧储')
  book = receiveLot(book, STONE, '灵石', '共修实料', 660, '剑池', '共修旧储')
  for (const pill of PILL_BATCHES) {
    book = receiveLot(book, pill.subject, pill.name, pill.grade, pill.count, '药囊', '战备成丹')
  }
  return { book, qualification: { ...qualification }, box: 0, style: '甲', slots: { 兵器: 'bamboo' },
    practice: {}, battle: null, finished: [] }
}

function nature(item: Relic) {
  return `${item.type}·实${item.stars}星${item.temper}淬·基${item.baseSoul}魄·实付${item.investedSoul}魄`
}

function findItem(id: string) {
  const item = RELICS.find(x => x.id === id)
  requireGear(item, '试影或未知物，不能充作真品')
  return item
}

export function original(state: Treasury, id: string) {
  const item = findItem(id)
  const source = state.book.history.find(m => m.request.subject === item.subject && m.request.action.kind === 'receive')
  const action = source?.request.action
  requireGear(action?.kind === 'receive' && action.material.name === item.name && action.material.nature === nature(item),
    '缺少原物星淬凭据')
  return item
}

function inHand(state: Treasury, id: string) {
  const item = original(state, id)
  const { assets } = state.book.world
  const asset = assets.find(a => a.subject === item.subject)
  const rights = rightsOf(assets, item.subject, TREASURE_OWNER)
  requireGear(asset?.state === 'stock' && asset.title.kind === 'sole' && rights.owner && rights.holder &&
    rights.use && rights.dispose, item.name + '不在手、已许他用或无权取用')
  // A view may be rendered often; G05 admission performs G04's full history audit. Still do not
  // accept an older, otherwise valid snapshot pasted over a newer transfer or retirement.
  for (let i = state.book.history.length - 1; i >= 0; i--) {
    const leg = state.book.history[i].legs.find(l => l.subject === item.subject)
    if (!leg) continue
    const last = leg.after?.asset
    requireGear(last?.custody === asset.custody && last.state === 'stock' && last.holder === TREASURE_OWNER &&
      last.title.kind === 'sole' && last.title.owner === TREASURE_OWNER && !last.reservations.length,
      '实物快照与最后一笔交接不符')
    return { item, custody: asset.custody }
  }
  throw new Error('缺少实物交接记录')
}

export function slotOpen(q: Qualification, slot: GearSlot): boolean {
  requireGear(range(q.realm, 0, 11), '阶位不存在')
  switch (slot) {
    case '兵器': case '法器': return true
    case '护甲': return q.realm >= 4 || (q.realm >= 2 && !!q.loneSword)
    case '佩饰': return q.realm >= 5
    case '本命': return !!q.legacySlot || q.realm >= 6 || (q.realm >= 4 && !!q.twoNatures && !!q.ancientOrSwordFour)
  }
}

// A slot may borrow a grade, never the item's identity. Resolve and recheck all five slots on use.
export function wornGear(state: Treasury) {
  const occupied = new Set<string>()
  const result = []
  for (const slot of SLOTS) {
    const id = state.slots[slot]
    if (id === undefined) continue
    const { item, custody } = inHand(state, id)
    requireGear(slotOpen(state.qualification, slot) && slotOpen(state.qualification, item.slot), '此位或原部位尚未开启')
    requireGear(slot === item.slot || slot === '本命', '部位不符')
    requireGear(!occupied.has(item.type), '同件或同型不能跨位')
    occupied.add(item.type)
    result.push({ slot, id, custody, item })
  }
  return result
}

export function equip(state: Treasury, slot: GearSlot, id: string | null): Treasury {
  requireGear(!state.battle, '战场未清，装束已锁')
  requireGear(SLOTS.includes(slot), '未知部位')
  const slots = { ...state.slots }
  if (id === null) delete slots[slot]
  else slots[slot] = id
  const next = { ...state, slots }
  wornGear(next)
  return next
}

export function equipForm(state: Treasury, form: GearForm, style: GearStyle): Treasury {
  const item = REPRESENTATIVES.find(x => x.form === form)
  requireGear(item && (style === '甲' || style === '乙'), '未知兵形或招式')
  return { ...equip(state, '兵器', item.id), style }
}

export function trialGear(id: string, style: GearStyle) {
  const item = TRIAL_GEAR.find(x => x.id === id)
  requireGear(item && (style === '甲' || style === '乙'), '不在入门试场')
  return { ...item, style, effects: gearContribution(item.stars, item.temper) }
}

export function borrowGrade(real: Grade, high: Grade, box: number) {
  requireGear(range(box, 0, 10) && range(real.stars, 1, 5) && range(real.temper, 0, 10) &&
    range(high.stars, 0, 5) && range(high.temper, 0, 10), '星、淬或匣级越界')
  const z = Math.max(real.stars, Math.min(high.stars, 1 + Math.floor(box / 3)))
  const borrowed = high.stars === 5 && z >= 4 ? Math.min(high.temper, Math.max(0, box - 4)) : 0
  return { z, d: Math.max(real.temper, borrowed) }
}

export function highWater(state: Treasury, slot: GearSlot): Grade {
  let stars = 0
  let temper = 0
  for (const use of state.practice[slot] ?? []) {
    const item = original(state, use.id)
    requireGear(slot === '本命' || slot === item.slot, '真用凭据部位不符')
    const live = state.battle?.started && !state.battle.trial && state.battle.id === use.battle
    requireGear(live || state.finished.includes(use.battle), '真用凭据缺少实战')
    const movement = state.book.history.find(m => m.legs.some(l => l.event === use.custody))
    const asset = movement?.legs.find(l => l.event === use.custody)?.after?.asset
    requireGear(asset?.subject === item.subject && asset.state === 'stock' && asset.holder === TREASURE_OWNER &&
      asset.title.kind === 'sole' && asset.title.owner === TREASURE_OWNER && asset.users.includes(TREASURE_OWNER) &&
      !asset.reservations.length, '真用凭据与持有记录不符')
    stars = Math.max(stars, item.stars)
    temper = Math.max(temper, item.temper)
  }
  return { stars, temper }
}

function equipped(state: Treasury) {
  return wornGear(state).map(({ slot, item }) => ({
    ...item, slot, ...borrowGrade(item, highWater(state, slot), state.box),
  }))
}

function tenths(z: number, d: number) {
  requireGear(range(z, 1, 5) && range(d, 0, 10), '星淬越界')
  return { attack: 10 * z + d, damage: 10 * z + 3 * d }
}

export function gearContribution(z: number, d: number) {
  const { attack, damage } = tenths(z, d)
  return { attack: attack / 10, damage: damage / 10, hp: damage / 10 }
}

export function gearEffects(state: Treasury) {
  // Sum tenths once. The shared attack and health bonuses are not per slot.
  requireGear(range(state.box, 0, 10), '匣级越界')
  const items = equipped(state).map(({ z, d }) => tenths(z, d))
  const total = items.reduce((n, x) => n + x.attack, 0)
  const classBonus = items.reduce((n, x) => n + x.damage, 0)
  return { attack: (15 * state.box + total) / 10, damage: classBonus / 10, hp: (20 * state.box + classBonus) / 10 }
}

function unlocked(state: Treasury, id: string) {
  requireGear(!state.battle, '战场未清，装束已锁')
  requireGear(!Object.values(state.slots).includes(id), '先卸下在身器物')
  return inHand(state, id).item
}

export function transferGear(state: Treasury, id: string, to: PersonId, kind: 'loan' | 'gift'): Treasury {
  const item = unlocked(state, id)
  requireGear(to !== TREASURE_OWNER && (kind === 'loan' || kind === 'gift'), '去向无效')
  const book = moveLot(state.book, item.subject, 1, { kind, to, site: '对方行囊' },
    `${kind === 'loan' ? '借出' : '赠与'}${item.name}，实${item.stars}星${item.temper}淬`)
  return { ...state, book }
}

export function returnGear(state: Treasury, id: string, borrower: PersonId): Treasury {
  const item = original(state, id)
  return { ...state, book: moveLot(state.book, item.subject, 1, { kind: 'return' }, '归还原物', borrower) }
}

const refund = (item: Relic): BatchId => `batch:G12-炼魄-${item.id}`

export function refineGear(state: Treasury, id: string) {
  const item = unlocked(state, id)
  const { subject, stars, temper } = item
  const soul = item.baseSoul + Math.floor(item.investedSoul / 2)
  const spent = consumeLot(state.book, subject, 1, `炼魄：物上${stars}星${temper}淬`)
  const book = receiveLot(spent, refund(item), '器魄', '共修实料', soul, '剑池', '拆自' + subject)
  return { state: { ...state, book }, subject, stars, temper, soul }
}

const soulLots = [SOUL, ...RELICS.map(refund)] as const
function free(book: Book, id: BatchId) {
  const { count, locked } = stock(book, id)
  return count - locked
}

export function upgradeBox(state: Treasury): Treasury {
  requireGear(!state.battle, '战场未清，装束已锁')
  requireGear(SLOTS.some(slot => highWater(state, slot).stars > 0), '先真用一器，试影不计')
  const level = state.box + 1
  requireGear(range(level, 1, 10), '兵匣已满')
  let book = state.book
  const reason = `共修兵匣升至${level}级`
  let need = 8 * level
  for (const id of soulLots) {
    if (!need) break
    const n = Math.min(free(book, id), need)
    if (n) book = consumeLot(book, id, n, reason)
    need -= n
  }
  requireGear(!need && free(book, STONE) >= 12 * level, '器魄或灵石不足')
  // Both deductions are returned as one value. No partial update if the second one is rejected.
  return { ...state, book: consumeLot(book, STONE, 12 * level, reason), box: level }
}

export function loadout(state: Treasury) {
  const items = equipped(state)
  const form: GearForm = items.find(x => x.slot === '兵器')?.form ?? '御剑'
  return { form, style: state.style, box: state.box, effects: gearEffects(state), equipped: items,
    trained: SLOTS.some(slot => highWater(state, slot).stars > 0),
    soul: soulLots.reduce((n, id) => n + free(state.book, id), 0), stone: free(state.book, STONE) }
}
