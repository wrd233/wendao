import { STARTER_GUARDIAN_BONUS_TOKENS, STARTER_GUARDIAN_CHOICE_IDS, STARTER_GUARDIAN_UNLOCK_REALM,
  STARTER_GUARDIAN_UNLOCK_STAGE, type StarterGuardianChoiceId } from '../../data/playerLoopContract';
import { getEffectiveCapsWithDao } from '../realmCapEngine';
import { DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch, grantFirstProof } from '../daoMasteryEngine';
import { readArtifactAggregateBonuses } from '../reincarnationArtifactEngine';
import {
  APERTURE_CRAFT_COST,
  APERTURE_PITY_SELECT,
  APERTURE_WISH_LIMIT,
  ELITE_GUARDIAN_IDS,
  ENGRAVE_RESPEC_STONES,
  FACTION_COUNTERS,
  GUARDIAN_FACTIONS,
  GUARDIAN_PRESET_LIMIT,
  GUARDIAN_RANKS,
  MAX_APERTURE_COUNT,
  MAX_ENGRAVE_LEVEL,
  MAX_GUARDIAN_RANK,
  MAX_NATAL_GU_LEVEL,
  MERCHANT_GUEST_COST,
  OVERFLOW_COPY_SHARDS,
  REGULAR_FACTIONS,
  SHARD_EXCHANGE_COST,
  STAR_CALL_POOLS,
  STAR_CHESS_STAGES,
  STAR_GUARDIAN_MAP,
  STAR_REFLECTION_MAP,
  STAR_TIDES,
  VENERABLE_GUARDIAN_IDS,
  engraveStepCost,
  natalGuStepCost,
  type GuardianFaction,
  type GuardianId,
  type GuardianPoolId,
  type GuardianRegularFaction,
  type StarReflectionId,
  type StarTacticMode,
} from '../../data/starGuardians';
import { TOWER_BOSS_INTERVAL } from '../../data/gacha';
import type { GameState } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';
import { evaluateGameCave } from '../caveGrid';
import { daoTier } from '../daoLadderEngine';
import type {
  GuardianBattleSpec,
  OwnedGuardian,
  StarBattleSquad,
  StarCallOutcome,
  StarGuardiansState,
} from './types';

export function createStarGuardiansState(): StarGuardiansState {
  return {
    owned: {},
    activeSquad: [],
    presets: Array(GUARDIAN_PRESET_LIMIT).fill(null),
    activeReflections: [],
    tactic: 'balanced',
    wishlist: {
      court: ['long_gong', 'chen_yi'],
      shadow: ['bo_qing', 'bai_ningbing'],
      domains: ['wu_yong', 'lu_weiyin'],
      rogue: ['dongfang_changfan', 'qihai_laozu'],
    },
    factionPool: 'court',
    factionTarget: 'long_gong',
    venerableTarget: 'xing_su',
    apertureWishlist: [],
    tideIndex: 0,
    tideObservedAt: 0,
    chessCleared: 0,
    merchantGuestId: null,
    firstBattleCleared: false,
    starterGiftClaimed: false,
    materials: {
      factionTickets: 0,
      starJade: 0,
      traces: { court: 0, shadow: 0, domains: 0, rogue: 0 },
      guMortal: 0,
      guImmortal: 0,
      guVenerable: 0,
      apertureMat: 0,
      apertureSelectScrolls: 0,
      sandCyan: 0,
      sandViolet: 0,
      starShards: 0,
    },
    pity: {
      standardPity: 0,
      standardTenPity: 0,
      factionPity: 0,
      factionMiss: 0,
      venerablePity: 0,
      totalCalls: 0,
      apertureCraftCount: 0,
    },
  };
}

export function readStarGuardians(state: Pick<GameState, 'starGuardians'>): StarGuardiansState {
  if (!state.starGuardians) return createStarGuardiansState();
  const base = createStarGuardiansState();
  return {
    ...base,
    ...state.starGuardians,
    wishlist: { ...base.wishlist, ...state.starGuardians.wishlist },
    materials: {
      ...base.materials,
      ...state.starGuardians.materials,
      traces: { ...base.materials.traces, ...state.starGuardians.materials?.traces },
    },
    pity: { ...base.pity, ...state.starGuardians.pity },
  };
}

export function starPoolUnlocked(state: GameState, pool: GuardianPoolId): boolean {
  const cfg = STAR_CALL_POOLS[pool];
  if (pool === 'standard') return state.realmIndex >= STARTER_GUARDIAN_UNLOCK_REALM ||
    state.bestTowerWave >= STARTER_GUARDIAN_UNLOCK_STAGE || (state.grandTowerScale !== 600 && state.unlockedSystems.includes('talents'));
  return daoTier(state, 'talent_sovereign') >= cfg.unlockStarTier || state.realmIndex >= cfg.unlockRealm;
}

export function unlockedGuardianSlots(state: GameState): number {
  return getEffectiveCapsWithDao(state).guardianSlots;
}

function practice(state: GameState, event: keyof typeof DAO_PRACTICE_XP_EVENTS.talent_sovereign, count = 1) {
  return grantDaoPracticeExpPatch(state, 'talent_sovereign', DAO_PRACTICE_XP_EVENTS.talent_sovereign[event] * count, event);
}

export function canClaimFirstStarCallGift(state: GameState): boolean {
  return state.grandTowerScale === 600 && !state.starterGuardianPicked && starPoolUnlocked(state, 'standard');
}

export function claimFirstStarCallGiftPatch(state: GameState): Partial<GameState> | null {
  if (!canClaimFirstStarCallGift(state)) return null;
  return { immortalSeekTokens: state.immortalSeekTokens + STARTER_GUARDIAN_BONUS_TOKENS,
    starterGuardianPicked: true, starGuardians: { ...readStarGuardians(state), starterGiftClaimed: true } };
}

export function canClaimStarterGuardian(state: GameState) {
  return state.grandTowerScale !== 600 && !state.starterGuardianPicked && (state.realmIndex >= STARTER_GUARDIAN_UNLOCK_REALM ||
    state.bestTowerWave >= STARTER_GUARDIAN_UNLOCK_STAGE);
}

export function claimStarterGuardianPatch(state: GameState, choice: StarterGuardianChoiceId): Partial<GameState> | null {
  if (!canClaimStarterGuardian(state) || !STARTER_GUARDIAN_CHOICE_IDS.includes(choice)) return null;
  const { sg } = grantGuardianCopy(readStarGuardians(state), choice);
  const activeSquad = [choice, ...sg.activeSquad.filter(id => id !== choice)].slice(0, 4);
  return { starterGuardianPicked: true,
    immortalSeekTokens: state.immortalSeekTokens + STARTER_GUARDIAN_BONUS_TOKENS,
    starGuardians: { ...sg, starterGiftClaimed: true, activeSquad } };
}

export function maxReflectionSlots(state: GameState): number {
  const tier = daoTier(state, 'talent_sovereign');
  const ever = state.everDaoTiers.talent_sovereign ?? 0;
  if (tier >= 6) return 2;
  if (tier >= 4 || ever >= 7) return 1;
  return 0;
}

/** 根据本世境界逐段解封（跨轮回不丢养成，新世炼气不秒天秒地） */
export function effectiveGuardianProgression(
  state: Pick<GameState, 'realmIndex'> & Partial<GameState>,
  owned: OwnedGuardian,
): { rank: number; guLevel: number; apertureCount: number; engraveLevel: number; sealed: boolean } {
  const caps = getEffectiveCapsWithDao(state);
  const rank = Math.min(owned.rank, caps.guardianRankCap);
  const guLevel = rank >= 4 ? Math.min(owned.natalGuLevel, caps.guardianGuCap) : 0;
  const apertureCount = rank >= 6 ? Math.min(owned.apertureCount, caps.guardianApertureCap) : 0;
  // 旧版仅传境界的预览在化神就已展示全部铭刻。
  const engraveCap = !state.daoTiers && state.realmIndex >= 6 ? MAX_ENGRAVE_LEVEL : caps.guardianEngraveCap;
  const engraveLevel = rank >= 7 ? Math.min(owned.engraveLevel, engraveCap) : 0;
  const sealed = rank < owned.rank || guLevel < owned.natalGuLevel ||
    apertureCount < owned.apertureCount || engraveLevel < owned.engraveLevel;
  return { rank, guLevel, apertureCount, engraveLevel, sealed };
}

export function copiesNeededToMax(owned: OwnedGuardian): number {
  const cfg = STAR_GUARDIAN_MAP[owned.id];
  let total = 0;
  for (let r = owned.rank + 1; r <= MAX_GUARDIAN_RANK; r++) {
    const cost = cfg.rarity === 'venerable' ? GUARDIAN_RANKS[r].venerableCost : GUARDIAN_RANKS[r].eliteCost;
    total += cost.copies;
  }
  return Math.max(0, total - owned.copies);
}

export function grantGuardianCopy(
  sg: StarGuardiansState,
  id: GuardianId,
): { sg: StarGuardiansState; isNew: boolean; convertedShards: number } {
  const cfg = STAR_GUARDIAN_MAP[id];
  const existing = sg.owned[id];
  if (!existing) {
    const initRank = cfg.rarity === 'venerable' ? 2 : 0;
    const entry: OwnedGuardian = {
      id,
      rank: initRank,
      copies: 0,
      natalGuLevel: 0,
      apertureCount: 0,
      engraveLevel: 0,
      engraveSpentCyan: 0,
      engraveSpentViolet: 0,
    };
    return {
      sg: { ...sg, owned: { ...sg.owned, [id]: entry } },
      isNew: true,
      convertedShards: 0,
    };
  }
  if (existing.rank >= MAX_GUARDIAN_RANK || copiesNeededToMax(existing) <= 0) {
    return {
      sg: {
        ...sg,
        materials: { ...sg.materials, starShards: sg.materials.starShards + OVERFLOW_COPY_SHARDS },
      },
      isNew: false,
      convertedShards: OVERFLOW_COPY_SHARDS,
    };
  }
  return {
    sg: {
      ...sg,
      owned: { ...sg.owned, [id]: { ...existing, copies: existing.copies + 1 } },
    },
    isNew: false,
    convertedShards: 0,
  };
}

export function claimStarterStarGift(state: GameState): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  if (state.grandTowerScale === 600 || sg.starterGiftClaimed || !starPoolUnlocked(state, 'standard')) return null;
  return {
    immortalSeekTokens: state.immortalSeekTokens + 20,
    starGuardians: {
      ...sg,
      starterGiftClaimed: true,
      materials: { ...sg.materials, guMortal: sg.materials.guMortal + 20 },
    },
  };
}

function pickFrom<T>(arr: readonly T[], random: () => number): T {
  return arr[Math.min(arr.length - 1, Math.floor(random() * arr.length))];
}

export function performStarCall(
  state: GameState,
  pool: GuardianPoolId,
  count: 1 | 10,
  random = Math.random,
): { outcomes: StarCallOutcome[]; nextState: Partial<GameState> } | null {
  if ((count !== 1 && count !== 10) || !starPoolUnlocked(state, pool)) return null;
  let sg = readStarGuardians(state);
  const poolCfg = STAR_CALL_POOLS[pool];

  // Check currency
  if (pool === 'standard' && state.immortalSeekTokens < count) return null;
  if (pool === 'faction' && sg.materials.factionTickets < count) return null;
  if (pool === 'venerable' && sg.materials.starJade < count) return null;

  // Deduct currency
  let tokens = state.immortalSeekTokens;
  let stones = state.spiritStones;
  if (pool === 'standard') tokens -= count;
  else if (pool === 'faction') sg = { ...sg, materials: { ...sg.materials, factionTickets: sg.materials.factionTickets - count } };
  else sg = { ...sg, materials: { ...sg.materials, starJade: sg.materials.starJade - count } };

  const tide = STAR_TIDES[sg.tideIndex % STAR_TIDES.length];
  const outcomes: StarCallOutcome[] = [];

  for (let i = 0; i < count; i++) {
    sg = { ...sg, pity: { ...sg.pity, totalCalls: sg.pity.totalCalls + 1 } };

    if (pool === 'standard') {
      const nextPity = sg.pity.standardPity + 1;
      const nextTen = sg.pity.standardTenPity + 1;
      const roll = random();
      const firstElite = state.grandTowerScale === 600 && sg.pity.totalCalls === 10 && !Object.keys(sg.owned).length;
      const hitVenerable = !firstElite && nextPity < poolCfg.pity && roll < poolCfg.baseVenerableRate;
      const starterGuarantee = firstElite || (state.grandTowerScale !== 600 && state.starterGuardianPicked &&
        sg.pity.totalCalls === 10 && Object.keys(sg.owned).length === 1 && !hitVenerable);
      const hitElite = starterGuarantee || nextPity >= poolCfg.pity || (!hitVenerable && roll < poolCfg.baseVenerableRate + poolCfg.baseEliteRate);

      if (hitVenerable) {
        const gid = pickFrom(VENERABLE_GUARDIAN_IDS, random);
        const granted = grantGuardianCopy(sg, gid);
        sg = { ...granted.sg, pity: { ...granted.sg.pity, standardPity: 0, standardTenPity: 0 } };
        outcomes.push({
          kind: 'guardian', guardianId: gid, faction: 'venerable',
          isNew: granted.isNew, isVenerable: true, convertedShards: granted.convertedShards,
        });
      } else if (hitElite) {
        const faction = pickFrom(REGULAR_FACTIONS, random);
        const wished = sg.wishlist[faction].filter((id) => STAR_GUARDIAN_MAP[id]?.faction === faction);
        const candidates = wished.length > 0 ? wished : ELITE_GUARDIAN_IDS.filter((id) => STAR_GUARDIAN_MAP[id].faction === faction);
        const missing = starterGuarantee ? ELITE_GUARDIAN_IDS.filter(id => !sg.owned[id]) : [];
        const preferred = REGULAR_FACTIONS.flatMap(f => sg.wishlist[f]).filter(id => missing.includes(id));
        const natural = pickFrom(preferred.length ? preferred : missing.length ? missing : candidates, random);
        const gid = resolveFirstBond(sg, natural);
        const granted = grantGuardianCopy(sg, gid);
        sg = { ...granted.sg, pity: { ...granted.sg.pity, standardPity: 0, standardTenPity: 0 } };
        outcomes.push({
          kind: 'guardian', guardianId: gid, faction: STAR_GUARDIAN_MAP[gid].faction,
          isNew: granted.isNew, onWishlist: REGULAR_FACTIONS.some(f => sg.wishlist[f].includes(gid)), convertedShards: granted.convertedShards,
        });
      } else {
        const faction = pickFrom(REGULAR_FACTIONS, random);
        const high = nextTen >= 10 || random() < 0.28;
        const baseAmt = high ? 20 : 10;
        const tideBonus = faction === tide.faction ? Math.ceil(baseAmt * 0.2) : 0;
        const amt = baseAmt + tideBonus;
        sg = {
          ...sg,
          pity: { ...sg.pity, standardPity: nextPity, standardTenPity: high ? 0 : nextTen },
          materials: {
            ...sg.materials,
            traces: { ...sg.materials.traces, [faction]: sg.materials.traces[faction] + amt },
          },
        };
        outcomes.push({
          kind: 'traces', tracesFaction: faction, tracesAmount: amt,
          bonusLabel: tideBonus > 0 ? `${tide.name} +${tideBonus}` : undefined,
        });
      }
    } else if (pool === 'faction') {
      const faction = sg.factionPool;
      const nextPity = sg.pity.factionPity + 1;
      const hit = nextPity >= poolCfg.pity || random() < poolCfg.baseEliteRate;
      if (hit) {
        const poolIds = ELITE_GUARDIAN_IDS.filter((id) => STAR_GUARDIAN_MAP[id].faction === faction);
        const target = sg.factionTarget && poolIds.includes(sg.factionTarget) ? sg.factionTarget : null;
        const hitTarget = !!target && (sg.pity.factionMiss >= 1 || random() < 0.65);
        const gid = hitTarget && target ? target : pickFrom(poolIds.filter((id) => !target || id !== target), random);
        const granted = grantGuardianCopy(sg, gid);
        sg = {
          ...granted.sg,
          pity: { ...granted.sg.pity, factionPity: 0, factionMiss: target ? (hitTarget ? 0 : 1) : 0 },
        };
        outcomes.push({
          kind: 'guardian', guardianId: gid, faction,
          isNew: granted.isNew, onWishlist: hitTarget, convertedShards: granted.convertedShards,
        });
      } else {
        const amt = 16 + (faction === tide.faction ? 4 : 0);
        sg = {
          ...sg,
          pity: { ...sg.pity, factionPity: nextPity },
          materials: {
            ...sg.materials,
            traces: { ...sg.materials.traces, [faction]: sg.materials.traces[faction] + amt },
          },
        };
        outcomes.push({ kind: 'traces', tracesFaction: faction, tracesAmount: amt });
      }
    } else {
      // venerable stargazing pool (40 hard lock, zero-junk materials)
      const nextPity = sg.pity.venerablePity + 1;
      const hit = nextPity >= poolCfg.pity || random() < poolCfg.baseVenerableRate;
      if (hit) {
        const gid = sg.venerableTarget;
        const cfg = STAR_GUARDIAN_MAP[gid];
        const granted = grantGuardianCopy(sg, gid);
        sg = { ...granted.sg, pity: { ...granted.sg.pity, venerablePity: 0 } };
        outcomes.push({
          kind: 'guardian', guardianId: gid, faction: cfg.faction,
          isNew: granted.isNew, isVenerable: cfg.rarity === 'venerable', onWishlist: true, convertedShards: granted.convertedShards,
        });
      } else {
        const r = random();
        let bonusLabel: string;
        if (r < 0.30) {
          sg = { ...sg, materials: { ...sg.materials, guImmortal: sg.materials.guImmortal + 8, guVenerable: sg.materials.guVenerable + 4 } };
          bonusLabel = '仙阶精粹 ×8 · 尊阶精粹 ×4';
        } else if (r < 0.60) {
          sg = { ...sg, materials: { ...sg.materials, apertureMat: sg.materials.apertureMat + 6 } };
          bonusLabel = '仙窍灵材 ×6';
        } else if (r < 0.85) {
          sg = { ...sg, materials: { ...sg.materials, sandCyan: sg.materials.sandCyan + 12, sandViolet: sg.materials.sandViolet + 6 } };
          bonusLabel = '青星砂 ×12 · 紫星砂 ×6';
        } else {
          const bonusStones = 600 + state.realmIndex * 220;
          stones += bonusStones;
          bonusLabel = `灵石 ×${bonusStones}`;
        }
        sg = { ...sg, pity: { ...sg.pity, venerablePity: nextPity } };
        outcomes.push({ kind: 'material', bonusLabel });
      }
    }
  }

  // Ten-pull tide bonus
  if (count === 10 && pool !== 'venerable') {
    if (tide.faction === 'court' || tide.faction === 'shadow') {
      sg = { ...sg, materials: { ...sg.materials, guMortal: sg.materials.guMortal + 5 } };
    } else {
      sg = { ...sg, materials: { ...sg.materials, apertureMat: sg.materials.apertureMat + 5 } };
    }
  }

  // Auto-deploy newly pulled guardians into open squad slots if player has fewer than unlocked slots
  const maxSlots = unlockedGuardianSlots(state);
  let activeSquad = [...sg.activeSquad];
  for (const out of outcomes) {
    if (out.kind === 'guardian' && out.guardianId && activeSquad.length < maxSlots && !activeSquad.includes(out.guardianId)) {
      activeSquad.push(out.guardianId);
    }
  }
  sg = { ...sg, activeSquad };

  return {
    outcomes,
    nextState: {
      ...practice(state, 'call', count),
      immortalSeekTokens: tokens,
      spiritStones: stones,
      starGuardians: sg,
    },
  };
}

export function exchangeGuardianWithShards(state: GameState, id: GuardianId): { outcome: StarCallOutcome; nextState: Partial<GameState> } | null {
  const cfg = STAR_GUARDIAN_MAP[id];
  if (!cfg) return null;
  const sg = readStarGuardians(state);
  const owned = sg.owned[id];
  if (owned && !copiesNeededToMax(owned)) return null;
  const cost = SHARD_EXCHANGE_COST[cfg.rarity];
  if (sg.materials.starShards < cost) return null;
  const paid: StarGuardiansState = {
    ...sg,
    materials: { ...sg.materials, starShards: sg.materials.starShards - cost },
  };
  const granted = grantGuardianCopy(paid, id);
  return {
    outcome: {
      kind: 'guardian',
      guardianId: id,
      faction: cfg.faction,
      isNew: granted.isNew,
      isVenerable: cfg.rarity === 'venerable',
      convertedShards: granted.convertedShards,
    },
    nextState: { starGuardians: granted.sg },
  };
}

export function promoteGuardianRank(state: GameState, id: GuardianId): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const owned = sg.owned[id];
  if (!owned || owned.rank >= MAX_GUARDIAN_RANK) return null;
  const cfg = STAR_GUARDIAN_MAP[id];
  const nextRank = owned.rank + 1;
  const def = GUARDIAN_RANKS[nextRank];
  const cost = cfg.rarity === 'venerable' ? def.venerableCost : def.eliteCost;
  if (owned.copies < cost.copies) return null;
  const faction = cfg.faction;
  if (cost.traces > 0) {
    if (faction === 'venerable') return null;
    if (sg.materials.traces[faction] < cost.traces) return null;
  }
  const nextTraces = cost.traces > 0 && faction !== 'venerable'
    ? { ...sg.materials.traces, [faction]: sg.materials.traces[faction] - cost.traces }
    : sg.materials.traces;
  return {
    ...practice(state, 'promote'),
    starGuardians: {
      ...sg,
      owned: {
        ...sg.owned,
        [id]: { ...owned, rank: nextRank, copies: owned.copies - cost.copies },
      },
      materials: { ...sg.materials, traces: nextTraces },
    },
  };
}

export function upgradeGuardianGu(state: GameState, id: GuardianId, steps = 1): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const owned = sg.owned[id];
  if (!owned || owned.rank < 4 || owned.natalGuLevel >= MAX_NATAL_GU_LEVEL) return null;
  let guMortal = sg.materials.guMortal;
  let guImmortal = sg.materials.guImmortal;
  let guVenerable = sg.materials.guVenerable;
  let level = owned.natalGuLevel;
  let applied = 0;

  for (let i = 0; i < steps; i++) {
    const cost = natalGuStepCost(level);
    if (!cost) break;
    if (cost.tier === 'mortal') {
      if (guMortal < cost.amount) break;
      guMortal -= cost.amount;
    } else if (cost.tier === 'immortal') {
      if (guImmortal < cost.amount) break;
      guImmortal -= cost.amount;
    } else {
      if (guVenerable < cost.amount) break;
      guVenerable -= cost.amount;
    }
    level++;
    applied++;
  }
  if (!applied) return null;
  return {
    ...practice(state, 'gu', applied),
    starGuardians: {
      ...sg,
      owned: { ...sg.owned, [id]: { ...owned, natalGuLevel: level } },
      materials: { ...sg.materials, guMortal, guImmortal, guVenerable },
    },
  };
}

export function craftGuardianAperture(
  state: GameState,
  targetId: GuardianId,
  useScroll = false,
): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const owned = sg.owned[targetId];
  if (!owned || owned.rank < 6 || owned.apertureCount >= MAX_APERTURE_COUNT) return null;
  if (useScroll) {
    if (sg.materials.apertureSelectScrolls < 1) return null;
    return {
      ...practice(state, 'aperture'),
      starGuardians: {
        ...sg,
        owned: { ...sg.owned, [targetId]: { ...owned, apertureCount: owned.apertureCount + 1 } },
        materials: { ...sg.materials, apertureSelectScrolls: sg.materials.apertureSelectScrolls - 1 },
      },
    };
  }
  if (sg.materials.apertureMat < APERTURE_CRAFT_COST) return null;
  const nextCount = sg.pity.apertureCraftCount + 1;
  const bonusScroll = nextCount % APERTURE_PITY_SELECT === 0 ? 1 : 0;
  return {
    ...practice(state, 'aperture'),
    starGuardians: {
      ...sg,
      owned: { ...sg.owned, [targetId]: { ...owned, apertureCount: owned.apertureCount + 1 } },
      materials: {
        ...sg.materials,
        apertureMat: sg.materials.apertureMat - APERTURE_CRAFT_COST,
        apertureSelectScrolls: sg.materials.apertureSelectScrolls + bonusScroll,
      },
      pity: { ...sg.pity, apertureCraftCount: nextCount },
    },
  };
}

export function engraveGuardian(state: GameState, id: GuardianId, steps = 1): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const owned = sg.owned[id];
  if (!owned || owned.rank < 7 || owned.engraveLevel >= MAX_ENGRAVE_LEVEL) return null;
  let sandCyan = sg.materials.sandCyan;
  let sandViolet = sg.materials.sandViolet;
  let spentCyan = owned.engraveSpentCyan;
  let spentViolet = owned.engraveSpentViolet;
  let level = owned.engraveLevel;
  let applied = 0;

  for (let i = 0; i < steps; i++) {
    const cost = engraveStepCost(level);
    if (!cost) break;
    if (cost.tier === 'cyan') {
      if (sandCyan < cost.amount) break;
      sandCyan -= cost.amount;
      spentCyan += cost.amount;
    } else {
      if (sandViolet < cost.amount) break;
      sandViolet -= cost.amount;
      spentViolet += cost.amount;
    }
    level++;
    applied++;
  }
  if (!applied) return null;
  return {
    starGuardians: {
      ...sg,
      owned: {
        ...sg.owned,
        [id]: { ...owned, engraveLevel: level, engraveSpentCyan: spentCyan, engraveSpentViolet: spentViolet },
      },
      materials: { ...sg.materials, sandCyan, sandViolet },
    },
  };
}

export function resetGuardianEngrave(state: GameState, id: GuardianId): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const owned = sg.owned[id];
  if (!owned || owned.engraveLevel <= 0 || state.spiritStones < ENGRAVE_RESPEC_STONES) return null;
  return {
    spiritStones: state.spiritStones - ENGRAVE_RESPEC_STONES,
    starGuardians: {
      ...sg,
      owned: {
        ...sg.owned,
        [id]: { ...owned, engraveLevel: 0, engraveSpentCyan: 0, engraveSpentViolet: 0 },
      },
      materials: {
        ...sg.materials,
        sandCyan: sg.materials.sandCyan + owned.engraveSpentCyan,
        sandViolet: sg.materials.sandViolet + owned.engraveSpentViolet,
      },
    },
  };
}

export function validFirstBond(ids: unknown): ids is [GuardianId, GuardianId] {
  return Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] &&
    ids.every(id => ELITE_GUARDIAN_IDS.includes(id));
}

export function setFirstBond(state: GameState, ids: readonly GuardianId[]): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  if (!starPoolUnlocked(state, 'standard') || !validFirstBond(ids) ||
      sg.firstBond?.some(id => sg.owned[id]) || ids.some(id => sg.owned[id])) return null;
  return { starGuardians: { ...sg, firstBond: [...ids] } };
}

export function resolveFirstBond(sg: Pick<StarGuardiansState, 'owned' | 'firstBond'>, rolled: GuardianId): GuardianId {
  const pair = sg.firstBond;
  if (!pair || !ELITE_GUARDIAN_IDS.includes(rolled) || pair.includes(rolled) && !sg.owned[rolled]) return rolled;
  return pair.find(id => !sg.owned[id]) ?? rolled;
}

export function setGuardianWishlist(
  state: GameState,
  faction: GuardianRegularFaction,
  ids: readonly GuardianId[],
): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const clean = [...new Set(ids)].filter((id) => STAR_GUARDIAN_MAP[id]?.faction === faction).slice(0, 2);
  return {
    starGuardians: { ...sg, wishlist: { ...sg.wishlist, [faction]: clean } },
  };
}

export function setApertureWishlist(state: GameState, ids: readonly GuardianId[]): Partial<GameState> {
  const sg = readStarGuardians(state);
  const clean = [...new Set(ids)].filter((id) => !!STAR_GUARDIAN_MAP[id]).slice(0, APERTURE_WISH_LIMIT);
  return { starGuardians: { ...sg, apertureWishlist: clean } };
}

export function setFactionPoolConfig(
  state: GameState,
  faction: GuardianRegularFaction,
  target: GuardianId | null,
): Partial<GameState> {
  const sg = readStarGuardians(state);
  const validTarget = target && STAR_GUARDIAN_MAP[target]?.faction === faction ? target : null;
  const resetMiss = validTarget !== sg.factionTarget ? 0 : sg.pity.factionMiss;
  return {
    starGuardians: {
      ...sg,
      factionPool: faction,
      factionTarget: validTarget,
      pity: { ...sg.pity, factionMiss: resetMiss },
    },
  };
}

export function setVenerableTarget(state: GameState, target: GuardianId): Partial<GameState> | null {
  if (!STAR_GUARDIAN_MAP[target]) return null;
  const sg = readStarGuardians(state);
  return { starGuardians: { ...sg, venerableTarget: target } };
}

export function observeStarTide(state: GameState, now = Date.now()): Partial<GameState> {
  const sg = readStarGuardians(state);
  const nextIndex = (sg.tideIndex + 1) % STAR_TIDES.length;
  const faction = STAR_TIDES[nextIndex].faction;
  // 首次或间隔 >= 60s 观星送一点对应星潮道痕，鼓励观星但不刷爆
  const reward = now - sg.tideObservedAt >= 60_000 ? 6 : 0;
  return {
    starGuardians: {
      ...sg,
      tideIndex: nextIndex,
      tideObservedAt: reward > 0 ? now : sg.tideObservedAt,
      materials: reward > 0
        ? { ...sg.materials, traces: { ...sg.materials.traces, [faction]: sg.materials.traces[faction] + reward } }
        : sg.materials,
    },
  };
}

export function setActiveGuardians(state: GameState, ids: readonly GuardianId[]): Partial<GameState> {
  const sg = readStarGuardians(state);
  const cap = unlockedGuardianSlots(state);
  const clean = [...new Set(ids)].filter((id) => !!sg.owned[id]).slice(0, cap);
  return { starGuardians: { ...sg, activeSquad: clean } };
}

export function saveGuardianPreset(state: GameState, index: number, name: string): Partial<GameState> | null {
  if (index < 0 || index >= GUARDIAN_PRESET_LIMIT) return null;
  const sg = readStarGuardians(state);
  const presets = [...sg.presets];
  presets[index] = {
    name: name.trim() || `阵型 ${index + 1}`,
    squad: [...sg.activeSquad],
    reflections: [...sg.activeReflections],
  };
  return { starGuardians: { ...sg, presets } };
}

export function applyGuardianPreset(state: GameState, index: number): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const preset = sg.presets[index];
  if (!preset) return null;
  const cap = unlockedGuardianSlots(state);
  const refCap = maxReflectionSlots(state);
  return {
    starGuardians: {
      ...sg,
      activeSquad: preset.squad.filter((id) => !!sg.owned[id]).slice(0, cap),
      activeReflections: preset.reflections.filter((id) => canUseReflection(state, id)).slice(0, refCap),
    },
  };
}

export function canUseReflection(state: GameState, id: StarReflectionId): boolean {
  if (maxReflectionSlots(state) <= 0) return false;
  const cfg = STAR_REFLECTION_MAP[id];
  if (!cfg) return false;
  return daoTier(state, cfg.daoId) >= cfg.minDaoTier || (state.everDaoTiers[cfg.daoId] ?? 0) >= cfg.minDaoTier;
}

export function toggleStarReflection(state: GameState, id: StarReflectionId): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  if (sg.activeReflections.includes(id)) {
    const nextRefs = sg.activeReflections.filter((r) => r !== id);
    const nextCap = unlockedGuardianSlots({ ...state, starGuardians: { ...sg, activeReflections: nextRefs } });
    return {
      starGuardians: {
        ...sg,
        activeReflections: nextRefs,
        activeSquad: sg.activeSquad.slice(0, nextCap),
      },
    };
  }
  if (!canUseReflection(state, id)) return null;
  const cap = maxReflectionSlots(state);
  // 剑道两分支互斥
  let base = sg.activeReflections.filter((r) =>
    !((id === 'sword_sync' && r === 'sword_lone') || (id === 'sword_lone' && r === 'sword_sync')));
  if (base.length >= cap) base = base.slice(1);
  return {
    starGuardians: { ...sg, activeReflections: [...base, id] },
  };
}

export function setStarTactic(state: GameState, tactic: StarTacticMode): Partial<GameState> {
  const sg = readStarGuardians(state);
  return { starGuardians: { ...sg, tactic } };
}

export function hireMerchantGuest(state: GameState, id: GuardianId | null): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  if (id === null) return { starGuardians: { ...sg, merchantGuestId: null } };
  if (!sg.activeReflections.includes('merchant') || !STAR_GUARDIAN_MAP[id]) return null;
  if (sg.activeSquad.includes(id)) return null;
  if (state.spiritStones < MERCHANT_GUEST_COST) return null;
  return {
    spiritStones: state.spiritStones - MERCHANT_GUEST_COST,
    starGuardians: { ...sg, merchantGuestId: id },
  };
}

export function completeStarChessStage(state: GameState, stage: number): Partial<GameState> | null {
  const sg = readStarGuardians(state);
  const spec = STAR_CHESS_STAGES.find((s) => s.stage === stage);
  if (!spec || stage !== sg.chessCleared + 1) return null;
  if (sg.activeReflections.length === 0 && !sg.activeSquad.length) return null;
  const mat = { ...sg.materials };
  if ('rewardMortalGu' in spec && spec.rewardMortalGu) mat.guMortal += spec.rewardMortalGu;
  if ('rewardImmortalGu' in spec && spec.rewardImmortalGu) mat.guImmortal += spec.rewardImmortalGu;
  if ('rewardVenerableGu' in spec && spec.rewardVenerableGu) mat.guVenerable += spec.rewardVenerableGu;
  return {
    immortalSeekTokens: state.immortalSeekTokens + spec.rewardTokens,
    starGuardians: { ...sg, chessCleared: stage, materials: mat },
  };
}

/** 计算护道小队的阵营光环与尊者压制 */
export function computeSquadAura(members: readonly Pick<GuardianBattleSpec, 'faction'>[], reflections: readonly StarReflectionId[]) {
  const counts: Record<GuardianRegularFaction, number> = { court: 0, shadow: 0, domains: 0, rogue: 0 };
  let venerables = 0;
  for (const m of members) {
    if (m.faction === 'venerable') venerables++;
    else counts[m.faction]++;
  }
  // 尊者自动补齐人数最多的常规阵营
  let topFaction: GuardianRegularFaction = 'court';
  let topCount = 0;
  for (const f of REGULAR_FACTIONS) {
    if (counts[f] > topCount) {
      topCount = counts[f];
      topFaction = f;
    }
  }
  const effectiveTop = topCount + venerables + (reflections.includes('sect') && members.length > 0 ? 1 : 0);
  const hpBonus = effectiveTop >= 4 ? 0.28 : effectiveTop === 3 ? 0.18 : effectiveTop === 2 ? 0.10 : 0;
  const damageBonus = hpBonus;
  const shieldBonus = venerables >= 1 ? 0.15 : 0;
  const critDamageBonus = venerables >= 2 ? 0.25 : 0;
  const openingCharge = venerables >= 3 ? 30 : 0;
  const parts: string[] = [];
  if (hpBonus > 0) parts.push(`${GUARDIAN_FACTIONS[topFaction].short} ${Math.min(4, effectiveTop)} 鸣 +${Math.round(hpBonus * 100)}%`);
  if (venerables > 0) parts.push(`尊者压制 ×${venerables}`);
  return {
    ...(hpBonus && topCount > 0 ? { synergy: topFaction } : {}),
    hpBonus,
    damageBonus,
    shieldBonus,
    critDamageBonus,
    openingCharge,
    label: parts.join(' · ') || '散阵未鸣',
  };
}

export function guardianBattleStudy(state: GameState, event: 'lead' | 'raid', wins = 1) {
  const { members, aura } = buildStarBattleSquad(state, { hp: 1, attack: 1 });
  if (!members.length) return {};
  const xp = practice(state, event, wins);
  return { ...xp, ...aura.synergy && grantFirstProof({ ...state, ...xp }, 'talent_sovereign', [aura.synergy]) };
}

/** 为单次锁妖塔战斗构建完整护道小队快照（含星台共鸣、逐境解封与诸道映星） */
export function buildStarBattleSquad(
  state: GameState,
  playerBase: { hp: number; attack: number },
  stats?: DerivedStats,
): StarBattleSquad {
  const sg = readStarGuardians(state);
  const slotCap = unlockedGuardianSlots(state);
  const statScale = 1 + readArtifactAggregateBonuses(state).guardianStatBonus;
  const activeRefs = sg.activeReflections.slice(0, maxReflectionSlots(state));
  const members: GuardianBattleSpec[] = [];

  for (const id of sg.activeSquad.slice(0, slotCap)) {
    const owned = sg.owned[id];
    const cfg = STAR_GUARDIAN_MAP[id];
    if (!owned || !cfg) continue;
    const eff = effectiveGuardianProgression(state, owned);
    const rankMult = GUARDIAN_RANKS[eff.rank].powerMult;
    const guMult = 1 + eff.guLevel * 0.022;
    const apMult = 1 + eff.apertureCount * 0.045;
    const enMult = 1 + eff.engraveLevel * 0.01;
    const totalScale = rankMult * guMult * apMult * enMult;
    members.push({
      id,
      name: cfg.name,
      sigil: cfg.sigil,
      faction: cfg.faction,
      role: cfg.role,
      effectiveRank: eff.rank,
      trueRank: owned.rank,
      guLevel: eff.guLevel,
      apertureCount: eff.apertureCount,
      engraveLevel: eff.engraveLevel,
      maxHp: Math.round(statScale * playerBase.hp * cfg.combat.hpScale * (0.85 + 0.15 * rankMult)),
      maxShield: Math.round(statScale * playerBase.hp * 0.30 * cfg.combat.shieldScale * (0.9 + 0.1 * rankMult)),
      attack: Math.max(1, playerBase.attack * cfg.combat.attackScale * 0.58 * totalScale * statScale),
      color: cfg.combat.color,
      accent: cfg.combat.accent,
      anchorDistance: cfg.combat.anchorDistance,
      attackRange: cfg.combat.attackRange,
      speedScale: cfg.combat.speedScale,
      basicInterval: cfg.combat.basicInterval,
      skillCooldown: cfg.combat.skillCooldown,
      blocksProjectiles: !!cfg.combat.blocksProjectiles,
    });
  }

  // 商道临时雇佣客卿（满配七转 + 20 级本命仙蛊体验）
  if (activeRefs.includes('merchant') && sg.merchantGuestId && !members.some((m) => m.id === sg.merchantGuestId)) {
    const cfg = STAR_GUARDIAN_MAP[sg.merchantGuestId];
    if (cfg) {
      const rankMult = GUARDIAN_RANKS[4].powerMult;
      const totalScale = rankMult * (1 + 20 * 0.022);
      members.push({
        id: cfg.id,
        name: cfg.name,
        sigil: cfg.sigil,
        faction: cfg.faction,
        role: cfg.role,
        effectiveRank: 4,
        trueRank: 4,
        guLevel: 20,
        apertureCount: 0,
        engraveLevel: 0,
        isGuest: true,
        maxHp: Math.round(statScale * playerBase.hp * cfg.combat.hpScale * (0.85 + 0.15 * rankMult)),
        maxShield: Math.round(statScale * playerBase.hp * 0.30 * cfg.combat.shieldScale),
        attack: Math.max(1, playerBase.attack * cfg.combat.attackScale * 0.58 * totalScale * statScale),
        color: cfg.combat.color,
        accent: cfg.combat.accent,
        anchorDistance: cfg.combat.anchorDistance,
        attackRange: cfg.combat.attackRange,
        speedScale: cfg.combat.speedScale,
        basicInterval: cfg.combat.basicInterval,
        skillCooldown: cfg.combat.skillCooldown,
        blocksProjectiles: !!cfg.combat.blocksProjectiles,
      });
    }
  }

  const aura = computeSquadAura(members, activeRefs);

  // 孤星破军：每主动空出 1 个可用席位大幅强化主角单人作战
  const emptySlots = activeRefs.includes('sword_lone') ? Math.max(0, slotCap - members.length) : 0;
  const loneStar = {
    emptySlots,
    damageMult: 1 + emptySlots * 0.32,
    speedMult: 1 + emptySlots * 0.20,
    extraSwords: emptySlots * 2,
    dashBonusTicks: emptySlots > 0 ? 10 : 0,
  };

  const cave = activeRefs.includes('formation') ? evaluateGameCave(state) : null;
  const formationPower = cave ? Math.max(1, 1 + cave.formations.length * 0.25 + (cave.hasFiveElementCycle ? 0.6 : 0)) : 1;

  return {
    members,
    aura,
    reflections: activeRefs,
    loneStar,
    formationPower,
    toxicity: state.pillToxicity,
    hasFire: !!state.spiritFire || state.spiritFires.length > 0 || (stats?.stars?.burn ?? 0) > 0,
    starShiftUnlocked: daoTier(state, 'talent_sovereign') >= 5,
    tactic: sg.tactic,
  };
}

/** 脉冲式投放：推塔首破 5/15 层奖励请星令、阵营星帖、三档仙蛊精粹与星陨玉 */
export function towerGuardianMilestoneRewards(prevBest: number, nextBest: number) {
  let tokens = 0;
  let factionTickets = 0;
  let starJade = 0;
  let guMortal = 0;
  let guImmortal = 0;
  let guVenerable = 0;
  let sandCyan = 0;
  let sandViolet = 0;
  for (let w = prevBest + 1; w <= nextBest; w++) {
    if (w % TOWER_BOSS_INTERVAL !== 0) continue;
    tokens += 5;
    if (w <= 30) guMortal += 12;
    else if (w <= 60) guImmortal += 12;
    else {
      guVenerable += 12;
      sandCyan += 15;
      sandViolet += 8;
    }
    if (w % 15 === 0) {
      tokens += 5;
      factionTickets += 5;
      if (w >= 45) starJade += 3;
    }
  }
  return { tokens, factionTickets, starJade, guMortal, guImmortal, guVenerable, sandCyan, sandViolet };
}

/** 脉冲式投放：每次大境界突破赠 10 张请星令 */
export function realmBreakGuardianTokens(prevRealm: number, nextRealm: number): number {
  if (nextRealm <= prevRealm) return 0;
  // 炼气→筑基(2)、金丹(4)、元婴(5)、化神(6)、炼虚(8)、合体(9)、大乘(10)、真仙(11)
  const majorRealms = [2, 4, 5, 6, 8, 9, 10, 11];
  return majorRealms.filter((r) => r > prevRealm && r <= nextRealm).length * 10;
}

/** 离线闭关按 8 小时产出请星令、对应层数仙蛊精粹与洞府仙窍灵材 */
export function offlineGuardianYield(state: GameState, effectiveSec: number) {
  const hours = effectiveSec / 3600;
  if (hours < 1 || !starPoolUnlocked(state, 'standard')) {
    return { tokens: 0, guMortal: 0, guImmortal: 0, guVenerable: 0, apertureMat: 0, sandCyan: 0 };
  }
  const wave = Math.max(state.imprintedSweepWave, state.bestTowerWave);
  const tokens = Math.min(4, Math.floor(hours / 3.5));
  const guMortal = wave >= 5 ? Math.floor(hours * 1.6) : 0;
  const guImmortal = wave >= 31 ? Math.floor(hours * 1.4) : 0;
  const guVenerable = wave >= 61 ? Math.floor(hours * 1.1) : 0;
  const apertureMat = state.realmIndex >= 4 ? Math.floor(hours * 1.5) : 0;
  const sandCyan = wave >= 61 ? Math.floor(hours * 1.5) : 0;
  return { tokens, guMortal, guImmortal, guVenerable, apertureMat, sandCyan };
}

/** 跨世轮回保留全部护道人资产与进度，仅清空商道当世客卿与当世首战标记 */
export function carryStarGuardiansAcrossLife(state: GameState): StarGuardiansState {
  const sg = readStarGuardians(state);
  return {
    ...sg,
    merchantGuestId: null,
    firstBattleCleared: false,
  };
}

export function guardianFactionCountered(attacker: GuardianFaction, defender: GuardianFaction): boolean {
  if (attacker === 'venerable' || defender === 'venerable') return attacker === 'venerable' && defender === 'venerable';
  return FACTION_COUNTERS[attacker] === defender;
}
