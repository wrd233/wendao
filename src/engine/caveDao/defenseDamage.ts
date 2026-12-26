import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import type { Ally, Defense, Enemy, Fire, Point, Tower } from './defenseTypes.ts'
import { adjacent, boss, copyPoint, flying, freeze, fx, nearer, nearestTowers, onIce, random, seconds, towerRange } from './defenseField.ts'
import { spawn } from './defenseWaves.ts'

export function hurt(g: Defense, a: Ally, from: Point, loss: number) {
  if (a.hp <= 0) return
  const shield = Math.min(a.shield, loss)
  a.shield -= shield
  a.hp = Math.max(0, a.hp - loss + shield)
  a.idle = 0
  fx(g, 'hit', from, a, loss)
  if (a.hp > 0) return
  for (const enemy of g.enemies) if (enemy.blockedBy === a.id) enemy.blockedBy = null
  a.target = null
  if (a.kind !== 'clone') a.respawn = seconds(a.kind === 'hero' ? 10 : g.talents.camp >= 2 ? 6 : 8)
  fx(g, 'death', a, a)
}

/** Only direct attacks pass a source. A tower has no HP, so its reflection
 * interrupts firing instead. AoE and damage over time bypass the mirror. */
export function hit(g: Defense, e: Enemy, raw: number, magic = false, pierce = 0, source?: Tower | Ally) {
  if (e.hp <= 0 || (e.dug && e.hidden)) return
  const spec = MONSTERS[e.kind]
  const armor = magic ? spec.resist - (e.exposed ? .35 : 0) - (onIce(g, e) ? .25 : 0) : spec.armor
  const damage = Math.max(1, Math.round(raw * (1 - Math.max(0, armor - pierce))))
  if (magic && spec.armor >= .5) g.stats.armorHits++
  if (source && e.mirror) {
    const reflected = Math.round(damage * .3)
    if ('hp' in source) hurt(g, source, e, reflected)
    else { source.attack += Math.ceil(reflected / 5); fx(g, 'chain', e, source, reflected) }
  }
  const absorbed = Math.min(e.shield, damage)
  e.shield -= absorbed
  e.hp = Math.max(0, e.hp - damage + absorbed)
  if (e.kind === 'boss_venom') {
    while (e.phase < 4 && e.hp <= e.maxHp * (3 - e.phase) / 4) {
      e.phase++
      for (let j = 0; j < 3; j++) spawn(g, 'mite', e.path, e)
      hazard(g, e, 'venom')
    }
  }
  if (e.hp > 0) {
    if (e.kind === 'burrower' && !e.dug && e.hp <= e.maxHp * .6) {
      e.dug = true
      e.hidden = seconds(2.5)
      e.blockedBy = null
      e.root = e.hex = e.stun = e.slow = 0
    }
    return
  }
  if (e.kind === 'splitter') for (let j = 0; j < 2; j++) spawn(g, 'mite', e.path, e)
  if (e.kind === 'frost_wraith') freeze(g, e, nearestTowers(g, e)[0], 2.5)
  g.stats.kills++
  if (boss(e)) g.stats.bossKills++
  if (flying(e)) g.stats.airKills++
  const spring = g.towers.some(t => t.kind === 'array' && !t.sealed && t.branch === 1 && nearer(t, e, towerRange(g, t)))
  const bounty = e.minion ? 0 : Math.round(spec.bounty * (spring ? 1.3 : 1)) + e.stolen * 2
  g.qi += bounty
  fx(g, 'death', e, e, bounty)
}

export function hazard(g: Defense, p: Point, kind: NonNullable<Fire['hazard']>) {
  g.fires.push({ ...copyPoint(p), hazard: kind, life: seconds(4), damage: 0, radius: kind === 'ember' ? 85 : 112 })
}

function applyHazard(g: Defense, f: Fire) {
  if (f.hazard !== 'venom') {
    for (const a of g.allies) if (a.kind === 'guard' && nearer(f, a, f.radius)) hurt(g, a, f, 24)
  }
  for (const e of g.enemies) {
    if (!e.hp || !nearer(f, e, f.radius)) continue
    if (f.hazard === 'venom') e.hp = Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp * .012))
    if (f.hazard === 'lava' && !boss(e) && !flying(e)) hit(g, e, 38, true, 1)
  }
}

export function terrainTick(g: Defense) {
  const land = g.map.terrain
  if (g.thunderCd) g.thunderCd--
  if (land.kind === 'caldera' && g.tick % seconds(18) === 0) {
    for (const p of land.sites) hazard(g, p, 'lava')
  }
  if (land.kind !== 'frost') return
  if (g.tick % seconds(22) === 0) {
    const edge = g.towers.filter(t => !t.sealed && !adjacent(g, t.pad, 'cannon').length)
      .sort((a,b) => Math.abs(b.y - 375) - Math.abs(a.y - 375))
    freeze(g, land.sites[0], edge[Math.floor(random(g) * Math.ceil(edge.length / 2))], 4)
  }
  for (const t of g.towers) {
    if (t.frozen && ((g.hero.hp && nearer(t, g.hero, 180)) ||
      g.towers.some(c => c.kind === 'cannon' && !c.sealed && nearer(c, t, 240)))) {
      if (t.sealed === t.frozen) t.sealed--
      t.frozen--
    }
  }
}

export function castThunder(g: Defense) {
  if (g.map.terrain.kind !== 'dragon' || g.qi < 80 || g.thunderCd) return false
  g.qi -= 80
  g.thunderCd = seconds(35)
  for (const t of g.towers) t.sealed = t.frozen = 0
  for (const e of g.enemies.slice()) {
    hit(g, e, 360, true)
    fx(g, 'thunder', g.map.terrain.eye, e, 360)
  }
  return true
}

function scorch(g: Defense, p: Point, radius: number, damage: number) {
  for (const e of g.enemies) {
    if (flying(e) || e.hp <= 0 || !nearer(p, e, radius)) continue
    hit(g, e, damage, true)
    e.burn = seconds(1)
    g.stats.burns++
  }
}

export function ignite(g: Defense, p: Point, radius: number, damage: number) {
  const fire: Fire = { ...copyPoint(p), radius, life: seconds(4), damage }
  g.fires.push(fire)
}

export function castMeteor(g: Defense, p: Point) {
  const cores = Math.min(3, g.options.cores)
  for (let i = 0; i < 3; i++) {
    const x = Math.max(0, Math.min(1000, p.x + [0, -38, 38][i]))
    const y = Math.max(0, Math.min(750, p.y + [0, 22, -22][i]))
    const target = { x, y }
    const radius = cores ? 142 : 120
    const power = cores ? 195 + 15 * cores : 158
    g.impacts.push({ ...target, at: g.tick + 7 + 5 * i, radius, power })
    fx(g, cores ? 'coreFall' : 'meteor', { x: Math.min(1000, x + 80), y: Math.max(0, y - 280) }, target, i)
  }
  g.stats.meteors++
  g.meteorCd = seconds(g.talents.seal >= 5 ? 36 : 45)
}

export function advanceSpells(g: Defense) {
  if (g.cloneCd > 0) g.cloneCd--
  if (g.meteorCd > 0) g.meteorCd--
  for (let i = g.impacts.length - 1; i >= 0; --i) {
    const impact = g.impacts[i]
    if (impact.at > g.tick) continue
    for (const e of g.enemies) {
      if (!nearer(impact, e, impact.radius)) continue
      hit(g, e, impact.power, true)
      if (g.options.cores) e.slow = seconds(2)
    }
    if (g.talents.seal >= 3) ignite(g, impact, impact.radius * .65, 14)
    fx(g, 'hit', impact, impact, impact.power)
    g.impacts.splice(i, 1)
  }
  for (let i = g.fires.length - 1; i >= 0; --i) {
    const f = g.fires[i]
    if (f.life % 10 === 0) {
      if (f.hazard) applyHazard(g, f)
      else scorch(g, f, f.radius, f.damage)
    }
    if (--f.life === 0) g.fires.splice(i, 1)
  }
}
