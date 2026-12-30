import { it, expect } from 'vitest'
import { createInitialState } from '../saveEngine'
import { makeHordeSetup, makeInkSetup } from '../towerFusion'
import { createArena, stepArena, runInkDuel, ARENA_LIMIT } from './index'
import { nextMove, playForm } from './forms'
import { receive } from './exchange'

const world = { ...createInitialState(17), realmIndex: 2 }
const plan = { form: 'sword', auto: true, stance: 'A' } as const

it.each(['sword', 'blade'] as const)('%s 炼气、经典与单波王关不进化', (form) => {
  const qi = makeHordeSetup({ ...world, realmIndex: 1 }, { ...plan, form }, 4)
  const classic = makeInkSetup(world, { ...plan, form }, 4)
  const boss = makeHordeSetup(world, { ...plan, form }, 5)
  expect(qi.evolutionTier).toBe(1)
  expect(classic.mechanisms).toBeUndefined()
  for (const setup of [qi, classic, boss]) {
    const old = stepArena(createArena({ ...setup, evolutionTier: undefined }), ARENA_LIMIT)
    const now = stepArena(createArena({ ...setup, evolutionTier: setup === qi ? 1 : 2 }), ARENA_LIMIT)
    expect(now.log).toEqual(old.log)
    expect(now.mountainGuard).toBeUndefined()
  }
})

it.each(['sword', 'blade'] as const)('%s 逐刻、跨帧、无头重演同一战', (form) => {
  const setup = makeHordeSetup(world, { ...plan, form }, 14)
  expect(setup.evolutionTier).toBe(2)
  const live = createArena(setup),
    bulk = createArena(setup)
  let seen = false
  while (live.status === 'running') {
    stepArena(live)
    seen ||= live.effects.some((e) => e.kind === (form === 'sword' ? '左折影' : '镇山'))
  }
  expect(seen).toBe(true)
  while (bulk.status === 'running') stepArena(bulk, 37)
  expect(JSON.stringify(live.log)).toBe(JSON.stringify(bulk.log))
  runInkDuel(setup, [], (s) => expect(JSON.stringify(s.log)).toBe(JSON.stringify(live.log)))
})

function volley(tier: 1 | 2, spread: boolean) {
  const base = makeHordeSetup(world, { ...plan, auto: false }, 1)
  const s = createArena({
    ...base,
    evolutionTier: tier,
    enemy: { ...base.enemy, hp: 600000 },
    player: { ...base.player, crit: 0 },
  })
  s.enemies.length = spread ? 3 : 1
  s.enemies.forEach((e, i) =>
    Object.assign(e, { x: i === 0 ? 7.9 : 4, y: i === 0 ? 0 : i === 1 ? 1.6 : -1.6, spawnTick: 0 }),
  )
  s.player.aim = { x: 8, y: 0 }
  s.tick = nextMove(s).at
  playForm(s)
  expect(s.log.filter((h) => h.kind === '去')).toHaveLength(1)
  s.tick = nextMove(s).at
  playForm(s)
  return s.log.filter((h) => h.kind === '回')
}
it('双锋交叠不叠伤，两侧各补 55%', () => {
  expect(volley(2, false)).toEqual(volley(1, false))
  const hits = volley(2, true)
  expect(new Set(hits.map((h) => h.target)).size).toBe(3)
  expect(hits).toHaveLength(3)
  for (const h of hits.slice(1)) expect(h.damage / hits[0].damage).toBeCloseTo(0.55, 4)
})
it('第四层三波散群清场提速至少 15%，单位时间有效输出提升 18%～35%', () => {
  const base = makeHordeSetup(world, plan, 4)
  const [first, second] = ([1, 2] as const).map((evolutionTier) => {
    const s = createArena({
      ...base,
      evolutionTier,
      enemy: { ...base.enemy, hp: 1600 },
      player: { ...base.player, hp: 1e6 },
    })
    stepArena(s, ARENA_LIMIT)
    expect(s.status).toBe('win')
    return s.tick
  })
  expect(second).toBeLessThanOrEqual(first * 0.85)
  expect(first / second).toBeGreaterThanOrEqual(1.18)
  expect(first / second).toBeLessThanOrEqual(1.35)
})
it('劈中护身 120 刻，预警和飞弹都减伤，仅首次反震，四步外不受击', () => {
  const base = makeHordeSetup(world, { ...plan, form: 'blade', auto: false }, 1)
  const s = createArena({
    ...base,
    enemy: { ...base.enemy, hp: 600000 },
    player: { ...base.player, defense: 0, dodge: 0 },
  })
  const p = s.player
  s.enemies.forEach((e, i) => Object.assign(e, { x: 2 + i * 1.5, y: 0, spawnTick: 0, poise: 50 }))
  s.nextPart = 1
  s.tick = nextMove(s).at
  playForm(s)
  const end = s.tick + 120
  expect(s.mountainGuard).toEqual({ until: end, spent: false })
  s.hazards.push({
    name: '压阵',
    source: 1,
    shape: 'circle',
    start: 0,
    end: s.tick,
    from: p,
    to: p,
    radius: 1,
    white: false,
    damage: 10,
    sequence: 1,
  })
  receive(s, p)
  for (const tick of [end - 1, end]) {
    s.tick = tick
    s.shots.push({ x: p.x, y: p.y, vx: 0, vy: 0, source: 1, damage: 10, until: end + 2 })
    receive(s, p)
  }
  expect(s.log.filter((h) => h.kind === '来').map((h) => h.damage)).toEqual([6.5, 6.5, 7.8])
  expect(s.effects.filter((e) => e.kind === '镇山反震')).toHaveLength(1)
  const counters = s.log.filter((h) => h.kind === '反震')
  expect(counters.map((h) => h.target)).toEqual([1, 2])
  for (const counter of counters) {
    expect(counter.damage).toBeCloseTo(s.config.attack * .65 * (1 - base.enemy.defense), 3)
    expect(counter.poise).toBeCloseTo(3 * (base.tech?.poiseMult ?? 1))
  }
})
