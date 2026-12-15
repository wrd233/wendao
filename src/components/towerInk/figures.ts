import type { View } from './view'
import type { ArenaEnemy, ArenaState, Point } from '../../engine/towerInk/types'
import type { PaintBudget } from './clock'
import type { InkFrame, Pose } from './motion'
import { glow } from './landscape'

export type Pen = CanvasRenderingContext2D
export const tau = 2 * Math.PI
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

const robe = 'M-10-32L-35-36L-22-30L-42-20L-12-23L-17-9L-29-4L-10 2L10 1L10-13L19-10L23-25L5-32L0-45Z'

// These are actual samples of the dash, never a forecast through a wall.
export function echoes(view: View, c: Pen, frame: InkFrame, budget: PaintBudget) {
  for (const trace of frame.echoes) {
    if (!budget.take('effects')) break
    const angle = trace.angle - (view.portrait ? Math.PI / 2 : 0)
    c.save()
    c.translate(view.px(trace), Math.max(50, view.py(trace)))
    c.scale(Math.cos(angle) < 0 ? -1 : 1, 1)
    c.rotate(.18)
    c.globalAlpha = .42 * Math.max(0, 1 - (frame.time - trace.tick) / 27)
    silhouette(c, robe, '#4db59e', mint, 1.5)
    line(c, -9, -28, -47, -23, '#d2ffeb', 1.5)
    c.restore()
  }
}

function silhouettePose(c: Pen, pose: Pose | undefined, direction: number, reverse = false) {
  if (pose) {
    c.translate(pose.dx, pose.dy + pose.lift)
    c.rotate(pose.lean)
    direction = pose.turn
  }
  const breadth = pose ? .69 + .31 * Math.min(1, Math.abs(direction) * 2.8) : 1
  c.scale((direction < -.04 ? -1 : 1) * (reverse ? -1 : 1) * breadth, 1)
}

// Robe, hairpin, scabbard and the player's actual collision seal are separate.
export function hero(view: View, c: Pen, s: ArenaState, budget: PaintBudget, pose?: Pose) {
  const { px, py } = view
  const p = s.player
  c.save()
  c.translate(px(p), py(p))
  const radius = p.radius * 40
  const facing = view.portrait ? Math.atan2(-p.facing.x, p.facing.y) : Math.atan2(p.facing.y, p.facing.x)
  glow(c, 0, -9, 49, '#68efce51')
  dot(c, 0, 0, radius + 3, '#031617')
  dot(c, 0, 0, radius, '#153e3b')
  arc(c, 0, 0, radius, mint, 2.5)
  arc(c, 0, 0, radius + 7, '#041c1fcf', 6.5, facing - .55, facing + .55)
  arc(c, 0, 0, radius + 7, pale, 3, facing - .5, facing + .5)
  const strength = s.flow.momentum / 100
  if (strength && budget.take('effects')) {
    // The gold edge fills in four floors; it is not another health bar.
    const light = radius + 11
    arc(c, 0, 0, light, '#f2bb5aa3', 1.4 + 1.8 * strength, -Math.PI / 2, strength * tau - Math.PI / 2)
    for (let j = 1; j <= strength * 4; j++) {
      dot(c, light * Math.sin(j * Math.PI / 2), -light * Math.cos(j * Math.PI / 2), 2.5, '#ffdd8c')
    }
  }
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
  silhouettePose(c, pose, Math.cos(facing))
  const hem = pose?.flash ? '#fffef6' : '#ddf6e4'
  silhouette(c, robe, pose?.flash ? pale : '#082028', pose?.flash ? '#ffb693' : '#082028', 4)
  silhouette(c, 'M-8-32 Q-21-25-43-30 Q-36-22-11-24 L-26-14 -7-20Z', '#a5e4cf')
  silhouette(c, 'M-9-33 Q-19-27-34-36 Q-31-30-19-28 Q-26-23-40-18 Q-12-21-5-29Z', '#102e32', '#8ccbbf')
  silhouette(c, 'M-5-34 Q-10-29-14-21 L-9-23 Q-16-6-28-5 Q-16 2-5-3 L-9 3 9-3 5-18 15-14 16-24 4-30Z', pose?.flash ? '#ffd2b4' : '#358b80', hem)
  silhouette(c, 'M-4-33 L4-31 Q9-19 22-24 L17-12 5-17 11-2 3-3-3-20 Q-10-7-20-6 Q-9-15-9-27Z', hem)
  silhouette(c, 'M-7-33 L2-26 6-31 1-23Z M-9-22 L6-24 6-21-10-19Z', '#236260')
  silhouette(c, 'M-6-34 Q-9-44-1-46 Q10-46 6-36 L4-33Z', '#09222b', mint)
  dot(c, -4, -47, 4, '#122832')
  line(c, -12, -43, 2, -46, ochre, 2)
  line(c, -6, -22, -20, -12, '#ff9165', 2)
  if (budget.take('swords')) {
    switch (s.config.form) {
      case '御剑':
        silhouette(c, 'M14-23 L43-37 38-31 16-21Z', pale)
        line(c, 15, -26, 18, -19, ochre, 2.2)
        break
      case '斩岳':
        silhouette(c, 'M14-25L44-43L36-29L19-20Z', '#a45035', ochre, 2.4)
        line(c, 12, -26, 21, -18, ochre, 2.8)
        break
      case '引雷':
        silhouette(c, 'M17-19L31-34L25-31L37-52L21-31L27-33Z', '#eff8ff', '#96c4ff', 2)
        break
      case '千蛊':
        silhouette(c, 'M19-27Q31-26 26-19Q36-10 24-8Q14-10 21-19Q16-22 19-27Z', '#6c8438', '#e3ff98')
        line(c, 15, -24, 25, -29, ochre, 1.5)
        break
      case '周天':
        arc(c, 26, -24, 11, '#e1d7ff', 2)
        silhouette(c, 'M26-40L29-26L42-24L28-21L26-9L23-22L11-24L23-27Z', pale)
        break
    }
  }
  c.restore()
  dot(c, 0, 0, 2.5, pale)
  c.restore()
}

function serpent(c: Pen, angry: boolean, flash: boolean) {
  const scale = flash ? pale : angry ? '#612a2e' : '#1c423b'
  const edge = angry ? '#ff9c6a' : '#d9b974'
  silhouette(c, 'M-34-15 C-52 3 22 9 36-7 Q52-16 27-29 Q18-36 26-49 Q11-47 13-33 Q15-24 28-18 Q7-27-13-23Z',
    '#131820', edge, 2)
  silhouette(c, 'M-30-11 Q29 6 31-13 Q29-26 2-22 C36-73-1-68-17-62 L-37-67-31-58-45-50-27-44 Q-16-45-12-51 C4-50-5-41-14-33 Q-26-21-30-11Z',
    scale, edge, 2)
  silhouette(c, 'M-23-14Q-17-32-2-40Q-8-25-12-21Q10-22 24-15Q14-8-23-14Z', '#ede3ad99')
  for (let j = 0; j < 4; j++) {
    line(c, -21 + 4 * j, -16 - 5 * j, -9 + 3 * j, -13 - 6 * j, scale, 1.7)
    line(c, 2 + j * 6, -59 + 3 * j, -3 + j * 4, -53 + 5 * j, edge, 1.4)
  }
  silhouette(c, 'M-37-49L-32-39L-30-48Z M-26-46L-19-39L-21-48Z', pale)
  silhouette(c, 'M-32-55L-11-61L-24-53Z', '#ffe48b')
  line(c, -25, -56, -25, -54, '#2b1613', 2)
  line(c, -38, -49, -49, -43, red, 2)
  line(c, -49, -43, -53, -44, red, 1.2)
  line(c, -49, -43, -52, -40, red, 1.2)
}

function tiger(c: Pen, angry: boolean, flash: boolean) {
  const coat = flash ? pale : angry ? '#8f3727' : '#71442e'
  const stripes = '#1f1720'
  silhouette(c, 'M20-29Q48-26 45-50Q43-63 35-56Q41-69 49-58Q64-30 32-16Z', coat, '#facb84')
  silhouette(c, 'M-30-46Q-10-60 20-46L37-37L28-21L34-4H20L12-22L-6-17L-15-3L-27-3L-22-21L-34-5H-46L-37-19 L-43-39Z',
    coat, '#ffbe7b', 2)
  silhouette(c, 'M-43-33L-52-51L-48-61L-36-54L-23-53L-12-60L-11-45L-15-30L-33-23Z', coat, '#ffe7b8', 2)
  silhouette(c, 'M-36-52L-34-43L-40-50Z M-22-51L-30-43L-29-50Z M-36-42L-31-36L-28-42Z M-8-49L-5-33L-14-49Z M1-46L0-32L9-47Z M15-43L10-30L23-42Z M29-35L19-33L28-30Z', stripes)
  silhouette(c, 'M-44-43L-36-39L-41-39Z M-27-40L-17-45L-21-40Z M-43-36L-34-31L-32-20Z M-33-32L-19-35L-27-19Z', pale)
}

function monster(c: Pen, role: ArenaEnemy['role'], name: string, angry: boolean, flash: boolean) {
  const dark = flash ? pale : '#151e26', ember = '#f7ad80'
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
      if (name.includes('蟒')) { serpent(c, angry, flash); break }
      if (name.includes('虎')) { tiger(c, angry, flash); break }
      silhouette(c, 'M-38-9 Q-18-15-19-38 L-31-57-17-50-21-64-1-52 Q19-62 25-75 L22-53 37-60 18-39 Q53-33 40-11 L32-17 Q29-8 42-4 L19-2 10-7-18-1-13-10Z', dark, '#edb676', 2)
      silhouette(c, 'M-23-49 L-9-40 17-45 0-35 18-32-2-24-16-26Z', '#693d36', ember)
      silhouette(c, 'M-16-36 L-4-34-11-31Z M-6-29 L-14-22-4-23Z', pale)
      silhouette(c, 'M16-39 Q48-58 48-29 Q34-40 25-30 L36-21 15-25 6-15Z', '#532e37', red)
      line(c, -3, -20, -9, -8, ochre, 2)
      break
  }
}

// At a crossing the two heads can be closer than the diameter of one
// seal. Fan their shoulders apart, leaving both feet at their true marks.
export function parting(view: View, e: ArenaEnemy, crowd: readonly ArenaEnemy[]) {
  let lean = 0
  for (const other of crowd) {
    if (other === e) continue
    const dx = view.px(e) - view.px(other), dy = view.py(e) - view.py(other)
    if (Math.abs(dx) >= 36 || Math.abs(dy) >= 36) continue
    const gap = Math.hypot(dx, dy)
    lean += dx / Math.max(gap, 9) * Math.max(0, 36 - gap) * .022
  }
  return Math.max(-.25, Math.min(.25, lean))
}

export function foe(view: View, c: Pen, e: ArenaEnemy, tick: number, player: Point, pose?: Pose, lean = 0) {
  const { px, py } = view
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
  const angry = boss && e.hp <= e.maxHp / 2
  if (angry) {
    glow(c, 0, -30, 76, '#ff725784')
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      silhouette(c, 'M26-12Q45-35 36-69L47-49L54-66Q55-29 26-12Z', '#eb684b89', red)
      c.restore()
    }
  }
  if (lean) c.transform(1, 0, -lean, 1, 0, 0)
  silhouettePose(c, pose, px(player) - px(e), true)
  monster(c, e.role, e.name, angry, !!pose?.flash)
  c.restore()
  c.restore()
}
