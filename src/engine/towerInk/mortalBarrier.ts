import { isEligibleForOldDomainBossAwe } from '../../data/grandTower'
import { DAO_IDS } from '../../data/daoLadder'
import { REINCARNATION_GATE_SPECS, WORLD_BOSS_MAP } from '../../data/playerLoopContract'
import type { GameState } from '../../types/game'
import { evaluateRealmSuppression } from '../realmSuppression'
import { combatTier } from './artifactCombat'

export function mortalBarrier(s: GameState, stage: number) {
  const gate = REINCARNATION_GATE_SPECS[Math.min(s.reincarnationCount, 3)]
  const boss = WORLD_BOSS_MAP[gate.requiredWorldBossId]
  const sealed = s.grandTowerScale === 600 && stage >= gate.barrierStartStage &&
    !s.worldBoss?.records[boss.id]?.lifeSlain
  // One venerable or several complementary grandmasters can break through in one life.
  const relief = sealed ? Math.min(1, DAO_IDS.reduce((n, id) => {
    const t = combatTier(s, id)
    return n + (t >= 7 ? 1 : t === 6 ? .55 : t === 5 ? .25 : 0)
  }, 0)) : 1
  const barrierDamageTakenMult = .18 + .82 * relief
  const active = relief < 1
  const suppression = evaluateRealmSuppression(s, stage)
  const returningKing = suppression.kind === 'dominance' && stage <= s.towerPeakWave && isEligibleForOldDomainBossAwe(s, stage)
  if (returningKing) suppression.detailText += '返场妖王受专属威压，输出加成不叠加。'
  return { active, barrierDamageTakenMult, suppression, returningKing, bossId: boss.id, startStage: gate.barrierStartStage,
    hint: active ? `凡胎界壁 · 敌人仅承受${Math.round(barrierDamageTakenMult * 100)}%伤害。本世斩杀${boss.name}或修至大道尊者可破界。` : null }
}
