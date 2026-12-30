import { DEVICES, SEALS } from '../../data/caveDao/catalog.ts'
import { arm, BATTLE_TICKS, DRILL_TICKS, fightTick, roll } from './combat.ts'
import { autoPick, beginRecording, footprint, inputLog, makePiece, movePiece, pieceAt, previewMove,
  recordAction, topology } from './board.ts'
import type { Device, FormationBonus, FormationState, Offer, Piece } from './types.ts'

export const TICK_MS = 50
export const REROLL_COST = 3
export const ARRANGE_TICKS = 300

function start(s: FormationState, key: string, cell: number) {
  const p = makePiece(key, ++s.serial, cell)
  s.pieces.push(p)
  return p
}

function deviceOffer({ key, name, description, element }: Device): Offer {
  return { key, name, description, element, kind: 'piece' }
}

function deal(s: FormationState) {
  const draw = <T>(pool: T[], lane: number) => {
    const r = roll(s.seed, s.wave * 7 + lane, 0)
    return pool[(r + Number(s.rerolled)) % pool.length]
  }
  const devices = DEVICES.filter(d => d.role === 'attack' || d.role === 'boost')
  const special = DEVICES.filter(d => d.role === 'wonder' && (!d.blueprint || s.bonus.wonders.includes(d.blueprint)))
  const seals = SEALS.filter(d => !s.seals.includes(d.key))
  const upgrades = s.pieces.filter(d => d.star < 3 && d.element !== 'none')
  const target = draw(upgrades, 3)
  const gem: Offer = target ? { kind: 'upgrade', key: String(target.id), name: target.name + '升星',
    element: target.element, description: `以灵印淬炼此器，升至${target.star + 1}星。` } : deviceOffer(draw(devices, 4))
  const treasure = s.wave % 2 === 0 || s.rerolled && s.wave >= 3
  // Before the general, the travelling swordsmith visits every courtyard.
  // The next wave's fog brings torches. Neither draft forces a purchase.
  const pool = s.wave === 3 && !s.rerolled ? devices.filter(d => d.element === 'metal' && d.role === 'attack')
    : s.wave === 4 && !s.rerolled ? devices.filter(d => d.element === 'fire' && d.role === 'attack') : devices
  s.offers = [deviceOffer(draw(pool, 1)), draw(seals, 2), treasure ? deviceOffer(draw(special, 5)) : gem]
}

function empty(seed: number, bonus: FormationBonus, drill: boolean): FormationState {
  return {
    seed: seed >>> 0, size: bonus.size, bonus, drill, pieces: [], links: [], ring: [], tick: 0, serial: 0,
    phase: 'arrange', wave: 1, cleared: 0, remaining: ARRANGE_TICKS, spawned: 0, hp: 100, maxHp: 100,
    beads: 5 + bonus.tier + bonus.cores + bonus.secondCores + bonus.wonders.length,
    picked: drill, pending: null, rerolled: false, offers: [], enemies: [], effects: [], seals: [],
    stats: { kills: 0, leaks: 0, damage: 0, thunder: 0, vines: 0, blazes: 0, rifts: 0, pierces: 0, tides: 0,
      charges: 0, beams: 0, detonations: 0, barrages: 0, bossKills: 0, peakChain: 0, coreBeams: 0 },
  }
}

export function createFormation(seed: number, bonus: Partial<FormationBonus> = {}): FormationState {
  const n = bonus.size === 6 ? 6 : 5
  const s = empty(seed, { size: n, tier: 0, cores: 0, secondCores: 0, ...bonus, wonders: [...(bonus.wonders ?? [])] }, false)
  // A real ten-node cycle is one move away. Its final sword starts at the
  // western edge; the player can close it or distribute the towers instead.
  const ring = [1, 2, 3, n + 3, 2 * n + 3, 3 * n + 3, 3 * n + 2, 3 * n + 1, 2 * n + 1, 2 * n]
  const basic = ['spring', 'vine', 'furnace', 'stele', 'sword']
  ring.forEach((cell, i) => start(s, basic[i % 5], cell))
  if (s.bonus.cores > 0) {
    const core = start(s, 'core', 2 * n + 2)
    if (s.bonus.secondCores) {
      core.star = 2
      core.capacity -= 2
    }
  }
  Object.assign(s, topology(s))
  deal(s)
  beginRecording(s)
  return s
}

/** Four isolated boards: not a branch of a production save. No input log,
 * world reference, wall time, import operation or settlement capability. */
export function createDrill(step: 1 | 2 | 3 | 4): FormationState {
  const s = empty(721, { size: 5, tier: 0, cores: 0, secondCores: 0, wonders: [] }, true)
  start(s, 'spring', step === 1 ? 2 : 7)
  start(s, 'vine', 12)
  if (step > 1) {
    start(s, 'furnace', step === 2 ? 22 : 17)
    start(s, 'stele', 18)
    start(s, 'sword', 13)
  }
  if (step === 4) {
    const lens = start(s, 'core', 11)
    lens.capacity = 4
    lens.charge = 2
    start(s, 'mist', 10)
  }
  Object.assign(s, topology(s))
  return s
}

export function reroll(s: FormationState) {
  if (s.phase !== 'arrange' || s.drill || s.picked || s.rerolled || s.beads < REROLL_COST) return false
  s.rerolled = true
  s.beads -= REROLL_COST
  deal(s)
  recordAction(s, { type: 'reroll' })
  return true
}

export function chooseOffer(s: FormationState, index: number) {
  const card = s.offers[index]
  if (s.phase !== 'arrange' || s.drill || !card || s.picked || !Number.isInteger(index)) return false
  if (card.kind === 'piece') {
    s.pending = makePiece(card.key, ++s.serial, -1)
  } else if (card.kind === 'seal') {
    s.seals.push(card.key)
    if (card.key === 'bastion') s.hp = Math.min(s.maxHp, s.hp + 30)
  } else {
    const target = s.pieces.find(p => String(p.id) === card.key && p.star < 3)
    if (!target) return false
    target.star++
  }
  s.picked = true
  recordAction(s, { type: 'pick', index })
  return true
}

function landReserve(s: FormationState, deliberate: boolean) {
  if (!s.pending) return
  const end = s.size ** 2
  let cell = -1
  let best = -Infinity
  for (let i = 0; i < end; i++) {
    const plan = previewMove(s, -1, i)
    if (!plan.valid || plan.action === 'merge') continue
    // Let the hand, not a timed-out draft, discover and seal a new circuit.
    if (plan.ring.length > s.ring.length) continue
    if (!deliberate) { cell = i; break }
    const value = plan.links.reduce((n, l) => n + (l.kind === 'clash' ? -1 : l.kind === 'ring' ? 5 : 2), 0)
    if (value > best) { cell = i; best = value }
  }
  if (cell >= 0) { movePiece(s, -1, cell); return }
  // No empty square for a reserve wonder. Preserve every piece and move
  // the smallest number of single-cell blockers; never cut another wonder.
  const candidates: { at: number; blocked: Piece[]; cost: number }[] = []
  for (let i = 0; i < end; i++) {
    const mask = footprint(s.size, i, s.pending.size)
    if (!mask.length) continue
    const blocked = mask.flatMap(c => {
      const p = pieceAt(s, c)
      return p ? [p] : []
    })
    if (blocked.some(p => p.size > 1)) continue
    const cost = blocked.reduce((n, p) => n + 1 + (s.ring.includes(p.cell) ? 10 : 0), 0)
    candidates.push({ at: i, blocked, cost })
  }
  for (const { at, blocked } of candidates.sort((a, b) => a.cost - b.cost)) {
    const mask = footprint(s.size, at, s.pending.size)
    const emptyCells = Array.from({ length: end }, (_, i) => i).filter(i => !mask.includes(i) && !pieceAt(s, i))
    if (emptyCells.length < blocked.length) continue
    blocked.forEach((p, i) => movePiece(s, p.cell, emptyCells[i]))
    if (movePiece(s, -1, at)) return
  }
  // If the entire 5×5 board is full, retain its value as a star instead.
  const p = s.pieces.find(piece => piece.role === 'wonder' && piece.star < 3)
    ?? s.pieces.find(piece => piece.role === 'attack' && piece.star < 3)
  if (p) p.star++
  s.pending = null
}

function ignite(s: FormationState) {
  autoPick(s, () => {
    const deliberate = s.picked
    if (!s.picked) chooseOffer(s, 0)
    landReserve(s, deliberate)
  })
  s.phase = 'battle'
  s.remaining = s.drill ? DRILL_TICKS : BATTLE_TICKS
  s.spawned = 0
  s.effects = []
  s.enemies = []
  arm(s)
}

export function launch(s: FormationState) {
  if (s.phase !== 'arrange') return false
  recordAction(s, { type: 'launch' })
  ignite(s)
  return true
}

function afterWave(s: FormationState) {
  s.cleared = s.wave
  if (hasRest(s)) s.hp = Math.min(s.maxHp, s.hp + 12)
  if (s.wave === 6 || s.drill) {
    s.phase = 'won'
    return
  }
  s.wave++
  s.phase = 'arrange'
  s.remaining = ARRANGE_TICKS
  s.rerolled = s.picked = false
  deal(s)
}
const hasRest = (s: FormationState) => s.seals.includes('rest')

export function stepFormation(s: FormationState, ticks = 1) {
  if (!Number.isSafeInteger(ticks) || ticks <= 0) return
  for (let i = 0; i < ticks; i++) {
    if (s.phase === 'won' || s.phase === 'lost' || s.drill && s.phase === 'arrange') return
    s.tick++
    s.remaining--
    if (s.effects.length) s.effects = s.effects.filter(e => s.tick - e.tick < 16)
    if (s.phase === 'arrange') {
      if (!s.remaining) ignite(s)
    } else {
      fightTick(s)
      if (!s.hp) {
        s.phase = 'lost'
        s.remaining = 0
      } else if (!s.remaining) afterWave(s)
    }
  }
}

/** Replay only public moves/choices against fresh tower, enemy and economy
 * data. Neither fields supplied by React nor a cloned result can earn qi. */
export function verifiedFinish(s: FormationState, bonus: FormationBonus): FormationState | null {
  if (s.drill || (s.phase !== 'won' && s.phase !== 'lost') || !Number.isSafeInteger(s.tick)
    || s.tick < 1 || s.tick > 6 * (ARRANGE_TICKS + BATTLE_TICKS)) return null
  const inputs = inputLog(s)
  if (!inputs || inputs.length > 4096) return null
  const replay = createFormation(s.seed, bonus)
  for (const input of inputs) {
    if (input.tick < replay.tick || input.tick > s.tick) return null
    stepFormation(replay, input.tick - replay.tick)
    if (replay.wave !== input.wave || replay.tick !== input.tick) return null
    const ok = input.type === 'launch' ? launch(replay) : input.type === 'move' ? movePiece(replay, input.from, input.to)
      : input.type === 'pick' ? chooseOffer(replay, input.index) : reroll(replay)
    if (!ok) return null
  }
  stepFormation(replay, s.tick - replay.tick)
  return JSON.stringify(s) === JSON.stringify(replay) ? replay : null
}

/** Consume wall time, carrying fractions across paints. Tempo changes are
 * applied at the exact battle boundary, never to a subsequent draft. */
export function advanceFormation(s: FormationState, elapsedMs: number, speed: 1 | 2, bankMs: number) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return bankMs
  let left = elapsedMs
  let bank = bankMs
  while (left > 0 && s.phase !== 'won' && s.phase !== 'lost') {
    if (s.drill && s.phase === 'arrange') return 0
    const tempo = s.phase === 'battle' ? speed : 1
    const need = (TICK_MS - bank) / tempo
    if (left + 1e-8 < need) return bank + left * tempo
    left -= need
    bank = 0
    stepFormation(s)
  }
  return bank
}
