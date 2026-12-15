import type { ArenaEffect, ArenaHazard, ArenaState } from './engine/types'
import type { PaintBudget } from './clock'
import { arc, dot, legend, line, mint, ochre, pale, px, py, red, silhouette, tau, type Pen } from './figures'
import { glow } from './landscape'

/** Ground shape and countdown use the locked endpoints, not moving actors. */
export function warning(c: Pen, h: ArenaHazard, tick: number, small: boolean) {
  const x = px(h.from), y = py(h.from), u = px(h.to), v = py(h.to)
  const angle = Math.atan2(v - y, u - x), r = h.radius * 40
  const length = Math.hypot(u - x, v - y)
  const remaining = Math.ceil((h.end - tick) / 12)
  const edge = remaining <= 2 ? '#ffb190' : '#f58367'
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  switch (h.shape) {
    case 'line':
      c.moveTo(0, -r)
      c.arc(length, 0, r, -Math.PI / 2, Math.PI / 2)
      c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
      break
    case 'circle':
      c.arc(length, 0, r, 0, tau)
      break
    case 'cone':
      c.moveTo(0, 0)
      c.arc(0, 0, r, -Math.PI / 4, Math.PI / 4)
      break
  }
  c.closePath()
  c.fillStyle = '#cf443734'
  c.fill()
  c.strokeStyle = '#140e14be'
  c.lineWidth = small ? 7 : 5
  c.stroke()
  c.strokeStyle = edge
  c.lineWidth = small ? 3.5 : 2.4
  c.setLineDash([12, 5])
  c.stroke()
  c.setLineDash([])
  if (h.shape === 'circle') {
    line(c, length - 10, 0, length + 10, 0, red, 3)
    line(c, length, -10, length, 10, red, 3)
    arc(c, length, 0, r - 6, edge, 3, 0, tau * (h.end - tick) / (h.end - h.start))
  } else {
    for (let a = 24; a < length; a += 48) {
      line(c, a - 7, -6, a, 0, edge, 2.5)
      line(c, a - 7, 6, a, 0, edge, 2.5)
    }
  }
  // Leave the middle of a crossing line for the player, who often
  // occupies that exact point on the first strike.
  const tip = h.shape === 'circle' ? length - r : h.white ? length * .69 : length * .5
  c.translate(tip, 0)
  if (h.white) {
    silhouette(c, 'M-19-12 L16 0-19 12-10 0Z', '#ffffff', '#22131a', 2)
  }
  c.restore()
  // Pin one clear beat count within the visible rectangle, including shots
  // that cross the complete width and end exactly on the boundary.
  const tx = Math.max(47, Math.min(753, x + Math.cos(angle) * tip))
  const ty = Math.max(17, Math.min(463, y + Math.sin(angle) * tip - (h.white ? 34 : 22)))
  if (h.white) legend(c, '反 · ' + remaining, tx, ty, '#ffffff', small ? 24 : 17)
  else legend(c, '!' + remaining, tx, ty, '#ffe4cd', small ? 22 : 16)
}

function lightBlade(c: Pen, len: number, back: boolean, t: number, trail: boolean, body: boolean) {
  const shade = back ? '#ffd888' : mint
  const depth = len * Math.min(1, .26 + t * 1.45)
  if (trail) {
    for (const k of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(depth * .43, k * (back ? 14 : 7), depth, 0)
      c.quadraticCurveTo(depth * .53, k * 2, 2, 0)
      c.fillStyle = shade + (back ? 'be' : '93')
      c.fill()
    }
    line(c, 0, 0, len, 0, shade + '8a', 1)
  }
  if (!body) return
  c.translate(depth, 0)
  silhouette(c, 'M5 0 L-8-3-37-2-37 2-8 3Z', pale, shade)
  line(c, -37, -6, -37, 6, ochre, 2)
  line(c, -38, 0, -48, 0, shade, 2)
  silhouette(c, 'M-48 0Q-56-6-70 0Q-61-2-54 3Z', back ? '#ff8766' : '#46d5b8')
}

function fork(c: Pen, len: number, seed: number) {
  c.beginPath()
  c.moveTo(0, 0)
  const parts = Math.max(4, Math.floor(len / 21))
  for (let i = 1; i < parts; i++) {
    const x = len * i / parts, y = Math.sin(i * 17 + seed) * 12
    c.lineTo(x, y)
    if (i % 3 === 2) {
      c.lineTo(x + 6, y * 1.8)
      c.lineTo(x + 22, y * 2.3)
      c.moveTo(x, y)
    }
  }
  c.lineTo(len, 0)
  c.strokeStyle = '#97beff6a'
  c.lineWidth = 8
  c.stroke()
  c.strokeStyle = '#edfbff'
  c.lineWidth = 2.4
  c.stroke()
  dot(c, len, 0, 4, '#ecedff')
}

function spray(c: Pen, budget: PaintBudget, n: number, phase: number, tone: string, radius = 42) {
  for (let i = 0; i < n && budget.take('particles'); i++) {
    const a = i * 2.4, distance = (radius - i % 4 * 5) * (.2 + phase)
    dot(c, Math.cos(a) * distance, Math.sin(a) * distance, 1 + i % 3 * .45, tone)
  }
}

export function technique(c: Pen, item: ArenaEffect, s: ArenaState, budget: PaintBudget, quiet: boolean) {
  const { from, to, kind, q, windup } = item
  const blade = !windup && (kind === '去' || kind === '回')
  const body = blade && budget.take('swords')
  const fx = budget.take('effects')
  if (!fx && !body) return
  const x = px(from), y = py(from), u = px(to), v = py(to)
  const length = Math.hypot(u - x, v - y)
  const heading = Math.atan2(v - y, u - x)
  const t = quiet ? .7 : (s.tick - item.start) / (item.end - item.start)
  const r = item.radius * 40
  const tone = q ? ochre : mint
  c.save()
  c.translate(x, y)
  c.rotate(heading)
  if (windup) {
    c.setLineDash([4, 7])
    line(c, 0, 0, length, 0, tone + 'ac', 2)
    c.setLineDash([])
    if (kind === '劈' || kind === '扫') {
      arc(c, 0, 0, r, ochre, 3, -1.83, 1.83)
      line(c, 0, 0, length * t, -12 + 14 * t, pale, 4)
    } else {
      arc(c, length, 0, 11, tone, 2)
      dot(c, length, 0, 3, pale)
    }
    c.restore()
    return
  }
  c.globalAlpha = quiet ? .95 : Math.max(.12, 1.35 - t * 1.3)
  switch (kind) {
    case '去': case '回':
      lightBlade(c, length, kind === '回', t, fx, body)
      break
    case '扫': case '劈': case '追': {
      if (r > 30) {
        const extent = Math.PI * 105 / 180
        c.beginPath()
        c.arc(0, 0, r, -extent, extent)
        c.quadraticCurveTo(r * 1.95, 0, Math.cos(extent) * r, -Math.sin(extent) * r)
        c.fillStyle = '#ffcc7c57'
        c.fill()
        arc(c, 0, 0, r, ochre, 4, -extent, extent)
      }
      if (kind !== '扫') {
        line(c, 0, 0, length, 0, '#f6c88478', 13)
        line(c, 0, 0, length, 0, pale, 3)
        c.translate(Math.min(length, r > 30 ? r : length), 0)
        c.rotate(-heading)
        line(c, -5, -77, 4, 12, '#ffca82', 7)
        line(c, -5, -85, 4, 19, pale, 2)
      }
      spray(c, budget, 14, t, ochre)
      break
    }
    case '霆': case '余': case '导雷':
      fork(c, length, item.start + (quiet ? 0 : Math.floor(t * 3)))
      c.translate(length, 0)
      spray(c, budget, 8, t, '#c2edff')
      break
    case '蛊': case '爆': case '残爆':
      c.translate(length, 0)
      glow(c, 0, 0, r, '#b3cf6490')
      for (let j = 0; j < 7; j++) {
        const a = j * tau / 7
        const radius = r * (kind === '蛊' ? .6 : .3 + t * .48)
        const tx = Math.cos(a) * radius, ty = Math.sin(a) * radius
        arc(c, tx, ty, .32 * r, '#d1ff9696', 2, a - 1.5, a + 1.5)
      }
      spray(c, budget, kind === '蛊' ? 10 : 23, t, '#ceef92', r * .9)
      break
    case '环': case '束': {
      const star = '#ced2ff'
      if (kind === '环') {
        if (q) c.translate(length, 0)
        const orbit = 100
        for (const slope of [-.55, .55]) {
          c.beginPath()
          c.ellipse(0, 0, orbit, 45, slope, 0, tau)
          c.strokeStyle = star + 'a8'
          c.lineWidth = 1.8
          c.stroke()
          c.save()
          c.rotate(slope)
          c.translate(Math.cos(t * tau) * orbit, Math.sin(t * tau) * 45)
          silhouette(c, 'M0-10 L3-3 10 0 3 3 0 10-3 3-10 0-3-3Z', pale)
          c.restore()
        }
      }
      if (!q || kind === '束') {
        line(c, 0, 0, length, 0, '#b9bfff8a', kind === '束' ? 10 : 4)
        line(c, 0, 0, length, 0, pale, 1.8)
      }
      break
    }
    case '护': case '护弧':
      arc(c, 0, 0, r, mint, 5, -1.3, 1.3)
      arc(c, 0, 0, r + 7, pale, 1.8, -.82, .82)
      break
    case '神':
      line(c, 0, 0, length, 0, ochre, 3)
      c.translate(length, 0)
      glow(c, 0, 0, r, '#ffdc7d96')
      arc(c, 0, 0, r, ochre, 2)
      for (let i = 0; i < 8; i++) {
        c.rotate(tau / 8)
        line(c, r - 8, 0, r + 8, 0, pale, 2)
      }
      spray(c, budget, 25, t, pale, r)
      break
    default: {
      const tint = kind === '来' ? red : mint
      line(c, 0, 0, length, 0, tint + '5c', 11)
      line(c, 0, 0, length, 0, tint, 2)
      c.translate(length, 0)
      spray(c, budget, 10, t, tint)
    }
  }
  c.restore()
}
