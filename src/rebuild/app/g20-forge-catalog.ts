// Only signed G08/G16 item identities can join the catalogue to G04.
// The five loaners on the G12 common rack are not five acquisitions.
import { rightsOf, type ItemId } from '../../game/contracts'
import {
  BOOKS, RELIC_TYPES, THUNDER_INSCRIPTIONS, affixEffect, bookLoadout, resolveGearSets,
  type Affix, type AffixPair, type BookPractice, type CraftAuthority, type CraftItem,
  type RelicType, type SetStudy, type ThunderMark, type WornType,
} from '../../game/content'
import { sword } from '../../game/relationships'
import { gearContribution, gearView, slotOpen, type GearSlot } from '../../game/treasures'
import { towerGear } from './activitiesTower'
import type { Grand } from './grand'

type LegacyRelic = NonNullable<Grand['migration']>['relics'][number]
const oldNames = { keen: '剑芒', fury: '赤锋', pierce: '破甲', wind: '御风',
  hunter: '诛强', qi: '纳灵', luck: '聚福', bane: '藏煞' } as const
const native = { 兵: '兵器', 衣: '护甲', 器: '法器', 饰: '佩饰' } as const
const seats: Record<string, GearSlot> = { weapon: '兵器', armor: '护甲', artifact: '法器', ornament: '佩饰', natal: '本命' }

function oldPair(raw: LegacyRelic['affixes'] | null): AffixPair | null {
  if (!Array.isArray(raw) || raw.length !== 2 || raw[0]?.id === raw[1]?.id) return null
  const lines: Affix[] = []
  for (const a of raw) {
    if (!a || !Object.hasOwn(oldNames, a.id) || ![0, 1, 2].includes(a.grade)) return null
    lines.push({ name: oldNames[a.id as keyof typeof oldNames], grade: (['灵', '玄', '天'] as const)[a.grade] })
  }
  return [lines[0], lines[1]]
}

function oldMark(raw: LegacyRelic['inscription'] | null): ThunderMark | null {
  const rule = raw && THUNDER_INSCRIPTIONS.find(x => x.id === raw.id)
  const tier = raw?.tierId === 'silver' ? '清霆' : raw?.tierId === 'violet' ? '紫霄' : raw?.tierId === 'karmic' ? '业火' : null
  return rule && tier ? { name: rule.name, tier } : null
}

export type ForgePiece = Readonly<{
  id: ItemId; name: string; type: RelicType; item: CraftItem; auth: CraftAuthority
  seat: GearSlot | null; native: GearSlot; mayWear: boolean; blocked: string; custody: string
}>

export function forgeCatalog(game: Grand) {
  const { growth: g, life } = game.personal.self
  const old = game.migration
  const priorLife = old?.life.life === life
  const rack = gearView(towerGear(game.activities.tower, g))
  const q: SetStudy = {
    realm: g.r, loneSword: old?.life.trials?.completed?.includes('lone_sword') === true,
    legacySlot: priorLife && old?.dao.privileges?.natalSlot === true,
  }
  const pieces: ForgePiece[] = []
  function read(id: ItemId, type: RelicType, legacy: LegacyRelic | null) {
    const asset = g.book.world.assets.find(a => a.subject === id)
    const rights = rightsOf(g.book.world.assets, id, g.actor)
    if (!asset || asset.title.kind !== 'sole' || !rights.owner || !rights.holder ||
      asset.state !== 'stock' || asset.quantity.value !== '1' || !rights.use) return
    const pair = oldPair(legacy?.affixes ?? null)
    const mark = oldMark(legacy?.inscription ?? null)
    // Constructor fixtures from V20 can omit a grade. No entitlement to a
    // second star, old forge tier as temper, or G12's borrowed 5/10.
    const stars = legacy?.stars || 1, refine = legacy?.refine ?? 0
    const valid = Number.isInteger(stars) && stars >= 1 && stars <= 5 && Number.isInteger(refine)
      && refine >= 0 && refine <= 10 && (stars === 5 || !refine)
    const prior = game.forge?.items[id]
    const item: CraftItem = prior ? { ...prior, owner: g.actor } : {
      id, owner: g.actor, pair, mark, capacity: 4, trueStars: valid ? stars : 1, trueTemper: valid ? refine : 0,
      passedNine: !!mark, pending: null, revision: 0,
    }
    const held = legacy && (legacy.pending || old?.work.ongoing.some(x =>
      x.kind === '引雷' && JSON.parse(x.input).relicId === legacy.id))
    const blocked = !rights.dispose || asset.reservations.length ? '此器有约，不可开炉' :
      held ? '旧卷有未决工序，不可重付' :
      !valid || (legacy?.affixes && !pair) || (legacy?.inscription && !mark) ? '旧纹或星淬待核，不覆写' :
      legacy && old?.bonds[legacy.id] ? '先与器灵商定' : ''
    const natural = native[type.slot]
    const mayWear = slotOpen(q, natural) && (natural !== '兵器' || rack.form === type.form)
    const original = priorLife && legacy?.slot && Object.hasOwn(seats, legacy.slot) ? seats[legacy.slot] : null
    const selected = game.forge?.rack[natural]
    const saved = original && game.forge?.rack[original]
    const slot = selected?.actor === g.actor && selected.id === id && selected.custody === asset.custody
      ? natural : saved?.actor === g.actor ? null : original
    const seat = slot && slotOpen(q, slot) && (slot === '本命' && slotOpen(q, natural) ||
      slot === natural && mayWear) ? slot : null
    // A historic title on its own is not a lock. Only an attested natal
    // contract plus the actual weapon's spirit tier and the active sword rank.
    const swordRank = Math.max(game.activities.sect.history.ranks.剑, priorLife ? old?.dao.ranks.gear_soul.current ?? 0 : 0)
    const locked = priorLife && legacy?.natal && (legacy.forge ?? 0) >= 1 && swordRank >= 1
    const auth: CraftAuthority = { actor: g.actor, realm: g.r, swordRank,
      ...(locked ? { natalId: id, soulLockedId: id } : {}) }
    pieces.push({ id, type, name: legacy ? type.name : '候潮', seat, native: natural, mayWear, item, auth, blocked, custody: asset.custody })
  }
  read(sword, RELIC_TYPES.find(t => t.id === 'relic_wooden_sword')!, null)
  for (const oldItem of old?.relics ?? []) {
    if (oldItem.mode !== '真物' || oldItem.quantity !== 1) continue
    const type = RELIC_TYPES.find(t => t.id === oldItem.id)
    if (type) read(`item:旧器:${encodeURIComponent(type.id)}`, type, oldItem)
  }
  const worn = pieces.flatMap((p): WornType[] => p.seat
    ? [{ id: p.id, type: p.type.id, slot: p.seat, stage: '真身', mark: p.item.mark }] : [])
  const sets = resolveGearSets(worn, q)
  const practice = (old?.books.study ?? []).flatMap(record => {
    const entry = BOOKS.find(b => b.id === record.id)
    return entry && record.active && Number.isInteger(record.rank) && record.rank >= 1 && record.rank <= 5
      ? [{ id: entry.id, level: record.rank, main: record.main }] : []
  })
  const main: BookPractice | undefined = practice.find(p => p.main)
  const books = main ? bookLoadout(g.r, main, practice.filter(p => p.id !== main.id)
    .slice(0, Number(g.r >= 2) + Number(g.r >= 5))) : null
  const rackType = rack.equipped.find(e => e.slot === '兵器')?.type
  const activeWeapon = pieces.find(p => p.seat === '兵器') ??
    pieces.find(p => p.seat && p.type.id === rackType) ?? null
  return { pieces, worn, sets, books, rack, activeWeapon }
}

// Only explicit, active points reach the 120 Hz challenge. Proc descriptions
// are never converted to a universal attack bonus; production marks stay local.
export function forgeBoost(game: Grand, opponent: '王' | '高手' | '寻常' = '寻常') {
  const { pieces, sets, books, rack, activeWeapon } = forgeCatalog(game)
  const points: Record<string, number> = { ...sets.inscriptions.points }
  const add = (name: string, value: number) => { points[name] = (points[name] ?? 0) + value }
  // If a private weapon takes the rack's place (including a natal duplicate
  // of its type), back out the rack weapon's actual effective contribution.
  // Never subtract the common box or strip the grade from the physical item.
  const weapon = rack.equipped.find(e => e.slot === '兵器')
  const prior = weapon && activeWeapon ? gearContribution(weapon.z, weapon.d) : { attack: 0, damage: 0, hp: 0 }
  for (const { item, seat } of pieces) {
    if (!seat) continue
    const grade = gearContribution(item.trueStars, item.trueTemper)
    add('攻', grade.attack); add('类伤', grade.damage); add('血', grade.hp)
    for (const a of item.pair ?? []) {
      const { applied } = affixEffect(a, { form: rack.form, opponent })
      for (const [name, value] of Object.entries(applied)) add(name, value)
    }
  }
  const foundation = books?.foundation
  const style = { 御剑: '剑', 斩岳: '剑', 引雷: '雷伤', 千蛊: '毒', 星轨: '轨' }[rack.form]
  const bps = (value: number) => Math.round(value * 100)
  return {
    weapon: activeWeapon?.id ?? null,
    shared: bps((points.攻 ?? 0) + (foundation?.attack ?? 0) - prior.attack),
    attack: bps((points.类伤 ?? 0) + (points[style] ?? 0) + (foundation?.classDamage ?? 0) - prior.damage),
    body: bps((points.血 ?? 0) + (foundation?.body ?? 0) - prior.hp),
    magicPower: bps((points.通 ?? 0) + (foundation?.magic ?? 0)),
    frequency: bps(points.速 ?? 0),
  }
}
