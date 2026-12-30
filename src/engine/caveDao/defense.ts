import { HEROES, MONSTERS, TOWERS } from '../../data/caveDao/defenseData.ts'
import { ENDLESS, VALLEYS } from '../../data/caveDao/valleys.ts'
import { advanceSpells, castMeteor, castThunder, terrainTick } from './defenseDamage.ts'
import { runEnemies } from './defenseEnemies.ts'
import { copyPoint, fx, inField, linked, nearer, previewLinks, seconds, sellValue, snapRoad, TICKS, towerRange } from './defenseField.ts'
import { expireClones, makeAlly, moveFlag, recall, runAllies, station, summonClones, upgradeGuards } from './defenseMelee.ts'
import { runTowers } from './defenseTowers.ts'
import type { Command, Defense, DefenseOptions, Tower } from './defenseTypes.ts'
import { advanceWave, callWave, checkGate } from './defenseWaves.ts'

export type * from './defenseTypes.ts'
export { previewLinks, sellValue, snapRoad, specFor, TICKS, towerRange } from './defenseField.ts'
export { forecast, triggerLessonWolf } from './defenseWaves.ts'

type Recording = {
  options: DefenseOptions; tick: number
  commands: { tick: number; command: Command }[]
}
const recordings = new WeakMap<Defense, Recording>()
const natural = (n: number | undefined, cap: number) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? Math.min(cap, n) : 0

// Replays and live battles share the catalogue. A caller editing a path,
// shortening a wave or rewriting prices must not also change the referee.
function lockCatalogue(value: object) {
  for (const nested of Object.values(value)) {
    if (nested && typeof nested === 'object' && !Object.isFrozen(nested)) lockCatalogue(nested)
  }
  Object.freeze(value)
}
lockCatalogue(VALLEYS)
lockCatalogue(ENDLESS)
lockCatalogue(MONSTERS)
lockCatalogue(TOWERS)

export function createDefense(input: DefenseOptions): Defense {
  const { stage, endless = false, lesson = false, seed = 1 } = input
  const { mode = 'normal', hero: role = 'sword_master' } = input
  const map = (endless ? ENDLESS : VALLEYS).find(v => v.id === stage)
  if (!map || !Object.hasOwn(HEROES, role) || !['normal', 'heroic', 'iron'].includes(mode)
    || ((lesson || endless) && mode !== 'normal') || (lesson && stage !== 1)) throw new RangeError('山门未开')
  const t = input.talents
  const cap = mode === 'heroic' ? 3 : 5
  const talents = {
    camp: natural(t?.camp, cap), sword: natural(t?.sword, cap), cannon: natural(t?.cannon, cap),
    rune: natural(t?.rune, cap), seal: natural(t?.seal, cap), array: natural(t?.array, cap),
  }
  const options = {
    stage, endless, lesson, seed: seed >>> 0, talents, hero: role, mode,
    mastery: (input.mastery ?? []).filter(k => talents[k] === 5),
    cores: natural(input.cores, 99), blueprints: natural(input.blueprints, 99),
  }
  const hero = makeAlly('hero', map.paths[0].at(-1)!, 1)
  if (role === 'iron_warden') hero.hp = hero.maxHp = 864
  const g: Defense = {
    map, stage, endless, lesson, options, talents, hero, allies: [hero], rand: options.seed, serial: 1,
    tick: 0, wave: 0, cleared: 0, status: 'playing', stars: 0, hearts: mode === 'normal' ? 20 : 1,
    thunderCd: 0, heroCd: seconds(role === 'array_elder' ? 12 : 6),
    qi: (mode === 'normal' ? map : map[mode]).qi + (talents.seal >= 1 ? 35 : 0) + Math.min(3, options.blueprints) * 10 + Math.min(3, options.cores) * 5,
    nextWave: lesson ? 0 : seconds(18), early: !lesson, bounty: lesson ? 0 : 37, cloneCd: 0, meteorCd: 0,
    enemies: [], towers: [], effects: [], links: [], fires: [], arrivals: [], impacts: [],
    stats: {
      kills: 0, bossKills: 0, leaks: 0, blocks: 0, shots: 0, airKills: 0, armorHits: 0, warps: 0, heroMoves: 0,
      slashes: 0, clones: 0, meteors: 0, early: 0, bonus: 0, links: 0, rallies: 0, seals: 0,
      summons: 0, burns: 0, chains: 0, hexes: 0, resurrections: 0, branches: 0, cloneBlocks: 0,
    },
  }
  if (!lesson) recordings.set(g, { options: { ...options, mastery: [...options.mastery], talents: { ...talents } }, tick: 0, commands: [] })
  return g
}

function build(g: Defense, command: Extract<Command, { type: 'build' }>) {
  const { pad, kind } = command
  if (!Number.isInteger(pad) || !g.map.pads[pad] || !Object.hasOwn(TOWERS, kind) || g.towers.some(t => t.pad === pad)) return false
  if (g.options.mode === 'iron' && !g.map.iron.allowed.includes(kind)) return false
  const spec = TOWERS[kind][0]
  if (g.qi < spec.cost) return false
  const point = g.map.pads[pad]
  const tower: Tower = { ...copyPoint(point), pad, kind, level: 1, branch: null, rally: snapRoad(g, point),
    frozen: 0, boost: 0, shots: 0, sealed: 0, spent: spec.cost, attack: 0, skill: 0 }
  const newLinks = previewLinks(g, pad, kind)
  g.links.push(...newLinks)
  g.stats.links += newLinks.length
  g.qi -= spec.cost
  g.towers.push(tower)
  if (kind === 'camp') station(g, tower)
  for (const l of newLinks) {
    if (l.kind === 'frost') {
      for (const a of g.allies) {
        if (a.hp && (a.pad === l.a || a.pad === l.b)) a.shield = Math.round(a.maxHp * .3)
      }
    }
  }
  fx(g, 'build', tower, tower, 1)
  return true
}

function changeTower(g: Defense, c: Extract<Command, { type: 'upgrade' | 'sell' | 'rally' }>) {
  const t = g.towers.find(a => a.pad === c.pad)
  if (!t || t.sealed) return false
  if (c.type === 'sell') {
    g.qi += sellValue(g, t)
    g.towers = g.towers.filter(tower => tower !== t)
    g.links = g.links.filter(l => l.a !== t.pad && l.b !== t.pad)
    for (const a of g.allies) {
      if (a.pad === t.pad) recall(g, a)
      else if (a.shield && !linked(g, a.pad, 'frost')) a.shield = 0
    }
    g.allies = g.allies.filter(a => a.pad !== t.pad)
    return true
  }
  if (c.type === 'rally') {
    if (t.kind !== 'camp' || !inField(c.at)) return false
    const at = snapRoad(g, c.at)
    if (!nearer(t, at, towerRange(g, t))) return false
    moveFlag(g, t, at)
    return true
  }
  if (t.level >= 4 || (t.level === 3 ? c.branch !== 0 && c.branch !== 1 : c.branch !== undefined)) return false
  const cost = TOWERS[t.kind][t.level + (c.branch ?? 0)].cost
  if (g.qi < cost) return false
  g.qi -= cost
  t.spent += cost
  t.level++
  t.branch = c.branch ?? null
  if (t.branch !== null) g.stats.branches++
  if (t.kind === 'array' && t.branch === 0) t.skill = seconds(6)
  if (t.kind === 'camp') upgradeGuards(g, t)
  fx(g, 'build', t, t, t.level)
  return true
}

function apply(g: Defense, c: Command) {
  switch (c.type) {
    case 'build': return build(g, c)
    case 'sell':
    case 'upgrade':
    case 'rally': return changeTower(g, c)
    case 'thunder': return castThunder(g)
    case 'early':
      if (!g.early) return false
      g.qi += g.bounty
      g.stats.bonus += g.bounty
      g.stats.early++
      callWave(g)
      return true
    case 'clone':
    case 'meteor':
    case 'hero': {
      if (!inField(c.at)) return false
      const p = snapRoad(g, c.at)
      if (c.type === 'meteor') {
        if (g.meteorCd) return false
        castMeteor(g, p)
      } else if (c.type === 'clone') {
        if (g.cloneCd) return false
        summonClones(g, p)
      } else {
        const a = g.hero
        if (a.respawn) return false
        recall(g, a)
        fx(g, 'move', a, p)
        a.x = p.x
        a.y = p.y
        a.home = p
        g.stats.heroMoves++
      }
      return true
    }
  }
}

/** Synchronous, no time or entropy is read from the host. Invalid moves are no-ops. */
export function issue(g: Defense, command: Command): boolean {
  if (g.status !== 'playing' || !apply(g, command)) return false
  const record = recordings.get(g)
  if (record) {
    const copy = 'at' in command ? { ...command, at: copyPoint(command.at) } : { ...command }
    record.commands.push({ tick: g.tick, command: copy })
  }
  return true
}

export function stepDefense(g: Defense, ticks = 1) {
  if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError('步数须为非负整数')
  const record = recordings.get(g)
  while (ticks-- > 0 && g.status === 'playing') {
    g.tick++
    if (record) record.tick++
    while (g.effects.length && g.tick - g.effects[0].tick >= TICKS) g.effects.shift()
    advanceWave(g)
    terrainTick(g)
    advanceSpells(g)
    runTowers(g)
    runAllies(g)
    // Both projectile towers and guards must miss all 120 sealed ticks.
    // Remove one tick after they act, before enemies lay any fresh seals.
    for (const t of g.towers) {
      if (t.sealed > 0) t.sealed--
      if (t.frozen > 0) t.frozen--
      if (t.boost > 0) t.boost--
    }
    runEnemies(g)
    expireClones(g)
    checkGate(g)
  }
}

/** Host-only clock. Accumulate integer microseconds, never multiply damage by
 * a frame delta. Paint rate, speed and pause do not enter the campaign state. */
export function advanceDefense(g: Defense, clock: { us: number }, elapsedUs: number, speed: 1 | 2,
  beforeStep?: (game: Defense) => void) {
  const us = 1_000_000 / TICKS
  if (!Number.isSafeInteger(elapsedUs) || elapsedUs < 0 || !Number.isSafeInteger(clock.us)
    || clock.us < 0 || clock.us >= us || (speed !== 1 && speed !== 2)
    || !Number.isSafeInteger(clock.us + elapsedUs * speed)) throw new RangeError('时刻不合')
  clock.us += elapsedUs * speed
  while (clock.us >= us && g.status === 'playing') {
    beforeStep?.(g)
    stepDefense(g)
    clock.us -= us
  }
  if (g.status !== 'playing') clock.us = 0
}

/** Settlement accepts only the exact live object and an independently replayed
 * completed outcome. Drills, copied snapshots and modified battle fields fail. */
export function verifiedDefense(g: Defense): Defense | null {
  const record = recordings.get(g)
  if (!record || g.lesson || g.status === 'playing' || record.tick !== g.tick || 'toJSON' in g) return null
  const replay = createDefense(record.options)
  recordings.delete(replay)
  if (replay.map !== g.map) return null
  for (const { tick, command } of record.commands) {
    if (tick < replay.tick || tick > record.tick) return null
    stepDefense(replay, tick - replay.tick)
    if (!issue(replay, command)) return null
  }
  stepDefense(replay, record.tick - replay.tick)
  // The live board is a view, never the authority. Read payout fields from the
  // reconstructed terminal battle, not from display getters after validation.
  if (replay.status === 'playing' || replay.status !== g.status || replay.stars !== g.stars
    || replay.stage !== g.stage || replay.cleared !== g.cleared || replay.endless !== g.endless) return null
  try {
    return JSON.stringify(replay) === JSON.stringify(g) ? replay : null
  } catch { return null }
}

export function authenticatedDefense(g: Defense): boolean {
  return verifiedDefense(g) !== null
}
