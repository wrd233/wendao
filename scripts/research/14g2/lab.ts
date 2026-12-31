import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { main, plan } from 'v13-driver'
import { setActiveGuardians } from '../../../src/engine/starGuardians/engine'
import { applyGrowth } from '../../../src/engine/natalCraft/growth'
import { enhanceMultiplierFor as edge } from '../../../src/engine/natalCraft/growth/training'
import { createArena, inkResult, stepArena, ARENA_HZ as hz } from '../../../src/engine/towerInk'
import { makeHordeSetup, type InkSetup, type TowerPlan } from '../../../src/engine/towerFusion'
import type { GameState } from '../../../src/types/game'
import type { GuardianId } from '../../../src/data/starGuardians'

export const write = (name: string, data: unknown) =>
  writeFileSync(
    LAB_DIR + '/' + LAB_VERSION + '-' + name,
    typeof data === 'string' ? data : JSON.stringify(data) + '\n',
  )
export const read = (name: string) => JSON.parse(readFileSync(LAB_DIR + '/' + name, 'utf8'))
export const start = (minute = 120, version = 'v13', seed = 13): GameState =>
  read(version + '-ordinary-' + seed + '-' + minute + '.json')
export const teams: GuardianId[][] = [
  ['chen_yi', 'lu_weiyin'],
  ['lu_weiyin', 'bo_qing'],
]
export function team(s: GameState, ids: GuardianId[]) {
  const patch = setActiveGuardians(s, ids)
  const after = { ...s, ...patch }
  assert.deepEqual(after.starGuardians?.activeSquad, ids)
  return after
}
export function paid(s: GameState, level: number) {
  while (main(s).enhance < level) {
    const op = applyGrowth(s, { kind: 'enhance', objectId: main(s).id })
    assert.ok(op.ok, 'purchase failed ' + level)
    s = { ...s, ...op.patch }
  }
  assert.equal(main(s).enhance, level)
  return s
}
export function withLevel(s: GameState, level: number) {
  const book = structuredClone(s.relicLifetime!)
  book.items.find((o) => o.id === book.slots.weapon)!.enhance = level
  return { ...s, relicLifetime: book }
}
export function attackTrial(z: InkSetup, ratio: number) {
  const starSquad = z.starSquad && {
    ...z.starSquad,
    members: z.starSquad.members.map((m) => ({ ...m, attack: m.attack * ratio })),
  }
  return { ...z, player: { ...z.player, attack: z.player.attack * ratio }, starSquad }
}
export const setup = (s: GameState, floor: number, p: Partial<TowerPlan> = {}) =>
  makeHordeSetup(s, { ...plan(false), ...p }, floor)

// Frame observers live here, not in the production tick or the replay signature.
export function fight(z: InkSetup, detail = false) {
  detail ||= process.env.V15_TRACE === '1'
  const b = z.budget!
  const a = createArena(z)
  const roster = a.enemies.filter((e) => !e.intrusion && !e.treasure)
  const waves = Array.from(new Set(roster.map((e) => e.wave ?? 1)), (wave) => ({
    wave,
    enemies: roster.filter((e) => (e.wave ?? 1) === wave),
    clear: null as number | null,
  }))
  const allyDeaths = new Map<string, number>()
  const actors = a.guardians?.slice() ?? []
  const cast: [number, string][] = []
  let heal: number | undefined, control: number | undefined
  const deaths: [number, number][] = []
  const seen = new Set<number>()
  const actorsById = new Map<number, unknown[]>()
  const gates: [number, number, number][] = []
  for (let i = 0; a.status === 'running' && i < hz * 120; i++) {
    const hp = a.player.hp
    stepArena(a)
    for (const g of actors) if (g.hp <= 0 && !allyDeaths.has(g.id)) allyDeaths.set(g.id, a.tick)
    for (const g of a.guardianBanners ?? []) if (g.start === a.tick) cast.push([g.start, g.move])
    if (!heal && a.player.hp > hp) heal = a.tick
    if (
      !control &&
      roster.some((e) => (e.slowUntil ?? 0) > a.tick || e.openUntil > a.tick || (e.stunUntil ?? 0) > a.tick)
    )
      control = a.tick
    for (const w of waves) if (!w.clear && w.enemies.every((e) => e.hp <= 0)) w.clear = a.tick
    if (detail) {
      for (const e of a.enemies) {
        if (!actorsById.has(e.id)) actorsById.set(e.id,[e.id, e.name, e.archetype, e.wave, e.spawnTick, e.treasure, e.intrusion])
        if (e.hp <= 0 && !seen.has(e.id)) {
          seen.add(e.id)
          deaths.push([a.tick, e.id])
        }
      }
      if (a.tick % hz === 0) gates.push([a.tick, a.player.hp, roster.reduce((n, e) => n + e.hp, 0)])
    }
  }
  const r = inkResult(a)
  const hits = a.log.filter((h) => h.actual > 0 && h.target > 0)
  const counts = new Map<string, Set<number>>()
  for (const h of hits) {
    const key = h.tick + '-' + h.kind
    if (!counts.has(key)) counts.set(key, new Set())
    counts.get(key)!.add(h.target)
  }
  const last = hits.at(-1)
  const first = (pattern: RegExp) => a.log.find((h) => pattern.test(h.kind))?.tick
  return {
    floor: z.floor,
    form: z.form,
    stance: z.stance,
    team: z.starSquad?.members.map((g) => g.id).join('+') ?? '',
    domain: b.domain,
    X: b.U ?? b.X,
    spread: b.spread,
    fingerprint: z.fingerprint,
    engagement: b.c ?? b.allocation?.encounter ?? 0,
    limit: b.L,
    base: b.baseDps,
    dps: b.targetDps,
    ehp: b.targetEhp,
    attack: z.player.attack,
    allies: z.starSquad?.members.map((g) => g.attack),
    suppression: r.suppression?.damageDealtMult,
    hz,
    ticks: r.ticks,
    seconds: r.ticks / hz,
    outcome: r.reason,
    hp: r.hp,
    left: Math.max(0, r.enemyHp) / z.enemy.hp,
    hpPool: z.enemy.hp,
    actual: hits.reduce((n, h) => n + h.actual, 0),
    last: last && [last.tick, last.kind, last.actual],
    playerDeath: r.hp <= 0 ? r.ticks : undefined,
    allyDeaths: Object.fromEntries(allyDeaths),
    treasureSlain: r.treasureSlain,
    intrusion: r.intrusionOutcome,
    lastHit: r.lastHit,
    parts: a.nextPart,
    frequency: a.config.frequency,
    waves: waves.map((w) => w.clear),
    firstBreak: hits.find((h) => h.broken)?.tick,
    targets: new Set(hits.map((h) => h.target)).size,
    maxTargets: Math.max(0, ...[...counts.values()].map((ids) => ids.size)),
    casts: r.casts,
    breaks: r.breaks,
    heal,
    control,
    rescue: first(/^护命$/),
    lostAlly: first(/^星灯$/),
    cast: detail ? cast : cast.slice(0, 3),
    ...(detail && {
      actors:[...actorsById.values()],
      deaths,
      gates,
      hits: hits.map((h) => [h.tick, h.kind, h.target, h.actual, h.broken, h.enemyHp]),
    }),
  }
}
export { edge, main, plan, assert }
