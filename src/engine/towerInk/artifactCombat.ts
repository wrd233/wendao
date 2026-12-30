import { wornOriginals23 } from '../natalCraft/growth/battle'
import { effectiveDaoTier } from '../daoMasteryEngine'
import { DAO_IDS } from '../../data/daoLadder'
import { STAGES_PER_DOMAIN } from '../../data/grandTowerContract'
import {
  DAO_CAP_OVERRIDE_TABLE as lift, REINCARNATION_ARTIFACT_MAP as artifacts, WORLD_BOSS_SPECS,
  type ReincarnationArtifactId,
} from '../../data/playerLoopContract'
import type { GameState, SingularityId } from '../../types/game'
import type { ArenaState } from './types'
import { cue, impact } from './exchange'
import { distance, offset, toward } from './geometry'

export function combatTier(s: GameState, id: SingularityId) {
  return effectiveDaoTier(s, id)
}

export function artifactCombatModifiers(s: GameState, context: { stage?: number; worldBoss?: boolean } = {}) {
  const owned = s.reincarnationArtifacts?.owned
  const stars = (id: ReincarnationArtifactId) => owned?.[id] ?? 0
  const value = (id: ReincarnationArtifactId) => artifacts[id].starValues[stars(id) - 1] ?? 0
  const count = Object.values(owned ?? {}).filter(n => n > 0).length
  const bond = 1 + Math.floor(count / 3) * .06
  const chronicle = 1 + Math.max(0, count - 1) * value('eternal_chronicle')
  const aura = 1 + WORLD_BOSS_SPECS.filter(b => s.worldBoss?.records[b.id]?.everSlain).length * .02
  const sword = combatTier(s, 'gear_soul')
  const star = combatTier(s, 'talent_sovereign')
  const total = DAO_IDS.reduce((n, id) => n + combatTier(s, id), 0)
  const box = stars('ten_thousand_swords_box')
  const old = !context.worldBoss && context.stage !== undefined && context.stage <= s.towerPeakWave
  const main = stars('kunlun_forge_anvil') === 5
    ? wornOriginals23(s).find(o => o.id === s.relicLifetime?.slots.weapon) : undefined
  return {
    count, bond, chronicle, aura, team: bond * chronicle * aura,
    stele: stars('primordial_dao_stele') ? 1 + .03 * total : 1,
    swordDamage: 1 + .04 * sword, poise: 1 + .06 * sword,
    sealRelief: 1 - (1 - lift.swordSealDecayRelief[sword]) * (stars('eternal_chronicle') === 5 ? .5 : 1),
    meridian: lift.meridianCapBonus[combatTier(s, 'meridian_innate')],
    dose: 1 + (lift.alchemyDoseCapMult[combatTier(s, 'alchemy_sage')] - 1) * .25,
    guardian: (1 + lift.starGuardianPowerCapBonus[star]) * (1 + value('star_myriad_seal')),
    guardianCharge: 1 + .04 * star, fullRage: stars('star_myriad_seal') === 5,
    armorBreak: Math.floor((main?.enhance ?? 0) / 20) * .03,
    practice: value('heaven_palm_bottle') || 1,
    swordRadius: box ? 140 + (box - 1) * 35 : 0, swordRain: box === 5,
    old, oldDamage: old && box ? value('ten_thousand_swords_box') : 1,
    bell: context.worldBoss ? value('world_bell') || 1 : 1,
    bellFinale: !!context.worldBoss && stars('world_bell') === 5,
    poolBonus: value('demon_blood_gourd'), loss: stars('demon_blood_gourd') ? .15 : .5,
    avatarReward: stars('demon_blood_gourd') === 5,
  }
}

export type CombatModifiers = ReturnType<typeof artifactCombatModifiers>

/** Called after a win. Only these intervening stages earn base stones. The landing stage is fought. */
export function planOldDomainSpeedSkip(s: GameState, currentStage: number, estimatedClearSec: number) {
  const mirror = s.reincarnationArtifacts?.owned.spring_autumn_mirror
  const skippedStages: number[] = []
  let nextStage = currentStage + 1
  if (mirror && currentStage < s.towerPeakWave && estimatedClearSec >= 0 && estimatedClearSec <= 3) {
    const stop = Math.min(s.towerPeakWave + 1, Math.ceil(nextStage / STAGES_PER_DOMAIN) * STAGES_PER_DOMAIN)
    while (nextStage < stop && skippedStages.length < (mirror === 5 ? 10 : 5)) skippedStages.push(nextStage++)
  }
  return { nextStage, skippedStages }
}

/** World coordinates use 50 px per unit. Frontier pulses are priced by the same
 * reference fight as weapons. Only old mobs and raid fodder can be executed outright. */
export function stepArtifactCombat(s: ArenaState) {
  const m = s.setup.artifacts
  if (!m?.swordRadius) return
  if ((s.tick - s.stageStartTick - 1) % 48 === 0) {
    const radius = m.swordRadius / 50
    cue(s, '太古剑域', s.player, s.player, radius, 42)
    for (const e of s.enemies) {
      if (!e.hp || e.role === '王' || e.intrusion || e.raidKind === 'pillar' ||
        e.spawnTick > s.tick) continue
      // On a rematch the vortex draws the previously conquered formation inward.
      if (m.old && distance(s.player, e) > radius + e.radius) {
        const from = { x: e.x, y: e.y }
        Object.assign(e, offset(e, toward(e, s.player), Math.min(radius, distance(e, s.player))))
        cue(s, '剑引', from, e, .3, 20)
      }
      if (distance(s.player, e) > radius + e.radius) continue
      if (m.old || s.raid) impact(s, e, '太古剑域', 100, 0, { absolute: e.hp, settled: true, derived: true })
      else impact(s, e, '太古剑域', 60, .4, { derived: true })
    }
  }
  if (!m.swordRain) return
  const boss = s.enemies.find(e => e.hp && e.role === '王' && e.spawnTick <= s.tick && !e.intrusion)
  while (boss?.hp && (s.swordKills ?? 0) >= 12) {
    s.swordKills! -= 12
    cue(s, '太古剑雨', s.player, boss, 2, 55)
    impact(s, boss, '太古剑雨', 360, 0, { derived: true, trueDamage: true })
  }
}
