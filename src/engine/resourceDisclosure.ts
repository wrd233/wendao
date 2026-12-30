import { DISCLOSURE_NODE_MAP } from '../data/fiveDomainsContract';
import { starPoolUnlocked } from './starGuardians/engine';
import { grandIdleStonesPerMin, grandIdleEssencePerMin } from '../data/grandTower';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { HEART_DEMON_LIMITS } from '../data/grandTowerContract';
import { DISSOLVE_RELIC_ESSENCE } from '../data/gearDepth';
import { blockedLootPrices } from '../data/longevity';
import { CLONE_JOBS } from '../data/clones';
import { cloneCapacity, cloneJobSpeed } from './cloneEngine';
import { readLifetime } from './natalCraft/lifetime/core';
import { realmSpiritReference } from '../data/realms';
import { SWEEP_RUNS_PER_TOKEN, SWEEP_TOKEN_MIN_WAVE } from '../data/gacha';
import { marketTokenMultiplier } from '../data/singularities';
import { buildDaoAttachment } from '../data/daoAttachment';
import { ALL_MERIDIANS } from '../data/meridians';
import { calamityModifiers, calamityTokenReward } from './karmaEngine';
import { effectiveDropRate, effectiveSweepWave, hyperbolic } from './mathCurves';
import { towerEssence } from './lawEngine';
import { canUnlockMeridian } from './meridianEngine';
import { cultivationRate, nextSecondQi, settleCultivation, spiritRecovery } from './progressionEngine';
import { computeDerivedStats } from './modifierEngine';
import { caveEfficiencyProfile } from './farmEngine';
import { ALCHEMY_VALUE_MULTIPLIER } from './herbImmediateUse';
import { createEmptyCaveGrid, evaluateGameCave } from './caveGrid';
import { hasTalent, starIdleStatus } from './talentEngine';
import { suppressionYield } from './towerSuppression';
import { canDissolveRelic, relicDissolveEssence } from './natalCraft/growth/legacyRules';
import { originalMaturity, wornOriginals23 } from './natalCraft/growth/battle';
import { nextEnhanceMilestone, enhanceCapFor } from './natalCraft/growth/training';
import { COFFER_PERIOD_SEC, OFFLINE_ECONOMY, RETREAT_INTENTS } from '../data/balance';
import { towerIncome } from './towerProgress';
import { equipmentDisclosure, isResourceSinkUnlocked as legacySink } from './equipmentDisclosure';
import type { GameState, SystemId } from '../types/game';
import type { ItemResourceId } from './itemCatalog';

export type GatedLootKind = 'herb' | 'essence' | 'token' | 'reforge' | 'daoEssence' | 'timeDew';

export interface EfficiencyFactor {
  id: string;
  /** 纯结构键，由前端映射大白话文案，不写长段散文 */
  labelKey: string;
  /** 默认简洁中文短标（2~8 字），供测试与兜底显示 */
  shortLabel: string;
  multiplier: number;
  active: boolean;
  system: SystemId;
}

export interface ResourceEfficiencyReadout {
  resource: ItemResourceId | 'herb';
  unlocked: boolean;
  /** 当前综合产出/转化效率倍率（基准 1.0） */
  totalEfficiency: number;
  /** 每小时/每秒核心速率快照（无持续产速时为 0） */
  ratePerSec: number;
  /** 已经生效 + 下一个最值钱可追的效率放大因子（按影响排序，至多 4 条） */
  factors: EfficiencyFactor[];
  /** 最高优先级消耗去处 */
  primarySinkSystem: SystemId;
  primarySinkAnchor: string;
}

export function isResourceSinkUnlocked(state: GameState, resource: ItemResourceId | 'herb') {
  if (state.grandTowerScale === 600) {
    // 首礼领取后，普通请星已经是真实消耗口，无须再等万宝仙坊。
    if (resource === 'immortalSeekTokens' && state.starterGuardianPicked && starPoolUnlocked(state, 'standard')) return true;
    if (resource === 'reforgeStones' && state.bestTowerWave >= DISCLOSURE_NODE_MAP.gear_affix_reforge.unlockStage) return true;
    if (resource === 'relicEssence') return towerEssenceDropUnlocked(state, state.bestTowerWave);
    if (resource === 'daoEssence') return state.unlockedSystems.includes('laws') || state.realmIndex >= 8;
  }
  return legacySink(state, resource);
}

export function clarityFactor(s: GameState) {
  return s.grandTowerScale === 600 && (s.daoClarityUntil ?? 0) > (s.heartDemonPool?.effectiveMinutes ?? 0) * 60
    ? 1 + HEART_DEMON_LIMITS.clarityYieldBonus : 1;
}

export function towerHerbDropUnlocked(
  state: Pick<GameState, 'realmIndex' | 'unlockedSystems' | 'ascensionCount' | 'grandTowerScale'>, floor: number,
): boolean {
  return state.unlockedSystems.includes('alchemy') || state.realmIndex >= 4 || floor >= (state.grandTowerScale === 600 ? 150 : 25);
}

export function towerEssenceDropUnlocked(state: GameState, floor: number): boolean {
  if (state.grandTowerScale === 600) return grandIdleEssencePerMin(state, floor) > 0;
  return floor >= 10 || state.realmIndex >= 2 || equipmentDisclosure(state).showForgeHall;
}

/** Linear in quantity, including fractional patrol yields. Round only at settlement. */
export function convertBlockedLootToStones(kind: GatedLootKind, amount: number, floorOrRealm: number): number {
  return amount > 0 ? amount * blockedLootPrices(floorOrRealm)[kind] : 0;
}

/** Only tower drops use the actual floor exemptions. A chest keeps its vintage but checks today's halls. */
export function gateLoot(state: GameState, loot: Partial<Record<Exclude<GatedLootKind, 'timeDew'>, number>>, floor?: number) {
  let stones = 0;
  function keep(kind: keyof typeof loot, allowed: boolean) {
    const amount = loot[kind] ?? 0;
    if (allowed) return amount;
    stones += convertBlockedLootToStones(kind, amount, floor ?? state.realmIndex);
    return 0;
  }
  const herb = keep('herb', floor === undefined ? isResourceSinkUnlocked(state, 'herb') : towerHerbDropUnlocked(state, floor));
  const essence = keep('essence', !loot.essence || towerEssenceDropUnlocked(state, floor ?? (state.grandTowerScale === 600 ? state.bestTowerWave : 0)));
  let token = keep('token', isResourceSinkUnlocked(state, 'immortalSeekTokens'));
  // Before the market, a 5/10-token first-clear pulse pays 1/2 tokens and keeps the
  // rest as forge capital. Never discount a gift, a stored box or the idle guarantee.
  if (token >= 5 && floor !== undefined && state.grandTowerScale === 600 &&
      floor < DISCLOSURE_NODE_MAP.market_bazaar.unlockStage && !legacySink(state, 'immortalSeekTokens')) {
    const cash = 4 * Math.floor(token / 5);
    token -= cash;
    stones += convertBlockedLootToStones('token', cash, floor);
  }
  const reforge = keep('reforge', !loot.reforge || isResourceSinkUnlocked(state, 'reforgeStones'));
  const daoEssence = keep('daoEssence', (state.grandTowerScale !== 600 && (floor ?? 0) >= 50) || isResourceSinkUnlocked(state, 'daoEssence'));
  return { herb, essence, token, reforge, daoEssence, stones };
}

// Raw guarantee. The loot gate still owns any conversion to stones.
export function cofferGuaranteedTokens(state: GameState) {
  if (state.grandTowerScale !== 600 || state.bestTowerWave < DISCLOSURE_NODE_MAP.tower_auto_push.unlockStage) return 0;
  // Four rolls plus the existing two offline tokens fund one ten-pull even at 1-10.
  return 2;
}

// New coffer rolls also respect the V12 wash gate. Legacy chests keep their own contract.
export function gateCofferLoot(state: GameState, loot: { token: number; essence?: number; reforge?: number }) {
  const blocked = state.bestTowerWave < DISCLOSURE_NODE_MAP.gear_affix_reforge.unlockStage;
  if (!blocked || !loot.reforge) return gateLoot(state, loot);
  const paid = gateLoot(state, { ...loot, reforge: 0 });
  paid.stones += convertBlockedLootToStones('reforge', loot.reforge, state.realmIndex);
  return paid;
}

export function economySideRoutes(state: GameState, caveStonesRate: number) {
  return Number(caveStonesRate > 0) + Number(state.clones.slots.some(({ job }, i) =>
    state.realmIndex >= 5 && (i < 2 || state.realmIndex >= 6 || state.daoUpgrades.dao_clone_slot > 0) &&
    (job === 'travel' || job === 'tower' && state.imprintedSweepWave > 0)) ||
    state.sect.controlledVeins.length > 0 || state.sect.disciples.some(({ job }) => job === 'mine'));
}

export function materialRates(state: GameState, wave: number, sides: number, treasure: boolean) {
  if (wave < 1) return { stones: 0, essence: 0, herbs: 0 };
  if (state.grandTowerScale === 600) {
    const idleMult = readArtifactAggregateBonuses(state).idleStonesMult;
    return { stones: grandIdleStonesPerMin(wave) * idleMult / 60,
      essence: grandIdleEssencePerMin(state, wave) / 60, herbs: 0 };
  }
  const base = {
    stones: (OFFLINE_ECONOMY.farmShare - .01 * sides) * towerIncome(wave) / OFFLINE_ECONOMY.referenceSeconds,
    essence: (8 + 16 * Math.max(0, wave - 4) ** 1.39) / OFFLINE_ECONOMY.referenceSeconds *
      (treasure ? RETREAT_INTENTS.treasure.essence : 1),
    herbs: 1 / (24 * OFFLINE_ECONOMY.farmSeconds),
  };
  const paid = gateLoot(state, { herb: base.herbs, essence: base.essence }, wave);
  return { stones: base.stones + paid.stones, essence: paid.essence, herbs: paid.herb };
}

export const sideStoneCap = (state: GameState) =>
  state.grandTowerScale === 600 ? grandIdleStonesPerMin(state.bestTowerWave) / 60 * OFFLINE_ECONOMY.sideShare * 1.40 :
  towerIncome(state.bestTowerWave) * OFFLINE_ECONOMY.sideShare * 1.40 / OFFLINE_ECONOMY.referenceSeconds;

export function sweepEconomy(s: GameState, multiplier: number, wave: number, sides: number, gain = 1) {
  const dropRate = effectiveDropRate(multiplier * 1.12 ** (s.daoUpgrades.dao_offline_extend ?? 0));
  const sync = wave === s.bestTowerWave ? 1 : 1 / 1.15;
  const loot = 1 + .12 * (2 * hyperbolic(dropRate, 1) - 1);
  const perRun = s.grandTowerScale === 600 ? 0 : (OFFLINE_ECONOMY.sweepShare - .0125 * sides) * towerIncome(wave) * sync * gain * loot / 120;
  const school = s.activeSchoolId === 'xingqiong' ? 1.75 : 1;
  const tokens = (n: number) => wave < SWEEP_TOKEN_MIN_WAVE ? 0 :
    Math.floor(calamityTokenReward(Math.floor(n / SWEEP_RUNS_PER_TOKEN) * marketTokenMultiplier(s), s.calamityLevel) * school);
  return { dropRate, perRun, school, tokens };
}

const SINKS: Record<ItemResourceId | 'herb', [SystemId, string]> = {
  qi: ['meridian', 'dantian'], spiritStones: ['gear', 'gear-enhance'], herb: ['cave', 'cave-seed'],
  relicEssence: ['gear', 'gear-enhance'], immortalSeekTokens: ['market', 'market-gacha'],
  reforgeStones: ['refining', 'refine-start'], talentPoints: ['talents', 'talent-enlighten'],
  daoEssence: ['laws', 'law-essence'], immortalSource: ['prestige', 'ascend-ranks'],
  spirit: ['meridian', 'breakthrough'], timeDew: ['meridian', 'time-warp'],
  heavenShards: ['market', 'market-gacha'], starCoreShards: ['talents', 'talents-cores'],
  deductionPoints: ['meridian', 'meridian-extraordinary'], daoFruits: ['prestige', 'prestige-rebirth'],
  starDust: ['talents', 'talent-enlighten'], fragments: ['clones', 'clone-notices'],
  memoirs: ['clones', 'clone-notices'], faith: ['sect', 'sect-disciples'],
  longevityChests: ['meridian', 'longevity-chests'], bodyTemperExp: ['meridian', 'meridian-temper'],
  bossBreakStacks: ['combat', 'tower-enter'], arenaPrestige: ['arena', 'arena-ladder'],
  pendingCuratedPicks: ['market', 'market-gacha'], pillRefinedEssence: ['alchemy', 'alchemy-pills'],
};

/** Passive rates exclude one-off kills and inventory liquidation. Multipliers can also describe
 * active farming or conversion, so they must never be reapplied to the passive rate. */
export function readResourceEfficiency(state: GameState, resource: ItemResourceId | 'herb'): ResourceEfficiencyReadout {
  const [primarySinkSystem, primarySinkAnchor] = SINKS[resource];
  const out: ResourceEfficiencyReadout = { resource, unlocked: isResourceSinkUnlocked(state, resource),
    totalEfficiency: 1, ratePerSec: 0, factors: [], primarySinkSystem, primarySinkAnchor };
  if (!out.unlocked) return out;
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const factors: EfficiencyFactor[] = [];
  function add(id: string, shortLabel: string, multiplier: number, system: SystemId, active = true) {
    if (multiplier > 1) factors.push({ id, shortLabel, labelKey: 'efficiency.' + id, multiplier, system, active });
  }
  const alchemy = state.unlockedSystems.includes('alchemy') || state.realmIndex >= 4;
  const best = state.bestTowerWave;
  const sides = economySideRoutes(state, cave.totalStonesPerSec);
  const grand = state.grandTowerScale === 600;
  const wave = grand ? 0 : Math.min(best, state.imprintedSweepWave);
  const sweep = sweepEconomy(state, stats.dropRateMultiplier, wave, sides);
  const runs = wave ? (1 + 1 / (stats.lawRules?.sweepEchoEvery ?? Infinity)) / OFFLINE_ECONOMY.sweepSeconds : 0;
  const auto = materialRates(state, grand || state.towerAuto.enabled && state.unlockedSystems.includes('combat') ? best : 0, sides, false);
  const jobs = state.clones.slots.slice(0, cloneCapacity(state));
  const parallel = (job: 'travel' | 'tower') => jobs.filter(slot => slot.job === job).length *
    cloneJobSpeed(state, job) / CLONE_JOBS[job].seconds;
  const travel = parallel('travel');
  const tower = wave ? parallel('tower') : 0;
  const cloneStones = 65 * travel + tower * (10 + effectiveSweepWave(wave) * 1.9) * effectiveDropRate(stats.dropRateMultiplier);
  const sideCap = sideStoneCap(state);
  const patrol = state.towerInk.suppression;
  const route = patrol === null ? null : suppressionYield(patrol);
  const patrolRate = route && patrol !== null ? gateLoot(state, { herb: route.count / route.seconds, daoEssence: route.dao / route.seconds }, patrol) : null;
  const cavePaid = Math.min(cave.totalStonesPerSec, sideCap);
  const surplus = gateLoot(state, { essence: (cave.totalStonesPerSec - cavePaid) / 80 });
  const tokenRate = wave < SWEEP_TOKEN_MIN_WAVE ? 0 : runs / SWEEP_RUNS_PER_TOKEN * marketTokenMultiplier(state) *
    calamityModifiers(state.calamityLevel).treasure * sweep.school;
  const sweepRate = gateLoot(state, { herb: runs / 6, token: tokenRate }, wave);

  switch (resource) {
    case 'qi': {
      const rate = (s: GameState) => cultivationRate(s, computeDerivedStats(s).qiPerSec);
      const bare = { ...state, caveGrid: createEmptyCaveGrid(state.caveGrid.length) };
      const currentRate = cultivationRate(state, stats.qiPerSec);
      const noCave = cave.totalQiPerSec ? rate(bare) : currentRate;
      const noNodes = rate({ ...bare, unlockedMeridians: ['dantian'] });
      const baseline = rate({ ...bare, unlockedMeridians: ['dantian'], meridianFlowFocus: 'sword', greaterMeridianRoute: null });
      out.ratePerSec = nextSecondQi(state, stats.qiPerSec);
      out.totalEfficiency = out.ratePerSec / baseline;
      add('meridians', '冲穴通脉', noCave / noNodes, 'meridian');
      add('flow', '行气路线', noNodes / baseline, 'meridian');
      add('cave', cave.hasFiveElementCycle ? '五行大周天' : '洞府聚灵', currentRate / noCave, 'cave');
      add('warp', '凝露加速', out.ratePerSec / currentRate, 'meridian');
      for (const node of ALL_MERIDIANS) {
        if (!canUnlockMeridian({ ...state, qi: Infinity }, node)) continue;
        const after = rate({ ...state, unlockedMeridians: [...state.unlockedMeridians, node.id] });
        add(node.id, node.name, after / currentRate, 'meridian', false);
      }
      break;
    }
    case 'spiritStones': {
      const attach = buildDaoAttachment(state, stats, state.towerInk.attachedDao);
      const market = attach?.dao === 'market_tycoon' && attach.stage >= 3 ? 1.5 : 1;
      const kit = { ...state, relicLifetime: state.relicLifetime ?? readLifetime(state) };
      const maturity = originalMaturity(kit);
      const clear = (1 + maturity.edge) * maturity.starLayer * maturity.edgeSpeed;
      const income = grand ? grandIdleStonesPerMin : towerIncome;
      const tier = income(Math.max(1, best)) / income(1);
      const drops = stats.dropRateMultiplier * market;
      out.totalEfficiency = tier * clear * drops;
      out.ratePerSec = auto.stones * clarityFactor(state) + runs * sweep.perRun + sweepRate.stones + cavePaid + surplus.stones + Math.min(sideCap, cloneStones) +
        (route ? route.stone / route.seconds : 0) + (patrolRate?.stones ?? 0);
      const noClone = out.ratePerSec - Math.min(sideCap, cloneStones);
      if (noClone > 0) add('clones', '分身并行', out.ratePerSec / noClone, 'clones');
      add('floor', '塔层收益', tier, 'combat');
      add('clear', '武器清怪', clear, 'gear');
      add('drops', '寻宝掉率', drops, 'market');
      if (best) add('next_floor', '推进一层', income(best + 1) / income(best), 'combat', false);
      const weapon = wornOriginals23(kit).find(o => o.id === kit.relicLifetime.slots.weapon);
      if (weapon && state.unlockedSystems.includes('gear')) {
        const level = weapon.enhance ?? 0;
        const target = nextEnhanceMilestone(level, enhanceCapFor(weapon, state));
        if (target) {
          const items = kit.relicLifetime.items.map(o => o.id === weapon.id ? { ...o, enhance: target } : o);
          const after = originalMaturity({ ...kit, relicLifetime: { ...kit.relicLifetime, items } });
          add('sharpen', '淬锋提速', (1 + after.edge) * after.starLayer * after.edgeSpeed / clear, 'gear', false);
        }
      }
      break;
    }
    case 'herb': {
      const farm = caveEfficiencyProfile(state, cave, stats);
      const copies = stats.lawRules?.cropCopies ?? 1;
      const travelHerbs = travel * (1 + (state.ascensionCount ? .25 : 0) + 1 / (stats.lawRules?.travelGiftEvery ?? Infinity));
      out.ratePerSec = farm.herbsPerSec + auto.herbs + sweepRate.herb + (patrolRate?.herb ?? 0) + tower / 4 + travelHerbs;
      out.totalEfficiency = farm.herbGrowthMultiplier * farm.mutationMultiplier * copies * (alchemy ? ALCHEMY_VALUE_MULTIPLIER : 1);
      add('growth', '灵田生长', farm.herbGrowthMultiplier, 'cave');
      add('mutation', '灵草异变', farm.mutationMultiplier, 'cave');
      add('copies', '法则复收', copies, 'laws');
      add('alchemy', '入炉炼丹', ALCHEMY_VALUE_MULTIPLIER, 'alchemy', alchemy);
      if (alchemy) { out.primarySinkSystem = 'alchemy'; out.primarySinkAnchor = 'furnace'; }
      break;
    }
    case 'relicEssence': {
      const overflow = surplus.essence;
      out.ratePerSec = auto.essence + overflow;
      const base = 8 / OFFLINE_ECONOMY.referenceSeconds;
      const tier = materialRates(state, best, sides, false).essence / base;
      const spare = state.ownedRelics.filter(id => canDissolveRelic(state, id)).map(id => relicDissolveEssence(state, id));
      out.totalEfficiency = Math.max(1, tier) + overflow / base;
      add('essence', '塔层炼魄', tier, 'combat');
      add('forge', '闲兵炼魄', Math.max(0, ...spare) / DISSOLVE_RELIC_ESSENCE.rare, 'forge', false);
      add('next_essence', '推进一层', materialRates(state, best + 1, sides, false).essence / (base * Math.max(1, tier)), 'combat', false);
      break;
    }
    case 'spirit':
      out.ratePerSec = spiritRecovery(state.spirit, realmSpiritReference(state.realmIndex, state), stats.spiritPerSec, 1);
      out.totalEfficiency = out.ratePerSec / OFFLINE_ECONOMY.spiritRate[state.realmIndex];
      add('spirit', '神识恢复', out.totalEfficiency, 'meridian');
      if (alchemy) { out.primarySinkSystem = 'alchemy'; out.primarySinkAnchor = 'furnace'; }
      break;
    case 'timeDew':
      out.ratePerSec = settleCultivation(state, cultivationRate(state, stats.qiPerSec), 1).timeDew - state.timeDew;
      break;
    case 'immortalSeekTokens':
      if (grand && starPoolUnlocked(state, 'standard')) {
        out.primarySinkSystem = 'talents';
        out.primarySinkAnchor = '';
      }
      out.ratePerSec = cofferGuaranteedTokens(state) / COFFER_PERIOD_SEC + tokenRate + (hasTalent(state, 'spirit_echo') ? (travel + tower) / 6 : 0);
      out.totalEfficiency = marketTokenMultiplier(state) * sweep.school;
      add('seek', '寻仙收益', out.totalEfficiency, 'market');
      break;
    case 'talentPoints': {
      const idle = starIdleStatus(state);
      out.ratePerSec = idle.remaining > 0 ? 1 / idle.interval : 0;
      out.totalEfficiency = 1800 / idle.interval;
      add('idle', '星盘静悟', out.totalEfficiency, 'talents');
      break;
    }
    case 'daoEssence':
      out.totalEfficiency = stats.tower.offlineRate * sweep.school;
      out.ratePerSec = runs * towerEssence(wave) / 5 * out.totalEfficiency + (patrolRate?.daoEssence ?? 0);
      add('dao', '拓印道韵', out.totalEfficiency, 'combat');
      break;
  }
  const ranked = factors.sort((a, b) => b.multiplier - a.multiplier);
  const next = ranked.find(f => !f.active);
  out.factors = ranked.filter(f => f.active).slice(0, next ? 3 : 4);
  if (next) out.factors = [...out.factors, next].sort((a, b) => b.multiplier - a.multiplier);
  return out;
}
