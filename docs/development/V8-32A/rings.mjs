import { engine } from './probe.mjs'
const { createInitialState, makeHordeSetup, createArena, stepArena } = await engine()
const median = (a) => a.sort((a, b) => a - b)[a.length >> 1]?.toFixed(3)
for (const floor of [1, 2, 3, 4, 6, 14, 16, 21, 24]) {
  const setup = makeHordeSetup(createInitialState(17), { form: 'sword', stance: 'A', auto: false }, floor)
  setup.enemy.hp = 120000
  setup.player.hp = 1000000
  const s = createArena(setup)
  let peak = 0,
    max = 0,
    over = 0
  const timing = [],
    spacing = { 挡: [], 射: [] }
  const rings = { 追: [], 挡: [], 射: [] }
  for (let i = 0; i < 960; i++) {
    const start = performance.now()
    stepArena(s)
    timing.push(performance.now() - start)
    peak = Math.max(peak, s.hazards.length)
    let n = 0,
      wolves = 0
    for (const e of s.enemies)
      if (e.spawnTick <= s.tick && e.hp) {
        const d = Math.hypot(e.x - s.player.x, e.y - s.player.y)
        if (i >= 360 && spacing[e.role]) {
          let nearest = Infinity
          for (const other of s.enemies) {
            if (other.role === e.role && other.id !== e.id && other.hp && other.spawnTick <= s.tick)
              nearest = Math.min(nearest, Math.hypot(e.x - other.x, e.y - other.y))
          }
          if (Number.isFinite(nearest)) spacing[e.role].push(nearest)
        }
        if (e.role === '追' && d < 1.6) n++
        if ((e.role !== '追' || ++wolves <= 2) && i >= 360) rings[e.role].push(d)
      }
    max = Math.max(max, n)
    if (n > 2) over++
  }
  console.log(
    floor,
    peak,
    max,
    over,
    ...Object.values(rings).map(median),
    ...Object.values(spacing).map(median),
    timing.sort((a, b) => a - b)[950].toFixed(3),
  )
}
