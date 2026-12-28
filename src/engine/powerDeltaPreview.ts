import { ASCENSION_RITE } from '../data/ascension';
import { RELIC_POOL_EXP_PER_SEC } from '../data/balance';
import { canBuildCaveBuilding, CAVE_BUILDING_MAP, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING } from '../data/buildings';
import type { EquipmentSlot } from '../data/gearSets';
import { isGreaterPass, subStageCost } from '../data/heartDemon';
import { HERB_MAP } from '../data/herbs';
import { REALMS } from '../data/realms';
import type { GameState } from '../types/game';
import { evaluatePillConsume } from './alchemyEngine';
import { battlePower } from './arenaRules';
import { completeAscension, startAscension } from './ascensionEngine';
import { cultivationGoal } from './attentionEngine';
import { buildCaveCell } from './caveBlueprint';
import { withPlacement } from './caveFootprint';
import { caveBuildPayment, caveUpgradeCost, createStarterCaveGrid, evaluateGameCave, recordCaveProof } from './caveGrid';
import { carriesUnusedProof, unlockCarriedProof } from './daoInheritanceEngine';
import { equipmentDisclosure } from './equipmentDisclosure';
import { caveEfficiencyProfile } from './farmEngine';
import { equipRelicSlot } from './gearSetEngine';
import { toggleLaw } from './lawEngine';
import { meridianUnlockStatus } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { applyGrowth } from './natalCraft/growth';
import { enhanceCapFor, nextEnhanceMilestone } from './natalCraft/growth/training';
import { readLifetime, resolveOriginal } from './natalCraft/lifetime/core';
import { breakthroughReserve } from './progressionEngine';
import { caveWondersUnlocked } from './progressionUnlocks';
import { gateLoot } from './resourceDisclosure';
import { createInitialState } from './saveEngine';
import { swordVaultBonuses } from './sinkEngine';
import { realmBreakGuardianTokens } from './starGuardians/engine';
import { realmTalentMilestones, talentPointGrant, unlockTalent } from './talentEngine';
import { activePracticeTrial, completePracticeTrial } from './trialEngine';
import { gradeGoldenCore } from './tribulationEngine';
import { formatNumber } from '../utils/format';

function snapshot(s: GameState) {
  const cave = evaluateGameCave(s);
  const stats = computeDerivedStats(s, cave);
  const warming = cave.relicExpPerSec * swordVaultBonuses(s.swordVaultLevel).warmth * stats.tower.relicRate;
  return {
    power: battlePower(stats), stats, qi: s.qi, spirit: s.spirit, toxicity: s.pillToxicity,
    qiPerSec: stats.qiPerSec, spiritPerSec: stats.spiritPerSec, swordDamage: stats.swordDamage,
    caveQiPerSec: cave.totalQiPerSec, stonesPerSec: cave.totalStonesPerSec,
    herbGrowthMultiplier: caveEfficiencyProfile(s, cave, stats).herbGrowthMultiplier,
    // Equivalent number of ordinary level-one sword pools, including installed cores.
    warmthMultiplier: warming / RELIC_POOL_EXP_PER_SEC, relicExpPerSec: warming,
  };
}

const fmtInt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmtSmall = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
function fmtMetric(n: number) {
  const abs = Math.abs(n);
  if (abs >= 10000) return formatNumber(Math.round(abs));
  if (abs >= 100) return fmtInt.format(Math.round(abs));
  const text = fmtSmall.format(abs);
  return text === '0' && abs > 0 ? abs.toPrecision(2) : text;
}
function change(label: string, n: number) {
  if (!n) return '';
  const v = fmtMetric(n);
  return n > 0 ? `，++${label} +${v}++` : `，--${label} −${v}--`;
}

function preview(s: GameState, patch: Partial<GameState> | null, action: string, nextMilestone?: number, level = 0) {
  const before = snapshot(s), after = patch ? snapshot({ ...s, ...patch }) : before;
  const beforePower = before.power, afterPower = after.power, deltaPower = afterPower - beforePower;
  const deltaPercent = beforePower ? deltaPower / beforePower * 100 : 0;
  const delta = {
    qiPerSec: after.qiPerSec - before.qiPerSec, spiritPerSec: after.spiritPerSec - before.spiritPerSec,
    swordDamage: after.swordDamage - before.swordDamage, stonesPerSec: after.stonesPerSec - before.stonesPerSec,
    caveQiPerSec: after.caveQiPerSec - before.caveQiPerSec,
    herbGrowthMultiplier: after.herbGrowthMultiplier - before.herbGrowthMultiplier,
    warmthMultiplier: after.warmthMultiplier - before.warmthMultiplier,
    qi: after.qi - before.qi, spirit: after.spirit - before.spirit, toxicity: after.toxicity - before.toxicity,
  };
  const mark = deltaPower > 0 ? '++' : '--';
  const power = deltaPower ? `战力从 **${fmtMetric(beforePower)}** 变为 ${mark}${fmtMetric(afterPower)}（${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(1)}%）${mark}`
    : `战力保持 **${fmtMetric(beforePower)}**`;
  const rates = change('每秒灵气', delta.qiPerSec) + change('每秒神识', delta.spiritPerSec) +
    change('剑伤', delta.swordDamage) + change('每秒灵石', delta.stonesPerSec) +
    change('灵草生长倍率', delta.herbGrowthMultiplier) + change('温养倍率', delta.warmthMultiplier);
  const balance = change('灵气', delta.qi) + change('神识', delta.spirit) +
    (delta.toxicity > 0 ? `，--丹毒 +${fmtMetric(delta.toxicity)}--` : '');
  const milestone = nextMilestone ? `再升 [[${nextMilestone - level} 级]] 就到 **${nextMilestone} 级淬锋节点**。` : '';
  const summaryRichText = patch ? `[[${action}]]后，${power}${rates}${balance}。${milestone}`
    : `目前--无法${action}--，战力保持 **${fmtMetric(beforePower)}**。`;
  return { canAfford: !!patch, beforePower, afterPower, deltaPower, deltaPercent, nextMilestone, before, after, delta, summaryRichText };
}
export type PowerDeltaPreview = ReturnType<typeof preview>;

export function previewRelicEnhanceDelta(s: GameState, relicId: string, steps: 1 | 5 = 1) {
  let next = s;
  const title = `强化 ${steps} 级`;
  if (!s.unlockedSystems.includes('gear')) return preview(s, null, title);
  // An exact quote. A partially affordable five-step order is never presented as five levels.
  for (let i = 0; i < steps; i++) {
    const result = applyGrowth(next, { kind: 'enhance', objectId: relicId });
    if (!result.ok) return preview(s, null, title);
    next = { ...next, ...result.patch };
  }
  const item = resolveOriginal(readLifetime(next), relicId)!;
  const level = item.enhance ?? 0;
  return preview(s, next, title, nextEnhanceMilestone(level, enhanceCapFor(item, next)) ?? undefined, level);
}

export function previewRelicStarUpDelta(s: GameState, relicId: string) {
  const result = s.unlockedSystems.includes('gear') && equipmentDisclosure(s).showStarBreakthrough &&
    applyGrowth(s, { kind: 'star', objectId: relicId });
  return preview(s, result && result.ok ? result.patch : null, '升星');
}

export function previewRelicEquipDelta(s: GameState, slot: EquipmentSlot, candidateRelicId: string) {
  const patch = s.unlockedSystems.includes('gear') && candidateRelicId ? equipRelicSlot(s, slot, candidateRelicId) : null;
  return preview(s, patch, '换装');
}

export function previewAcupointBreakDelta(s: GameState, acupointId: string) {
  const node = s.unlockedSystems.includes('meridian') && meridianUnlockStatus(s, acupointId);
  return preview(s, node ? {
    qi: s.qi - node.qiCost, unlockedMeridians: [...s.unlockedMeridians, node.id],
    ...(node.id === 'great_cycle' && s.carriedProofId === 'meridian_innate' && s.daoEvidence.selectedMeridianRoute
      ? { greaterMeridianRoute: s.daoEvidence.selectedMeridianRoute } : {}),
  } : null, node ? '冲开' + node.name : '冲穴');
}

// Mirror the stat-bearing parts of worldStore.finishBreakthrough. Future lightning
// inputs are unknowable. Quote a successful clear with zero bonus insight.
export function previewRealmBreakthroughDelta(s: GameState) {
  const goal = cultivationGoal(s), next = REALMS[s.realmIndex + 1];
  if (!goal.ready || !next) return preview(s, null, '破境');
  if (goal.minor) return preview(s, { realmSubStage: s.realmSubStage === 0 ? 1 : 2, qi: s.qi - subStageCost(s) }, goal.title);
  const title = `${REALMS[s.realmIndex].name}升至${next.name}${next.tribulation || goal.requiresAscension ? '（假定渡劫成功，额外感悟为零）' : ''}`;
  if (goal.requiresAscension) {
    const trial = startAscension({ ...s, ascensionMirrorCleared: true });
    return preview(s, trial && completeAscension({ ...s, ascensionTrial: trial },
      { ...trial, strike: ASCENSION_RITE.lightning.length, insight: 0 }, createInitialState(s.lastSavedAt)), title);
  }
  const tokens = gateLoot({ ...s, realmIndex: next.index }, { token: realmBreakGuardianTokens(s.realmIndex, next.index) });
  const after: GameState = {
    ...s, ...breakthroughReserve(s), realmIndex: next.index, realmSubStage: isGreaterPass(s.realmIndex) ? 0 : s.realmSubStage,
    ...talentPointGrant(s, realmTalentMilestones(next.index) - realmTalentMilestones(s.realmIndex)),
    goldenCoreGrade: next.index === 4 ? gradeGoldenCore(s, evaluateGameCave(s).hasFiveElementCycle, 0, 0, 0) : s.goldenCoreGrade,
    spiritStones: s.spiritStones + tokens.stones - (REALMS[s.realmIndex].breakthroughReq.spiritStones ?? 0),
    tribulationFoundation: s.tribulationFoundation + Number(!!next.tribulation),
    unlockedSystems: [...new Set([...s.unlockedSystems, ...next.unlocksSystems])],
  };
  Object.assign(after, completePracticeTrial(after)?.nextState);
  if (next.index === 2 && !s.unlockedSystems.includes('cave')) {
    after.discoveredCodex = [...new Set([...s.discoveredCodex, HERB_MAP.green_spirit_grass.codexId])];
    if (!s.caveGrid.some(row => row.some(c => c.buildingId))) {
      after.caveGrid = createStarterCaveGrid(s.caveGrid.length, s.lastSavedAt);
      Object.assign(after, recordCaveProof(after, after.caveGrid));
    }
  }
  return preview(s, { ...after, ...unlockCarriedProof(after) }, title);
}

export function previewCaveBuildingDelta(s: GameState, buildingId: string, row: number, col: number, action: 'build' | 'upgrade') {
  const cell = s.caveGrid[row]?.[col], building = CAVE_BUILDING_MAP[buildingId];
  const title = action === 'build' ? '建造' : '升级';
  const blocked = () => preview(s, null, title);
  if (!s.unlockedSystems.includes('cave') || !cell || !Object.hasOwn(CAVE_BUILDING_MAP, buildingId) ||
    buildingId === POCKET_CORE_BUILDING) return blocked();
  if (action === 'upgrade') {
    const level = cell.level ?? 1;
    if (cell.buildingId !== buildingId || level >= MAX_BUILDING_LEVEL) return blocked();
    const cost = caveUpgradeCost(s, buildingId, level);
    if (s.qi < cost.qi || s.spiritStones < cost.stones) return blocked();
    const caveGrid = s.caveGrid.map(line => [...line]);
    caveGrid[row][col] = { ...cell, level: level + 1 };
    return preview(s, { caveGrid, qi: s.qi - cost.qi, spiritStones: s.spiritStones - cost.stones }, title + building.name);
  }
  const free = !!building.footprint && carriesUnusedProof(s, 'cave_world');
  if (cell.buildingId || (!free && !canBuildCaveBuilding(s, buildingId)) || (building.blueprint && !caveWondersUnlocked(s))) return blocked();
  const cost = caveBuildPayment(s, buildingId, free);
  if (s.spiritStones < cost.stones) return blocked();
  const placement = buildCaveCell(row, col, buildingId, s.lastSavedAt);
  if (free) placement.carriedWonder = true;
  const caveGrid = withPlacement(s.caveGrid, placement);
  if (!caveGrid) return blocked();
  const proof = recordCaveProof(s, caveGrid, building.footprint ? { row, col } : undefined);
  return preview(s, { caveGrid, ...proof, spiritStones: s.spiritStones - cost.stones }, title + building.name);
}

export function previewLawEquipDelta(s: GameState, lawId: string, replace?: string) {
  return preview(s, s.unlockedSystems.includes('laws') && !s.equippedLaws.includes(lawId) ? toggleLaw(s, lawId, replace) : null, '装配法则');
}
export function previewTalentUpgradeDelta(s: GameState, talentId: string) {
  return preview(s, s.unlockedSystems.includes('talents') ? unlockTalent(s, talentId) : null, '点亮星印');
}
export function previewPillConsumeDelta(s: GameState, pillId: string) {
  const effect = !activePracticeTrial(s)?.rules.forbidPills && evaluatePillConsume(s, pillId);
  return preview(s, effect ? {
    pills: { ...s.pills, [pillId]: s.pills[pillId] - 1 },
    retreatBonusQi: s.retreatBonusQi + effect.scaledBonus, qi: s.qi + effect.totalQi,
    spirit: s.spirit + effect.totalSpirit, pillToxicity: effect.nextToxicity,
  } : null, '服丹');
}
