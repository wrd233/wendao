import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import { hit } from './defenseDamage.ts'
import { copyPoint, fx, linked, nearer, random, seconds, specFor, squared, TICKS } from './defenseField.ts'
import type { Ally, Defense, Enemy, Point, Tower } from './defenseTypes.ts'

export function makeAlly(kind: Ally['kind'], at: Point, id: number, slot = 0, pad = -1): Ally {
  const hp = kind === 'hero' ? 360 : 134
  return { ...copyPoint(at), id, kind, pad, slot, home: copyPoint(at), hp, maxHp: hp, shield: 0,
    respawn: 0, life: kind === 'clone' ? seconds(12) : 0, target: null, attack: 0, charge: 0, idle: 0 }
}

function health(g: Defense, t: Tower) {
  return Math.round((specFor(t).hp ?? 105) * (g.talents.camp ? 1.25 : 1))
}

function position(a: Ally, p: Point) {
  // Small offsets make the three silhouettes legible without changing the rally point.
  a.home = { x: Math.min(1000, Math.max(0, p.x + [0, -16, 16][a.slot])),
    y: Math.min(750, Math.max(0, p.y + [-12, 9, 9][a.slot])) }
}

export function station(g: Defense, t: Tower) {
  for (let slot = 0; slot < 3; slot++) {
    const a = makeAlly('guard', t, ++g.serial, slot, t.pad)
    a.maxHp = a.hp = health(g, t)
    position(a, t.rally)
    g.allies.push(a)
  }
}

export function summonClones(g: Defense, at: Point) {
  for (let slot = 0; slot < (g.talents.seal >= 2 ? 3 : 2); slot++) {
    const a = makeAlly('clone', at, ++g.serial, slot)
    position(a, at)
    g.allies.push(a)
  }
  g.cloneCd = seconds(16)
  g.stats.clones++
  fx(g, 'clone', at, at)
}

export function recall(g: Defense, a: Ally) {
  for (const e of g.enemies) if (e.blockedBy === a.id) e.blockedBy = null
  a.target = null
}

export function moveFlag(g: Defense, t: Tower, at: Point) {
  t.rally = at
  for (const a of g.allies) {
    if (a.pad !== t.pad) continue
    recall(g, a)
    position(a, at)
  }
  g.stats.rallies++
}

export function upgradeGuards(g: Defense, t: Tower) {
  for (const a of g.allies) {
    if (a.pad !== t.pad) continue
    const hp = health(g, t)
    if (!a.respawn) a.hp += hp - a.maxHp
    a.maxHp = hp
  }
}

function walk(a: Ally, to: Point, speed: number) {
  const dist = Math.sqrt(squared(a, to))
  if (!dist) return
  const scale = Math.min(1, speed / (dist * TICKS))
  a.x += (to.x - a.x) * scale
  a.y += (to.y - a.y) * scale
}

function intercept(g: Defense, a: Ally, t?: Tower) {
  const radius = a.kind === 'hero' ? 92 : t?.branch === 0 ? 86 : 60
  let target: Enemy | undefined
  let best = Infinity
  for (const e of g.enemies) {
    if (e.hp <= 0 || e.kind === 'crow' || e.hidden || !nearer(e, a.home, radius)) continue
    // Split the line first, then gang up on a lone elite. No invisible
    // blocking: the actual actor must close to contact before the foe stops.
    if (e.id === a.target && e.blockedBy === a.id) return e
    const score = squared(a, e) + (e.blockedBy !== null ? 50000 : 0)
      - (t?.branch === 1 && e.kind === 'summoner' ? 16000 : 0)
    if (score < best) { target = e; best = score }
  }
  return target
}

function strike(g: Defense, a: Ally, e: Enemy, t?: Tower) {
  const stats = t && specFor(t)
  let damage = stats?.damage ?? (a.kind === 'hero' ? 30 : 15)
  a.attack = seconds(stats?.interval ?? .75)
  if (t) {
    if (g.talents.camp >= 3) damage *= 1.25
    if (linked(g, t.pad, 'blade')) damage *= 1.25
    if (t.branch === 1 && (e.kind === 'summoner' || e.hp < e.maxHp * .4)) damage *= 2
  }
  fx(g, 'hit', a, e, Math.round(damage))
  hit(g, e, damage)
  if (a.kind !== 'hero') return
  a.charge += 20
  if (a.charge < 100) return
  a.charge = 0
  g.stats.slashes++
  fx(g, 'slash', a, e, 74)
  for (const foe of g.enemies) if (foe.kind !== 'crow' && nearer(foe, a, 105)) hit(g, foe, 74)
}

function revive(g: Defense, a: Ally, t?: Tower) {
  const at = t ?? g.map.paths[0].at(-1)!
  a.x = at.x
  a.y = at.y
  if (!t) a.home = copyPoint(at)
  a.hp = a.maxHp
  if (t && linked(g, t.pad, 'frost')) a.shield = Math.round(a.maxHp * .3)
  g.stats.resurrections++
  fx(g, 'summon', at, a)
}

export function runAllies(g: Defense) {
  for (let i = 0; i < g.allies.length; i++) {
    const a = g.allies[i]
    const t = a.pad >= 0 ? g.towers.find(tower => tower.pad === a.pad) : undefined
    if (a.respawn) {
      if (!--a.respawn) revive(g, a, t)
      continue
    }
    if (a.attack) a.attack--
    if (t?.sealed) { recall(g, a); continue }
    if (t?.branch === 0 && !(g.tick % TICKS)) a.hp = Math.min(a.maxHp, a.hp + 12)
    if (a.kind === 'hero' && ++a.idle >= seconds(3)) a.hp = Math.min(a.maxHp, a.hp + 1)
    const e = g.enemies.length ? intercept(g, a, t) : undefined
    if (a.target !== null && e?.id !== a.target) recall(g, a)
    if (!e) {
      walk(a, a.home, 160)
      if (a.kind === 'clone' && g.talents.seal >= 2 && !a.attack) {
        const foe = g.enemies.find(f => f.hp > 0 && !f.hidden && f.kind !== 'crow' && nearer(a, f, 140))
        if (foe) { fx(g, 'sword', a, foe, 15); hit(g, foe, 15); a.attack = seconds(.9) }
      }
      continue
    }
    a.target = e.id
    if (!nearer(a, e, 33)) { walk(a, e, 200); continue }
    if (e.blockedBy === null) {
      e.blockedBy = a.id
      g.stats.blocks++
      if (a.kind === 'clone') g.stats.cloneBlocks++
    }
    a.idle = 0
    if (!a.attack) strike(g, a, e, t)
  }
}

// A summon participates in exactly 240 beats; at t=12.000 it is already gone.
export function expireClones(g: Defense) {
  for (let i = g.allies.length - 1; i >= 0; i--) {
    const a = g.allies[i]
    if (a.kind === 'clone' && (!a.hp || --a.life === 0)) {
      recall(g, a)
      g.allies.splice(i, 1)
    }
  }
}

function wound(g: Defense, a: Ally, e: Enemy, power: number) {
  const t = a.pad < 0 ? undefined : g.towers.find(tower => tower.pad === a.pad)
  if (t?.branch === 1 && random(g) < .46) return
  if (t?.branch === 0) {
    power *= .48
    hit(g, e, power * .8, true)
  }
  if (t && linked(g, t.pad, 'frost')) e.slow = Math.max(e.slow, seconds(1.6))
  const loss = Math.round(power)
  const shield = Math.min(a.shield, loss)
  a.shield -= shield
  a.hp = Math.max(0, a.hp - loss + shield)
  a.idle = 0
  fx(g, 'hit', e, a, loss)
  if (a.hp > 0) return
  recall(g, a)
  if (a.kind !== 'clone') a.respawn = seconds(a.kind === 'hero' ? 10 : g.talents.camp >= 2 ? 6 : 8)
  fx(g, 'death', a, a)
}

export function counter(g: Defense, e: Enemy) {
  if (e.blockedBy === null) return false
  const a = g.allies.find(u => u.id === e.blockedBy)
  if (!a || !a.hp || a.target !== e.id || !nearer(a, e, 36)) { e.blockedBy = null; return false }
  if (e.attack || e.hex) return true
  e.attack = seconds(1.1)
  const power = MONSTERS[e.kind].damage
  if (e.kind === 'bomber') {
    for (const ally of g.allies) if (ally.hp > 0 && nearer(e, ally, 92)) wound(g, ally, e, power)
    for (const t of g.towers) if (nearer(t, e, 130)) t.sealed = Math.max(t.sealed, seconds(2))
    e.hp = 0
    fx(g, 'cannon', e, e, power)
  } else wound(g, a, e, power)
  return true
}
