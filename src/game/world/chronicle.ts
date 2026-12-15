import type { EventId, Millis } from '../contracts'
import { calendarAt } from '../time'

// Q1–Q2. A partial date on a query includes that whole period. An event
// with month-only precision never pretends its day was recorded.
export type ChronicleDate = Readonly<{ year: number; month: number; day?: number; millisOfDay?: number }>

export function chronicledAt(elapsed: Millis): ChronicleDate {
  const stamp = calendarAt(elapsed)
  const date = {
    year: Number(stamp.year), month: Number(stamp.month), day: Number(stamp.day),
    millisOfDay: Number(stamp.withinDay.value),
  }
  instant(date)
  return date
}

function instant(d: ChronicleDate, end = false) {
  const day = d.day ?? (end ? 30 : 1)
  const time = d.millisOfDay ?? (end ? 119_999 : 0)
  if (!Number.isSafeInteger(d.year) || d.year < 1 || !Number.isInteger(d.month) || d.month < 1 || d.month > 12 ||
    !Number.isInteger(day) || day < 1 || day > 30 || !Number.isInteger(time) || time < 0 || time >= 120_000 ||
    (d.millisOfDay !== undefined && d.day === undefined)) throw new RangeError('长生录：无效年月')
  return ((BigInt(d.year) - 1n) * 360n + BigInt((d.month - 1) * 30 + day - 1)) * 120_000n + BigInt(time)
}

function byDate(a: ChronicleDate, b: ChronicleDate) {
  const delta = instant(a) - instant(b)
  return delta === 0n ? 0 : delta > 0n ? 1 : -1
}

export interface ChronicleAccount {
  readonly reader: string
  readonly learned: ChronicleDate
  readonly evidence: EventId
  readonly source: string
  readonly title: string
  readonly text: string
  readonly witnessedResolution?: boolean // actual resolution proof, never inferred from prose
  readonly resolved?: boolean // this account includes the fulfilment of a promise
  readonly knownPerson?: string
  readonly knownPlace?: string
}

export interface ChronicleEvent {
  readonly id: string
  readonly status: 'actual' | 'trial' | 'draft'
  readonly occurred: ChronicleDate
  readonly category: 'gift' | 'inscription' | 'news' | 'work' | 'catalogue' | 'promise' | 'victory' | 'defeat'
    | 'rebirth' | 'ascension' | 'return'
  readonly life: number
  readonly person?: string
  readonly place?: string
  readonly ritualId?: string
  readonly accounts: readonly ChronicleAccount[]
}

function edition(fact: ChronicleEvent, reader: string, cutoff: bigint) {
  const occurred = instant(fact.occurred)
  if (occurred > cutoff || fact.status === 'draft') return null
  if (!Number.isSafeInteger(fact.life) || fact.life < 1) throw new RangeError('长生录：无效世次')
  const seen = new Set<string>()
  const variants = fact.accounts.filter(a => {
    if (a.reader !== reader) return false
    const learned = instant(a.learned)
    if (learned < occurred) throw new Error('获知不能早于发生')
    if (learned > cutoff) return false
    if (!a.source.trim() || !a.evidence.startsWith('event:') || seen.has(a.evidence)) throw new Error('来源缺失或重复')
    seen.add(a.evidence)
    return true
  }).sort((a, b) => byDate(a.learned, b.learned)).map(a => ({
    learned: { ...a.learned }, source: a.source, evidence: a.evidence,
    witnessedResolution: a.witnessedResolution === true, resolved: a.resolved === true,
    title: a.title, text: a.text, person: a.knownPerson ?? null, place: a.knownPlace ?? null,
  }))
  if (!variants.length) return null
  // Do not spread the unredacted fact into an account. A new identification
  // is another dated variant, not a retroactive edit to earlier testimony.
  return {
    ...variants[0], id: fact.id, occurred: { ...fact.occurred }, life: fact.life,
    category: fact.category, variants,
    realVictory: fact.status === 'actual' && fact.category === 'victory' && variants.some(a => a.witnessedResolution),
  }
}

export function readChronicle(facts: readonly ChronicleEvent[], reader: string, asOf: ChronicleDate) {
  const cutoff = instant(asOf, true)
  const entries: NonNullable<ReturnType<typeof edition>>[] = []
  const trials: { id: string; title: string; text: string; realVictory: false }[] = []
  const ids = new Set<string>()
  const rituals = new Set<string>()
  for (const fact of facts) {
    if (!fact.id || ids.has(fact.id)) throw new Error('长生录：事件编号缺失或重复')
    ids.add(fact.id)
    const page = edition(fact, reader, cutoff)
    if (!page) continue
    if (fact.status === 'trial') {
      trials.push({ id: fact.id, title: '试影', text: '若迟收一息。', realVictory: false })
      continue
    }
    if (fact.status !== 'actual') throw new Error('长生录：未知事实来源')
    if (['rebirth', 'ascension', 'return'].includes(fact.category)) {
      const identity = fact.category + ':' + fact.ritualId
      if (!fact.ritualId || rituals.has(identity)) throw new Error('仪式缺号或重复')
      rituals.add(identity)
    }
    entries.push(page)
  }
  entries.sort((a, b) => byDate(a.occurred, b.occurred))
  const lives = new Set(entries.map(e => e.life))
  const missingLives: number[] = []
  // Never invent a line for a lost page. Excessively sparse legacy input
  // belongs in diagnostics rather than allocating a huge page index.
  const last = entries.reduce((n, e) => Math.max(n, e.life), 0)
  if (last - lives.size > 100_000) throw new RangeError('长生录：缺页过多，请核对旧卷')
  for (let life = 1; life < last; life++) if (!lives.has(life)) missingLives.push(life)
  const columns = {
    此身生平: entries.map(e => e.id),
    人地: entries.filter(e => e.variants.some(a => a.person || a.place) || e.category === 'news').map(e => e.id),
    大道作品: entries.filter(e => e.category === 'work' || e.category === 'inscription').map(e => e.id),
    万象: entries.filter(e => e.category === 'catalogue' || e.category === 'gift').map(e => e.id),
    未竟: entries.filter(e => e.category === 'promise' && !e.variants.some(a => a.resolved)).map(e => e.id),
  }
  return { entries, columns, missingLives, trials }
}

export function giftAccount(proof: { route: 'relay' | 'delivered'; present: boolean; selectedDialogue: boolean }) {
  if (proof.route === 'relay') return '剑付芦津驿，候清玄来取。'
  return proof.present && proof.selectedDialogue
    ? '清玄受剑，拿旧布将鞘口缠了两匝。临行问我，潮水若是不来，还等不等。我说，等船。'
    : '清玄已收剑。'
}

// A self-contained historical example, not an automatic part of a player's life.
// The stele proves only the existence of its words, not who carved or acted.
export function jingheChronicle(asOf: ChronicleDate = { year: 49, month: 8 }) {
  const reader = '沈砚'
  const given = { year: 5, month: 2 }
  return readChronicle([
    {
      id: 'stele', status: 'actual', category: 'inscription', occurred: { year: 42, month: 6 }, life: 1,
      accounts: [{
        reader, learned: { year: 49, month: 8 }, evidence: 'event:景和读碑', source: '退潮后亲读碑阴',
        title: '碑阴有字', text: '碑阴添了一行小字。「借此一息，送三舟过水。」末署清玄。石缝里生着白苔。',
        knownPlace: '北岸',
      }],
    },
    {
      id: 'gift', status: 'actual', category: 'gift', occurred: given, life: 1,
      accounts: [{
        reader, learned: given, evidence: 'event:景和赠剑', source: '亲历交剑',
        title: '候潮赠清玄', text: giftAccount({ route: 'delivered', present: true, selectedDialogue: true }),
        knownPerson: '清玄', knownPlace: '芦津',
      }],
    },
  ], reader, asOf)
}

export const IDENTITY_CLUES = ['水印', '北崖拓片', '旧观守书', '深渊星孔'] as const
export type IdentityClue = typeof IDENTITY_CLUES[number]

export function identityStory(clues: readonly IdentityClue[]) {
  if (clues.some(c => !IDENTITY_CLUES.includes(c))) throw new RangeError('未知身世线索')
  const known = IDENTITY_CLUES.filter(c => clues.includes(c))
  const missing = IDENTITY_CLUES.filter(c => !clues.includes(c))
  return { known, missing, hypotheses: missing.length ? [] : ['猜测：有人补过', '猜测：此书原有两面'], protected: true }
}
