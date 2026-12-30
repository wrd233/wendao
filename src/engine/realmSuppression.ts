import { rushRelief } from './frontierRushEngine'
import {
  GRAND_DOMAIN_ENEMY_REALMS, MAJOR_REALM_NAMES, majorRealmTierOf, REALM_SUPPRESSION_TUNING,
  type DomainEnemyRealmSpec, type RealmSuppressionKind, type RealmSuppressionReadout,
} from '../data/fiveDomainsContract'
import { toGrandStageRef } from '../data/grandTowerContract'
import type { GameState } from '../types/game'
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine'

type CombatState = Pick<GameState, 'realmIndex' | 'grandTowerScale' | 'reincarnationArtifacts'> & Parameters<typeof rushRelief>[0]

export function getEnemyRealmForStage(stage: number): DomainEnemyRealmSpec {
  const { domain, abyss } = toGrandStageRef(stage)
  return abyss
    ? { domain, enemyRealmIndex: 11, enemyMajorTier: 8, enemyRealmLabel: '真仙境' }
    : GRAND_DOMAIN_ENEMY_REALMS[domain - 1]
}

function percent(mult: number) {
  const delta = Math.round((mult - 1) * 100)
  return (delta > 0 ? '+' : '') + delta + '%'
}

export function evaluateRealmSuppression(state: CombatState, stage: number): RealmSuppressionReadout {
  const { domain, enemyMajorTier, enemyRealmLabel } = getEnemyRealmForStage(stage)
  const playerMajorTier = majorRealmTierOf(state.realmIndex)
  const playerRealmName = MAJOR_REALM_NAMES[playerMajorTier]
  const majorGap = enemyMajorTier - playerMajorTier
  const enabled = state.grandTowerScale === 600
  const kind: RealmSuppressionKind = !enabled || majorGap === 0 ? 'even'
    : majorGap < 0 ? 'dominance' : majorGap === 1 ? 'cross_one' : 'cross_two_plus'
  const tuning = REALM_SUPPRESSION_TUNING[kind]
  const artifact = enabled && majorGap > 0 && state.reincarnationArtifacts
    ? readArtifactAggregateBonuses(state).mortalSealRelief : 0
  const rush = kind === 'cross_one' ? rushRelief(state, stage) : 0
  const relief = Math.max(artifact, rush)
  // 长生录只抵消相对同境的差额，不能把逆境变成顺境。
  const adjusted = (mult: number) => mult + (1 - mult) * relief
  const damageDealtMult = adjusted(tuning.damageDealtMult)
  const damageTakenMult = adjusted(tuning.damageTakenMult)
  const badgeText = kind === 'even' ? tuning.label : tuning.label + ' · 输出 ' + percent(damageDealtMult)
  const detailText = !enabled ? '百层锁妖塔不计境界道压。'
    : playerRealmName + '对阵' + enemyRealmLabel + '，输出 ' + percent(damageDealtMult) +
      '，承伤 ' + percent(damageTakenMult) + (relief ? '（' + (rush > artifact ? '蓄势' : '长生录') + '抵消 ' + relief * 100 + '% 道压）' : '') + '。'
  return { stage, domain, playerMajorTier, enemyMajorTier, majorGap, kind, damageDealtMult, damageTakenMult,
    playerRealmName, enemyRealmLabel, badgeText, detailText, tone: tuning.tone }
}
