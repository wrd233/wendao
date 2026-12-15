import type { ArenaEnemy, ArenaState, Point } from './engine/types'
import type { PaintBudget } from './clock'
import { glow } from './landscape'

export type Pen = CanvasRenderingContext2D
export const tau = 2 * Math.PI
export const px = (p: Point) => 400 + p.x * 40
export const py = (p: Point) => 240 + p.y * 40
export const pale = '#fff9de'
export const mint = '#93ffdf'
export const ochre = '#f1ca83'
export const red = '#ff957b'

const shapes = new Map<string, Path2D>()
function glyph(path: string) {
  let cached = shapes.get(path)
  if (!cached) { cached = new Path2D(path); shapes.set(path, cached) }
  return cached
}

export function silhouette(c: Pen, path: string, color: string, edge?: string, weight = 1.2) {
  const d = glyph(path)
  c.fillStyle = color
  c.fill(d)
  if (edge) { c.strokeStyle = edge; c.lineWidth = weight; c.stroke(d) }
}

export function arc(c: Pen, x: number, y: number, r: number, color: string, weight = 1.3, a = 0, b = tau) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  c.lineWidth = weight
  c.strokeStyle = color
  c.stroke()
}

export function dot(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

export function line(c: Pen, x: number, y: number, u: number, v: number, color: string, weight = 1.5) {
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineWidth = weight
  c.stroke()
}

export function legend(c: Pen, text: string, x: number, y: number, color: string, size: number) {
  c.font = 'bold ' + size + 'px "Noto Serif CJK SC", "Songti SC", serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = '#06151aea'
  c.lineWidth = 4
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

// Robe, hairpin, scabbard and the player's actual collision seal are separate.
export function hero(c: Pen, s: ArenaState, budget: PaintBudget, quiet: boolean) {
  const p = s.player
  c.save()
  c.translate(px(p), py(p))
  const radius = p.radius * 40
  const facing = Math.atan2(p.facing.y, p.facing.x)
  glow(c, 0, -9, 49, '#68efce51')
  dot(c, 0, 0, radius, '#153e3b')
  arc(c, 0, 0, radius, mint, 1.6)
  arc(c, 0, 0, radius + 7, pale, 3, facing - .5, facing + .5)
  if (p.shield > 0 && s.tick < p.shieldUntil && budget.take('effects')) {
    arc(c, 0, -12, 35, '#a4e8ff', 2)
    arc(c, 0, -12, 39, '#a4e8ff7c', 1)
  }
  c.save()
  // At a wall keep the foot seal at the true position and draw the
  // silhouette inward with a short tether rather than cropping the actor.
  if (py(p) < 48) {
    line(c, 0, 0, 0, 50 - py(p), mint, 1)
    c.translate(0, 50 - py(p))
  }
  c.scale((p.facing.x < 0 ? -1 : 1), 1)
  if (!quiet && s.tick - p.lastMove < 2 && s.tick > 0) c.rotate(.1)
  const hem = '#ddf6e4'
  silhouette(c, 'M-8-32 Q-21-25-43-30 Q-36-22-11-24 L-26-14 -7-20Z', '#a5e4cf')
  silhouette(c, 'M-9-33 Q-19-27-34-36 Q-31-30-19-28 Q-26-23-40-18 Q-12-21-5-29Z', '#102e32', '#8ccbbf')
  silhouette(c, 'M-5-34 Q-10-29-14-21 L-9-23 Q-16-6-28-5 Q-16 2-5-3 L-9 3 9-3 5-18 15-14 16-24 4-30Z', '#358b80', hem)
  silhouette(c, 'M-4-33 L4-31 Q9-19 22-24 L17-12 5-17 11-2 3-3-3-20 Q-10-7-20-6 Q-9-15-9-27Z', hem)
  silhouette(c, 'M-7-33 L2-26 6-31 1-23Z M-9-22 L6-24 6-21-10-19Z', '#236260')
  silhouette(c, 'M-6-34 Q-9-44-1-46 Q10-46 6-36 L4-33Z', '#09222b', mint)
  dot(c, -4, -47, 4, '#122832')
  line(c, -12, -43, 2, -46, ochre, 2)
  line(c, -6, -22, -20, -12, '#ff9165', 2)
  if (budget.take('swords')) {
    silhouette(c, 'M14-23 L38-34 33-29 16-21Z', pale)
    line(c, 15, -26, 18, -19, ochre, 2.2)
  }
  c.restore()
  dot(c, 0, 0, 2.5, pale)
  c.restore()
}

function monster(c: Pen, role: ArenaEnemy['role']) {
  const dark = '#151e26', ember = '#f7ad80'
  switch (role) {
    case '追':
      silhouette(c, 'M-22-9 L-16-15-16-25-8-20 0-25-3-19 Q12-21 18-12 Q28-13 29-24 Q34-4 15-6 L13-1 6-1 10-8-5-10-14 0-20-1-10-11Z', dark, ember)
      silhouette(c, 'M-15-16 L-8-16-12-13Z M-7-18 L4-15-3-13Z', pale)
      break
    case '射':
      silhouette(c, 'M-3-20 Q-16-36-30-29 Q-21-23-27-18 Q-17-21-18-12 Q-10-16-4-10 L0-3 5-12 Q10-18 17-14 Q17-22 27-18 Q22-28 31-34 Q12-35 4-20 L3-26-1-23-5-26Z', dark, ember)
      silhouette(c, 'M-15-25 L-4-18-7-16Z M8-17 L16-27 7-21Z', '#cf7b5c')
      dot(c, -2, -19, 2, pale)
      break
    case '挡':
      silhouette(c, 'M-7-23 L-9-34 0-39 9-34 7-25 13-23 18-9 8-13 11-2 5-1 0-9-6 0-13-1Z', dark, ember)
      line(c, -5, -30, 2, -31, red, 2)
      silhouette(c, 'M-21-23 L-10-28 2-22 0-9-10-2-20-9Z', '#633d31', ochre)
      silhouette(c, 'M-10-23 L-6-16-10-8-14-16Z', ochre)
      break
    case '王':
      silhouette(c, 'M-38-9 Q-18-15-19-38 L-31-57-17-50-21-64-1-52 Q19-62 25-75 L22-53 37-60 18-39 Q53-33 40-11 L32-17 Q29-8 42-4 L19-2 10-7-18-1-13-10Z', dark, '#edb676', 2)
      silhouette(c, 'M-23-49 L-9-40 17-45 0-35 18-32-2-24-16-26Z', '#693d36', ember)
      silhouette(c, 'M-16-36 L-4-34-11-31Z M-6-29 L-14-22-4-23Z', pale)
      silhouette(c, 'M16-39 Q48-58 48-29 Q34-40 25-30 L36-21 15-25 6-15Z', '#532e37', red)
      line(c, -3, -20, -9, -8, ochre, 2)
      break
  }
}

export function foe(c: Pen, e: ArenaEnemy, tick: number, small: boolean, player: Point) {
  const boss = e.role === '王'
  const broken = e.openUntil > tick
  const r = e.radius * 40
  const y = py(e)
  c.save()
  c.translate(px(e), y)
  dot(c, 0, 0, r, '#150e19b0')
  arc(c, 0, 0, r, '#cb755da3', 1.1)
  if (broken) {
    for (let i = 0; i < 4; i++) {
      arc(c, 0, 0, r + 4, pale, 3, i * tau / 4 + .18, (i + 1) * tau / 4 - .18)
      c.rotate(tau / 4)
      silhouette(c, 'M13 0 L21-5 19 0 26-2 18 6 20 1Z', pale)
    }
  } else {
    arc(c, 0, 0, r + 2, ochre, 2, -Math.PI / 2, tau * e.poise / e.maxPoise - Math.PI / 2)
  }
  const lift = Math.max(0, (boss ? 74 : 40) - y)
  c.save()
  if (lift) {
    line(c, 0, 0, 0, lift, red, 1)
    c.translate(0, lift)
  }
  monster(c, e.role)
  c.restore()
  const bar = boss ? 86 : 36
  const above = boss ? -84 : -44
  const obscured = boss && Math.abs(e.x - player.x) < 2.7 && e.y - player.y > 1 && e.y - player.y < 3.6
  const row = above + y < 22 || obscured ? lift + r + 14 : above
  line(c, -bar / 2, row, bar / 2, row, '#230e14', 6)
  line(c, -bar / 2, row, bar * (e.hp / e.maxHp - .5), row, '#ff987b', 3)
  if (boss || broken) {
    const label = broken ? '空门 ' + ((e.openUntil - tick) / 120).toFixed(1) : e.name
    legend(c, label, 0, row + (row < 0 ? -17 : 17), broken ? pale : '#ffdcb4', small ? 24 : 16)
  }
  if (e.venomUntil > tick) dot(c, bar / 2 + 5, row, 3, '#c2fc75')
  c.restore()
}
