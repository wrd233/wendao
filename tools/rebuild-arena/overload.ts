import { createArena, stepArena } from '../../src/rebuild/arena/engine'
import { createPainter } from '../../src/rebuild/arena/paint'

// Separate renderer fixture. Not linked into the app or its production preview.
// Overfill every pool while one genuine, locked counterable warning is present.
export async function stress(quiet: boolean) {
  const canvas = document.createElement('canvas')
  canvas.style.width = Math.min(innerWidth - 32, 800) + 'px'
  document.body.append(canvas)
  const paint = createPainter(canvas)
  paint.resize()
  const s = createArena({ floor: 50, form: '御剑', stance: '甲', mode: 'manual' })
  stepArena(s, 240)
  const place = (n: number) => ({ x: n % 8 * 2 - 7, y: Math.floor(n / 8) % 5 * 2 - 3 })
  s.effects = Array.from({ length: 160 }, (_, i) => ({
    kind: i < 140 ? (i % 2 ? '去' : '回') : '霆', q: false, start: 211, end: 265,
    from: place(i), to: place(i + 11), radius: .5,
  }))
  s.log = Array.from({ length: 50 }, (_, i) => ({ ...s.log[0], ...place(i), target: i + 1, tick: 235 }))
  const before = JSON.stringify(s)
  const samples = []
  const intervals = []
  let prior = 0
  const budget = paint.draw(s, quiet)
  for (let i = 0; i <= 120; i++) {
    const now = await new Promise<number>(resolve => requestAnimationFrame(resolve))
    const start = performance.now()
    const used = paint.draw(s, quiet)
    const cost = performance.now() - start
    if (JSON.stringify(used) !== JSON.stringify(budget)) throw Error('同帧预算不一致')
    if (prior) { intervals.push(now - prior); samples.push(cost) }
    prior = now
  }
  if (JSON.stringify(s) !== before || !s.hazards.some(h => h.white)) throw Error('绘图影响判定或缺少白尖')
  canvas.remove()
  return { budget, samples, intervals, quiet }
}
