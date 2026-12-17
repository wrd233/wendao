import { describe, expect, it } from 'vitest'
import { MONSTERS } from '../../data/caveDao/defenseData.ts'
import {
  createDefense, issue, snapRoad, specFor, stepDefense, TICKS,
  type Command, type Defense, type MonsterKind, type TowerKind,
} from './defense.ts'
import { roadLength, setDistance } from './defenseField.ts'
import { spawn } from './defenseWaves.ts'

// Combat micro-fixtures start at the same physical bend. They have no settlement
// ticket; campaign and balance runs use only ordinary purchases and commands.
function atBend(kind: TowerKind, branch?: 0 | 1, seed = 1) {
  const g = createDefense({ stage: 1, lesson: true, seed })
  g.qi = 1500
  g.wave = 1
  issue(g, { type: 'build', pad: 2, kind })
  if (branch !== undefined) {
    issue(g, { type: 'upgrade', pad: 2 })
    issue(g, { type: 'upgrade', pad: 2 })
    expect(issue(g, { type: 'upgrade', pad: 2 })).toBe(false)
    expect(issue(g, { type: 'upgrade', pad: 2, branch })).toBe(true)
    expect(issue(g, { type: 'upgrade', pad: 2, branch })).toBe(false)
  }
  stepDefense(g, 30)
  return g
}

function foe(g: Defense, kind: MonsterKind, distance = 145) {
  const e = spawn(g, kind, 0)
  setDistance(g.map, e, distance)
  return e
}

describe('四阶仙塔与对策', () => {
  it('剑傀确实下山、接敌停步，移旗后解围而非隔路封印', () => {
    const g = atBend('camp')
    const e = foe(g, 'chief')
    stepDefense(g, 10)
    expect(e.blockedBy).not.toBeNull()
    expect(e.distance).toBe(145)
    expect(e.hp).toBeLessThan(e.maxHp)
    const flag = { x: 297, y: 373 }
    expect(issue(g, { type: 'rally', pad: 2, at: flag })).toBe(true)
    expect(e.blockedBy).toBeNull()
    stepDefense(g, 8)
    expect(e.distance).toBeGreaterThan(145)
    expect(g.towers[0].rally).toEqual(snapRoad(g, flag))
  })

  it('玄甲反震，剑奴转快剑；阵亡不瞬间补员', () => {
    const shield = atBend('camp', 0)
    const swords = atBend('camp', 1)
    const lord = foe(shield, 'lord')
    const rival = foe(swords, 'lord')
    stepDefense(shield)
    stepDefense(swords)
    expect(shield.allies[1].maxHp).toBeGreaterThan(swords.allies[1].maxHp)
    expect(shield.allies[1].attack).toBeGreaterThan(swords.allies[1].attack)
    expect(lord.maxHp - lord.hp).toBeGreaterThan(rival.maxHp - rival.hp)

    const g = atBend('camp')
    const attacker = foe(g, 'lord')
    stepDefense(g, 24)
    const fallen = g.allies.find(a => a.respawn > 0)!
    expect(fallen.hp).toBe(0)
    expect(fallen.respawn).toBeGreaterThan(0)
    attacker.hp = 0
    stepDefense(g, fallen.respawn - 1)
    expect(fallen.hp).toBe(0)
    stepDefense(g)
    expect(fallen.hp).toBe(fallen.maxHp)
    expect(g.stats.resurrections).toBe(1)
  })

  it('飞鸦越过兵营，不受丹炮溅射与火海伤害，却会被剑台及符塔点杀', () => {
    for (const kind of ['camp', 'cannon', 'sword', 'rune'] as const) {
      const g = atBend(kind, 1)
      const bird = foe(g, 'crow')
      foe(g, 'golem', 130)
      stepDefense(g, 36)
      expect(bird.blockedBy).toBeNull()
      if (kind === 'camp' || kind === 'cannon') {
        expect(bird.hp).toBe(bird.maxHp)
        expect(bird.distance).toBeGreaterThan(200)
      } else expect(bird.hp).toBeLessThan(bird.maxHp)
    }
  })

  it('玄符无视厚甲，箭矢按物甲减伤', () => {
    const sword = atBend('sword'), rune = atBend('rune')
    const a = foe(sword, 'golem'), b = foe(rune, 'golem')
    stepDefense(sword)
    stepDefense(rune)
    expect(a.maxHp - a.hp).toBe(Math.round(specFor(sword.towers[0]).damage * (1 - MONSTERS.golem.armor)))
    expect(b.maxHp - b.hp).toBe(Math.round(specFor(rune.towers[0]).damage * (1 - MONSTERS.golem.resist)))
    expect(rune.stats.armorHits).toBe(1)
  })

  it('青藤连缚三敌，贯月越过同门射程', () => {
    const vine = atBend('sword', 0), sniper = atBend('sword', 1)
    for (let i = 0; i < 5; i++) foe(vine, 'guard', 145 - i * 15)
    stepDefense(vine)
    expect(vine.enemies.filter(e => e.poison && e.slow)).toHaveLength(3)
    const near = atBend('sword', 0)
    const first = foe(near, 'chief', 460), far = foe(sniper, 'chief', 460)
    stepDefense(near)
    stepDefense(sniper)
    expect(first.hp).toBe(first.maxHp)
    expect(far.hp).toBeLessThan(far.maxHp)
  })

  it('九霄青雷真跳四次，炼狱火海留四秒后消散', () => {
    const chain = atBend('cannon', 0), fire = atBend('cannon', 1)
    for (let i = 0; i < 7; i++) foe(chain, 'guard', 145 - i * 10)
    stepDefense(chain)
    expect(chain.stats.chains).toBe(4)
    expect(new Set(chain.effects.filter(f => f.kind === 'chain').map(f => f.to.x)).size).toBe(4)
    const target = foe(fire, 'chief')
    stepDefense(fire)
    expect(fire.fires[0].life).toBe(4 * TICKS)
    issue(fire, { type: 'sell', pad: 2 })
    const hp = target.hp
    stepDefense(fire, 4 * TICKS - 1)
    expect(target.hp).toBeLessThan(hp)
    expect(fire.fires[0].life).toBe(1)
    stepDefense(fire)
    expect(fire.fires).toEqual([])
  })

  it('缩地令妖尊倒行，化妖可截断本要落下的封印', () => {
    const warp = atBend('rune', 0)
    const e = foe(warp, 'lord')
    stepDefense(warp)
    expect(e.distance).toBeLessThan(30)
    expect(e.warpLock).toBeGreaterThan(0)
    expect(warp.stats.warps).toBe(1)
    const hex = atBend('rune', 1, 11)
    const boss = foe(hex, 'lord')
    boss.skill = 1
    stepDefense(hex)
    expect(boss.hex).toBeGreaterThan(0)
    expect(boss.exposed).toBeGreaterThan(0)
    expect(hex.stats.seals).toBe(0)
    stepDefense(hex, boss.hex + 1)
    expect(hex.stats.seals).toBe(1)
    expect(hex.towers[0].sealed).toBe(6 * TICKS)
    expect(hex.enemies.filter(n => n.kind === 'guard')).toHaveLength(2)
    expect(issue(hex, { type: 'sell', pad: 2 })).toBe(false)
  })

  it('封印剑营足六秒，最后一步也不能提前拦人', () => {
    const g = atBend('camp')
    g.towers[0].sealed = 6 * TICKS
    stepDefense(g, 6 * TICKS - 1)
    const e = foe(g, 'chief')
    stepDefense(g)
    expect(e.blockedBy).toBeNull()
    expect(g.towers[0].sealed).toBe(0)
    stepDefense(g)
    expect(e.blockedBy).not.toBeNull()
  })

  it('遁雾脱身、招魂唤骨、自爆破阵，技能不是改名后的血量条', () => {
    const g = atBend('camp')
    const mage = foe(g, 'summoner', 70)
    const ghost = foe(g, 'mist')
    mage.skill = ghost.skill = 1
    stepDefense(g)
    expect(g.enemies.some(e => e.kind === 'bone' && e.minion)).toBe(true)
    expect(ghost.blockedBy).toBeNull()
    expect(ghost.hidden).toBeGreaterThan(0)
    const blast = foe(g, 'bomber')
    stepDefense(g)
    expect(blast.hp).toBe(0)
    expect(g.allies.filter(a => a.kind === 'guard' && a.hp < a.maxHp)).toHaveLength(3)
  })
})

describe('护山三印与心火', () => {
  it('瞬移到山道、五击蓄剑、脱战三秒回气血', () => {
    const g = createDefense({ stage: 1, lesson: true })
    g.wave = 1
    const at = g.map.paths[0][0]
    const enemy = foe(g, 'golem', 4)
    issue(g, { type: 'hero', at })
    expect([g.hero.x, g.hero.y]).toEqual([at.x, at.y])
    stepDefense(g, 61)
    expect(g.stats.slashes).toBe(1)
    const hp = g.hero.hp
    enemy.hp = 0
    stepDefense(g, 3 * TICKS - 1)
    expect(g.hero.hp).toBe(hp)
    stepDefense(g)
    expect(g.hero.hp).toBeGreaterThan(hp)
  })

  it('两分身守满十二秒，十六秒再召；天赋第三人可放剑气', () => {
    const g = createDefense({ stage: 1, lesson: true })
    const at = g.map.paths[0][0]
    const c: Command = { type: 'clone', at }
    expect(issue(g, c)).toBe(true)
    expect(g.allies.filter(a => a.kind === 'clone')).toHaveLength(2)
    stepDefense(g, 12 * TICKS - 1)
    expect(g.allies).toHaveLength(3)
    stepDefense(g)
    expect(g.allies).toHaveLength(1)
    stepDefense(g, 4 * TICKS - 1)
    expect(issue(g, c)).toBe(false)
    stepDefense(g)
    expect(issue(g, c)).toBe(true)
    const more = createDefense({ stage: 1, lesson: true, talents: { seal: 2 } })
    more.wave = 1
    issue(more, c)
    const enemy = foe(more, 'guard', 100)
    stepDefense(more)
    expect(more.allies).toHaveLength(4)
    expect(enemy.hp).toBeLessThan(enemy.maxHp)
    expect(more.effects.filter(f => f.kind === 'sword')).toHaveLength(3)
  })

  it('三重陨火、洞天核升威、星烬留场、四十五秒方能重按', () => {
    const triple = (cores: number) => {
      const g = createDefense({ stage: 1, lesson: true, cores, talents: { seal: 3 } })
      g.wave = 1
      const e = foe(g, 'chief')
      const at = { x: e.x, y: e.y }
      issue(g, { type: 'meteor', at })
      expect(g.impacts).toHaveLength(3)
      stepDefense(g, 17)
      expect(g.fires).toHaveLength(3)
      expect(g.effects.filter(f => f.kind === (cores ? 'coreFall' : 'meteor'))).toHaveLength(3)
      const damage = e.maxHp - e.hp
      stepDefense(g, 45 * TICKS - 18)
      expect(issue(g, { type: 'meteor', at })).toBe(false)
      stepDefense(g)
      expect(issue(g, { type: 'meteor', at })).toBe(true)
      return damage
    }
    expect(triple(1)).toBeGreaterThan(triple(0))
  })

  it.each([[20, 3], [18, 3], [17, 2], [10, 2], [9, 1], [1, 1]])('末潮余心火 %i 得 %i 星', (hearts, stars) => {
    const g = createDefense({ stage: 1, lesson: true })
    g.wave = g.map.waves.length
    g.hearts = hearts
    stepDefense(g)
    expect([g.status, g.stars]).toEqual(['won', stars])
  })

  it('末潮漏过妖尊直接失关，不得把致命一波当作已守住', () => {
    const g = createDefense({ stage: 5 })
    g.wave = g.map.waves.length
    g.cleared = g.wave - 1
    const last = foe(g, 'lord', roadLength(g.map.paths[0]) - 1)
    g.hero.respawn = 100
    stepDefense(g)
    expect(last.progress).toBe(1)
    expect(g.status).toBe('lost')
    expect(g.cleared).toBe(g.map.waves.length - 1)
  })
})
