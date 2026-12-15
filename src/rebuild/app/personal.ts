import { inspect, type Book } from '../../game/assets'
import type { OperationId } from '../../game/contracts'
import {
  REALMS, SMALL_CIRCUIT, attendGrowth, carry, grantRelic, growthView, hasCircuit, newGateBook,
  newGrowth, nextBoundaryMs, restoreGateBook, setOutlet, train, type Growth,
} from '../../game/cultivation'
import {
  advanceRebirth, chooseRebirthFate, confirmRebirth, fruitReward, newRebirth, previewRebirth, rerollRebirthFate,
  stoneLimit, type MirrorPlan, type Rebirth,
} from '../../game/rebirth'
import { grant, purse, shen, sword } from '../../game/relationships'
import { settleLegacyLife, type MigrationReport } from '../../game/migration'
import type { Cap } from '../../game/time'
import { guardianAt, type ThunderState, type ThunderWitness } from '../../game/heaven'
import type { Grand, Start } from './grand'
import { advanceWithRights, growthCap, projectedRate, withRights } from './personalAttention'
import { actCultivation, requiredProof, settleSpring, type Inner, type Spring } from './personalGates'
import { actHeaven, initialHeaven, summitBook, type HeavenMemory } from './personalHeaven'
import { alignGrowth, carrySword, exchangePurse } from './personalLedger'

export { observePersonal } from './personalAspects'

export type PersonalAction = string
export type Personal = Readonly<{
  self: Rebirth
  epoch: number
  source: number
  sky: HeavenMemory
  trial: ThunderState | null
  witness: ThunderWitness | null
  spring: Spring | null
  savedSprings: readonly string[]
  swordBeat: number | null
  guess: { atMs: number; text: string } | null
  inner: Inner | null
  note: string
  irreversible: boolean
  legacyPaid: boolean
}>

const oldGates = [2, 4, 5, 6, 8, 9, 10] as const

export function newPersonal(start: Start, book: Book, report: MigrationReport | null, summit = false): Personal {
  if ((start === 'legacy') !== !!report || (summit && !report)) throw Error('开卷与旧账不符')
  if (summit) book = summitBook(book)
  const legacy = report?.growth
  const r = legacy?.r ?? (start === 'lujin' ? 5 : 0)
  const s = legacy?.s ?? (start === 'lujin' ? 1 : 0)
  const seed = newGrowth({ book, stones: start === 'fresh' ? 75 : 0 })
  const growth: Growth = start === 'fresh'
    ? grantRelic(setOutlet(seed, '淬体'), 'item:山月玉')
    : {
      ...seed, r, s, book, opened: r >= 2 ? SMALL_CIRCUIT : [],
      qi: Math.floor(legacy?.qi ?? 0), mind: Math.floor(legacy?.mind ?? REALMS[r].mindGate),
      // At high gates a long absence should not emit thousands of material
      // lots unless the player deliberately chose to condense dew.
      outlet: '淬体',
    }
  let gates = newGateBook()
  for (const target of oldGates) if (target <= r) gates = restoreGateBook(gates, target)
  const initial = newRebirth(withRights(attendGrowth(growth), report), gates, book.world.cursor.random.seed)
  const life = report?.life.life ?? 1
  const self: Rebirth = { ...initial, life, known: gates.passed, fruit: report?.fruitAfter ?? 0,
    paid: fruitReward(report?.life.highestSettled ?? 0, initial.paid).next }
  return {
    self, epoch: report?.ascensionCount ?? 0, source: report?.sourceAfter ?? 0,
    sky: initialHeaven(report, book.world.cursor.random.seed), trial: null, witness: null,
    spring: null, swordBeat: null, guess: null, savedSprings: [], inner: null, irreversible: false, legacyPaid: false,
    note: start === 'fresh' ? '醒在山中，先将灵气引入丹田。' : start === 'lujin'
      ? '元婴中期，行囊与候潮同在。' : '旧卷已核，保留原有行迹，不添本世亲证。',
  }
}

export function realmText(g: Growth) {
  const suffix = [1, 3, 7].includes(g.r) ? ['一重', '二重', '极境']
    : REALMS[g.r].segments.length === 3 ? ['初期', '中期', '圆满'] : null
  return REALMS[g.r].name + (suffix ? ' · ' + suffix[g.s] : '')
}

export function trialPending(p: Personal) {
  return !!p.trial && ['active', 'paused', 'ready'].includes(p.trial.status)
}

export function personalPaused({ personal: p }: Pick<Grand, 'personal'>) {
  const { growth: g, road } = p.self
  return g.r === 11 || trialPending(p) || (!!road && road.status !== 'recovered')
}

export function personalCap({ personal, migration }: Pick<Grand, 'personal' | 'migration'>): Cap {
  return growthCap(personal.self.growth, migration)
}

function withSelf(game: Grand, self: Rebirth, note = game.personal.note): Grand {
  return { ...game, personal: { ...game.personal, self, note, irreversible: false } }
}

export function attendPersonal(game: Grand): Grand {
  const { self } = game.personal
  return { ...game, personal: { ...game.personal, self: { ...self, growth: withRights(attendGrowth(alignGrowth(self.growth)), game.migration) } } }
}

export function advancePersonal(game: Grand, elapsedMs: number): Grand {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) throw Error('无效修行工时')
  const p = game.personal
  if (!elapsedMs || trialPending(p) || p.self.growth.r === 11) return game
  const before = { ...p.self, growth: alignGrowth(p.self.growth) }
  const self = advanceWithRights(before, elapsedMs, game.migration)
  const g = self.growth
  const note = self.road?.status === 'recovered' && before.road?.status !== 'recovered'
    ? '熟路已尽。往前须凭今世亲证。'
    : g.r !== before.growth.r || g.s !== before.growth.s ? '吐纳至' + realmText(g) + '。'
    : growthView(g).atGate ? '已至关前，须由你亲自决定。' : p.note
  const next = withSelf(game, self, note)
  return { ...next, personal: settleSpring(next.personal, game.time + elapsedMs) }
}

export function personalBoundary(game: Grand): number {
  const { self, spring } = game.personal
  if (self.road?.status === 'running') {
    const preview = advanceRebirth({ ...self, growth: alignGrowth(self.growth) }, 3 * 3_600_000)
    const step = preview.road?.steps[self.road.steps.length]
    return step ? step.elapsedMs - self.road.elapsedMs : 0
  }
  if (personalPaused(game)) return 0
  if (spring && !spring.regrowth && (spring.flowingAt ?? spring.arrival) > game.time) {
    return (spring.flowingAt ?? spring.arrival) - game.time
  }
  const g = withRights(self.growth, game.migration)
  return nextBoundaryMs(projectedRate(g, g.attention)) ?? 0
}

// Project the first actual stop, not a balance or a rank command. Small levels
// remain G11 events; the shell requests the resulting duration from G03.
export function breathMs(game: Grand): number {
  const { self, spring } = game.personal
  if (trialPending(game.personal) || self.growth.r === 11) return 0
  if (spring && (spring.flowingAt ?? spring.arrival) > game.time) return personalBoundary(game)
  if (self.road && self.road.status !== 'recovered') {
    if (self.road.status !== 'running') return 0
    const interval = 3 * 3_600_000
    const preview = advanceRebirth({ ...self, growth: alignGrowth(self.growth) }, interval)
    return (preview.road?.recoveredAtMs ?? self.road.elapsedMs + interval) - self.road.elapsedMs
  }
  let g = alignGrowth(self.growth)
  if (growthView(g).atGate) return 0
  let total = 0
  for (let i = 0; i < 6; ++i) {
    const view = growthView(g)
    if (view.atGate || (g.r === 1 && !hasCircuit(g) && !view.gapQi)) break
    const due = !view.gapQi && g.s === 2
      ? Math.ceil((REALMS[g.r].mindGate - g.mind) * 1e9 / view.mindRateMicro)
      : nextBoundaryMs(g)
    if (!due || due < 0) break
    const step = Math.min(due, 24 * 3_600_000 - total)
    total += step
    if (total >= 24 * 3_600_000) break
    g = train(g, step)
  }
  return total
}

function nextTask(p: Personal) {
  const { growth: g, fate, road } = p.self
  if (g.r === 11) return p.sky.read ? '去混沌深渊看下一关' : '读登临纸'
  if (trialPending(p)) return p.trial?.status === 'ready' ? '选定传承，亲自登临' : '回天门续应九劫'
  if (fate && !fate.chosen) return '入因果镜，择今世天命'
  if (road?.status === 'running') return '循已证熟路复境'
  if (g.r === 1 && !hasCircuit(g) && g.qi >= 15) return '贯通' + SMALL_CIRCUIT.find(n => !g.opened.includes(n))
  if (growthView(g).atGate) return g.r === 10 ? '前往天门，亲应九霄仙劫'
    : requiredProof(p.self) ? '亲历' + requiredProof(p.self) + '之证' : g.r === 1 ? '比较三路护法，筑基渡雷' : '亲过破境关'
  return g.r < 2 ? '吐纳，运转小周天' : '照看洞府，安排灵泉'
}

export function personalView(game: Grand) {
  const p = game.personal, { growth: g } = p.self
  const privateStones = growthView(g).stoneCount
  let old = 0
  if (game.start === 'lujin' && g.actor === shen) {
    for (const id of [purse, grant]) {
      const asset = g.book.world.assets.find(a => a.subject === id && a.holder === g.actor && a.state === 'stock')
      if (asset?.quantity.unit === 'micro') old += Number(BigInt(asset.quantity.value) / 1_000_000n)
    }
  }
  const seal = p.sky.rank ? guardianAt(p.sky.rank - 1) : null
  const status = seal ? seal.rankName + ' · ' + seal.name.replace('仙尊', '') : '太初真仙'
  return {
    realm: g.r === 11 ? status : realmText(g),
    epoch: p.epoch, life: p.self.life, qi: g.qi, mind: g.mind, stones: privateStones + old,
    availableStones: privateStones, sealedStones: old,
    source: p.source, fruit: p.self.fruit, next: nextTask(p),
  }
}

export type Transfer = 'leave' | 'stones' | 'sword' | 'jade'
export function rebirthTerms(game: Grand, choice: Transfer) {
  const p = game.personal
  const self = { ...p.self, growth: alignGrowth(p.self.growth) }
  const g = self.growth
  const old = inspect(g.book, sword, g.actor)
  const ownSword = old.owner && old.holder && old.dispose
  // An already carried sword can be inside the generic G11 estate.
  const genericSword = ownSword && old.lot?.site === '随身'
  const plan: MirrorPlan = { emptyBoundary: true, useLaw: true, ...(choice === 'stones'
    ? { carryStones: stoneLimit(growthView(g).stoneCount) }
    : choice === 'jade' ? { carryItem: 'item:山月玉' as const }
      : choice === 'sword' && genericSword ? { carryItem: sword } : {}) }
  const preview = previewRebirth(self, plan)
  const blockers = [...preview.blockers]
  if (choice === 'sword' && !ownSword) blockers.push('候潮不在本人手中或不可处分')
  if (old.owner && !old.holder) blockers.push('候潮尚在借持，先约清玄归还')
  if (trialPending(p) || g.r === 11) blockers.push('九劫或上界另有归路')
  if (game.start === 'lujin' && self.life === 1 && old.owner) blockers.push('芦津首世请走原剑交割，避免重复发放初资')
  const legacy = game.migration?.life
  const credit = legacy && !p.legacyPaid ? settleLegacyLife(legacy, preview.gain).credit : preview.gain
  return { self, preview, credit, blockers, genericSword }
}

function turn(game: Grand, choice: Transfer, lujin = false): Grand {
  const p = game.personal
  const { self, preview, blockers, genericSword, credit } = rebirthTerms(game, choice)
  if (lujin ? (!preview.canConfirm || trialPending(p)) : blockers.length) throw Error(blockers.join('；') || '不可兵解')
  let next = confirmRebirth(self, preview)
  if (lujin) next = exchangePurse(next, game.evening.gift.settlement!)
  if (choice === 'sword' && !genericSword) next = carrySword(next, self.growth)
  const extra = credit - preview.gain
  if (extra) {
    const fruit = next.fruit + extra
    next = { ...next, fruit, fate: next.fate && { ...next.fate, fruit },
      archive: next.archive.map(entry => entry.life === self.life ? { ...entry, gain: credit, fruitAfter: fruit } : entry) }
  }
  next = { ...next, growth: setOutlet(next.growth, '淬体') }
  return { ...game, personal: {
    ...p, self: next, guess: null, swordBeat: null, trial: null, witness: null, spring: null, inner: null, legacyPaid: true, irreversible: true,
    note: '第' + next.life + '世开卷，结得 ' + credit + ' 道果。三席待择，未代你出手。',
  } }
}

export function settlePersonal(game: Grand): Grand {
  const signed = game.evening.gift.settlement
  if (!signed || game.start !== 'lujin' || game.personal.self.life !== 1) throw Error('芦津交割不合')
  return turn(game, signed.choice === 'carry' ? 'sword' : 'leave', true)
}

export function actPersonal(game: Grand, action: PersonalAction, operation: OperationId): Grand {
  if (typeof action !== 'string' || !action || action.length > 120) throw Error('请重读本人令')
  const p = { ...game.personal, irreversible: false }
  const self = { ...p.self, growth: alignGrowth(p.self.growth) }
  const before = { ...p, self }
  if (action.startsWith('天门:')) return actHeaven({ ...game, personal: before }, action.slice(3), operation)
  if (trialPending(p) || self.growth.r === 11) throw Error('劫中或登临后不能另支凡间修行')
  if (self.fate && !self.fate.chosen) {
    const seat = self.fate.seats.find(s => action === '择命:' + s.fate)
    if (seat) return withSelf(game, chooseRebirthFate(self, seat.fate), '此世取「' + seat.fate + '」。')
    if (action === '重推') return withSelf(game, rerollRebirthFate(self), '五果已付，三席重推。')
    throw Error('请先亲自择命')
  }
  if (self.road && self.road.status !== 'recovered') throw Error('熟路尚未走完')
  if (action === '辨迹:二' || action === '辨迹:一') {
    const stone = game.activities.tower.exploration.stele
    if (self.growth.r !== 3 || stone.mode !== 'groove' || p.guess) throw Error('须先在塔中亲见苔色与回槽')
    const guess = { atMs: game.time, text: action.slice(3) + '份' }
    return { ...game, personal: { ...before, guess, note: '已记所料。待时间流过，去碑前亲改水势再看。' } }
  }
  for (const choice of ['leave', 'stones', 'sword', 'jade'] as const) {
    if (action === '确认兵解:' + choice) return turn(game, choice)
  }
  return { ...game, personal: actCultivation(before, action, operation, game.time) }
}

// G15 supplies an actual G11 body after return. The public E2 road stepper
// requires a fresh authorization record; do not call confirmRebirth again.
export function mortalRoad(self: Rebirth) {
  return {
    target: { r: 10, s: 2 }, k: 4, known: self.known, aspect: self.gates.aspect ?? '混元',
    route: null, needsFate: null, emptyBoundary: true, useLaw: true,
    elapsedMs: 0, recoveredAtMs: null, status: 'await-fate', reason: '在等你选命',
    investedQi: 0, qiCarry: carry(0n), protectedMind: 0, mindCarry: carry(0n), steps: [],
  } as const
}
