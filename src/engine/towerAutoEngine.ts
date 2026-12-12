import { makeLog } from '../utils/gameLog';
import { ABYSS_START } from '../data/abyss';
import { collectSpiritFire } from './alchemyEngine';
import { creditDaoEssence } from './lawEngine';
import { OFFLINE_ECONOMY, RETREAT_INTENTS } from '../data/balance';
import { towerWorldLimit } from './combat/runRules';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import type { GameState, TowerAutoState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { recordAbyssProgress } from './ascensionEngine';
import { calamityModifiers } from './karmaEngine';
import { talentPointGrant, towerTalentMilestones } from './talentEngine';
import { towerIncome, towerWaveVitality, towerBossWeight, towerMilestoneAt, towerTreasurePayout } from './towerProgress';

const FARM_ROUND_SEC = OFFLINE_ECONOMY.farmSeconds;
const HERB_ID = 'green_spirit_grass';
const isBoss = (wave: number) => wave % TOWER_BOSS_INTERVAL === 0;
const pushSeconds = (wave: number) => isBoss(wave) ? 12 : 8;
const clearBlock = { blockedBossWave: null, blockedKind: null, blockedRequiredPower: null, blockedPowerRatio: null, bossReadyToChallenge: false };

export function economySideRoutes(state: GameState, caveStonesRate: number) {
  return Number(caveStonesRate > 0) + Number(state.clones.slots.some(({ job }, i) =>
    state.realmIndex >= 5 && (i < 2 || state.realmIndex >= 6 || state.daoUpgrades.dao_clone_slot > 0) &&
    (job === 'travel' || job === 'tower' && state.imprintedSweepWave > 0)) ||
    state.sect.controlledVeins.length > 0 || state.sect.disciples.some(({ job }) => job === 'mine'));
}

function materialRates(wave: number, sides: number, treasure: boolean) {
  if (wave < 1) return { stones: 0, essence: 0, herbs: 0 };
  return {
    stones: (OFFLINE_ECONOMY.farmShare - .01 * sides) * towerIncome(wave) / OFFLINE_ECONOMY.referenceSeconds,
    essence: (8 + 16 * Math.max(0, wave - 4) ** 1.39) / OFFLINE_ECONOMY.referenceSeconds *
      (treasure ? RETREAT_INTENTS.treasure.essence : 1),
    herbs: 1 / (24 * FARM_ROUND_SEC),
  };
}

// The first rubbing is a player choice. Later records apply to the next sweep,
// never retroactively to the interval that earned them.
export function followImprint(state: Pick<GameState, 'bestTowerWave' | 'imprintedSweepWave'>, wave: number) {
  return state.imprintedSweepWave > 0 && wave > state.bestTowerWave ? { imprintedSweepWave: wave } : {};
}

export function towerAutoRates(state: GameState, sides = 0) {
  const { enabled, currentWave } = state.towerAuto;
  return materialRates(enabled ? Math.min(state.bestTowerWave, currentWave) : 0, sides, false);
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
  const segment = getTowerSegment(wave);
  const boss = isBoss(wave);
  const trials = boss ? (wave <= 15 ? 8 : wave <= 50 ? 9.5 : 11) * towerBossWeight(wave) : 2.9;
  const required = towerWaveVitality(wave, segment, specialTowerFloor(wave)) *
    trials * calamityModifiers(state.calamityLevel).enemyHp / 28;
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

export function advanceTowerAuto(state: GameState, seconds: number, stats: DerivedStats, sides = 0, treasure = false): Partial<GameState> {
  const auto = state.towerAuto;
  if (!auto.enabled || state.bestTowerWave < 1 || !state.unlockedSystems.includes('combat')) return {};

  const worldLimit = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  let best = state.bestTowerWave;
  let abyss = { abyssBestWave: state.abyssBestWave, immortalSource: state.immortalSource };
  let currentWave = Math.min(best, worldLimit) + 1;
  let progressSec = auto.mode === 'push' && auto.currentWave === currentWave ? auto.progressSec : 0;
  let mode: TowerAutoState['mode'] = 'push';
  let block: Pick<TowerAutoState, keyof typeof clearBlock> = clearBlock;
  let remaining = seconds;
  const bank = { ...auto.bankedLoot };
  const accrue = (wave: number, duration: number) => {
    const rates = materialRates(Math.min(best, wave), sides, treasure);
    bank.spiritStones += rates.stones * duration;
    bank.relicEssence += rates.essence * duration;
    bank.herbs += rates.herbs * duration;
  };
  while (mode === 'push') {
    const probe = towerProbe(state, stats, currentWave);
    if (!probe.worldOpen || probe.ratio < 1) {
      if (probe.worldOpen) {
        block = { ...clearBlock, blockedBossWave: currentWave, blockedKind: probe.kind,
          blockedRequiredPower: probe.required, blockedPowerRatio: probe.ratio };
      }
      mode = 'farm';
      currentWave--;
      progressSec = 0;
      accrue(currentWave, remaining);
      break;
    }
    const duration = pushSeconds(currentWave) - progressSec;
    const spent = Math.min(remaining, duration);
    accrue(currentWave - 1, spent);
    remaining -= spent;
    progressSec += spent;
    if (spent < duration) break;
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
    towerAuto: { ...auto, ...block, mode, currentWave, progressSec,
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
  const reward = best > state.bestTowerWave ? towerRewardUpdate({ ...state, ...update }, best) : null;
  return { ...update, ...reward };
}

export function towerRewardUpdate(state: GameState, wave: number): Partial<GameState> | null {
  const payout = towerTreasurePayout(state.towerRewardWave, wave, state.ascensionCount > 0);
  if (!payout) return null;
  const title = towerMilestoneAt(payout.through)?.title;
  const items = [
    payout.stones ? `灵石 +${payout.stones}` : '',
    payout.dew ? `凝露 +${payout.dew}` : '',
    payout.essence ? `道韵 +${payout.essence}` : '',
    payout.source ? `仙源 +${payout.source}` : '',
  ].filter(Boolean);
  return {
    towerRewardWave: payout.through,
    ...(wave >= 15 && !state.spiritFires.includes('lotus') ? collectSpiritFire(state, 'lotus') : {}),
    spiritStones: state.spiritStones + payout.stones,
    timeDew: state.timeDew + payout.dew,
    daoEssence: creditDaoEssence(state.daoEssence, payout.essence),
    immortalSource: Math.min(Number.MAX_SAFE_INTEGER, state.immortalSource + payout.source),
    logs: [
      makeLog('loot', `镇妖碑第 ${payout.through} 层 · 【${title}】等 ${payout.count} 份秘宝入库。\n${items.join(' · ')}`),
      ...state.logs,
    ].slice(0, 40),
  };
}
