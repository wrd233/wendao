import { createHash } from 'node:crypto'
import { raidParty, pilot } from 'v13-profile'
import { WORLD_BOSS_SPECS } from '../../../src/data/playerLoopContract'
import { makeWorldBossSetup } from '../../../src/engine/towerFusion'
import {
  createWorldBossArena,
  stepWorldBossArena,
  finalizeWorldBossOutcome,
} from '../../../src/engine/towerInk/worldBossArena'
import { ARENA_HZ as hz } from '../../../src/engine/towerInk'
import { assert, read, write } from './lab'

const seed = Number(process.env.RAID ?? 7)
const rows = []
const hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
function play(z, manual, file) {
  const a = createWorldBossArena(z, seed)
  const r = a.raid
  // A plain replay below checks that this setter sees simultaneous impacts without changing the result.
  const strikes = []
  let hp = r.shieldHp,
    cycle = 1,
    n = 0
  Object.defineProperty(r, 'shieldHp', {
    configurable: true,
    enumerable: true,
    get: () => hp,
    set(value) {
      if (value > hp) {
        n = 0
        cycle++
      }
      if (value < hp) strikes.push({ cycle, n: ++n, tick: a.tick, before: hp, after: value })
      hp = value
    },
  })
  const tape = manual && LAB_VERSION === 'current' ? read('v13-' + file) : {}
  let open = 0,
    burst = 0,
    best = 0,
    window = 0,
    first = -1
  const dealt = [0]
  const windows = []
  while (a.status === 'running') {
    const t = a.tick
    if (manual && LAB_VERSION === 'v13') {
      const actions = pilot(a)
      if (actions.length) tape[t] = actions
    }
    const before = r.boss.hp
    const ends = r.brokenUntil
    const breaks = r.shieldBreaks
    stepWorldBossArena(a, tape[t])
    const amount = before - r.boss.hp
    dealt.push(amount)
    // Schedule renews a shield before attacks. Resolution of a flame happens AFTER those attacks.
    const exposed = a.tick < ends && !r.shieldHp && r.shieldBreaks === breaks
    if (exposed) {
      open++
      burst += amount
      const w = windows.at(-1)
      w.ticks++
      w.damage += amount
    }
    if (r.shieldBreaks !== breaks) windows.push({ breakTick: a.tick, ticks: 0, damage: 0 })
    window += amount - (dealt[a.tick - hz] ?? 0)
    if (window > best) {
      best = window
      first = Math.max(1, a.tick - hz + 1)
    }
  }
  if (manual && LAB_VERSION === 'v13') write(file, tape)
  const out = finalizeWorldBossOutcome(a)
  const b = createWorldBossArena(z, seed)
  while (b.status === 'running') stepWorldBossArena(b, tape[b.tick])
  assert.deepEqual(finalizeWorldBossOutcome(b), out)
  assert.deepEqual(b.log, a.log)
  assert.equal(out.usedManual, manual)
  for (const h of strikes) {
    assert.equal(h.after, Math.max(0, h.before - 4.5))
    if (h.n === 22) assert.equal(h.after, 1)
    if (h.n === 23) assert.equal(h.after, 0)
  }
  assert.equal(strikes.filter((x) => x.n === 23).length, r.shieldBreaks)
  return {
    ...out,
    seed,
    phase: r.phase,
    hz,
    setup: z.fingerprint,
    tape: hash(tape),
    log: hash(a.log),
    replay: true,
    mechanics: r.mechanics,
    volleys: r.volleys,
    grazes: r.grazes,
    interrupts: r.interrupts,
    ticks: a.tick,
    targetDps: z.budget.targetDps,
    shield: strikes,
    windows,
    open,
    burst,
    bestSecond: { first, damage: best },
  }
}

for (const spec of WORLD_BOSS_SPECS)
  for (const mode of ['daily_raid', 'true_kill'] as const) {
    const s = raidParty(spec)
    if (mode === 'true_kill') {
      s.realmIndex = [4, 5, 8, 10, 11][spec.order - 1]
      s.domainSegment = spec.order === 2 ? 1 : 0
      s.minorSubStage = 3
      s.bestTowerWave = s.towerPeakWave = spec.killUnlockStage
      const w = s.relicLifetime.items.find((o) => o.id === s.relicLifetime.slots.weapon)
      s.relicStars[w.species] = w.stars = Math.min(5, spec.killUnlockStage / 50)
      w.enhance = [80, 132, 180, 200, 200][spec.order - 1]
    }
    const z = makeWorldBossSetup(s, spec.id, mode)
    assert.equal(z.artifacts.bell, 1)
    assert.equal(z.artifacts.old, false)
    assert(!z.oldBossAwe && !z.barrier)
    for (const manual of [false, true]) {
      const r = play(z, manual, ['tape', seed, spec.order, mode].join('-') + '.json')
      rows.push(r)
      console.log(
        spec.order,
        mode,
        manual,
        r.victory,
        r.durationSec,
        r.barsBroken,
        r.shieldBreaks,
        r.open,
        r.burst / r.totalDamage,
      )
    }
  }
write('boss-' + seed + '.json', rows)
