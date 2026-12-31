import {
  REBIRTH_SEAL_CRYSTAL_COST, WORLD_BOSS_BAR_MILESTONES, WORLD_BOSS_DAILY_TICKETS,
  WORLD_BOSS_MAP, WORLD_BOSS_MAX_BARS, WORLD_BOSS_SPECS, WORLD_BOSS_SWEEP_RATIO,
  WORLD_BOSS_TICKET_CAP, WORLD_BOSS_TICKET_REGEN_MS,
  type DailyBeatId, type DailyRoutineState, type DailyRoutineSummary,
  type WorldBossBattleOutcome, type WorldBossId, type WorldBossRecord, type WorldBossState,
} from '../data/playerLoopContract';
import { MAX_APERTURE_COUNT, MAX_NATAL_GU_LEVEL, STAR_GUARDIAN_MAP, ELITE_GUARDIAN_IDS, VENERABLE_GUARDIAN_IDS, type GuardianId } from '../data/starGuardians';
import type { GameState } from '../types/game';
import { DAO_PRACTICE_XP_EVENTS as xp, grantDaoPracticeExpPatch } from './daoMasteryEngine';
import { evaluateReincarnationGate, readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { isResourceSinkUnlocked } from './resourceDisclosure';
import { guardianBattleStudy, copiesNeededToMax, grantGuardianCopy, readStarGuardians, starPoolUnlocked } from './starGuardians/engine';
import { raidEssence } from './progressionEconomy/raid';
import { getEffectiveCapsWithDao } from './realmCapEngine';

const opened = (s: GameState) => s.bestTowerWave >= WORLD_BOSS_SPECS[0].raidUnlockStage;
export function worldBossTicketCap(s: GameState) {
  return WORLD_BOSS_TICKET_CAP + readArtifactAggregateBonuses(s).ticketCapBonus;
}

export function ticketPeriodMs(extraTicketsPerDay: number) {
  return WORLD_BOSS_TICKET_REGEN_MS * WORLD_BOSS_DAILY_TICKETS / (WORLD_BOSS_DAILY_TICKETS + extraTicketsPerDay);
}

export function raidCrystalRate(state: GameState) {
  return 1 + readArtifactAggregateBonuses(state).raidCrystalBonus +
    (state.worldBoss?.records.red_furnace_lord?.everSlain ? .4 : 0);
}

function raidCrystals(base: number, thresholds: number, rate: number) {
  return thresholds ? Math.round(base * (.3 + thresholds / 10) * rate) : 0;
}

export function sweepPreview(base: number, best: number, rate: number) {
  const bars = best > 0 ? Math.max(1, Math.floor(best * WORLD_BOSS_SWEEP_RATIO)) : 0;
  const thresholds = WORLD_BOSS_BAR_MILESTONES.filter(n => n <= bars).length;
  return { bars, crystals: raidCrystals(base, thresholds, rate) };
}

export function readWorldBossState(state: GameState, now = Date.now()): WorldBossState {
  const old = state.worldBoss;
  if (!old) return { tickets: opened(state) ? WORLD_BOSS_DAILY_TICKETS : 0, lastTicketAt: now,
    crystals: 0, lifeRebirthSeals: 0, records: {} };
  // 轮回后照常蓄令。溢出时间不入库，未满时保留不足一令的余数，时钟回拨永不倒退。
  const cap = worldBossTicketCap(state);
  const period = ticketPeriodMs(readArtifactAggregateBonuses(state).extraTicketsPerDay);
  const elapsed = Math.max(0, now - old.lastTicketAt);
  const added = Math.floor(elapsed / period);
  const tickets = Math.min(cap, old.tickets + added);
  const lastTicketAt = tickets === cap ? old.lastTicketAt + elapsed : old.lastTicketAt + added * period;
  return { ...old, tickets, lastTicketAt };
}

export function syncWorldBossTicketsPatch(state: GameState, now = Date.now()): Partial<GameState> {
  if (!state.worldBoss && !opened(state)) return {};
  const worldBoss = readWorldBossState(state, now);
  return state.worldBoss?.lastTicketAt === worldBoss.lastTicketAt && state.worldBoss.tickets === worldBoss.tickets
    ? {} : { worldBoss };
}

export function getWorldBossAvailability(state: GameState, bossId: WorldBossId, now = Date.now()) {
  const spec = WORLD_BOSS_MAP[bossId];
  const raidUnlocked = state.bestTowerWave >= spec.raidUnlockStage;
  const killUnlocked = state.bestTowerWave >= spec.killUnlockStage;
  const bestBarsBroken = state.worldBoss?.records[bossId]?.bestBarsBroken ?? 0;
  const canRaid = raidUnlocked && readWorldBossState(state, now).tickets > 0;
  return { raidUnlocked, killUnlocked, canRaid, canTrueKill: killUnlocked, bestBarsBroken, canSweep: canRaid && bestBarsBroken >= 1 };
}

export const DAILY_BEATS = ['coffer_harvest', 'world_boss_raid', 'core_upgrade_push', 'star_dao_craft'] as const;
function today(state: GameState, now: number): DailyRoutineState {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dayKey = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  return state.dailyRoutine?.dayKey === dayKey ? state.dailyRoutine :
    { dayKey, completedBeats: [], raidsDoneToday: 0, stagesPushedToday: 0 };
}

export function readDailyRoutineSummary(state: GameState, now = Date.now()): DailyRoutineSummary {
  const day = today(state, now);
  const beat = (id: DailyBeatId, title: string, subtitle: string, estMinutes: number,
    jumpSystem: DailyRoutineSummary['beats'][number]['jumpSystem'], unlocked = true) =>
    ({ id, title, subtitle, estMinutes, jumpSystem, unlocked, done: day.completedBeats.includes(id) });
  const beats = [
    beat('coffer_harvest', '收菜开奖', '收取聚宝匣与洞府产出', 2, 'hub'),
    beat('world_boss_raid', '世界 BOSS 讨伐', '今日已讨伐 ' + day.raidsDoneToday + ' 场', 4, 'world_boss', opened(state)),
    beat('core_upgrade_push', '三核升级与推塔', '今日已推进 ' + day.stagesPushedToday + ' 关', 5, 'combat'),
    beat('star_dao_craft', '请星与丹阵', '请星、压炉或调阵', 4, 'talents', starPoolUnlocked(state, 'standard')),
  ];
  return { dayKey: day.dayKey, beats, doneCount: beats.filter(b => b.done && b.unlocked).length,
    unlockedCount: beats.filter(b => b.unlocked).length, worldBossTickets: readWorldBossState(state, now).tickets,
    worldBossTicketCap: worldBossTicketCap(state) };
}

export function markDailyBeatPatch(state: GameState, beatId: DailyBeatId, now = Date.now(), stagesPushed = 0): Partial<GameState> {
  if (!readDailyRoutineSummary(state, now).beats.some(b => b.id === beatId && b.unlocked)) return {};
  const day = today(state, now);
  const stages = beatId === 'core_upgrade_push' && Number.isSafeInteger(stagesPushed) ? Math.max(0, stagesPushed) : 0;
  return { dailyRoutine: { ...day, stagesPushedToday: day.stagesPushedToday + stages,
    completedBeats: [...new Set([...day.completedBeats, beatId])] } };
}

const emptyRecord = (): WorldBossRecord => ({
  bestBarsBroken: 0, totalRaids: 0, lifeSlain: false, everSlain: false, claimedBarMilestones: [],
});

export function settleWorldBossBattlePatch(state: GameState, outcome: WorldBossBattleOutcome, now = Date.now()): Partial<GameState> | null {
  const { bossId, mode, barsBroken: bars } = outcome;
  if (!Object.hasOwn(WORLD_BOSS_MAP, bossId) || !Number.isInteger(bars) || bars < 0 || bars > WORLD_BOSS_MAX_BARS) return null;
  const spec = WORLD_BOSS_MAP[bossId];
  const access = getWorldBossAvailability(state, bossId, now);
  const world = readWorldBossState(state, now);
  const prev = world.records[bossId] ?? emptyRecord();
  if (mode === 'true_kill') {
    if (!access.killUnlocked || outcome.victory !== true || prev.lifeSlain) return null;
    const record = { ...prev, everSlain: true, lifeSlain: true };
    return { worldBoss: { ...world, crystals: world.crystals + (prev.everSlain ? 0 : spec.firstKillCrystals),
      records: { ...world.records, [bossId]: record } } };
  }
  if (mode !== 'daily_raid' || !access.canRaid) return null;
  const reached = WORLD_BOSS_BAR_MILESTONES.filter(n => n <= bars);
  const first = reached.filter(n => n > prev.bestBarsBroken && !prev.claimedBarMilestones.includes(n));
  const record = { ...prev, totalRaids: prev.totalRaids + 1, bestBarsBroken: Math.max(bars, prev.bestBarsBroken),
    claimedBarMilestones: [...prev.claimedBarMilestones, ...first] };
  // 八档日常，首档拿四成，满档拿 1.1 倍。首破每档单发一晶，不参与重复倍率。
  const crystals = raidCrystals(spec.baseCrystalsPerRaid, reached.length, raidCrystalRate(state)) + first.length;
  const day = today(state, now);
  const raidsDoneToday = day.raidsDoneToday + 1;
  const dailyRoutine = { ...day, raidsDoneToday };
  if (raidsDoneToday >= WORLD_BOSS_DAILY_TICKETS)
    dailyRoutine.completedBeats = [...new Set<DailyBeatId>([...day.completedBeats, 'world_boss_raid'])];
  const patch: Partial<GameState> = {
    worldBoss: { ...world, tickets: world.tickets - 1, crystals: world.crystals + crystals,
      records: { ...world.records, [bossId]: record } }, dailyRoutine,
  };
  if (!bars) return patch;
  const sg = readStarGuardians(state);
  const materials = { ...sg.materials };
  const amount = reached.length + first.length;
  const cap = getEffectiveCapsWithDao(state);
  if (isResourceSinkUnlocked(state, 'relicEssence')) patch.relicEssence = state.relicEssence +
    (state.grandTowerScale === 600 ? raidEssence(spec.order, reached.length, first) : amount);
  if (cap.guardianGuCap) materials.guMortal += amount * 2;
  if (cap.guardianGuCap >= 20 && (spec.order >= 2 || world.records.nether_bone_emperor?.everSlain)) {
    materials.guImmortal += amount;
    if (world.records.nether_bone_emperor?.everSlain && starPoolUnlocked(state, 'venerable')) materials.starJade++;
  }
  if (spec.order >= 3 && cap.guardianApertureCap) materials.apertureMat += amount;
  if (spec.order >= 3 && cap.guardianEngraveCap) materials.sandCyan += amount;
  if (spec.order >= 4 && cap.guardianGuCap >= 30) materials.guVenerable += amount;
  if (spec.order === 5 && state.realmIndex >= 11) patch.immortalSource = state.immortalSource + amount;
  patch.starGuardians = { ...sg, materials };
  if (!(outcome.durationSec > 0 && outcome.totalDamage > 0)) return patch;
  const sword = grantDaoPracticeExpPatch(state, 'gear_soul', xp.gear_soul.raid, 'raid');
  return { ...patch, ...sword, ...guardianBattleStudy({ ...state, ...sword }, 'raid') };
}

export function sweepWorldBossPatch(state: GameState, bossId: WorldBossId, now = Date.now()) {
  if (!Object.hasOwn(WORLD_BOSS_MAP, bossId)) return null;
  const { canSweep, bestBarsBroken } = getWorldBossAvailability(state, bossId, now);
  if (!canSweep) return null;
  return settleWorldBossBattlePatch(state, { bossId, mode: 'daily_raid', victory: true,
    barsBroken: sweepPreview(WORLD_BOSS_MAP[bossId].baseCrystalsPerRaid, bestBarsBroken, raidCrystalRate(state)).bars, totalDamage: 0, hordeKills: 0,
    shieldBreaks: 0, pillarsBroken: 0, starCoreBlasts: 0, durationSec: 0, usedManual: false }, now);
}

interface ShopItem {
  id: string;
  name: string;
  cost: number;
  guardian?: GuardianId;
  fragments?: number;
}

// 定向碎片直接用契约内的购买计数记录。每十片自动合成本体，跨世不清零。
export const WORLD_BOSS_SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'rebirth_seal', name: '轮回信物', cost: REBIRTH_SEAL_CRYSTAL_COST },
  { id: 'star_tokens', name: '请星令 ×10', cost: 10 },
  { id: 'star_jade', name: '尊者星陨玉 ×3', cost: 12 },
  { id: 'gu_essence', name: '凡阶仙蛊精粹 ×60', cost: 8 },
  { id: 'aperture_mat', name: '仙窍灵材 ×30', cost: 12 },
  ...[...ELITE_GUARDIAN_IDS, ...VENERABLE_GUARDIAN_IDS].map(guardian => ({
    id: 'fragment_' + guardian, name: STAR_GUARDIAN_MAP[guardian].name + '魂印碎片',
    cost: STAR_GUARDIAN_MAP[guardian].rarity === 'venerable' ? 14 : 4, guardian, fragments: 10,
  })),
];

export function canBuyWorldBossShopItem(state: GameState, item: ShopItem) {
  return !!state.worldBoss && state.worldBoss.crystals >= item.cost && worldBossItemOpen(state, item);
}

export function worldBossItemOpen(state: GameState, item: ShopItem) {
  const world = state.worldBoss;
  if (!opened(state) || !world) return false;
  if (item.guardian) {
    const pool = STAR_GUARDIAN_MAP[item.guardian].rarity === 'venerable' ? 'venerable' : 'standard';
    const owned = state.starGuardians?.owned[item.guardian];
    return starPoolUnlocked(state, pool) && (!owned || copiesNeededToMax(owned) > 0);
  }
  switch (item.id) {
    case 'rebirth_seal': return world.lifeRebirthSeals < evaluateReincarnationGate(state).spec.requiredRebirthSeals;
    case 'star_tokens': return isResourceSinkUnlocked(state, 'immortalSeekTokens') && starPoolUnlocked(state, 'standard');
    case 'star_jade': return starPoolUnlocked(state, 'venerable');
    case 'gu_essence': return getEffectiveCapsWithDao(state).guardianGuCap > 0 &&
      [...ELITE_GUARDIAN_IDS, ...VENERABLE_GUARDIAN_IDS].some(id => (state.starGuardians?.owned[id]?.natalGuLevel ?? 0) < MAX_NATAL_GU_LEVEL);
    case 'aperture_mat': return getEffectiveCapsWithDao(state).guardianApertureCap > 0 &&
      [...ELITE_GUARDIAN_IDS, ...VENERABLE_GUARDIAN_IDS].some(id => (state.starGuardians?.owned[id]?.apertureCount ?? 0) < MAX_APERTURE_COUNT);
    default: return false;
  }
}

export function buyWorldBossShopItemPatch(state: GameState, itemId: string): Partial<GameState> | null {
  const item = WORLD_BOSS_SHOP_ITEMS.find(i => i.id === itemId);
  const world = state.worldBoss;
  if (!world || !item || !canBuyWorldBossShopItem(state, item)) return null;
  const count = (world.shopPurchases?.[itemId] ?? 0) + 1;
  const worldBoss = { ...world, crystals: world.crystals - item.cost, shopPurchases: { ...world.shopPurchases, [itemId]: count } };
  if (itemId === 'rebirth_seal') return { worldBoss: { ...worldBoss, lifeRebirthSeals: world.lifeRebirthSeals + 1 } };
  if (itemId === 'star_tokens') return { worldBoss, immortalSeekTokens: state.immortalSeekTokens + 10 };
  const sg = readStarGuardians(state);
  if (item.guardian && item.fragments) return count % item.fragments === 0
    ? { worldBoss, starGuardians: grantGuardianCopy(sg, item.guardian).sg } : { worldBoss };
  const materials = { ...sg.materials };
  if (itemId === 'star_jade') materials.starJade += 3;
  if (itemId === 'gu_essence') materials.guMortal += 60;
  if (itemId === 'aperture_mat') materials.apertureMat += 30;
  return { worldBoss, starGuardians: { ...sg, materials } };
}

/** One timestamp, one boss, one temporary ledger. No invented battle duration,
 * first kill, bar record or practice XP. Only the caller may publish the patch. */
export function planWorldBossBatch(s: GameState, bossId: WorldBossId, count: number | 'all' = 1, now = Date.now()) {
  if (!Object.hasOwn(WORLD_BOSS_MAP,bossId) || !Number.isSafeInteger(now) ||
      !getWorldBossAvailability(s,bossId,now).canSweep) return null
  const world = readWorldBossState(s,now)
  const n = count === 'all' ? world.tickets : count
  const cap = worldBossTicketCap(s)
  if (!Number.isSafeInteger(n) || n < 1 || n > world.tickets || n > cap) return null
  const old = world.records[bossId]!
  const rate = raidCrystalRate(s)
  const {bars} = sweepPreview(WORLD_BOSS_MAP[bossId].baseCrystalsPerRaid,old.bestBarsBroken,rate)
  let patch: Partial<GameState> = {}
  for (let i=0; i<n; i++) {
    const one = sweepWorldBossPatch({...s,...patch},bossId,now)
    if (!one?.worldBoss) return null
    patch = {...patch,...one}
  }
  const paid = patch.worldBoss!
  const from = readStarGuardians(s).materials
  const to = patch.starGuardians!.materials
  const materials = Object.fromEntries(Object.entries(to).flatMap(([key,value]) => {
    const base = from[key as keyof typeof from]
    return typeof value === 'number' && typeof base === 'number' && value !== base ? [[key,value-base]] : []
  }))
  return {patch, quote:{bossId, count:n, tickets:world.tickets, left:paid.tickets, cap, rate, best:old.bestBarsBroken,
    raids:old.totalRaids, bars, crystals:paid.crystals-world.crystals, materials,
    essence:(patch.relicEssence ?? s.relicEssence)-s.relicEssence,
    immortalSource:(patch.immortalSource ?? s.immortalSource)-s.immortalSource}}
}
