import { grandIdleStonesPerMin } from '../data/grandTower';
import {
  HEART_DEMON_LIMITS as limits,
  heartDemonTierFor,
  type GrandLootBox,
  type GrandLootBoxKind,
  type HeartDemonIntrusionKind,
  type HeartDemonPoolState,
} from '../data/grandTowerContract';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { hashFurnace } from './natalCraft/growth/furnaceKey';
import { body23, projectLifetime, readLifetime } from './natalCraft/lifetime/core';
import { gateLoot, isResourceSinkUnlocked } from './resourceDisclosure';

export interface DemonEncounter {
  stage: number;
  seed: number;
  gauge: number;
  qualified: boolean;
  pressureZ: number;
  q: number;
  rate: number;
  intrusion: HeartDemonIntrusionKind | null;
}

// The frozen counters alone cannot distinguish two overlapping 60-minute
// windows. Keep receipts and the retry ticket inside the same V21 pool.
export interface DemonLedger extends HeartDemonPoolState {
  receipts?: { at: number; minutes: number }[];
  unlockedMinutes?: number;
  encounter?: DemonEncounter;
  chain?: number;
  embryosUsed?: number;
  runClosed?: boolean;
}

export function createDefaultHeartDemonPool(): DemonLedger {
  return {
    lockedStones: 0,
    unlockedStones: 0,
    rollingCashMinUsed: 0,
    effectiveMinutes: 0,
    lastGoblinCashMin: -limits.goblinCashCooldownMin,
    lastAvatarCashMin: -limits.avatarCashCooldownMin,
    qualifiedFrontierClears: 0,
    lastEmbryoMin: -30,
    lastMaterialPackMin: -10,
    pendingBoxes: [],
  };
}

export function readDemonPool(state: GameState, seconds = 0): DemonLedger {
  const pool: DemonLedger = state.heartDemonPool ?? createDefaultHeartDemonPool();
  const effectiveMinutes = pool.effectiveMinutes + seconds / 60;
  const receipts = (
    pool.receipts ?? (pool.rollingCashMinUsed ? [{ at: pool.effectiveMinutes, minutes: pool.rollingCashMinUsed }] : [])
  ).filter((r) => effectiveMinutes - r.at < limits.poolRollingWindowMin - 1e-9);
  return { ...pool, effectiveMinutes, receipts, rollingCashMinUsed: receipts.reduce((sum, r) => sum + r.minutes, 0) };
}

const frontier = (s: GameState) =>
  Math.max(s.heartDemonFrontier ?? 0, s.bestTowerWave, s.towerPeakWave, s.abyssBestWave);
const isGrand = (s: GameState) => s.grandTowerScale === 600;
export function readHeartDemonSnapshot(state: GameState) {
  const pool = readDemonPool(state);
  const gauge = state.heartDemonGauge ?? 0;
  const unlocked = isGrand(state) && frontier(state) >= 25;
  const remaining = (last: number, duration: number) => {
    const left = last + duration - pool.effectiveMinutes;
    return left > 1e-9 ? left : 0;
  };
  return {
    gauge,
    tier: heartDemonTierFor(gauge),
    frontier: frontier(state),
    unlocked,
    canIgnite30: unlocked && gauge < 30,
    canIgnite70: unlocked && gauge < 70,
    canCalm: gauge > 0,
    pool,
    lockedStones: pool.lockedStones,
    unlockedStones: pool.unlockedStones,
    goblinCooldownMin: remaining(pool.lastGoblinCashMin, limits.goblinCashCooldownMin),
    avatarCooldownMin: remaining(pool.lastAvatarCashMin, limits.avatarCashCooldownMin),
    embryoCooldownMin: remaining(pool.lastEmbryoMin, 30),
    materialCooldownMin: remaining(pool.lastMaterialPackMin, 10),
    cashRemainingMin: Math.max(0, limits.poolRollingCashCapMin - pool.rollingCashMinUsed),
    claritySec: Math.max(0, (state.daoClarityUntil ?? 0) - pool.effectiveMinutes * 60),
  };
}

export function igniteHeartDemonPatch(state: GameState, targetTier: 30 | 70): Partial<GameState> {
  if (!isGrand(state) || (targetTier !== 30 && targetTier !== 70)) return {};
  return { heartDemonGauge: Math.max(state.heartDemonGauge ?? 0, targetTier) };
}
export function calmHeartDemonPatch(state: GameState): Partial<GameState> {
  return isGrand(state) ? { heartDemonGauge: 0 } : {};
}

const sources = { demonic_fire: 10, waste_pill: 5, auction_seize: 15 };
// Called once by the successful consumption transaction, never by a preview.
export function recordExternalDemonSourcePatch(state: GameState, source: keyof typeof sources): Partial<GameState> {
  const g = state.heartDemonGauge ?? 0;
  return isGrand(state)
    ? { heartDemonGauge: Math.max(g, Math.min(limits.externalSourceCap, g + sources[source])) }
    : {};
}

function sample(seed: number, stage: number, channel: string) {
  return hashFurnace(seed, stage, channel) / 2 ** 32;
}
function intruder(stage: number, gauge: number, seed: number): HeartDemonIntrusionKind | null {
  if (gauge === 100) return 'demon_avatar';
  const tier = heartDemonTierFor(gauge);
  const chance = stage % 5 === 4 ? tier.anomalyIntrusionRate : tier.baseIntrusionRate;
  if (sample(seed, stage, 'intrusion') >= chance) return null;
  const kind = sample(seed, stage, 'kind');
  if (tier.id === 'clear') return 'light_pouch';
  if (tier.id === 'restless') return kind < 0.7 ? 'crimson_goblin' : 'corrupted_general';
  return kind < 0.2 ? 'demon_avatar' : kind < 0.6 ? 'crimson_goblin' : 'corrupted_general';
}

// Commit patch on entry. Re-entry retains the seed and the best (lowest)
// predicted pressure, even after changing equipment, defeat or a save reload.
export function rollStageDemonEncounter(state: GameState, stage: number, predictedPressureZ: number, seed: number) {
  const { pool, gauge, frontier: F } = readHeartDemonSnapshot(state);
  const qualified = isGrand(state) && Number.isSafeInteger(stage) && stage >= 25 && stage === F + 1;
  const saved = pool.encounter?.stage === stage ? pool.encounter : undefined;
  const pressureZ = Math.min(
    saved?.pressureZ ?? Infinity,
    Number.isFinite(predictedPressureZ) ? Math.max(0, predictedPressureZ) : 0,
  );
  const tier = heartDemonTierFor(gauge);
  const q = qualified ? Math.min(1, Math.max(0, (pressureZ * tier.enemyHpMult * tier.enemySpeedMult - 0.6) / 0.4)) : 0;
  const lockedSeed = saved?.seed ?? seed >>> 0;
  const encounter: DemonEncounter = {
    stage,
    seed: lockedSeed,
    gauge,
    qualified,
    pressureZ,
    q,
    rate: saved?.rate ?? grandIdleStonesPerMin(Math.max(1, state.bestTowerWave)),
    intrusion: qualified ? intruder(stage, gauge, lockedSeed) : null,
  };
  const patch: Partial<GameState> = qualified
    ? { heartDemonPool: Object.assign(pool, { encounter, runClosed: false }) }
    : {};
  return { ...encounter, tier, patch };
}

const names: Record<GrandLootBoxKind, string> = {
  blood_pouch: '血煞秘匣',
  essence_coffer: '精粹劫匣',
  demon_relic_box: '心魔至宝匣',
  idle_fortune_box: '金光机缘匣',
  tribulation_box: '渡劫秘匣',
};
export function grandLootBox(
  state: GameState,
  kind: GrandLootBoxKind,
  stage: number,
  id: string,
  embryo = false,
): GrandLootBox {
  const rite = kind === 'tribulation_box';
  const idle = kind === 'idle_fortune_box';
  const nonCash = !rite && !idle;
  const paid = gateLoot(
    state,
    nonCash ? { reforge: Number(!embryo) } : { essence: rite ? 3 : 1, reforge: Number(rite), token: Number(rite) },
    stage,
  );
  return {
    id,
    kind,
    stage,
    rarity: kind === 'demon_relic_box' || rite ? 'crimson' : idle ? 'jade' : 'gold',
    label: embryo ? '定向跨阶胚' : names[kind],
    stones: nonCash ? 0 : paid.stones,
    essence: paid.essence,
    reforgeStones: paid.reforge,
    seekTokens: paid.token,
    ...(embryo && { embryo }),
  };
}

export function openGrandLootBoxPatch(state: GameState, boxId: string): Partial<GameState> | null {
  const pool = readDemonPool(state);
  const box = pool.pendingBoxes.find((b) => b.id === boxId);
  if (!isGrand(state) || !box) return null;
  const paid = gateLoot(state, { essence: box.essence, reforge: box.reforgeStones, token: box.seekTokens });
  const nonCash = box.kind !== 'idle_fortune_box' && box.kind !== 'tribulation_box';
  const extra: Partial<GameState> = {};
  if (box.embryo || (nonCash && !paid.reforge)) {
    // Bind to the selected main body. No sellable duplicate, essence or star credit.
    const book = readLifetime(state);
    const weapon = book.items.find((o) => o.id === book.slots.weapon && body23(o));
    if (!weapon || !state.unlockedSystems.includes('gear')) return null;
    if (box.embryo) {
      const cap = { rare: 3, epic: 2, mythic: 1 }[RELIC_MAP[weapon.species].rarity];
      if (!isResourceSinkUnlocked(state, 'relicEssence') || (weapon.quality ?? 0) >= cap) return null;
      weapon.quality = (weapon.quality ?? 0) + 1;
    } else {
      if (weapon.spirit >= 2500) return null;
      weapon.spirit = Math.min(2500, weapon.spirit + 25);
    }
    Object.assign(extra, projectLifetime(state, book));
  }
  pool.pendingBoxes = pool.pendingBoxes.filter((b) => b.id !== boxId);
  return {
    ...extra,
    heartDemonPool: pool,
    spiritStones: state.spiritStones + (nonCash ? 0 : box.stones + paid.stones),
    relicEssence: state.relicEssence + paid.essence,
    reforgeStones: state.reforgeStones + paid.reforge,
    immortalSeekTokens: state.immortalSeekTokens + paid.token,
  };
}

// Price each stake at entry. Charge the rolling limit at lock, never a second
// time at withdrawal. A capped surplus cannot mature later.
function lock(pool: DemonLedger, stones: number, minutes: number) {
  if (minutes <= 0) return;
  const used = Math.min(minutes, Math.max(0, limits.poolRollingCashCapMin - pool.rollingCashMinUsed));
  if (!used) return;
  pool.lockedStones += stones * (used / minutes);
  pool.rollingCashMinUsed += used;
  pool.receipts!.push({ at: pool.effectiveMinutes, minutes: used });
}

export function cashOutDemonPoolPatch(
  state: GameState,
  reason: 'voluntary' | 'domain_clear' | 'defeat',
): Partial<GameState> {
  const { pool, gauge } = readHeartDemonSnapshot(state);
  if (!isGrand(state) || pool.runClosed) return {};
  const defeat = reason === 'defeat';
  const share = defeat ? 0.5 : 1;
  const minutes = pool.unlockedMinutes ?? pool.unlockedStones / grandIdleStonesPerMin(Math.max(1, state.bestTowerWave));
  lock(pool, pool.unlockedStones * share, minutes * share);
  const spiritStones = state.spiritStones + Math.floor(pool.lockedStones + 1e-9);
  pool.lockedStones = pool.unlockedStones = pool.unlockedMinutes = pool.chain = 0;
  pool.runClosed = true;
  return {
    spiritStones,
    heartDemonPool: pool,
    ...(defeat && { heartDemonGauge: Math.floor(gauge * limits.defeatRetainRatio) }),
  };
}

export interface DemonClear {
  stage: number;
  seed?: number;
  predictedPressureZ?: number;
  encounter?: DemonEncounter;
  intrusionKilled?: boolean;
}

export function settleDemonStageClearPatch(state: GameState, payload: DemonClear): Partial<GameState> {
  const { stage } = payload;
  if (!isGrand(state) || !Number.isSafeInteger(stage) || stage < 1) return {};
  const view = readHeartDemonSnapshot(state);
  const { pool, gauge } = view;
  if (stage > state.bestTowerWave + 1 || stage > view.frontier + 1) return {};
  if (pool.runClosed && pool.encounter?.stage === stage) return {};
  if (
    payload.encounter &&
    (payload.encounter.stage !== stage || (payload.encounter.qualified && stage <= view.frontier))
  )
    return {};
  const ticket = pool.encounter?.stage === stage ? pool.encounter : payload.encounter;
  const event = rollStageDemonEncounter(
    ticket ? { ...state, heartDemonGauge: ticket.gauge } : state,
    stage,
    ticket?.pressureZ ?? payload.predictedPressureZ ?? 0,
    ticket?.seed ?? payload.seed ?? 0,
  );
  const { q, rate, tier } = event;
  const best = Math.max(state.bestTowerWave, stage);
  const patch: Partial<GameState> = {
    bestTowerWave: best,
    towerPeakWave: Math.max(state.towerPeakWave, best),
    heartDemonFrontier: Math.max(view.frontier, stage),
    heartDemonPool: pool,
  };
  // A saved request must always point at best + 1. Retire it in the
  // very same patch as the clear, including reincarnated low-pressure runs.
  if (best > state.bestTowerWave && state.towerInk.requested === stage) {
    patch.towerInk = { ...state.towerInk, requested: null, trusted: null };
  }
  if (!event.qualified || !q) {
    if (event.qualified) delete pool.encounter;
    pool.chain = 0;
    patch.heartDemonGauge = Math.max(0, gauge - 8);
    return patch;
  }
  delete pool.encounter;
  pool.runClosed = false;
  pool.chain = (pool.chain ?? 0) + 1;
  patch.chainPushBest = Math.max(state.chainPushBest ?? 0, pool.chain);
  const killed = payload.intrusionKilled === false ? null : event.intrusion;
  const avatar = killed === 'demon_avatar';
  const goblin = killed === 'crimson_goblin';
  const general = killed === 'corrupted_general';
  patch.heartDemonGauge = avatar ? 0 : Math.min(100, gauge + (pool.chain <= 3 ? 4 : pool.chain <= 7 ? 6 : 8));
  const mult = event.gauge === 100 && avatar ? limits.fullGaugePoolMult : tier.poolMultiplier;
  const stake = q * (tier.id === 'clear' ? (killed === 'light_pouch' ? 0.5 : 0) : mult * (general ? 9 : 1));
  const oldMin = pool.unlockedMinutes ?? pool.unlockedStones / rate;
  if (avatar) {
    const gain = event.gauge === 100 ? 1 : limits.slayBonusMult;
    lock(
      pool,
      pool.unlockedStones * limits.slayBonusMult + stake * gain * rate,
      oldMin * limits.slayBonusMult + stake * gain,
    );
    pool.unlockedStones = pool.unlockedMinutes = 0;
  } else {
    pool.unlockedMinutes = oldMin + stake;
    pool.unlockedStones += stake * rate;
  }
  if (avatar || goblin || general) patch.demonSlayCount = (state.demonSlayCount ?? 0) + 1;
  if (q < limits.minPressureForCash) return patch;
  pool.qualifiedFrontierClears++;
  const now = pool.effectiveMinutes;
  const cash = (avatar && !view.avatarCooldownMin) || (goblin && !view.goblinCooldownMin);
  if (cash) {
    const minutes = (avatar ? 120 : 30) * (1 + sample(event.seed, stage, 'cash'));
    patch.spiritStones = state.spiritStones + Math.floor(rate * minutes);
    if (avatar) {
      pool.lastAvatarCashMin = now;
      if (!view.claritySec) patch.daoClarityUntil = now * 60 + limits.clarityDurationSec;
    } else pool.lastGoblinCashMin = now;
  }
  const embryo =
    avatar &&
    !view.embryoCooldownMin &&
    Math.floor(pool.qualifiedFrontierClears / 10) > (pool.embryosUsed ?? 0) &&
    isResourceSinkUnlocked(state, 'relicEssence');
  if (embryo || ((avatar || goblin || general) && !view.materialCooldownMin)) {
    if (embryo) {
      pool.lastEmbryoMin = now;
      pool.embryosUsed = (pool.embryosUsed ?? 0) + 1;
    } else pool.lastMaterialPackMin = now;
    const kind = avatar ? 'demon_relic_box' : goblin ? 'blood_pouch' : 'essence_coffer';
    pool.pendingBoxes = [...pool.pendingBoxes, grandLootBox(state, kind, stage, 'demon-' + stage, embryo)];
  }
  return patch;
}
