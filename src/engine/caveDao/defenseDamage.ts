import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import type { Defense, Enemy, Fire, Point } from './defenseTypes.ts'
import { copyPoint, fx, nearer, seconds } from './defenseField.ts'

/** One death, one bounty. Summoned servants and explosion sacrifices never print qi. */
export function hit(g: Defense, e: Enemy, raw: number, magic = false, pierce = 0) {
  if (e.hp <= 0) return
  const spec = MONSTERS[e.kind]
  const armor = magic ? spec.resist - (e.exposed ? .35 : 0) : spec.armor - pierce
  const damage = Math.max(1, Math.round(raw * (1 - Math.max(0, armor))))
  if (magic && spec.armor >= .5) g.stats.armorHits++
  e.hp = Math.max(0, e.hp - damage)
  if (e.hp > 0) return
  g.stats.kills++
  if (e.kind === 'crow') g.stats.airKills++
  if (!e.minion) g.qi += spec.bounty
  fx(g, 'death', e, e, spec.bounty * Number(!e.minion))
}

function scorch(g: Defense, p: Point, radius: number, damage: number) {
  for (const e of g.enemies) {
    if (e.kind === 'crow' || e.hp <= 0 || !nearer(p, e, radius)) continue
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
  g.meteorCd = seconds(45)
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
    if (f.life % 10 === 0) scorch(g, f, f.radius, f.damage)
    if (--f.life === 0) g.fires.splice(i, 1)
  }
}
