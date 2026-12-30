import { describe, expect, it } from 'vitest'
import { toGrandStageRef } from '../../data/grandTowerContract'
import { grandEnemy } from '../domainBudget'
import type { InkSetup } from '../towerFusion'
import { createArena, inkResult, stepArena } from './index'
import { strike } from './exchange'
import { stepEcologyEnemies } from './ecology'
import type { DemonIntrusionSpec } from './demonIntrusion'

function encounter(stage: number, gauge: number, event?: DemonIntrusionSpec) {
  const ref = toGrandStageRef(stage)
  const setup: InkSetup = {
    floor: stage, grandStage: ref, form: 'blade', stance: 'B', auto: false, fingerprint: 'demon',
    heartDemonGauge: gauge, demonIntrusion: event, eventSeed: 54321,
    player: { hp: 1e5, attack: 1, defense: 0, crit: 0, critDamage: 1.5, speed: 1, dodge: 0,
      lifesteal: 0, shield: 0, regen: 0, cdr: 0 },
    enemy: grandEnemy(ref), pills: [], sect: 0, momentum: 0, revive: 0, focus: false, ultimate: 1,
  }
  return createArena(setup)
}
const lethal = { kind: '斩', poise: 0, percent: 100, absolute: 1e24 }

describe('外魔只产出战斗事件', () => {
  it.each([[0, 1, 1], [29, 1, 1], [30, 1.15, 1.1], [69, 1.15, 1.1], [70, 1.32, 1.18], [100, 1.32, 1.18]])(
    '刻度 %i 按档位调血与招式时钟，重试不重抽', (gauge, hp, speed) => {
      const a = encounter(5, gauge), b = encounter(5, gauge)
      const e = a.enemies[0]
      expect(e.hp / a.setup.enemy.hp).toBeCloseTo(hp)
      expect(e.nextCast).toBe(Math.round(168 / speed))
      expect(!!e.affix).toBe(gauge >= 70)
      expect(e.affix).toEqual(b.enemies[0].affix)
      stepArena(a, e.nextCast)
      expect(a.hazards[0].name).toBe('截云扇斩')
    })
  it('猩红贪宝妖高速绕场，12 秒逃逸不判负，不获得击杀', () => {
    const a = encounter(1, 30, { kind: 'crimson_goblin', seed: 81 })
    const goblin = a.enemies.at(-1)!
    const start = goblin.x
    for (let wave = 1; wave <= a.flow.waves; wave++) {
      const mobs = a.enemies.filter(e => e !== goblin && e.wave === wave)
      if (wave > 1) {
        stepArena(a) // 清场后引擎将下一波提前至传送门预警末尾。
        stepArena(a, mobs[0].spawnTick - a.tick)
      }
      for (const e of mobs) strike(a, e, lethal)
      expect(mobs.every(e => e.hp === 0)).toBe(true)
    }
    stepArena(a, 1439 - a.tick)
    expect(goblin.x).not.toBe(start)
    expect(goblin.hp).toBeGreaterThan(0)
    expect(a.player.blows).toBe(0)
    stepArena(a)
    expect(inkResult(a)).toMatchObject({ won: true, intrusionOutcome: 'escaped' })
    expect(goblin.escaped).toBe(true)
  })
  it.each(['crimson_goblin', 'light_pouch', 'corrupted_general'] as const)('%s 真实扣血结算一次', kind => {
    const a = encounter(3, 30, { kind, seed: 12 })
    const e = a.enemies.at(-1)!
    if (kind === 'corrupted_general') {
      expect(e.visualScale).toBe(1.35)
      expect(e.affix).toBeDefined()
      const hp = e.hp, shield = e.wardHp!
      strike(a, e, { kind: '试招', poise: 0, percent: 100 })
      expect(e.hp).toBe(hp)
      expect(e.wardHp).toBeLessThan(shield)
      a.tick = e.nextCast
      stepEcologyEnemies(a)
      expect(a.hazards.some(h => h.source === e.id && h.white)).toBe(true)
    }
    strike(a, e, lethal)
    expect(strike(a, e, lethal)).toBeUndefined()
    expect(a.intrusionOutcome).toBe(kind === 'light_pouch' ? 'pouch_slain' :
      kind === 'crimson_goblin' ? 'goblin_slain' : 'general_slain')
  })
  it('化身有白招，斩魔瞬间震墨清掉非王，保留域王及其预警', () => {
    const a = encounter(50, 100, { kind: 'demon_avatar', seed: 23, affix: 'ward' })
    const [boss, avatar] = a.enemies
    const minion = { ...encounter(1, 0).enemies[0], id: 3 }
    a.enemies.push(minion)
    stepArena(a, avatar.nextCast)
    expect(a.hazards.some(h => h.name === '血煞剑影' && h.white)).toBe(true)
    a.hazards.push({ ...a.hazards[0], source: boss.id })
    strike(a, avatar, lethal)
    expect(a.demonBurstTick).toBe(a.tick)
    expect(a.intrusionOutcome).toBe('avatar_slain')
    expect(minion.hp).toBe(0)
    expect(boss.hp).toBeGreaterThan(0)
    expect(a.hazards.map(h => h.source)).toEqual([boss.id])
    expect(a.effects.filter(f => f.kind === '斩魔泄洪')).toHaveLength(1)
    strike(a, boss, lethal)
    stepArena(a)
    expect(inkResult(a)).toMatchObject({ won: true, intrusionOutcome: 'avatar_slain', demonBurstTick: a.tick - 1 })
  })
  it('反震预警、疾行节拍和狂暴伤害分离', () => {
    const make = (affix: DemonIntrusionSpec['affix']) =>
      encounter(5, 70, { kind: 'corrupted_general', seed: 12, affix })
    const thorn = make('thorns')
    strike(thorn, thorn.enemies[0], { kind: '劈', poise: 0, percent: 100 })
    expect(thorn.hazards[0].name).toBe('魔棘反震')
    const haste = make('haste'), frenzy = make('frenzy')
    for (const a of [haste, frenzy]) {
      const e = a.enemies[0]
      a.tick = e.nextCast
      stepEcologyEnemies(a)
      a.hazards = [{ ...a.hazards[0], shape: 'circle', to: { ...a.player }, end: a.tick + 1 }]
      stepArena(a)
    }
    expect(haste.enemies[0].nextCast).toBeLessThan(frenzy.enemies[0].nextCast)
    expect(frenzy.player.hp + frenzy.blueShield!).toBeLessThan(haste.player.hp + haste.blueShield!)
  })
})
