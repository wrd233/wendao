import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import { hit } from './defenseDamage.ts'
import { fx, random, seconds, setDistance, TICKS } from './defenseField.ts'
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
      spawn(g, 'guard', e.path, e)
      e.skill = seconds(9)
      break
    }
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

export function runEnemies(g: Defense) {
  // The population is snapshotted: summoned escorts activate next beat, never
  // recursively on the spawning beat.
  const count = g.enemies.length
  for (let i = 0; i < count; i++) {
    const e = g.enemies[i]
    if (e.hp <= 0) continue
    if (e.attack) e.attack--
    if (e.warpLock) e.warpLock--
    if (e.exposed) e.exposed--
    if (e.hidden) e.hidden--
    if (e.poison && --e.poison % 10 === 0) hit(g, e, 9, true)
    if (e.burn && --e.burn % 10 === 0) hit(g, e, 5, true)
    if (e.hp <= 0) continue
    if (!e.hex && e.skill > 0 && --e.skill === 0) ability(g, e)
    const slow = e.hex ? .35 : e.slow ? g.talents.rune >= 3 ? .5 : .75 : 1
    if (e.slow) e.slow--
    if (!counter(g, e)) {
      const speed = MONSTERS[e.kind].speed * slow * (e.hidden ? 1.3 : 1)
      setDistance(g.map, e, e.distance + speed / TICKS)
    }
    if (e.hex) e.hex--
  }
}
