import { HERB_MAP } from '../data/herbs';
import { computeDerivedStats } from './modifierEngine';
import { REALMS } from '../data/realms';
import { RETREAT_INTENTS } from '../data/balance';
import { getTowerSegment } from '../data/roguelike';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState, OfflineSummary, SystemId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { cultivationGoal } from './attentionEngine';
import { caveBuildCost } from './caveGrid';
import { cloneCapacity } from './cloneEngine';
import { buyBossInsight, canSetRetreatIntent, sinkLevelCost } from './sinkEngine';
import { towerProbe } from './towerAutoEngine';
import { towerIncome } from './towerProgress';
import { towerWorldLimit, towerWorldLimitHint } from './combat/runRules';

export type ReturnActionKind = 'breakthrough_ready' | 'tower_world_limit' | 'sect_urgent' |
  'major_gate_actionable' | 'tower_blocked_sink' | 'high_value_discovery' | 'missing_setup' | 'steady_claim';

interface ReturnAction {
  label: string;
  targetSystem: SystemId | null;
  guideTarget?: string;
  towerWave?: number;
}

export interface OfflineReturnDiagnosis {
  headline: string;
  subline: string;
  primaryAction: ReturnAction & { kind: ReturnActionKind };
  secondaryActions: ReturnAction[];
  highlights: { label: string; value: string }[];
  goalDelta?: { label: string; beforePct: number; afterPct: number };
}

export function checkExitReadiness(state: GameState): ReturnAction & { tone: string } {
  const { bestTowerWave: best, imprintedSweepWave: imprint } = state;
  if (best < 1) return { label: '试剑过了第一层，塔里就能送来灵材', targetSystem: 'combat', guideTarget: 'tower-enter', tone: 'urgent' };
  if (!imprint) return { label: '刻下塔绩，便可照着旧路寻宝', targetSystem: 'combat', guideTarget: 'tower-imprint', tone: 'gold' };
  if (best - imprint >= 3) {
    const gain = Math.round(100 * (1.15 * towerIncome(best) / towerIncome(imprint) - 1));
    return { label: `更新拓印 ${imprint} → ${best} 层 · 扫荡灵石 +${gain}%`, targetSystem: 'combat', guideTarget: 'tower-imprint', tone: 'jade' };
  }
  if (state.realmIndex >= 2 && state.caveGrid.some((row) => row.some((cell) => cell.buildingId === 'herb_plot' && !cell.farm?.herbId))) {
    return { label: '洞府尚有空田 · 播种待明晨异变', targetSystem: 'cave', guideTarget: 'cave-seed', tone: 'jade' };
  }
  const idle = state.clones.slots.slice(0, cloneCapacity(state)).findIndex(({ job }) => job === 'idle');
  if (idle >= 0) {
    return { label: '尚有闲置分身 · 指派今夜差事', targetSystem: 'clones', guideTarget: 'clone-job-' + idle, tone: 'violet' };
  }
  return { label: `万事俱备 · 今夜${RETREAT_INTENTS[canSetRetreatIntent(state, state.retreatIntent) ? state.retreatIntent : 'breakthrough'].name}`, targetSystem: null, tone: 'jade' };
}

export function diagnoseOfflineReturn(
  before: GameState, after: GameState, summary: Omit<OfflineSummary, 'diagnosis'>, stats: DerivedStats,
): OfflineReturnDiagnosis {
  const beforeGoal = cultivationGoal(before);
  const goal = cultivationGoal(after, stats.caveQiPerSec);
  // The current pass alone is actionable. Never spend on an optional legacy gate during a minor pass.
  const missing = goal.gates.filter((gate) => gate.id !== 'qi' && gate.id !== 'spirit' && gate.current < gate.required);
  const caveGate = missing.find((gate) => gate.id === 'cave');
  const tower = after.towerAuto;
  const wave = tower.blockedBossWave;
  const probe = wave === null || wave <= after.bestTowerWave ? null : towerProbe(after, stats, wave);
  const needsPower = probe?.worldOpen && probe.ratio < 1;
  const worldLimit = towerWorldLimit(after.ascensionCount > 0, after.immortalRank);
  const percent = probe ? Math.round(probe.ratio * 100) : 0;
  const readiness = checkExitReadiness(after);
  const discovery: ReturnAction[] = [];
  if (summary.relicDrops.length) discovery.push({ label: '查看新获古宝', targetSystem: 'gear', guideTarget: 'loot-relic-' + summary.relicDrops[0] });
  if (summary.urgentDispatchSpawned || summary.clones.notices.length) discovery.push({ label: '查收游历信札', targetSystem: 'clones', guideTarget: 'clone-notices' });
  if (summary.refining?.inscription) discovery.push({ label: '查看淬铭法宝', targetSystem: 'refining' });
  const mutation = Object.keys(summary.mutatedHerbs).length > 0;
  if (mutation) discovery.push(after.realmIndex >= 4
    ? { label: '用异变灵草试药', targetSystem: 'alchemy', guideTarget: 'alchemy-experiment' }
    : { label: '查看异变灵田', targetSystem: 'cave' });
  if (summary.starPointsGained > 0) discovery.push({ label: '分配新悟道点', targetSystem: 'talents' });
  // A return can be profitable and still have no discretionary stones:
  // the locked breakthrough reserve is not the budget for an optional sink.
  const spare = after.spiritStones - (REALMS[after.realmIndex].breakthroughReq.spiritStones ?? 0);
  const canWarm = after.realmIndex >= 2 && summary.spiritStonesGained > 0 &&
    spare >= sinkLevelCost('leyline', after.leylineLevel);
  const canForge = after.realmIndex >= 3 && summary.relicEssenceGained > 0 &&
    after.relicEssence >= sinkLevelCost('swordVault', after.swordVaultLevel);
  const canInsight = needsPower && summary.spiritGained > 0 && wave !== null && wave % 5 === 0 && buyBossInsight(after, 'tower', wave);
  const warm = { label: '温养地脉', targetSystem: 'cave', guideTarget: 'leyline-sink' } as const;
  const forge = { label: '祭炼剑匣', targetSystem: 'gear', guideTarget: 'sword-vault-sink' } as const;
  const urgent = after.sect.expedition?.contested || after.sectInvasion ? 'sect' : after.rescueEvent?.source;
  let primaryAction: OfflineReturnDiagnosis['primaryAction'];
  let headline: string;
  let subline: string;
  if (goal.ready && !after.realmCelebration) {
    headline = '气机圆满 · 破境已备';
    subline = goal.title;
    primaryAction = { kind: 'breakthrough_ready', label: goal.requiresAscension ? '查看飞升传承' : '去破境', targetSystem: goal.requiresAscension ? 'prestige' : 'meridian',
      guideTarget: goal.requiresAscension ? 'ascend-start' : 'breakthrough' };
  } else if (after.bestTowerWave >= worldLimit) {
    headline = '锁妖塔 · 界域封顶';
    subline = towerWorldLimitHint(worldLimit);
    primaryAction = { kind: 'tower_world_limit', label: '前往兵解与飞升', targetSystem: 'prestige' };
  } else if (urgent) {
    headline = '急报入山 · 待你驰援';
    subline = urgent === 'sect' ? '山门战事待亲临' : '游历分身正待接应';
    primaryAction = { kind: 'sect_urgent', label: '亲临破局', targetSystem: urgent,
      guideTarget: urgent === 'sect' ? after.sectInvasion ? 'sect-defense' : 'sect-manifest' : 'clone-rescue' };
  } else if (missing.length <= 2 && caveGate &&
      summary.spiritStonesGained > 0 && (canWarm || spare >= caveBuildCost(after, 'herb_plot'))) {
    headline = '大境在望 · 阵眼待补';
    subline = `洞府聚灵每秒 ${caveGate.current.toFixed(1)} / ${caveGate.required}`;
    primaryAction = { kind: 'major_gate_actionable', label: '前往洞府补阵', targetSystem: 'cave',
      guideTarget: canWarm ? 'leyline-sink' : 'cave-building-herb_plot' };
  } else if (missing.length <= 2 && missing.some((gate) => gate.id === 'codex') && mutation && after.realmIndex >= 4) {
    headline = '大境在望 · 仙录待补';
    subline = '闭关所得异变灵草可用于试药';
    primaryAction = { kind: 'major_gate_actionable', label: '前往丹房试药', targetSystem: 'alchemy', guideTarget: 'alchemy-experiment' };
  } else if (wave !== null && needsPower && (canWarm || canForge || canInsight)) {
    const segment = getTowerSegment(wave);
    headline = `第 ${wave} 层 · 底蕴待补`;
    subline = `战力约 ${percent}% · ${segment.armorReduction > .34 ? '玄甲宜换毒或阵' : segment.poisonResist > .4 ? '毒抗偏高，宜用剑雷' : '可先补强再战'}`;
    primaryAction = { kind: 'tower_blocked_sink', ...(canWarm ? warm : canForge ? forge :
      { label: '参悟妖王破绽', targetSystem: 'combat', guideTarget: 'tower-insight', towerWave: wave }) };
  } else if (discovery.length) {
    headline = '闭关有得 · 新缘入手';
    subline = discovery[0].label;
    primaryAction = { kind: 'high_value_discovery', ...discovery[0] };
  } else if (!after.bestTowerWave || !after.imprintedSweepWave) {
    headline = after.bestTowerWave ? '塔绩待拓' : '初夜待试剑';
    subline = readiness.label;
    primaryAction = { ...readiness, kind: 'missing_setup', label: after.bestTowerWave ? '前往拓印' : '去锁妖塔试剑' };
  } else {
    headline = '回到仙山';
    subline = readiness.label;
    primaryAction = { kind: 'steady_claim', label: '回到仙山', targetSystem: null };
  }

  const highlights: OfflineReturnDiagnosis['highlights'] = [];
  if (summary.suppression) highlights.push({ label: '镇守第 ' + summary.suppression.wave + ' 层',
    value: HERB_MAP[summary.suppression.herb].name + ' ×' + summary.suppression.count });
  if (wave !== null && tower.bossReadyToChallenge) highlights.push({ label: '第 ' + wave + ' 层',
    value: after.towerInk.trusted === wave ? '神识未能破关' : after.towerInk.seen.includes(wave) ? '等你再战' : '初见待赴' });
  if (summary.towerAutoToWave > summary.towerAutoFromWave) highlights.push({ label: '神识探塔', value: `${summary.towerAutoFromWave} → ${summary.towerAutoToWave} 层` });
  if (summary.relicDrops.length) highlights.push({ label: '新获古宝', value: RELIC_MAP[summary.relicDrops[0]].name });
  if (summary.bossBreakStacksGained > 0) highlights.push({ label: '破阵剑意', value: `+${summary.bossBreakStacksGained} 层` });
  if (summary.urgentDispatchSpawned) highlights.push({ label: '游历传讯', value: '万里急报' });
  if (summary.starDustGained > 0) highlights.push({ label: '星辉余悟', value: `+${summary.starDustGained}` });
  const spirit = summary.relicGrowth.find(({ fromLevel, toLevel }) => toLevel > fromLevel);
  if (spirit) highlights.push({ label: '器灵成长', value: `${spirit.fromLevel} → ${spirit.toLevel} 阶` });

  const g = summary.garden;
  const kitchen: ReturnAction[] = g && (g.picked || g.used || g.stopped || g.remainingSec !== undefined) && after.unlockedSystems.includes('alchemy')
    ? [{ label: '去丹房看火', targetSystem: 'alchemy' }] : [];
  const secondaryActions = [...kitchen, ...discovery, ...(canWarm ? [warm] : []), ...(canForge ? [forge] : [])]
    .filter((action, index, list) => action.targetSystem !== primaryAction.targetSystem &&
      list.findIndex((entry) => entry.targetSystem === action.targetSystem) === index).slice(0, 2);
  const readyPct = (gates: typeof goal.gates) => Math.round(100 * gates.reduce((sum, gate) =>
    sum + Math.min(1, gate.current / gate.required), 0) / gates.length);
  const bossFocus = primaryAction.kind === 'tower_blocked_sink';
  const goalDelta = bossFocus && wave !== null ? {
    label: `第 ${wave} 层胜算`, beforePct: Math.round(towerProbe(before, computeDerivedStats(before), wave).ratio * 100), afterPct: percent,
  } : goal.gates.length && beforeGoal.gates.length ? {
    label: goal.title, beforePct: readyPct(beforeGoal.gates), afterPct: readyPct(goal.gates),
  } : undefined;
  // A moving threshold is already named by the progress row. Do not print the same goal twice.
  if (primaryAction.kind === 'breakthrough_ready' && goalDelta?.label === subline &&
      goalDelta.beforePct !== goalDelta.afterPct) subline = primaryAction.label;
  return { headline, subline, primaryAction, secondaryActions, highlights: highlights.slice(0, 4), goalDelta };
}

/** Selected summary fields can be absent in retained/imported evidence. Missing is not zero. */
export type OfflineReceipt = Partial<Omit<OfflineSummary, 'diagnosis'>> & {
  diagnosis?: OfflineSummary['diagnosis'];
};
const NET_FIELDS = ['qiGained', 'spiritGained', 'spiritStonesGained', 'relicEssenceGained', 'timeDewGained',
  'daoEssenceGained', 'immortalSeekTokensGained', 'bodyTemperGained', 'starDustGained'] as const;
export type OfflineNetField = typeof NET_FIELDS[number];
export type OfflineEvent =
  | { kind: 'tower-record'; from: number; to: number; origin: 'offline' }
  | { kind: 'relic-spirit'; id: string; exp: number; from: number; to: number }
  | { kind: 'relic-drop' | 'codex' | 'opened-meridian'; id: string }
  | { kind: 'suppression'; wave: number; id: string; count: number }
  | { kind: 'overflow-chests' | 'star-points' | 'break-stacks' | 'journey-memoirs'; count: number }
  | { kind: 'dispatch' }
  | { kind: 'inscription'; id: string };
const n = (value: number | undefined) => value !== undefined && Number.isFinite(value) ? value : null;
const entries = (counts: Record<string, number>) => Object.entries(counts).filter(([, count]) => count > 0)
  .map(([id, count]) => ({ id, count }));
const changes = (before: Record<string, number>, after: Record<string, number>) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap(id => {
    const delta = (after[id] ?? 0) - (before[id] ?? 0);
    return delta ? [{ id, delta }] : [];
  });

/** 'state' is the post-settlement snapshot; 'before', when supplied, must be from THAT settlement.
 * A retained receipt alone cannot reconstruct old inventory, individual battles or who pressed a button.
 * This projection never settles time or grants anything. Pass null explicitly for a short unrecorded visit.
 */
export function offlineReturnFacts(state: GameState, receipt: OfflineReceipt | null = state.pendingOfflineSummary, before?: GameState) {
  const tower = { currentRecord: state.bestTowerWave, lifetimeRecord: state.towerPeakWave, manualLifeRecord: state.lifeManualTowerWave,
    manualVictoriesDuringAbsence: null, from: n(receipt?.towerAutoFromWave), to: n(receipt?.towerAutoToWave),
    blockRecorded: receipt?.towerAutoBlockedWave !== undefined, blockedAt: n(receipt?.towerAutoBlockedWave ?? undefined), autoRetried: receipt?.towerAutoAutoRetried ?? null };
  const life = { realm: state.realmIndex, rebirths: state.reincarnationCount, ascensions: state.ascensionCount };
  if (!receipt) return { source: 'unrecorded' as const, tower, life, ledger: null, events: null, duration: null, furnace: null, conditions: null };
  // The raw production API leaves both timestamps equal; the closed resume API never reverses them.
  // Only the furnace consumes herbs during settlement. Each item's observed loss is a lower bound
  // on consumption, even when it was also harvested. Missing bills for an open kiln are unknown.
  let inventoryNet = null;
  if (before && before.lastSavedAt <= state.lastSavedAt && before.reincarnationCount === state.reincarnationCount &&
      before.ascensionCount === state.ascensionCount &&
      (receipt.spiritStonesGained === undefined || state.spiritStones - before.spiritStones === receipt.spiritStonesGained)) {
    const herbs = changes(before.herbs, state.herbs);
    const used = receipt.garden?.used ?? (state.unlockedSystems.includes('alchemy') ? Infinity : 0);
    if (herbs.reduce((loss, { delta }) => loss - Math.min(0, delta), 0) <= used)
      inventoryNet = { herbs, pills: changes(before.pills, state.pills) };
  }
  const events: OfflineEvent[] = [];
  if (tower.from !== null && tower.to !== null && tower.to > tower.from)
    events.push({ kind: 'tower-record', from: tower.from, to: tower.to, origin: 'offline' });
  for (const x of receipt.relicGrowth ?? []) if (x.exp > 0 || x.toLevel > x.fromLevel)
    events.push({ kind: 'relic-spirit', id: x.id, exp: x.exp, from: x.fromLevel, to: x.toLevel });
  for (const id of receipt.relicDrops ?? []) events.push({ kind: 'relic-drop', id });
  for (const id of receipt.openedMeridians ?? []) events.push({ kind: 'opened-meridian', id });
  for (const id of receipt.newCodexUnlocked ?? []) events.push({ kind: 'codex', id });
  if (receipt.suppression && receipt.suppression.count > 0)
    events.push({ kind: 'suppression', wave: receipt.suppression.wave, id: receipt.suppression.herb, count: receipt.suppression.count });
  for (const [kind, count] of [['overflow-chests', receipt.longevityChestsGained], ['star-points', receipt.starPointsGained],
    ['break-stacks', receipt.bossBreakStacksGained], ['journey-memoirs', receipt.travelMemoirsGained]] as const)
    if (count !== undefined && count > 0) events.push({ kind, count });
  if (receipt.urgentDispatchSpawned) events.push({ kind: 'dispatch' });
  if (receipt.refining?.inscription) events.push({ kind: 'inscription', id: receipt.refining.relicId });
  const net = NET_FIELDS.flatMap(field => {
    const delta = n(receipt[field]);
    return delta !== null && delta !== 0 ? [{ field, delta }] : [];
  });
  return {
    source: 'summary' as const, life, tower, events,
    conditions: {
      pastEffectiveLimit: receipt.overflowSec === undefined ? null : receipt.overflowSec > 0,
      furnaceStopped: receipt.garden ? !!receipt.garden.stopped : null,
      autoBlocked: receipt.towerAutoBlockedWave === undefined ? null : receipt.towerAutoBlockedWave !== null,
    },
    duration: { elapsed: n(receipt.elapsedSec), effective: n(receipt.effectiveSec), overflow: n(receipt.overflowSec) },
    ledger: {
      // Signed net currency, gross activity and inventory changes are different things.
      net, unknownNet: NET_FIELDS.filter(field => n(receipt[field]) === null),
      stonesBySource: receipt.spiritStonesBreakdown ?? null, sweepBasis: n(receipt.sweepBasisWave), sweeps: n(receipt.sweepRuns),
      harvested: receipt.herbsHarvested ? entries(receipt.herbsHarvested) : null,
      mutated: receipt.mutatedHerbs ? entries(receipt.mutatedHerbs) : null,
      crafted: receipt.pillsCrafted ? entries(receipt.pillsCrafted) : null,
      inventoryNet,
      growthRecorded: receipt.relicGrowth !== undefined, dropsRecorded: receipt.relicDrops !== undefined,
      retreatIntent: receipt.retreatIntentApplied ?? null,
    },
    furnace: receipt.garden ?? null, // Preserve the settlement's exact stop cause, reserve and remaining time.
  };
}
