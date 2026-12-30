import { majorRealmTierOf } from '../data/fiveDomainsContract';
import { rankGateWave, subStageGains } from '../data/heartDemon';
import { GRAND_DOMAINS, grandMigrationWeaponFloor, grandDomainIndex, isEligibleForOldDomainBossAwe } from '../data/grandTower';
import { GRAND_ABYSS_START, GRAND_ABYSS_BAND_SIZE, MORTAL_GRAND_CAP, OLD_DOMAIN_BOSS_AWE_MULT,
  STAGES_PER_DOMAIN, toGrandStageRef } from '../data/grandTowerContract';
import { grandAbyssMultiplier } from '../data/abyss';
import { grandStageBudget } from './towerProgress';
import { enhanceMultiplierFor } from './natalCraft/growth/training';
import { originalStarMultiplier } from './natalCraft/growth/battle';
import { readLifetime } from './natalCraft/lifetime/core';
import { towerWeaponOffer } from './curatedPickEngine';
import { type DemonClear } from './heartDemonEngine';
import { cashOutChainPatch, settleChainClearPatch } from './towerInk/chainPush';
import { accrueIdleChestPatch, claimIdleChestPatch } from './idleChestEngine';
import { clarityFactor } from './resourceDisclosure';
import { LAST_RANK_SEAL, passage, passed, RETRY_BUDGET, waitAtDoor } from './towerPassage';
import { autoSetup } from './towerFusion';
import { ARENA_HZ, ARENA_LIMIT } from './towerInk';
import { advanceSuppression, suppressionYield } from './towerSuppression';
import { awardOrigin23, collectWithOrigin } from './battleRewards/origin23';
import { excludedTowerRelics } from './battleRewards/tower';
import { towerFinds } from './chronicle/livesCarry';
import { makeLog } from '../utils/gameLog';
import { ABYSS_START, ABYSS_BAND_SIZE } from '../data/abyss';
import { collectSpiritFire } from './alchemyEngine';
import { creditDaoEssence } from './lawEngine';
import { gateLoot, materialRates } from './resourceDisclosure';
export { economySideRoutes } from './resourceDisclosure';
import { towerWorldLimit } from './combat/runRules';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import type { GameState, TowerAutoState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { recordAbyssProgress } from './ascensionEngine';
import { calamityModifiers } from './karmaEngine';
import { talentPointGrant, towerTalentMilestones } from './talentEngine';
import { towerWaveVitality, towerBossWeight, towerMilestoneAt, towerTreasurePayout } from './towerProgress';

const HERB_ID = 'green_spirit_grass';
const isBoss = (wave: number) => wave % TOWER_BOSS_INTERVAL === 0;
const pushSeconds = (wave: number) => isBoss(wave) ? 12 : 8;
const clearBlock = { blockedBossWave: null, blockedKind: null, blockedRequiredPower: null, blockedPowerRatio: null, bossReadyToChallenge: false };

// The first rubbing is a player choice. Later records apply to the next sweep,
// never retroactively to the interval that earned them.
export function followImprint(state: Pick<GameState, 'bestTowerWave' | 'imprintedSweepWave'>, wave: number) {
  return state.imprintedSweepWave > 0 && wave > state.bestTowerWave ? { imprintedSweepWave: wave } : {};
}

export function towerAutoRates(state: GameState, sides = 0) {
  if (state.grandTowerScale === 600) {
    const rates = materialRates(state, state.bestTowerWave, sides, false);
    return { ...rates, stones: rates.stones * clarityFactor(state) };
  }
  const enabled = state.towerAuto.enabled && state.unlockedSystems.includes('combat');
  return materialRates(state, enabled ? state.bestTowerWave : 0, sides, false);
}

export function towerPowerBlock(auto: Pick<TowerAutoState, 'blockedBossWave' | 'blockedPowerRatio'>, bestWave: number, worldLimit: number) {
  const { blockedBossWave, blockedPowerRatio } = auto;
  return blockedBossWave !== null && blockedBossWave > bestWave && blockedBossWave <= worldLimit && blockedPowerRatio !== null && blockedPowerRatio < 1
    ? { wave: blockedBossWave, ratio: blockedPowerRatio } : null;
}

export function towerChallengeLabel(wave: number, ratio: number) {
  return `亲临破关 · 第 ${wave} 层（战力约 ${Math.round(ratio * 100)}%）`;
}

export function retryTowerPush(auto: TowerAutoState, wave: number): TowerAutoState {
  return { ...auto, ...clearBlock, enabled: true, mode: 'push', currentWave: wave, progressSec: 0 };
}

export function followManualTowerClear(auto: TowerAutoState, wave: number, worldLimit: number): TowerAutoState {
  if (wave >= worldLimit) return { ...auto, ...clearBlock, mode: 'farm', currentWave: worldLimit, progressSec: 0 };
  if (auto.blockedBossWave !== null && wave >= auto.blockedBossWave) return retryTowerPush(auto, wave + 1);
  if (auto.mode === 'push' && wave >= auto.currentWave) return { ...auto, currentWave: wave + 1, progressSec: 0 };
  return auto;
}

export function towerProbe(state: GameState, stats: DerivedStats, wave: number) {
  if (state.grandTowerScale === 600) return grandProbe(state, stats, wave);
  const segment = getTowerSegment(wave);
  const boss = isBoss(wave);
  if (state.towerInk.started && wave > LAST_RANK_SEAL) {
    // No extra 1.15 damage, no fictional pill or proc. Compare steady strikes
    // with the real time limit and this particular floor's resistance and HP.
    const { player, enemy } = autoSetup(state, state.towerInk, wave, stats);
    const power = player.attack * player.speed * (1 + player.crit * (player.critDamage - 1));
    const required = enemy.hp * 1.15 / (ARENA_LIMIT / ARENA_HZ);
    return { required, ratio: power / required,
      worldOpen: wave <= towerWorldLimit(state.ascensionCount > 0, state.immortalRank),
      kind: wave % 10 === 0 ? 'major_boss' : boss ? 'minor_boss' : 'normal' } as const;
  }
  const trials = boss ? (wave <= 15 ? 8 : wave <= 50 ? 9.5 : 11) * towerBossWeight(wave) : 2.9;
  const required = towerWaveVitality(wave, segment, specialTowerFloor(wave)) *
    trials * calamityModifiers(state.calamityLevel).enemyHp / 28 * (state.towerInk.started ? 1.15 : 1);
  const attack = stats.swordDamage * stats.swordAttackSpeed;
  const count = stats.swordCount;
  const crit = 1 + stats.critChance * (stats.critMultiplier - 1);
  const form = stats.combatForm.id;
  const output = form === 'thunder_cast' ? attack * count ** .72 * stats.thunderDamageMultiplier * .96
    : form === 'venom_aura' ? attack * count ** .65 * stats.poisonDamageMultiplier * (1 - segment.poisonResist) * 1.12
    : form === 'orbit_array' ? Math.max(attack * count ** .66 * .86, stats.caveLaserDps * .38 * stats.swordAttackSpeed)
    : attack * count ** .87 * crit * (1 - segment.armorReduction);
  const power = output + stats.sectFormationDps / 1.8 + (form === 'orbit_array' ? 0 : stats.caveLaserDps * .3);
  const worldOpen = wave <= towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  return { required, ratio: power / required, worldOpen,
    kind: wave % 10 === 0 ? 'major_boss' : boss ? 'minor_boss' : 'normal' } as const;
}

export function advanceTowerAuto(state: GameState, seconds: number, stats: DerivedStats, sides = 0, treasure = false,
  holdFrontier = false, online = true): Partial<GameState> {
  const auto = state.towerAuto;
  if (state.grandTowerScale === 600) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return {};
    const rates = materialRates(state, state.bestTowerWave, 0, false);
    const accrued = accrueIdleChestPatch(state, seconds, rates.stones, rates.essence, online);
    return { ...accrued, ...claimIdleChestPatch({ ...state, ...accrued }, true),
      towerAuto: { ...auto, ...clearBlock, mode: 'farm', currentWave: Math.max(1, state.bestTowerWave), progressSec: 0 } };
  }
  let towerInk = state.towerInk;
  if (!auto.enabled || (state.bestTowerWave < 1 && towerInk.trusted !== 1) ||
      !state.unlockedSystems.includes('combat') || !Number.isFinite(seconds) || seconds < 0) return {};

  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  let best = state.bestTowerWave;
  let entrustedCleaver = false;
  let abyss = { abyssBestWave: state.abyssBestWave, immortalSource: state.immortalSource };
  let currentWave = Math.min(best, worldLimit) + 1;
  let progressSec = auto.mode === 'push' && auto.currentWave === currentWave ? auto.progressSec : 0;
  let mode: TowerAutoState['mode'] = 'push';
  let block: Pick<TowerAutoState, keyof typeof clearBlock> = clearBlock;
  let remaining = seconds;
  const bank = { ...auto.bankedLoot };
  let budget = RETRY_BUDGET;
  const accrue = (wave: number, duration: number) => {
    const rates = materialRates(state, Math.min(best, wave), sides, treasure);
    bank.spiritStones += rates.stones * duration;
    bank.relicEssence += rates.essence * duration;
    bank.herbs += rates.herbs * duration;
  };
  // The character cannot combat the next enemy twice. Ordinary income from
  // the cleared side of the door still accrues even during a long hidden duel.
  if (holdFrontier) accrue(best, remaining);
  while (!holdFrontier && mode === 'push') {
    const probe = towerProbe(state, stats, currentWave);
    const path = probe.worldOpen && passage(state, towerInk, stats, currentWave, probe.ratio, pushSeconds(currentWave), budget);
    if (path && path.deferred) {
      // Never block the page on a whole season of battles. Keep the next
      // challenge, credit only the already conquered floor, and resume next tick.
      accrue(best, remaining);
      break;
    }
    if (path && path.simulatedTicks) budget -= Math.max(ARENA_HZ, path.simulatedTicks);
    if (!path || !path.allowed) {
      if (probe.worldOpen) {
        block = { ...clearBlock, blockedBossWave: currentWave, blockedKind: probe.kind,
          blockedRequiredPower: probe.required, blockedPowerRatio: probe.ratio,
          bossReadyToChallenge: !!path && path.waiting };
        if (path && path.waiting) towerInk = waitAtDoor(towerInk, currentWave, remaining);
      }
      mode = 'farm';
      currentWave--;
      progressSec = 0;
      accrue(currentWave, remaining);
      break;
    }
    // A changed stance can change the duration of a retry. Never refund elapsed
    // time or use waiting credit to pretend an entrusted duel already happened.
    const needed = Math.max(0, path.duration - progressSec);
    const saved = path.entrusted ? 0 : Math.min(needed, towerInk.momentum);
    if (saved) towerInk = { ...towerInk, momentum: towerInk.momentum - saved };
    const duration = needed - saved;
    const spent = Math.min(remaining, duration);
    accrue(currentWave - 1, spent);
    remaining -= spent;
    progressSec += spent + saved;
    if (spent < duration) break;
    if (currentWave === 5 && path.entrusted && path.proof && !excludedTowerRelics(state).has('relic_iron_cleaver')) entrustedCleaver = true;
    towerInk = passed(towerInk, currentWave, path);
    best = currentWave++;
    if (state.ascensionCount > 0 && best >= ABYSS_START && best > abyss.abyssBestWave) {
      abyss = recordAbyssProgress({ ...state, ...abyss }, best);
    }
    progressSec = 0;
  }
  const stones = Math.floor(bank.spiritStones + 1e-9);
  const essence = Math.floor(bank.relicEssence + 1e-9);
  const herbs = Math.floor(bank.herbs + 1e-9);
  const update: Partial<GameState> = {
    ...(towerInk !== state.towerInk ? { towerInk } : {}),
    towerAuto: { ...auto, ...(holdFrontier ? {} : { ...block, mode, currentWave, progressSec }),
      bankedLoot: { spiritStones: bank.spiritStones - stones, relicEssence: bank.relicEssence - essence, herbs: bank.herbs - herbs } },
    ...(best > state.bestTowerWave ? {
      ...abyss,
      bestTowerWave: best,
      ...followImprint(state, best),
      towerPeakWave: Math.max(state.towerPeakWave, best),
      ...talentPointGrant(state, towerTalentMilestones(best) - towerTalentMilestones(state.bestTowerWave)),
    } : {}),
    spiritStones: state.spiritStones + stones,
    relicEssence: state.relicEssence + essence,
    ...(herbs ? {
      herbs: { ...state.herbs, [HERB_ID]: (state.herbs[HERB_ID] ?? 0) + herbs },
      discoveredCodex: [...new Set([...state.discoveredCodex, HERB_MAP[HERB_ID].codexId])],
    } : {}),
  };
  if (entrustedCleaver) {
    const earned = { ...state, ...update };
    const ids = ['relic_iron_cleaver'];
    Object.assign(update, collectWithOrigin(earned, ids, awardOrigin23(state, 'tower', '5', 'entrusted')),
      { lives: towerFinds(earned, 5, ids) });
  }
  const reward = best > state.bestTowerWave ? towerRewardUpdate({ ...state, ...update }, best) : null;
  return { ...update, ...reward };
}

// A live battle pauses the frontier only. The chosen patrol keeps its own clock,
// also when active tower climbing is disabled or the page went to sleep.
export function advanceLivingTower(state: GameState, seconds: number, stats: DerivedStats,
  sides = 0, treasure = false, paused = false, online = true): Partial<GameState> {
  const climb = advanceTowerAuto(state, seconds, stats, sides, treasure, paused, online);
  if (state.towerInk.suppression === null) return climb;
  const current = { ...state, ...climb };
  const patrol = advanceSuppression(current, seconds);
  if (patrol.herbs) {
    const floor = state.towerInk.suppression;
    const { material } = suppressionYield(floor);
    const paid = gateLoot(current, {
      herb: patrol.herbs[material] - (current.herbs[material] ?? 0),
      daoEssence: (patrol.daoEssence ?? current.daoEssence) - current.daoEssence,
    }, floor);
    if (!paid.herb) {
      delete patrol.herbs;
      delete patrol.discoveredCodex;
    }
    if (!paid.daoEssence) delete patrol.daoEssence;
    patrol.spiritStones = (patrol.spiritStones ?? current.spiritStones) + paid.stones;
  }
  return { ...climb, ...patrol };
}

export function towerRewardUpdate(state: GameState, wave: number): Partial<GameState> | null {
  const payout = towerTreasurePayout(state.towerRewardWave, wave, state.ascensionCount > 0, state);
  if (!payout) return null;
  if (state.grandTowerScale === 600 && payout.essence) {
    const loot = gateLoot(state, { daoEssence: payout.essence });
    payout.essence = loot.daoEssence;
    payout.stones += loot.stones;
  }
  const title = towerMilestoneAt(payout.through, state)?.title;
  const items = [
    payout.stones ? `灵石 +${payout.stones}` : '',
    payout.dew ? `凝露 +${payout.dew}` : '',
    payout.essence ? `道韵 +${payout.essence}` : '',
    payout.source ? `仙源 +${payout.source}` : '',
  ].filter(Boolean);
  return {
    towerRewardWave: payout.through,
    ...(wave >= (state.grandTowerScale === 600 ? 150 : 15) && !state.spiritFires.includes('lotus') ? collectSpiritFire(state, 'lotus') : {}),
    spiritStones: state.spiritStones + payout.stones,
    timeDew: state.timeDew + payout.dew,
    daoEssence: creditDaoEssence(state.daoEssence, payout.essence),
    immortalSource: Math.min(Number.MAX_SAFE_INTEGER, state.immortalSource + payout.source),
    logs: [
      makeLog('loot', `镇妖碑${state.grandTowerScale === 600 ? toGrandStageRef(payout.through).label : `第 ${payout.through} 层`} · 【${title}】等 ${payout.count} 份秘宝入库。\n${items.join(' · ')}`),
      ...state.logs,
    ].slice(0, 40),
  };
}

export function grandTowerWorldLimit(state: GameState) {
  if (state.realmIndex < 11 || !state.ascensionCount) {
    const domainLimit = (grandDomainIndex(state) + 1) * STAGES_PER_DOMAIN;
    if (state.grandTowerScale !== 600) return Math.min(MORTAL_GRAND_CAP, domainLimit);
    // 只放行跨大境挑战。同境内部的换段仍走原修行门槛，例如筑基初期到筑基圆满。
    const next = state.bestTowerWave + 1;
    const target = GRAND_DOMAINS[Math.floor(state.bestTowerWave / STAGES_PER_DOMAIN)];
    const crossing = state.realmIndex >= 1 && target &&
      majorRealmTierOf(target.realmIndex) > majorRealmTierOf(state.realmIndex);
    const limit = crossing ? next : state.bestTowerWave;
    return Math.min(MORTAL_GRAND_CAP, Math.max(domainLimit, limit));
  }
  return state.immortalRank >= 5 ? Infinity : rankGateWave(state.immortalRank + 1, state);
}

// Diagnostic only. The reference loadout is fixed by the domain, never by
// the inspected player's current gear. Nothing here can authorize a clear.
function grandProbe(s: GameState, stats: DerivedStats, wave: number) {
  const ref = toGrandStageRef(wave);
  const domain = Math.min(ref.domain - 1, GRAND_DOMAINS.length);
  const plan = GRAND_DOMAINS[domain];
  const level = plan?.startLevel ?? 200;
  const stars = GRAND_DOMAINS[domain - 1]?.stars ?? 1;
  const reference = { grandTowerScale: 600 as const, realmIndex: plan?.realmIndex ?? 11,
    domainSegment: plan?.domainSegment ?? 0, realmSubStage: 0 as const };
  const entry = subStageGains(reference.realmIndex, 0, reference).martial *
    enhanceMultiplierFor(level) * originalStarMultiplier(stars);
  // Neutral sword benchmarks measured at 灵海 / 小周天 (10c §2).
  const base = domain === 0 ? 54.675645608130914 : 132.171 * (domain === 1 ? 1.125 : 1);
  const { required } = grandStageBudget(wave, base * entry);
  const book = readLifetime(s);
  const weapon = book.items.find(o => o.id === book.slots.weapon);
  const lv = weapon?.enhance ?? 0;
  const star = weapon?.stars ?? 1;
  const floor = grandMigrationWeaponFloor(s, lv, star);
  const legacy = subStageGains(s.realmIndex, s.realmSubStage).martial;
  const martial = subStageGains(s.realmIndex, s.realmSubStage, s).martial;
  const abyss = s.realmIndex === 11 ? grandAbyssMultiplier(GRAND_ABYSS_START + s.immortalRank * GRAND_ABYSS_BAND_SIZE) : 1;
  const power = stats.swordDamage * stats.swordAttackSpeed * (1 + stats.critChance * (stats.critMultiplier - 1)) *
    martial / legacy * enhanceMultiplierFor(floor.level) / enhanceMultiplierFor(lv) *
    originalStarMultiplier(floor.stars) / originalStarMultiplier(star) * abyss *
    (isEligibleForOldDomainBossAwe(s, wave) ? OLD_DOMAIN_BOSS_AWE_MULT : 1);
  return { required, ratio: power / required, worldOpen: wave <= grandTowerWorldLimit(s),
    kind: ref.isDomainBoss ? 'major_boss' : ref.isMiniBoss ? 'minor_boss' : 'normal' } as const;
}

// Adapt only the band coordinate for the existing immortal-source payout.
// The real record remains a 601+ stage, never a converted rank or a free pass.
function grandAbyssProgress(s: GameState, stage: number) {
  if (stage < GRAND_ABYSS_START || stage <= s.abyssBestWave) return {};
  const oldBand = (n: number) => n < GRAND_ABYSS_START ? 0 : ABYSS_START +
    Math.floor((n - MORTAL_GRAND_CAP) / GRAND_ABYSS_BAND_SIZE) * ABYSS_BAND_SIZE;
  const { immortalSource } = recordAbyssProgress({ ...s, abyssBestWave: oldBand(s.abyssBestWave) }, oldBand(stage));
  return { abyssBestWave: stage, immortalSource };
}

// Supply the pre-clear state and any guaranteed battle loot together. Apply
// once per manual win, before rendering a receipt or entering the next room.
export function settleGrandTowerClearPatch(state: GameState, payload: DemonClear,
  baseLoot: Partial<Pick<GameState, 'spiritStones' | 'relicEssence' | 'herbs'>> = {}): Partial<GameState> | null {
  const { stage } = payload;
  if (state.grandTowerScale !== 600 || !Number.isSafeInteger(stage) || stage < 1 ||
      stage > state.bestTowerWave + 1 || stage > grandTowerWorldLimit(state)) return null;
  const stones = baseLoot.spiritStones ?? state.spiritStones;
  const essence = (baseLoot.relicEssence ?? state.relicEssence) - state.relicEssence;
  const herbs = baseLoot.herbs ?? state.herbs;
  const herb = Object.entries(herbs).reduce((sum, [id, qty]) => sum + qty - (state.herbs[id] ?? 0), 0);
  if (stones < state.spiritStones || essence < 0 || herb < 0) return null;
  const paid = gateLoot(state, { essence, herb }, stage);
  const patch: Partial<GameState> = { spiritStones: stones + paid.stones,
    ...(paid.essence && { relicEssence: state.relicEssence + paid.essence }), ...(paid.herb && { herbs }) };
  const s = { ...state, ...patch };
  function apply(delta: Partial<GameState> | null) {
    Object.assign(s, delta);
    Object.assign(patch, delta);
  }
  const clear = settleChainClearPatch(s, payload);
  if (clear.bestTowerWave === undefined) return null;
  apply(clear);
  if (stage > state.bestTowerWave) {
    apply({ towerAuto: { ...s.towerAuto, ...clearBlock, mode: 'farm', currentWave: stage, progressSec: 0 } });
    apply(grandAbyssProgress(s, stage));
    apply(towerRewardUpdate(s, stage));
    // Reuse the fixed two-weapon offer without changing its legacy trigger.
    if (stage === 15) apply(towerWeaponOffer({ ...state, bestTowerWave: 2 }, { ...s, bestTowerWave: 3 }, 3));
    if (stage === 65 && !s.unlockedSystems.includes('forge')) apply({ unlockedSystems: [...s.unlockedSystems, 'forge'] });
    apply({ lifeManualTowerWave: Math.max(stage, s.lifeManualTowerWave),
      towerManualFirstClears: s.towerManualFirstClears.includes(stage) ? s.towerManualFirstClears : [...s.towerManualFirstClears, stage] });
  }
  if (toGrandStageRef(stage).isDomainBoss) apply(cashOutChainPatch(s, 'domain_clear'));
  return patch;
}
