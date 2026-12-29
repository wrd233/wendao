import { SWORD_GRIMOIRE, SWORD_LAYER_BUDGET, SWORD_SPIRITS, SWORD_TIER_SHARES, SWORD_TOMB_STAGES,
  type SwordGrimoireId, type SwordSpiritId } from '../data/swordDao';
import { singularityActive } from '../data/singularities';
import type { DaoTargetTier } from '../data/daoLadder';
import type { GameState } from '../types/game';
import { daoTier, daoTierRelease } from './daoLadderEngine';
import { activeGearSets, effectiveRelics } from './gearSetEngine';
import { activeRelicInscription, phantomStage } from './phantomEngine';
import { hyperbolic } from './mathCurves';

export const swordBound = (value: number, cap: number, half: number) => value <= 0 ? value : cap * hyperbolic(value, half);

const swordTier = (state: GameState) => daoTier(state, 'gear_soul');
type Share = keyof typeof SWORD_TIER_SHARES[4];

export function swordShare(state: GameState, key: Share) {
  if (!singularityActive(state, 'gear_soul')) return 0;
  let total = 0;
  let previous = 0;
  for (let tier = 4; tier <= swordTier(state); tier++) {
    const share = SWORD_TIER_SHARES[tier as keyof typeof SWORD_TIER_SHARES][key];
    total += (share - previous) * daoTierRelease(state, 'gear_soul', tier as DaoTargetTier);
    previous = share;
  }
  const legacy = state.legacyV20Privileges?.fullSeals.includes('gear_soul');
  const floor = legacy ? key === 'execute' ? .15 : key === 'poise' ? 0 : 1 : 0;
  return Math.max(total, floor);
}

export const grimoireSeats = (state: GameState) => swordTier(state) >= 6 ? 3 : swordTier(state) >= 5 ? 2 : 0;

export function toggleGrimoire(state: GameState, id: SwordGrimoireId) {
  const equipped = state.equippedGrimoire;
  if (equipped.includes(id)) return equipped.filter((entry) => entry !== id);
  return state.swordGrimoire.includes(id) && equipped.length < grimoireSeats(state) ? [...equipped, id] : null;
}

export function swordSpiritCanTame(state: GameState, id: SwordSpiritId) {
  const tier = swordTier(state);
  return state.tamedSwordSpirits.includes(id) || tier >= 3 &&
    state.tamedSwordSpirits.length < Math.min(4, tier - 2);
}

export function bindSwordSpirit(state: GameState, relic: string, spirit: SwordSpiritId | null) {
  if (swordTier(state) < 3 || !state.ownedRelics.includes(relic)) return null;
  const pairs = Object.entries(state.boundSwordSpirits).filter(([id, bound]) => id !== relic && bound !== spirit);
  if (spirit === null) return Object.fromEntries(pairs);
  const { weapon } = state.equippedBySlot;
  const natal = state.natalWeaponId;
  const capacity = swordTier(state) >= 6 ? 2 : 1;
  if (!swordSpiritCanTame(state, spirit) || (relic !== natal && relic !== weapon) ||
    phantomStage(state, relic) < 3 || !effectiveRelics(state).includes(relic)) return null;
  return Object.fromEntries([...pairs.slice(0, capacity - 1), [relic, spirit]]);
}

export function permanentSwordProgress(t: GameState['swordTrials']) {
  const victories = (ids: number[] | undefined, max: number) => Array.isArray(ids)
    ? [...new Set(ids.filter(n => Number.isInteger(n) && n >= 1 && n <= max))] : [];
  const count = (n = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;
  return {
    puzzlesCleared: victories(t.puzzlesCleared, 5),
    shallowBestStage: count(t.shallowBestStage, 6),
    examinersCleared: victories(t.examinersCleared, 7),
    deepClearedCount: count(t.deepClearedCount),
  };
}

export function swordDeckPermanentBonuses({ swordTrials: t }: Pick<GameState, 'swordTrials'>) {
  const puzzles = t.puzzlesCleared?.length ?? 0;
  const shallow = t.shallowBestStage ?? 0;
  const deep = !!t.deepClearedCount;
  return {
    swordDamage: (1 + puzzles * .06) * (deep ? 1.15 : 1),
    critChance: puzzles * .015,
    swordAttackSpeed: 1 + shallow * .04,
    swordTrueFraction: shallow * .01,
    swordCount: Number(shallow === 6),
    critMultiplier: (t.examinersCleared?.length ?? 0) * .08,
    ultimate: deep ? 1.1 : 1,
    poise: deep ? 1.1 : 1,
  };
}

export function swordIntentSummary(t: GameState['swordTrials']) {
  const b = swordDeckPermanentBonuses({ swordTrials: t });
  const pct = (n: number) => +(100 * n).toFixed(1) + '%';
  return [
    b.swordDamage > 1 && '飞剑伤害 ×' + +b.swordDamage.toFixed(3),
    b.critChance && '暴击率 +' + pct(b.critChance),
    b.swordAttackSpeed > 1 && '攻速 +' + pct(b.swordAttackSpeed - 1),
    b.swordTrueFraction && '真伤穿透 +' + pct(b.swordTrueFraction),
    b.swordCount && '飞剑 +1',
    b.critMultiplier && '暴伤 +' + b.critMultiplier.toFixed(2),
    b.ultimate > 1 && '破定、神通 ×1.1',
  ].filter(Boolean).join(' · ') || '尚未破局 · 首胜可得永久剑意';
}

export function canExpedition(state: GameState) {
  return state.realmIndex >= 6 && (state.swordTrials.shallowBestStage === 6 ||
    state.swordTrials.tombCleared === 6 || swordTier(state) >= 5);
}

// 正式沉潭道考。浅潭历练有独立入口，不放宽这里的发证条件。
export function canEnterSwordTomb(state: GameState) {
  const natal = state.natalWeaponId;
  return swordTier(state) >= 4 && state.realmIndex >= 6 && !!natal &&
    effectiveRelics(state).includes(natal) && phantomStage(state, natal) >= 3 &&
    !!state.boundSwordSpirits[natal] && state.swordTrials.tombCleared < SWORD_TOMB_STAGES.length;
}

export function swordCombat(state: GameState, sets = activeGearSets(state)) {
  const tier = swordTier(state);
  const relics = effectiveRelics(state);
  const [weapon, natal] = [state.equippedBySlot.weapon, state.natalWeaponId];
  const bindings = [...new Set([natal, weapon])].filter((id): id is string =>
    !!id && relics.includes(id) && phantomStage(state, id) >= 3 && state.tamedSwordSpirits.includes(state.boundSwordSpirits[id]));
  const spirits = new Set(bindings.slice(0, tier >= 6 ? 2 : Number(tier >= 3)).map((id) => state.boundSwordSpirits[id]));
  const breaker = state.swordBreakerStance && spirits.has('breaker') && sets.some(({ four }) => four);
  if (!breaker) spirits.delete('breaker');
  if (relics.length !== 1) spirits.delete('lone');
  const release = tier >= 3 ? daoTierRelease(state, 'gear_soul', 3) : 0;
  const scrollRelease = tier >= 5 ? daoTierRelease(state, 'gear_soul', 5) : 0;
  const scrolls = [...new Set(state.equippedGrimoire)].filter((id) => state.swordGrimoire.includes(id)).slice(0, grimoireSeats(state));
  const scrollRaw = scrolls.reduce((sum, id, seat) =>
    sum + SWORD_GRIMOIRE[id].weight * (seat === 2 ? daoTierRelease(state, 'gear_soul', 6) : scrollRelease), 0);
  const nine = tier >= 6 && natal && relics.includes(natal) && phantomStage(state, natal) >= 3 && state.swordTrials.nineThunderRelics.includes(natal)
    ? .15 * daoTierRelease(state, 'gear_soul', 6) : 0;
  const raw = [...spirits].reduce((sum, id) => sum + SWORD_SPIRITS[id].damage * release, scrollRaw + nine);
  const poiseRaw = [...spirits].reduce((sum, id) => sum + SWORD_SPIRITS[id].poise * release, nine);
  return {
    layer: (1 + swordBound(raw, SWORD_LAYER_BUDGET[tier], .55)) * (breaker ? .64 : 1),
    poiseRate: 1 + swordBound(poiseRaw, .20, .36),
    poiseShare: swordShare(state, 'poise'),
    breaker, blood: spirits.has('blood'),
    thunder: spirits.has('thunder'),
    thunderCharges: Number(bindings.some((id) => state.boundSwordSpirits[id] === 'thunder' && activeRelicInscription(state, id)?.id === 'storm_etch')),
    wardBreak: tier === 7 ? .15 * daoTierRelease(state, 'gear_soul', 7) : 0,
    ultimateReturn: tier === 7 ? daoTierRelease(state, 'gear_soul', 7) : 0,
  };
}
