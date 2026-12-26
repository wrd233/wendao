import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import { hazard, hit, hurt } from './defenseDamage.ts'
import { copyPoint, flying, freeze, fx, nearer, nearestTowers, onIce, random, seconds, setDistance, TICKS } from './defenseField.ts'
import { counter } from './defenseMelee.ts'
import type { Defense, Enemy } from './defenseTypes.ts'
import { spawn } from './defenseWaves.ts'

function ability(g: Defense, e: Enemy) {
  switch (e.kind) {
    case 'lord': {
      if (g.towers.length) {
        const tower = g.towers[Math.floor(random(g) * g.towers.length)]
        tower.sealed = seconds(6)
        fx(g, 'seal', e, tower, 6)
        g.stats.seals++
      }
      spawn(g, 'guard', e.path, e)
      spawn(g, 'guard', (e.path + 1) % g.map.paths.length, e)
      e.skill = seconds(9)
      break
    }
    case 'boss_wolf':
      for (let j = 0; j < 2; j++) spawn(g, 'wolf', e.path, e)
      for (const wolf of g.enemies) if (wolf.kind === 'wolf' && nearer(e, wolf, 200)) wolf.haste = seconds(4)
      fx(g, 'shock', e, e, 200)
      e.skill = seconds(7)
      break
    case 'boss_ember':
      for (const a of g.allies) if (a.kind === 'guard' && nearer(e, a, 165)) hurt(g, a, e, a.hp + a.shield)
      hazard(g, e, 'ember')
      fx(g, 'shock', e, e, 165)
      e.skill = seconds(7)
      break
    case 'boss_frost':
      for (const t of nearestTowers(g, e).slice(0, 2)) freeze(g, e, t, 5)
      e.skill = seconds(8)
      break
    case 'shaman':
      for (const ally of g.enemies) {
        if (ally === e || !ally.hp || !nearer(ally, e, 120)) continue
        ally.hp = Math.min(ally.maxHp, ally.hp + Math.ceil(ally.maxHp * .12))
        ally.shield = Math.max(ally.shield, 45)
        fx(g, 'heal', e, ally)
      }
      e.skill = seconds(4)
      break
    case 'venom_toad': {
      const camp = nearestTowers(g, e).find(t => t.kind === 'camp')
      if (camp) {
        fx(g, 'hex', e, camp)
        for (const a of g.allies) if (a.pad === camp.pad) a.corrosion = seconds(4)
      }
      e.skill = seconds(5)
      break
    }
    case 'mirror_fiend':
      e.mirror = seconds(3)
      e.skill = seconds(7)
      break
    case 'summoner':
      spawn(g, 'bone', e.path, e)
      e.skill = seconds(4.8)
      break
    case 'mist':
      e.hidden = seconds(1.45)
      e.blockedBy = null
      e.skill = seconds(6)
      break
  }
}

function move(g: Defense, e: Enemy) {
  const slow = e.banner ? 1 : e.hex ? .35 : Math.min(e.arcSlow ? .7 : 1, e.slow ? g.talents.rune >= 3 ? .5 : .75 : 1)
  const speed = MONSTERS[e.kind].speed * slow * (e.hidden ? e.dug ? 1.8 : 1.3 : 1)
    * (onIce(g, e) ? 1.25 : 1) * (e.haste ? 1.4 : 1) * (e.banner ? 1.25 : 1)
  setDistance(g.map, e, e.distance + speed / TICKS)
  const rift = g.map.terrain
  if (rift.kind === 'marsh' && (g.options.mode === 'iron' || e.wave % 2 === 0) && !e.jumped && e.path === rift.from &&
    e.kind !== 'armored_rhino' && !flying(e) && nearer(e, rift.entrance, 9)) {
    const old = copyPoint(e)
    e.path = rift.to
    e.jumped = true
    setDistance(g.map, e, rift.distance)
    fx(g, 'warp', old, e)
  }
}

export function runEnemies(g: Defense) {
  const count = g.enemies.length
  const flags = g.enemies.filter(e => e.kind === 'banner_demon' && e.hp && !e.hex)
  for (let i = 0; i < count; i++) {
    const e = g.enemies[i]
    if (e.hp <= 0) continue
    if (e.attack) e.attack--
    if (e.warpLock) e.warpLock--
    if (e.exposed) e.exposed--
    if (e.hidden) e.hidden--
    if (e.mirror) e.mirror--
    if (e.poison && --e.poison % 10 === 0) hit(g, e, 9, true)
    if (e.burn && --e.burn % 10 === 0) hit(g, e, 5, true)
    if (e.hp <= 0) continue
    if (e.stun) { e.stun--; continue }
    if (e.kind === 'thief' && !e.phase && g.towers.some(t => nearer(t, e, 155))) {
      e.phase++
      e.hidden = 0
      e.stolen = Math.min(8, g.qi)
      g.qi -= e.stolen
      fx(g, 'hex', e, e, e.stolen)
    }
    if (!e.hex && e.skill > 0 && --e.skill === 0) ability(g, e)
    e.banner = flags.some(flag => flag !== e && flag.hp && nearer(e, flag, 155))
    if (!counter(g, e) && !e.root) move(g, e)
    if (e.root) e.root--
    if (e.arcSlow) e.arcSlow--
    if (e.haste) e.haste--
    if (e.slow) e.slow--
    if (e.hex) e.hex--
  }
}
