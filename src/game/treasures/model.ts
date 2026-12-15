import type { Book } from '../assets'
import type { BatchId, EventId, ItemId, OperationId } from '../contracts'
import type { BattleForm, BattlePill, BattleStyle } from '../tower/battle-model'

export type GearForm = BattleForm
export type GearStyle = BattleStyle
export type PillName = BattlePill
export const SLOTS = Object.freeze(['兵器', '护甲', '法器', '佩饰', '本命'] as const)
export type GearSlot = typeof SLOTS[number]
export type Grade = Readonly<{ stars: number; temper: number }>
export type Qualification = Readonly<{
  realm: number
  loneSword?: boolean
  twoNatures?: boolean
  ancientOrSwordFour?: boolean
  legacySlot?: boolean
}>
export type Relic = Grade & Readonly<{
  id: string
  subject: ItemId
  name: string
  type: string
  slot: Exclude<GearSlot, '本命'>
  form: GearForm | null
  origin: string
  // The seed states the material evidence, not the borrowed grade.
  baseSoul: number
  investedSoul: number
}>
type Representative = Relic & Readonly<{ form: GearForm; label: string }>

// Catalog entries are leaves. Do not let a consumer mutate the reference returned by original()
// and thereby alter all future scenarios or the values used to validate past custody events.
function catalog<T extends object>(rows: T[]): readonly Readonly<T>[] {
  return Object.freeze(rows.map(r => Object.freeze(r)))
}

function weapon(id: string, type: string, name: string, form: GearForm, label: string, origin: string,
  trained = false): Representative {
  return { id, subject: `item:G12-${id}`, name, type, slot: '兵器', form, label, origin,
    stars: trained ? 5 : 1, temper: trained ? 10 : 0, baseSoul: 25, investedSoul: trained ? 192 : 0 }
}

// relics.csv gives the type. These are distinct, already acquired specimens in an R5 test world.
// The old sword's attested 192 魄 = 3×(2+3+4+5) + Σ(2j+4); this is not an initial player grant.
export const REPRESENTATIVES = catalog<Representative>([
  weapon('bamboo', 'relic_wooden_sword', '青竹剑', '御剑', '游龙御剑', '青林旧剑·升星淬锋账齐', true),
  weapon('iron', 'relic_iron_cleaver', '玄铁重刀', '斩岳', '斩岳近战', '剑冢寻回'),
  weapon('pearl', 'mature_thunder_pearl', '引雷珠', '引雷', '引雷天劫', '初器择得'),
  weapon('mist', 'mature_mist_flask', '翠雾葫', '千蛊', '千蛊瘟域', '青林寻得'),
  weapon('moon', 'mature_moon_dial', '缺月规', '星轨', '周天星轨', '田中旧影拾得'),
])

// The B1 lending rack is not a second copy in the player's collection. It has no G04 title.
export const TRIAL_GEAR = catalog(REPRESENTATIVES.filter(item => ['御剑', '引雷', '千蛊'].includes(item.form))
  .map(({ id, name, form, label }) => ({ id: 'trial-' + id, name, form, label,
    subject: `item:G12-trial-${id}` as ItemId, stars: 1, temper: 0, trial: true as const })))

function accessory(id: string, type: string, name: string, slot: Relic['slot'], origin: string): Relic {
  return { id, subject: `item:G12-${id}`, name, slot, type, origin, form: null, stars: 1, temper: 0,
    baseSoul: slot === '法器' ? 25 : 60, investedSoul: 0 }
}

export const RELICS = catalog<Relic>([...REPRESENTATIVES,
  { ...weapon('sapling', 'relic_wooden_sword', '青竹剑', '御剑', '游龙御剑', '自制素胚·坯料折八魄'),
    baseSoul: 2 },
  accessory('mirror', 'relic_water_mirror', '玄水鉴', '护甲', '泽边水层'),
  accessory('seal', 'relic_earth_seal', '坤元玉印', '法器', '地眼制印'),
  accessory('bell', 'relic_moon_bell', '霜月铃', '佩饰', '拓印钟声'),
])

export type PillGrade = '普' | '上' | '仙'
export type PillBatch = Readonly<{
  id: string; name: PillName; subject: BatchId; grade: PillGrade; count: number; expires: number; price: number
}>

function batch(id: string, name: PillName, count: number, grade: PillGrade = '普', expires = 30, price = 1): PillBatch {
  return { id, name, subject: `batch:G12-${id}`, grade, count, expires, price }
}

export const PILL_BATCHES = catalog<PillBatch>([
  batch('blood', '燃血', 2), batch('dew', '玉露', 1), batch('wind', '御风', 2),
  batch('quake', '震岳', 2), batch('sky', '天元', 2), batch('rich', '燃血', 1, '上', 40, 2),
])

export const SOUL = 'batch:G12-器魄'
export const STONE = 'batch:G12-灵石'

export type Equipped = Readonly<Partial<Record<GearSlot, string>>>
export type Practice = Readonly<{ id: string; custody: EventId; battle: string }>
export type PillLock = Readonly<{
  id: string
  lock: OperationId | null
  demand: string
  used: boolean
}>
export type FieldKit = Readonly<{
  id: string
  trial: boolean
  selected: readonly string[]
  pills: readonly PillLock[]
  started: boolean
  worn: readonly Readonly<{ slot: GearSlot; id: string; custody: EventId }>[]
}>

export type Treasury = Readonly<{
  book: Book
  qualification: Qualification
  box: number
  style: GearStyle
  slots: Equipped
  // Only the original item references, never a calculated z/d, can establish a high-water mark.
  practice: Readonly<Partial<Record<GearSlot, readonly Practice[]>>>
  battle: FieldKit | null
  finished: readonly string[]
}>
