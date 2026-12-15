import type { ArenaEffect } from '../../engine/towerInk/types'
import type { PaintBudget } from './clock'
import { arc, dot, line, mint, ochre, pale, silhouette, tau, type Pen } from './figures'
import type { View } from './view'

// Brush shapes are keyed by static paths in figures.ts. The broad stroke is
// the watercolour body; an unbroken hairline is the actual line of travel.
const glint = 'M-12 0Q-2-1 0-13Q1-1 13 0Q1 2 0 13Q-1 1-12 0Z'
const sword = 'M7 0L-4-4-42-2-44 0-42 2-4 4Z M-44-7L-40-4-40 4-44 7-42 1-55 1-55-1-42-1Z'
const bloom = 'M0 0C-18-18-13-37 0-55C12-38 19-22 0 0ZM0-6Q-4-27 0-44Q4-28 0-6Z'
const venomPetal = 'M0 0C-14-19-31-16-31-34Q-14-33 0-56Q12-38 12-22Q30-19 35-8Q17-15 0 0Z'

// The first painted beat may coincide with the hit stop. Start a short
// distance into the stroke so the pommel never trails behind the wielder.
export function flight(length: number, age: number, quiet: boolean) {
  if (quiet || age >= 1 / 1.65) return length
  const launch = Math.min(.74 * length, 65 + length * .14)
  return length - (length - launch) * (1 - age * 1.65) ** 3
}

function divided(c: Pen, budget: PaintBudget, length: number, age: number, deep: boolean, quiet: boolean) {
  const tone = deep ? '#dfc3ff' : mint
  const head = flight(length, age, quiet)
  const span = Math.min(1, head / 72)
  const bend = Math.min(deep ? 64 : 33, head * .27) * (deep ? -1 : 1)
  // Curved tail, straight blade. The target is the *end* of the stroke;
  // a second ghost slash resolves from the opposite side of the same mark.
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(head * .52, bend, head, 0)
  c.quadraticCurveTo(head * .55, bend - 19 * span, 0, 0)
  c.fillStyle = deep ? '#b194f790' : '#6cf5d579'
  c.fill()
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(head * .52, bend, head, 0)
  c.strokeStyle = tone
  c.lineWidth = deep ? 3 : 2
  c.stroke()
  c.translate(head, 0)
  c.rotate(-Math.atan2(bend * 1.8, Math.max(head, 28)))
  if (span > 0 && budget.take('swords')) {
    c.save()
    c.scale(span, span)
    c.translate(-7, 0)
    silhouette(c, sword, deep ? '#3d305b' : '#ecfff4', tone, 1.8)
    line(c, -40, 0, 1, 0, deep ? '#f5eaff' : '#2a7974', 1.1)
    dot(c, -43, 0, 2.8, ochre)
    c.restore()
  }
  if (deep) {
    c.rotate(-.77)
    silhouette(c, 'M-32 3Q-3-9 36-1Q-7-2-32 3Z', pale)
    silhouette(c, glint, pale)
  }
}

function chain(c: Pen, length: number, seed: number, age: number, quiet: boolean) {
  // Fixed forks: no per-frame random jitter, no white arrowhead like a parry.
  const count = Math.max(4, Math.min(17, Math.floor(length / 14)))
  const spread = Math.min(16, length * .26)
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 1; i < count; i++) {
    const x = i * length / count
    const y = Math.sin(i * 73 + seed) * spread
    c.lineTo(x, y)
    if (i % 4 === 2) {
      c.lineTo(x - 3, y * 1.6)
      c.lineTo(x + 17, y * 2.55)
      c.moveTo(x, y)
    }
  }
  c.lineTo(length, 0)
  c.lineWidth = quiet ? 9 : 13 - age * 6
  c.strokeStyle = '#4e8dff72'
  c.stroke()
  c.lineWidth = 5
  c.strokeStyle = '#6dcfffdf'
  c.stroke()
  c.lineWidth = 2
  c.strokeStyle = '#f3ffff'
  c.stroke()
  c.translate(length, 0)
  c.rotate(-.25)
  if (!quiet) {
    dot(c, 0, 0, 16, '#75b7ff4a')
    arc(c, 0, 0, 5 + age * 19, '#b6e7ffb0', 1.3, .58, 4.72)
  }
  silhouette(c, glint, '#e8f9ff')
}

function venom(c: Pen, r: number, t: number, burst: boolean, accent: boolean) {
  // Neighbouring bursts keep their centres and exact radius without
  // washing the same patch of water lavender five times.
  if (!accent) {
    c.rotate(t * .4)
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3)
      arc(c, 0, 0, r, '#debbff9c', 1.5, .3, .68)
      if (burst) line(c, 6, 1, 14 + t * 9, 0, '#ffdafaaf', 2)
    }
    dot(c, 0, 0, burst ? 3.4 : 2.6, '#f4d3ff')
    return
  }
  // Scalloped edge and a broken purple lotus, unlike a red damage circle.
  dot(c, 0, 0, r, burst ? '#8e42d12b' : '#61215c38')
  const grow = burst ? .25 + .72 * (1 - (1 - t) ** 3) : .87 + .08 * Math.sin(t * tau)
  c.save()
  c.rotate(t * (burst ? .72 : .27))
  c.scale(r * grow / 56, r * grow / 56)
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5)
    silhouette(c, burst ? bloom : venomPetal, burst ? '#e4a8ff91' : '#a372e139', '#c99aff9d', 1.1)
    arc(c, 0, 0, 53, burst ? '#f4d9ff' : '#cdadff', 1.4, .16, .68)
  }
  c.restore()
  if (burst) {
    c.rotate(t * .39)
    for (let i = 0; i < 7; i++) {
      c.rotate(tau / 7)
      line(c, r * grow * .68, 2, r * grow, 0, '#f4c7ff', 2.2)
    }
    silhouette(c, glint, pale)
  }
}

function bell(c: Pen, r: number, t: number) {
  const edge = r * (.3 + .7 * (1 - (1 - t) ** 3))
  c.save()
  c.translate(0, -20)
  c.scale(1.16, 1.16)
  silhouette(c, 'M-30 7Q-22 4-21-22Q-20-39-6-41A6 6 0 1 1 6-41Q20-39 21-22Q22 4 30 7L31 12Q0 18-31 12Z',
    '#ffca5b31', '#ffd87b', 2.2)
  silhouette(c, 'M-21-24Q0-21 21-24M-23-8Q0-4 23-8M-26 4Q0 8 26 4', '#f2bc573b', '#fff4b4')
  dot(c, 0, 19, 3.5, ochre)
  c.restore()
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6)
    arc(c, 0, 0, edge, '#ffce75d6', 5, .09, .95)
    arc(c, 0, 0, edge * .84, '#ffedbfa6', 1.5, .27, 1.32)
    line(c, edge - 3, 0, edge + 6, 0, pale, 2)
  }
}

function cleave(c: Pen, budget: PaintBudget, length: number, t: number) {
  line(c, 0, 0, length, 0, '#ffbe6c9f', 13)
  c.translate(length, 0)
  c.rotate(-.88)
  const size = .83 + t * .25
  c.scale(size, size)
  c.translate(64 * (1 - Math.min(1, 2 * t)), 0)
  if (budget.take('swords')) {
    silhouette(c, 'M-25 0L10-16L120-10L142 0L126 8L7 15Z M123-24L141 0L123 24L156 3L184 3V-3H156Z',
      '#bd682fc9', '#ffe590', 3)
    silhouette(c, 'M-19 0L121 0L125 7L10 12Z M0-7L82-7L13-3Z', '#fff8c9')
    line(c, 23, -5, 108, -4, '#ffe398', 1.5)
  }
  for (let i = 0; i < 3; i++) {
    line(c, 6, 2, -22 - i * 6, 18 + i * 14, ochre, 2)
    line(c, 6, -2, -22 - i * 6, -18 - i * 14, ochre, 2)
  }
}

function starRain(c: Pen, budget: PaintBudget, t: number, r: number) {
  arc(c, 0, 0, r, '#cbbfff9f', 1.5, -.52, 4.56)
  arc(c, 0, 0, .87 * r, '#f2db96a1', 2, 1.18, 6.17)
  c.rotate(.17)
  for (let i = -1; i <= 1 && budget.take('swords'); i++) {
    const dy = Math.min(1, t * 1.96) * 95 - 95
    const dx = i * Math.min(38, r * .45)
    line(c, dx, dy - 91, dx, dy, '#ccbcff5e', 8)
    c.save()
    c.translate(dx, dy - Math.abs(i) * 18)
    c.rotate(Math.PI / 2)
    silhouette(c, sword, '#fff5c9', '#cabadf', 1.5)
    silhouette(c, glint, pale)
    c.restore()
  }
}

function jade(c: Pen, t: number, quiet: boolean) {
  c.translate(0, -13)
  c.rotate(quiet ? 0 : t * .44)
  c.scale(.9 - .26 * t, .9 - .26 * t)
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5)
    silhouette(c, bloom, '#6ef0bc72', mint, 1.3)
    dot(c, 0, -55, 2.3, pale)
  }
}

/** Only confirmed world anchors reach this brush; no inferred damage or neighbours. */
export function sigil(view: View, c: Pen, fx: ArenaEffect, budget: PaintBudget, quiet: boolean, time: number, accent: boolean) {
  const x = view.px(fx.from), y = view.py(fx.from), u = view.px(fx.to), v = view.py(fx.to)
  const t = quiet ? .65 : Math.min(1, Math.max(0, (time - fx.start) / (fx.end - fx.start)))
  const r = Math.max(4, fx.radius * 40)
  c.save()
  c.globalAlpha = quiet ? .95 : Math.max(.14, Math.min(1, (1 - t) * (fx.kind === '毒雾' ? 6 : 2.4)))
  const fixed = fx.kind === '毒雾' || fx.kind === '毒爆' || fx.kind === '星阵' ||
    fx.kind === '回元' || fx.kind === '金钟' || fx.kind === '拾珠'
  if (fixed) c.translate(u, v)
  else {
    c.translate(x, y)
    c.rotate(Math.atan2(v - y, u - x))
  }
  switch (fx.kind) {
    case '分剑': case '虚空剑': divided(c, budget, Math.hypot(u - x, v - y), t, fx.kind === '虚空剑', quiet); break
    case '链雷': chain(c, Math.hypot(u - x, v - y), fx.start, t, quiet); break
    case '毒雾': case '毒爆': venom(c, r, t, fx.kind === '毒爆', accent); break
    case '金钟': bell(c, r, t); break
    case '巨刃': cleave(c, budget, Math.hypot(u - x, v - y), t); break
    case '星阵': starRain(c, budget, t, r); break
    case '回元': jade(c, t, quiet); break
    case '星环': case '余势': {
      const len = Math.hypot(u - x, v - y)
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(.57 * len, Math.min(45, len * .35), len, 0)
      c.quadraticCurveTo(.46 * len, Math.min(41, len * .27), 0, 0)
      c.fillStyle = fx.kind === '余势' ? '#90efcee0' : '#cec6ffe8'
      c.fill()
      c.translate(len, 0)
      silhouette(c, glint, pale)
      break
    }
    case '拾珠':
      arc(c, 0, -5, 16 + t * 22, '#fcdfa5d8', 2, -1.12, 2.65)
      arc(c, 0, -5, 18 + t * 20, mint, 2, 2.86, 4.18)
      break
  }
  c.restore()
}
