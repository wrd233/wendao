import type { View } from './view'
import type { ArenaEffect, ArenaHazard, ArenaState } from '../../engine/towerInk/types'
import type { PaintBudget } from './clock'
import { arc, dot, legend, line, mint, ochre, pale, red, silhouette, tau, type Pen } from './figures'
import { overlaps, type Box } from './badges'
import { signal } from './signal'
import { glow } from './landscape'

/** Ground shape and countdown use the locked endpoints, not moving actors. */
export function warning(view: View, c: Pen, h: ArenaHazard, s: ArenaState, small: boolean, occupied: Box[], budget: PaintBudget) {
  const tick = s.tick
  const { px, py } = view
  const x = px(h.from), y = py(h.from), u = px(h.to), v = py(h.to)
  const angle = Math.atan2(v - y, u - x), r = h.radius * 40
  const length = Math.hypot(u - x, v - y)
  const remaining = (h.end - tick) / (h.end - h.start)
  const call = signal(s, h)
  const edge = call.hot ? '#ffb190' : '#f58367'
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
    if (h.barrage) {
      for (let n = 0; n < 12; n++) {
        c.rotate(tau / 12)
        line(c, r, 0, r + 27, 0, red, 3)
        line(c, r + 27, 0, r + 19, 5, pale, 1.5)
        line(c, r + 27, 0, r + 19, -5, pale, 1.5)
      }
    }
  } else {
    for (let a = 24; a < length; a += 48) {
      line(c, a - 7, -6, a, 0, edge, 2.5)
      line(c, a - 7, 6, a, 0, edge, 2.5)
    }
  }
  c.restore()
  // Keep one white point clear of both faces, even on the rotated field.
  const places = h.shape === 'circle' ? [length - r, length + r]
    : [.69, .30, .81, .18, .5].map(t => length * t)
  let marked = false
  const size = small ? 22 : 16
  for (const tip of places) {
    const a = x + Math.cos(angle) * tip, b = y + Math.sin(angle) * tip
    const tx = Math.max(42, Math.min(view.width - 42, a))
    const ty = Math.max(24, Math.min(view.height - 18, b - (h.white ? 37 : 23)))
    const box = { x: tx, y: ty + 12, w: 34, h: 32 }
    if (occupied.some(item => overlaps(item, box))) continue
    occupied.push(box)
    marked = true
    if (h.white) {
      c.save()
      c.translate(a, b)
      c.rotate(angle)
      silhouette(c, 'M-19-12 L16 0-19 12-10 0Z', '#ffffff', '#22131a', 2)
      c.restore()
    }
    const tone = h.white ? '#ffffff' : '#ffe4cd'
    if (budget.take('labels')) legend(c, call.mark, tx, ty, tone, size)
    const row = ty + size * .7
    line(c, tx - 21, row, tx + 21, row, '#17151b', 5)
    line(c, tx - 20 * remaining, row, tx + 20 * remaining, row, tone, 2.5)
    break
  }
  if (!marked && h.white) {
    // A crowded volley must not suppress the parry symbol.
    const a = x + Math.cos(angle) * length * .69, b = y + Math.sin(angle) * length * .69
    occupied.push({ x: a, y: b, w: 20, h: 20 })
    c.save()
    c.translate(a, b)
    c.rotate(angle)
    silhouette(c, 'M-19-12 L16 0-19 12-10 0Z', '#ffffff', '#22131a', 2)
    c.restore()
  }
}

function lightBlade(c: Pen, len: number, back: boolean, t: number, trail: boolean, body: boolean) {
  const shade = back ? '#ffd888' : mint
  const sweep = Math.min(1, t * 1.58)
  const depth = len * (1 - .78 * (1 - sweep) ** 2)
  const heel = len * Math.max(0, t - .23) ** 2
  const curl = (back ? -1 : 1) * Math.sin(sweep * Math.PI) * Math.min(21, len * .15)
  if (trail) {
    for (const k of [-1, 1]) {
      c.beginPath()
      c.moveTo(heel, 0)
      c.quadraticCurveTo((heel + depth) * .47, curl + k * (back ? 16 : 10), depth, 0)
      c.quadraticCurveTo((heel + depth) * .55, curl + k * 2, heel, 0)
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

function fork(c: Pen, len: number, seed: number, t: number) {
  c.beginPath()
  c.moveTo(0, 0)
  const parts = Math.max(4, Math.floor(len / 21))
  for (let i = 1; i < parts; i++) {
    const x = len * i / parts, y = Math.sin(i * 17 + seed + t * 4.7) * (13 - t * 5)
    c.lineTo(x, y)
    if (i % 3 === 2) {
      c.lineTo(x + 6, y * 1.8)
      c.lineTo(x + 22, y * 2.3)
      c.moveTo(x, y)
    }
  }
  c.lineTo(len, 0)
  c.strokeStyle = '#97beff6a'
  c.lineWidth = 11 - t * 7
  c.stroke()
  c.strokeStyle = '#edfbff'
  c.lineWidth = 2.4
  c.stroke()
  dot(c, len, 0, 4, '#ecedff')
  const bolt = Math.min(len, len * (t * 1.8 + .13))
  line(c, Math.max(0, bolt - 35), 0, bolt, 0, '#b9e5ff88', 3)
}

function spray(c: Pen, budget: PaintBudget, n: number, phase: number, tone: string, radius = 42) {
  for (let i = 0; i < n && budget.take('particles'); i++) {
    const a = i * 2.4, distance = (radius - i % 4 * 5) * (.2 + phase)
    dot(c, Math.cos(a) * distance, Math.sin(a) * distance, 1 + i % 3 * .45, tone)
  }
}

export function technique(view: View, c: Pen, item: ArenaEffect, s: ArenaState, budget: PaintBudget, quiet: boolean, time = s.tick) {
  const { px, py } = view
  const { from, to, kind, q, windup } = item
  const blade = !windup && (kind === '去' || kind === '回')
  const body = blade && budget.take('swords')
  const fx = budget.take('effects')
  if (!fx && !body) return
  const x = px(from), y = py(from), u = px(to), v = py(to)
  const length = Math.hypot(u - x, v - y)
  const heading = Math.atan2(v - y, u - x)
  // Only decorative strokes use brush time. Wind-up length remains a true tell.
  const t = quiet ? .7 : Math.max(0, ((windup ? s.tick : time) - item.start) / (item.end - item.start))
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
        const extent = q ? Math.PI / 2 : (s.setup.formTraits?.melee.arc ?? Math.PI * 210 / 180) / 2
        const edge = extent * (1 - 1.82 * (1 - Math.min(1, t * 1.85)) ** 2)
        const tail = Math.max(-extent, edge - 2.1 - .95 * Math.sin(t * Math.PI))
        // A fine outline keeps the full sweep legible while the brighter edge
        // opens, carves through the marked reach and thins to a crescent.
        arc(c, 0, 0, r, '#ffe2a19b', 1.8, -extent, extent)
        c.beginPath()
        c.arc(0, 0, r, tail, edge)
        c.arc(0, 0, r * (.67 + t * .25), edge, tail, true)
        c.fillStyle = '#ffcc7c57'
        c.fill()
        arc(c, 0, 0, r, ochre, 4, tail, edge)
        arc(c, 0, 0, r - 5, pale, 2, Math.max(tail, edge - .72), edge)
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
      fork(c, length, item.start, t)
      c.translate(length, 0)
      spray(c, budget, 8, t, '#c2edff')
      break
    case '蛊': case '爆': case '残爆':
      if (length > 1) {
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(length * .45, 37 * (1 - t), length, 0)
        c.quadraticCurveTo(length * .6, -12 * (1 - t), 0, 0)
        c.fillStyle = '#cef68769'
        c.fill()
      }
      c.translate(length, 0)
      glow(c, 0, 0, r, '#b3cf6490')
      for (let j = 0; j < 7; j++) {
        const a = j * tau / 7 + t * 2.7
        const radius = r * (kind === '蛊' ? .54 + .11 * Math.sin(t * tau + j) : .3 + t * .48)
        const tx = Math.cos(a) * radius, ty = Math.sin(a) * radius
        arc(c, tx, ty, .30 * r, '#d1ff9696', 2, a - 1.5, a + 1.5)
        arc(c, tx, ty, .34 * r, '#eaffb0ca', 1.5, a - .3, a + 1.25)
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
          const phase = t * tau + (slope > 0 ? Math.PI : 0)
          c.beginPath()
          c.ellipse(0, 0, orbit, 45, slope, phase - 1.46, phase)
          c.strokeStyle = '#dcdaffdb'
          c.lineWidth = 4
          c.stroke()
          c.save()
          c.rotate(slope)
          c.translate(Math.cos(phase) * orbit, Math.sin(phase) * 45)
          c.rotate(phase)
          silhouette(c, 'M0-10 L3-3 10 0 3 3 0 10-3 3-10 0-3-3Z', pale)
          c.restore()
        }
      }
      if (!q || kind === '束') {
        line(c, 0, 0, length, 0, '#b9bfff8a', kind === '束' ? 10 : 4)
        line(c, 0, 0, length, 0, pale, 1.8)
        const gleam = length * (1 - (1 - t) ** 3)
        line(c, Math.max(0, gleam - 64), 0, gleam, 0, '#ebe4ffbf', 5)
        c.translate(gleam, 0)
        silhouette(c, 'M0-12L3-2L14 0L3 2L0 12L-3 2L-14 0L-3-2Z', pale)
      }
      break
    }
    case '怒': case '散': {
      const hue = kind === '怒' ? red : ochre
      const radius = r * (.65 + t * 1.5)
      arc(c, 0, 0, radius, hue, 3)
      arc(c, 0, 0, radius + 12, hue, 1.2)
      for (let i = 0; i < 12; i++) {
        c.rotate(tau / 12)
        line(c, radius - 5, -4, radius + 11, 0, pale, 1.7)
      }
      spray(c, budget, 20, t, hue, r)
      break
    }
    case '闪': case '极闪': case '化解': {
      const tint = kind === '化解' ? ochre : mint
      c.beginPath()
      c.moveTo(0, -4)
      c.quadraticCurveTo(length / 3, 26, length, 0)
      c.quadraticCurveTo(length / 3, 4, 0, -4)
      c.fillStyle = tint + 'c0'
      c.fill()
      line(c, 0, 0, length, 0, pale, 2)
      if (kind !== '闪') {
        if (kind === '化解') {
          c.save()
          c.rotate(Math.PI * .25)
          const n = 24 + 30 * (1 - t) ** 2
          line(c, -n, 0, n, 0, ochre, 6)
          line(c, -n, 0, n, 0, pale, 2)
          line(c, 0, -n, 0, n, pale, 3)
          c.restore()
        }
        c.translate(length, 0)
        arc(c, 0, 0, 16 + t * 50, pale, 3, -1.7, 1.7)
        arc(c, 0, 0, 21 + t * 50, tint, 1.8, -1.42, 1.42)
        spray(c, budget, 18, t, tint, 78)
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
