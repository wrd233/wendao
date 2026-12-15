// H1–H3. Resolve only attested worn pieces supplied by the caller. No inventory
// mutation, slot borrowing from a missing item, or action derived by parsing prose.
import type { GearSlot, Qualification } from '../treasures'
import {
  BOOKS, BOOK_COMBOS, GEAR_SETS, RELIC_TYPES,
  type BookId, type RelicSlot, type RelicTrait, type RelicTypeId,
} from './equipment-catalog.ts'
import { combineInscriptions, type ThunderMark } from './engraving.ts'

export * from './equipment-catalog.ts'
export * from './engraving.ts'

function requireRule(value: unknown, error: string): asserts value {
  if (!value) throw new RangeError(error)
}
const gradeOK = (n: number, top: number) => Number.isSafeInteger(n) && n >= 0 && n <= top
const slots: Record<RelicSlot, Exclude<GearSlot, '本命'>> = {
  兵: '兵器', 衣: '护甲', 器: '法器', 饰: '佩饰',
}
export type WornType = Readonly<{
  id: string; type: RelicTypeId; slot: GearSlot; stage: '残影' | '凝形' | '灵醒' | '真身'
  // Only an effective inscription goes here. A dormant mark stays on the item's own record.
  mark?: ThunderMark | null
}>
export type SetStudy = Qualification & Readonly<{
  swordStudy?: { rank: number; starts: readonly string[]; catches: readonly string[] }
}>

// G12 slotOpen's gates. Kept independent from the simulation treasury and
// checked against its public API by the consumer tests.
function open(q: Qualification, slot: GearSlot) {
  switch (slot) {
    case '兵器': case '法器': return true
    case '护甲': return q.realm >= 4 || (q.realm >= 2 && q.loneSword === true)
    case '佩饰': return q.realm >= 5
    case '本命': return q.legacySlot === true || q.realm >= 6
      || (q.realm >= 4 && q.twoNatures === true && q.ancientOrSwordFour === true)
    default: return false
  }
}

// Engine-facing hooks for the two levels, not percentages inferred from descriptions.
// Times are in seconds and A fractions are unfurled only by the target action.
type Hook = Readonly<{ on: string; needs?: RelicTrait; [key: string]: string | number | undefined }>
function hooks(id: string): { two: Hook[]; four: Hook[] } {
  switch (id) {
    case 'qingming': return {
      two: [{ on: '原暴', delay: .3, swordA: .22, cooldown: 1 }],
      four: [{ on: '神通后去回', duration: 8, extraTargets: 1, fourthPercent: 55 }],
    }
    case 'jiuyou': return {
      two: [{ on: '实毒触', armor: -8, overwrite: 2.5 }],
      four: [{ on: '实触留巢', poisonA: .38, duration: 1, cooldown: 3 }, { on: '爆', crit: 8 }],
    }
    case 'zhoutian': return {
      two: [{ on: '有效供阵', orbitPerSource: 4, limit: 3 }],
      four: [{ on: '真连通束', target: 2, orbitA: .4 }],
    }
    case 'jiuxiao': return {
      two: [{ on: '敌过极闪原地', thunderA: .4 }],
      four: [{ on: '原雷', every: 6, thunderA: .95, poise: 1.2 }],
    }
    case 'mingwang': return {
      two: [{ on: '周期覆盾', period: 12, shieldPercent: 15 }],
      four: [{ on: '盾受', reflectPercent: 25 }, { on: '近身真破盾', quakeA: .8, cooldown: 8 }],
    }
    case 'danhuo': return {
      two: [{ on: '异火首击择一', cooldown: 4, burnA: .24, charge: 4, convertPoisonPercent: 20 }],
      four: [{ on: '实付战丹', savePercent: 35 }, { on: '暴中着火处', lotusA: .44, cooldown: 4 }],
    }
    case 'tianji': return {
      two: [{ on: '真可用石', perB: 2, attack: 1, limit: 6 }, { on: '有据见闻', every: 20, body: 1, limit: 6 }],
      four: [{ on: '首次有赏石取大', rainPercent: 8 }, { on: '有来源黑市稀品', weightPercent: 10 }],
    }
    case 'shennian': return {
      two: [{ on: '识容增量', everyPercent: 20, bossAttack: 3, travel: 3, limit: 9 }],
      four: [{ on: '护偶改周期', needs: '护偶', period: 4, puppetA: .72, poise: .6 }],
    }
    case 'taixu': return {
      two: [{ on: '宿', powerPercent: 12, charge: 8 }],
      four: [{ on: '放通冻弹', needs: '凝光', duration: 1.5 },
        { on: '斩余改量', needs: '斩余', executeA: .8, limitPercent: 4 }],
    }
    default: throw new Error('未知名契：' + id)
  }
}

export function resolveGearSets(worn: readonly WornType[], q: SetStudy) {
  requireRule(gradeOK(q.realm, 11) && worn.length <= 5, '位数或境界越界')
  const ids = new Set<string>(), types = new Set<string>(), occupied = new Set<GearSlot>()
  const active = new Set<RelicTypeId>(), real = new Set<RelicTypeId>()
  const traits = new Set<RelicTrait>()
  const seals = []
  for (const item of worn) {
    const entry = RELIC_TYPES.find(x => x.id === item.type)
    requireRule(entry && item.id?.trim(), '缺实号或未知器型')
    requireRule(!ids.has(item.id) && !types.has(item.type), '同一实物或同型不得占两位')
    const nativeSlot = slots[entry.slot]
    requireRule(!occupied.has(item.slot) && (item.slot === nativeSlot || item.slot === '本命')
      && open(q, item.slot) && open(q, nativeSlot), '部位冲突或未开')
    requireRule(['残影', '凝形', '灵醒', '真身'].includes(item.stage), '非在位实物或有效旧影')
    occupied.add(item.slot)
    ids.add(item.id)
    types.add(item.type)
    if (item.stage === '真身') {
      real.add(item.type)
      if (item.mark) seals.push({ id: item.id, mark: item.mark })
    }
    if (item.stage === '真身' || item.stage === '灵醒') {
      active.add(item.type)
      if (entry.trait) traits.add(entry.trait)
    }
  }
  const inscriptions = combineInscriptions(seals)
  const study = q.swordStudy
  const twoWays = (ways: readonly string[]) => new Set(ways.map(x => x.trim()).filter(Boolean)).size >= 2
  const early = q.realm === 3 && !!study && gradeOK(study.rank, 7) && study.rank >= 2
    && twoWays(study.starts) && twoWays(study.catches)
  const canFour = q.realm >= 4 || early
  const replaced = new Set<RelicTrait>()
  const sets = GEAR_SETS.map(set => {
    const pieces = set.pieces.filter(id => active.has(id))
    const missing = set.pieces.filter(id => !active.has(id))
    const realCount = pieces.filter(id => real.has(id)).length
    const three = canFour && pieces.length === 3 && realCount === 3
    const via = canFour && pieces.length === 4 ? '四件'
      : three && q.loneSword === true && q.realm < 5 ? '孤剑'
      : three && inscriptions.wildcard ? '万象' : null
    const two = (q.realm >= 4 && pieces.length >= 2) || via !== null
    const four = via !== null
    const effects = hooks(set.id)
    // A borrowed fourth place changes only the set threshold. A missing source
    // cannot supply an actual proc, including the overrides in 星辰 and 御灵.
    const applied = four ? effects.four.filter(h => !h.needs || traits.has(h.needs)) : []
    if (four) for (const name of set.replaces) if (traits.has(name)) replaced.add(name)
    return { id: set.id, name: set.name, pieces, realCount, missing, two, four, via,
      twoHooks: two ? effects.two : [], fourHooks: applied }
  }).filter(s => s.pieces.length > 0)
  return { sets, inscriptions, traits: [...traits].filter(name => !replaced.has(name)),
    replaced: [...replaced], actualTypes: [...real] }
}

// H1 丹火: the seed never includes the UI's attempt number or browser time.
// The caller's actual dose sequence counts a used effect even if the batch is
// released. Return a G04 intent, never create or debit a batch in this catalog.
export type PillUse = Readonly<{
  target: string; batch: string; ordinal: number
  event: '预览' | '取消' | '试影' | '实耗'; reservation: string | null
}>
export function pillIntent(loadout: ReturnType<typeof resolveGearSets>, use: PillUse) {
  requireRule(gradeOK(use.ordinal, Number.MAX_SAFE_INTEGER - 1), '战丹实耗序越界')
  if (use.event !== '实耗') {
    requireRule(['预览', '取消', '试影'].includes(use.event), '未知战丹事件')
    return { action: '不入账', used: false, nextOrdinal: use.ordinal } as const
  }
  requireRule(use.target?.trim() && use.batch?.trim() && use.reservation?.trim(), '须有真实目标、批与战丹锁')
  const parts = JSON.stringify([use.target, use.batch, use.ordinal])
  let seed = 2166136261
  for (let i = 0; i < parts.length; i++) seed = Math.imul(seed ^ parts.charCodeAt(i), 16777619) >>> 0
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b)
  const roll = Math.floor(((seed ^ (seed >>> 16)) >>> 0) * 100 / 0x100000000)
  const set = loadout.sets.find(s => s.id === 'danhuo')
  const chance = set?.fourHooks.find(h => h.on === '实付战丹')?.savePercent ?? 0
  return { action: roll < Number(chance) ? '释放' : '耗用', batch: use.batch, reservation: use.reservation,
    used: true, nextOrdinal: use.ordinal + 1, roll } as const
}

// H3 book styles are not G1 weapon styles. One main book provides its branch
// and peak; a supporting book contributes its opening and can connect a combo.
export type BookPractice = Readonly<{ id: BookId; level: number; branch?: '甲' | '乙'; peak?: boolean }>
export function bookLoadout(realm: number, main: BookPractice, supporting: readonly BookPractice[],
  options: { extraSlot?: boolean; combo?: string; linked?: boolean } = {}) {
  requireRule(gradeOK(realm, 11), '功法境界越界')
  const seats = Number(realm >= 2) + Number(realm >= 5) + Number(options.extraSlot === true)
  requireRule(supporting.length <= seats, '副运超限')
  const used = new Set<string>()
  const books = [main, ...supporting].map((practice, index) => {
    const entry = BOOKS.find(book => book.id === practice.id)
    requireRule(entry && !used.has(practice.id) && gradeOK(practice.level, 5) && practice.level > 0, '功法重复、未知或未习')
    used.add(practice.id)
    const level = Math.min(practice.level, realm + 1)
    const { branch, peak } = practice
    requireRule(branch === undefined || (!index && level >= 3 && (branch === '甲' || branch === '乙')), '支路须主运三重')
    requireRule(!peak || (!index && level === 5), '登峰须主运五重')
    return { id: entry.id, level, opening: entry.opening,
      branch: branch === '甲' ? entry.alpha : branch === '乙' ? entry.beta : null,
      peak: peak ? entry.peak : null }
  })
  const ready = new Set(books.filter(b => b.level >= 3).map(b => b.id))
  const pairs = BOOK_COMBOS.filter(c => ready.has(c.lead) && ready.has(c.follow))
  const chosen = pairs.find(c => c.id === options.combo)
  requireRule(options.combo === undefined || (chosen && options.linked === true), '合击须双方有效三重且同式真接')
  // H3: only the strongest two supporting books count toward the shared foundation.
  const side = books.slice(1).map(b => b.level).sort((a, b) => b - a).slice(0, 2)
  const unit = 3 * books[0].level + side.reduce((sum, n) => sum + n, 0)
  return { books, pairs, chosen: chosen ?? null,
    foundation: { attack: 2 * unit / 5, classDamage: 4 * unit / 5, magic: 2 * unit / 5, body: 3 * unit / 5 } }
}
