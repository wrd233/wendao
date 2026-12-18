import { Math_ceil, Math_floor, Math_max, Math_min, Math_round, Math_trunc, Object_entries, Object_fromEntries, Object_keys } from '../data/natalCraft/builtinRules';
import { K_abyssBestWave, K_affixes, K_apexFlags, K_apexSkillName, K_archetype, K_ascensionTrial, K_boundSwordSpirits, K_branches, K_contract, K_damageReduction, K_daoEvidence, K_deductionPoints, K_epochInheritance, K_equippedRelics, K_equippedTechniques, K_essence, K_every, K_filter, K_flags, K_flatMap, K_immortalRank, K_immortalReforge, K_includes, K_inheritedRelicIds, K_items, K_legacyV20Privileges, K_length, K_lives, K_mainTechniqueId, K_modifiers, K_natalWeaponId, K_original23, K_ownedRelics, K_pendingRelicRoll, K_phantomRelicIds, K_poise, K_rarity, K_ready, K_realmIndex, K_refiningTrial, K_reforgeStones, K_relicAffixes, K_relicEssence, K_relicId, K_relicInscriptions, K_relicLifetime, K_relicLockedAffix, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_scale, K_sectLegacySupplies, K_slice, K_species, K_spirit, K_spiritExp, K_spiritStones, K_starterReplicaIds, K_stones, K_style, K_techniqueBranch, K_techniqueManuals, K_techniqueMasteryExp, K_trials, K_tribulation, K_unlockedTechniques, K_value, K_weaponForgeTier, V_gear_soul, V_mythic, V_spirit } from '../data/natalCraft/compactKeys';
import { body23,projectLifetime,readLifetime,resolveOriginal } from './natalCraft/lifetime/core';
import { daoTier, daoTierRelease } from './daoLadderEngine';
import { IMMORTAL_RANKS, rankGateWave } from '../data/heartDemon';
import { IMMORTAL_REALM_INDEX, realmSpiritReference, realmStonePrice } from '../data/realms';
import { gearFourPiecesUnlocked, gearSoulLockUnlocked, natalSlotUnlocked } from './progressionUnlocks';
import type { GearSetId } from '../data/gearSets';
import { doctrineCost } from '../data/singularities';
import {
  CORE_TECHNIQUE_SECRETS, DISSOLVE_RELIC_ESSENCE, MAX_WEAPON_FORGE_TIER, NATAL_FORGE_TIERS, NATAL_UNLOCK_REALM,
  REFORGE_AFFIXES, TECHNIQUE_MASTERY_RANKS, activeTechniqueCombos, affixValue,
  type CoreTechniqueSecret, type RelicAffix, type RelicAffixes,
} from '../data/gearDepth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState, TechniqueBranchChoice, WeaponForgeTier } from '../types/game';
import type { StatModifier } from '../types/modifiers';
import { phantomStage } from './phantomEngine';
import { calamityModifiers } from './karmaEngine';
import { activeGearSets, effectiveRelics, natalRelicBonus } from './gearSetEngine';
import { relicSpiritLevel } from './progressionEngine';
import { towerIncome } from './towerProgress';
import { isSectRelicGifted } from './sectLegacyEngine';

export function natalForgeTier(state: Pick<GameState, 'weaponForgeTier'>, relicId: string): WeaponForgeTier {
  return (state[K_weaponForgeTier]?.[relicId] ?? 0) as WeaponForgeTier;
}

export function isActiveNatalWeapon(state: Pick<GameState, 'natalWeaponId' | 'equippedRelics'>, relicId: string) {
  return state[K_natalWeaponId] === relicId && state[K_equippedRelics][K_includes](relicId);
}

function oldBody(s:Pick<GameState,'relicLifetime'>,id:string){
  const b=s[K_relicLifetime],o=b&&resolveOriginal(b,id);return o&&body23(o)&&o.form===id?o:null;
}

export function canSetNatalWeapon(state: Pick<GameState,'realmIndex'|'equippedRelics'|'natalWeaponId'|'relicLifetime'>, relicId: string) {
  const b=state[K_relicLifetime], o=b&&oldBody(state,relicId);
  return state[K_realmIndex] >= NATAL_UNLOCK_REALM && state[K_equippedRelics][K_includes](relicId) && state[K_natalWeaponId] !== relicId &&
    (!b||!!o&&!!o.used&&!b[K_contract]);
}

export function setNatalWeapon(state: GameState, relicId: string): (Pick<GameState,'natalWeaponId'> & Partial<Pick<GameState,'relicLifetime'>>) | null {
  if (!canSetNatalWeapon(state, relicId)) return null;
  if(state[K_relicLifetime]){
    const o=resolveOriginal(state[K_relicLifetime],relicId)!; // checked above. Replacing a contract requires the named transaction.
    return {[K_natalWeaponId]:relicId,[K_relicLifetime]:{...state[K_relicLifetime],[K_contract]:o.id,rev:state[K_relicLifetime].rev+1}};
  }
  return { [K_natalWeaponId]: relicId };
}

export function natalUpgradeCost(state: Pick<GameState, 'weaponForgeTier' | 'lifeDoctrine'> &
  Partial<Pick<GameState, 'sectLegacySupplies'>>, relicId: string) {
  const tier = natalForgeTier(state, relicId);
  if (tier >= MAX_WEAPON_FORGE_TIER) return null;
  const next = NATAL_FORGE_TIERS[tier + 1];
  const discount = doctrineCost(state, V_gear_soul);
  const essence=Math_ceil(next[K_essence]*discount);
  const boundFragments=next.tier===1?Math_max(0,Math_min(Math_trunc(state[K_sectLegacySupplies]?.fragments??0),Math_floor(essence/10))):0;
  return {
    nextTier: next.tier,
    name: next.name,
    [K_essence]: essence - boundFragments * 10,
    boundFragments,
    [K_stones]: Math_ceil(next[K_stones] * discount),
    [K_spiritExp]: next[K_spiritExp],
  };
}

export function natalUpgradeUnlocked(state: GameState, tier: number) {
  return tier === 1 || (tier === 2 ? gearFourPiecesUnlocked(state) : natalSlotUnlocked(state));
}

export function effectiveNatalForgeTier(state: GameState, relicId: string): WeaponForgeTier {
  const tier = natalForgeTier(state, relicId);
  if (tier >= 3 && natalSlotUnlocked(state)) return 3;
  if (tier >= 2 && gearFourPiecesUnlocked(state)) return 2;
  return tier > 0 ? 1 : 0;
}

export function upgradeNatalWeapon(state: GameState, relicId: string): Partial<GameState> | null {
  if (state[K_relicLifetime]&&!oldBody(state,relicId)||state[K_realmIndex] < NATAL_UNLOCK_REALM || state[K_natalWeaponId] !== relicId ||
    !state[K_ownedRelics][K_includes](relicId) || isSectRelicGifted(state, relicId)) return null;
  const cost = natalUpgradeCost(state, relicId);
  if (!cost || !natalUpgradeUnlocked(state, cost.nextTier)) return null;
  if ((state[K_relicEssence] ?? 0) < cost[K_essence] || state[K_spiritStones] < cost[K_stones] || (state[K_relicSpiritExp][relicId] ?? 0) < cost[K_spiritExp]) return null;
  return {
    [K_relicEssence]: state[K_relicEssence] - cost[K_essence],
    [K_spiritStones]: state[K_spiritStones] - cost[K_stones],
    ...(cost.boundFragments ? { [K_sectLegacySupplies]: { ...state[K_sectLegacySupplies],
      fragments: state[K_sectLegacySupplies].fragments - cost.boundFragments } } : {}),
    [K_weaponForgeTier]: { ...state[K_weaponForgeTier], [relicId]: cost.nextTier },
  };
}

export function relicDissolveEssence(state: Pick<GameState, 'relicStars'>, relicId: string) {
  const relic = RELIC_MAP[relicId];
  if (!relic) return 0;
  const stars = Math_max(1, state[K_relicStars][relicId] ?? 1);
  return DISSOLVE_RELIC_ESSENCE[relic[K_rarity]] + (stars - 1) * 15;
}

export function canDissolveRelic(state: Pick<GameState, 'ownedRelics' | 'equippedRelics' | 'natalWeaponId'> &
  Partial<GameState>, relicId: string) {
  if(state[K_relicLifetime]?.[K_items].some(o=>o[K_species]===relicId))return false; // old exchanges & bulk know a species, not consent to a physical loss
  if(state[K_inheritedRelicIds]?.[K_includes](relicId)||state[K_starterReplicaIds]?.[K_includes](relicId)||state[K_phantomRelicIds]?.[K_includes](relicId)||
    state[K_epochInheritance]?.id===relicId||state[K_lives]?.plan.gift?.item===relicId||state[K_pendingRelicRoll]?.[K_relicId]===relicId||
    state[K_refiningTrial]?.[K_relicId]===relicId||state[K_tribulation]||state[K_ascensionTrial]||state[K_trials]?.activeId||
    (state[K_relicSpiritExp]?.[relicId]??0)>0||(state[K_relicStars]?.[relicId]??1)>1||state[K_relicRefineLevels]?.[relicId]||
    state[K_weaponForgeTier]?.[relicId]||state[K_relicInscriptions]?.[relicId]||state[K_relicAffixes]?.[relicId]||
    state[K_boundSwordSpirits]?.[relicId]||state[K_lives]?.finds?.[relicId])return false;
  return state[K_ownedRelics][K_length] > 1 && state[K_ownedRelics][K_includes](relicId) &&
    !state[K_equippedRelics][K_includes](relicId) && state[K_natalWeaponId] !== relicId && !isSectRelicGifted(state, relicId);
}

export function idleMinorRelics(state: GameState, trackedSetId: GearSetId | null) {
  return state[K_ownedRelics][K_filter]((id) => {
    const { [K_rarity]: rarity, gearSet } = RELIC_MAP[id];
    return rarity === 'rare' && state[K_pendingRelicRoll]?.[K_relicId] !== id &&
      (trackedSetId === null || gearSet !== trackedSetId) && canDissolveRelic(state, id);
  })[K_slice](0, state[K_ownedRelics][K_length] - 1);
}

function dissolveRelics(state: GameState, relicIds: readonly string[]): Partial<GameState> {
  const removed = new Set(relicIds);
  const keep = (id: string) => !removed.has(id);
  return {
    [K_ownedRelics]: state[K_ownedRelics][K_filter](keep),
    [K_phantomRelicIds]: state[K_phantomRelicIds][K_filter](keep),
    [K_inheritedRelicIds]: state[K_inheritedRelicIds][K_filter](keep),
    [K_boundSwordSpirits]: Object_fromEntries(Object_entries(state[K_boundSwordSpirits])[K_filter](([id]) => keep(id))),
    [K_relicEssence]: state[K_relicEssence] + relicIds.reduce((sum, id) => sum + relicDissolveEssence(state, id), 0),
  };
}

export function dissolveIdleRelic(state: GameState, relicId: string): Partial<GameState> | null {
  return canDissolveRelic(state, relicId) ? dissolveRelics(state, [relicId]) : null;
}

// A former “all minor” button could silently erase bodies. Only an explicitly reviewed list of
// legacy singles may be remitted here; individually tracked originals require the named receipt flow.
export function dissolveIdleMinorRelics(state: GameState, trackedSetId: GearSetId | null, approved?:readonly string[]):Partial<GameState>|null {
  if(!approved?.[K_length]||new Set(approved).size!==approved[K_length])return null;
  const eligible=idleMinorRelics(state,trackedSetId);
  return approved[K_every](id=>eligible[K_includes](id))?dissolveRelics(state,approved):null;
}

export function canLockAffix(state: Pick<GameState, 'weaponForgeTier' | 'relicAffixes' | 'natalWeaponId' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, relicId: string) {
  return gearSoulLockUnlocked(state) && state[K_natalWeaponId] === relicId && natalForgeTier(state, relicId) >= 1 && (state[K_relicAffixes][relicId]?.[K_length] ?? 0) === 2;
}

export function toggleLockAffix(state: GameState, relicId: string, index: 0 | 1): Pick<GameState, 'relicLockedAffix'> | null {
  if (state[K_relicLifetime]&&!oldBody(state,relicId)||!canLockAffix(state, relicId)) return null;
  const next = { ...state[K_relicLockedAffix] };
  if (next[relicId] === index) delete next[relicId];
  else next[relicId] = index;
  return { [K_relicLockedAffix]: next };
}

export function reforgeCost(relicId: string, state: Pick<GameState, 'lifeDoctrine' | 'relicLockedAffix' | 'weaponForgeTier' | 'relicAffixes' | 'natalWeaponId' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) {
  const tier = RELIC_MAP[relicId][K_rarity];
  const scale = tier === V_mythic ? 3 : tier === 'epic' ? 2 : 1;
  const deep = scale >= 2 ? 1.25 * doctrineCost(state, V_gear_soul) : 1;
  const locked = state[K_relicLockedAffix]?.[relicId] !== undefined && canLockAffix(state, relicId) ? 1.45 : 1;
  return { [K_stones]: Math_ceil(Math_ceil(.022 * realmStonePrice(state[K_realmIndex])) * scale * deep * locked), [K_spirit]: Math_ceil(Math_max(90, Math_ceil(.05 * realmSpiritReference(state[K_realmIndex]))) * scale * deep * locked) };
}

export function rollRelicAffixes(
  random: () => number, boosted: boolean, qualityWeight = 1,
  locked?: { index: 0 | 1; affix: RelicAffix },
): RelicAffixes {
  const keys = (Object_keys(REFORGE_AFFIXES) as RelicAffix['id'][])[K_filter]((id) => !locked || id !== locked.affix.id);
  const odds = (chance: number) => chance * qualityWeight / (1 + chance * (qualityWeight - 1));
  const high = odds(boosted ? .55 : .12);
  const enhanced = boosted ? 1 : odds(.48);
  const roll = (): RelicAffix => {
    const [id] = keys.splice(Math_floor(random() * keys[K_length]), 1);
    const rank = random();
    return { id, grade: rank < high ? 2 : rank < enhanced ? 1 : 0 };
  };
  if (locked) {
    return locked.index === 0 ? [locked.affix, roll()] : [roll(), locked.affix];
  }
  return [roll(), roll()];
}

export function immortalReforgeQuote(state: GameState, now = Date.now()) {
  const rank = IMMORTAL_RANKS[K_length];
  const wave = rankGateWave(rank);
  if (state[K_realmIndex] !== IMMORTAL_REALM_INDEX || state[K_immortalRank] < rank || state[K_abyssBestWave] < wave) return null;
  const day = new Date(now).toDateString();
  const used = state[K_immortalReforge].day === day ? state[K_immortalReforge].used : 0;
  return { day, used, left: 3 - used, [K_stones]: Math_floor(1.22 * towerIncome(wave)) };
}

export function startRelicReforge(state: GameState, relicId: string, boosted: boolean | 'immortal', random = Math.random, now = Date.now()) {
  if(state[K_pendingRelicRoll] || !state[K_ownedRelics][K_includes](relicId) || boosted && !state[K_reforgeStones]) return null;
  const originals=readLifetime(state),subject=resolveOriginal(originals,relicId);
  if(!subject||!body23(subject)||subject.form!==relicId)return null;
  const cost = reforgeCost(relicId, state);
  const immortal = boosted === 'immortal' ? immortalReforgeQuote(state, now) : null;
  if (boosted === 'immortal' && !immortal?.left) return null;
  const stones = immortal?.[K_stones] ?? cost[K_stones];
  if (state[K_spirit] < cost[K_spirit] || state[K_spiritStones] < stones) return null;
  const lockIndex = canLockAffix(state, relicId) ? state[K_relicLockedAffix][relicId] : undefined;
  const existing = state[K_relicAffixes][relicId];
  const locked = lockIndex !== undefined && existing?.[lockIndex] ? { index: lockIndex, affix: existing[lockIndex] } : undefined;
  const quality = calamityModifiers(state.calamityLevel).treasure;
  let affixes = rollRelicAffixes(random, !!boosted, quality, locked);
  if (immortal) {
    const second = rollRelicAffixes(random, true, quality, locked);
    if (second[0].grade + second[1].grade > affixes[0].grade + affixes[1].grade) affixes = second;
  }
  return {
    [K_spirit]: state[K_spirit] - cost[K_spirit], [K_spiritStones]: state[K_spiritStones] - stones,
    [K_reforgeStones]: state[K_reforgeStones] - Number(!!boosted),
    ...(immortal ? { [K_immortalReforge]: { day: immortal.day, used: immortal.used + 1 } } : {}),
    ...(!state[K_relicLifetime]&&{[K_relicLifetime]:originals}),
    [K_pendingRelicRoll]: { [K_relicId]: relicId, [K_original23]:subject.id, lockIndex: locked?.index, [K_affixes]: affixes },
  };
}

export function chooseRelicReforge(state: GameState, accept: boolean) {
  const pending = state[K_pendingRelicRoll];
  if (!pending) return null;
  let relicAffixes=state[K_relicAffixes],extra:Partial<GameState>={};
  if(accept){
    const b=readLifetime(state),o=resolveOriginal(b,pending[K_original23]??pending[K_relicId]);
    if(!o||!body23(o)||pending[K_original23]&&o.id!==pending[K_original23]||o[K_species]!==pending[K_relicId]||o.form!==o[K_species])return null;
    if(state[K_relicLifetime]){
      o[K_affixes]=pending[K_affixes];const projected=projectLifetime(state,b);
      extra={[K_relicLifetime]:projected[K_relicLifetime]};relicAffixes=projected[K_relicAffixes]!;
    }else relicAffixes={...relicAffixes,[o[K_species]]:pending[K_affixes]};
  }
  const lock = pending.lockIndex;
  const newMythic = accept && lock !== undefined && pending[K_affixes][1 - lock].grade === 2;
  return {
    ...(newMythic ? { [K_daoEvidence]: { ...state[K_daoEvidence], lockedMythic: true } } : {}),
    ...extra,[K_pendingRelicRoll]: null,[K_relicAffixes]: relicAffixes,
  };
}

export function equippedAffixes(state: GameState) {
  return effectiveRelics(state)[K_flatMap]((id) => (state[K_relicAffixes][id] ?? [])[K_slice](0, phantomStage(state, id) - 1).map((affix) => ({
    rule: REFORGE_AFFIXES[affix.id], [K_value]: affixValue(affix) * (natalRelicBonus(state, id) ? 1.20 : 1),
  })));
}

export function natalIdleResonanceCount(state: GameState) {
  const id = state[K_natalWeaponId];
  if (!id || state[K_realmIndex] < 6 || !effectiveRelics(state)[K_includes](id) || !natalSlotUnlocked(state) || natalForgeTier(state, id) < 3 || phantomStage(state, id) < 3) return 0;
  const arch = RELIC_MAP[id]?.[K_archetype];
  if (!arch) return 0;
  return Math_min(12, [...new Set(state[K_ownedRelics])][K_filter]((rid) => !state[K_equippedRelics][K_includes](rid) && !isSectRelicGifted(state, rid) && (state[K_legacyV20Privileges]?.natalSlot ||
    !state[K_phantomRelicIds][K_includes](rid) && !state[K_starterReplicaIds][K_includes](rid)) && RELIC_MAP[rid]?.[K_archetype] === arch)[K_length]);
}

export function natalSpiritCombat(state: GameState) {
  const id = state[K_natalWeaponId];
  if (!id || !effectiveRelics(state)[K_includes](id) || !natalSlotUnlocked(state) || natalForgeTier(state, id) < 3 || phantomStage(state, id) < 3) return null;
  const relic = RELIC_MAP[id];
  if (!relic) return null;
  return {
    [K_relicId]: id,
    name: relic.name,
    [K_archetype]: relic[K_archetype],
    interval: 1.8,
    damageScale: 1.35 * daoTierRelease(state, V_gear_soul, 4),
    [K_poise]: .12 * daoTierRelease(state, V_gear_soul, 4),
  };
}

// === 功法五重悟道与大成秘诀 ===

export function techniqueMasteryRank(exp = 0) {
  let rank = 1;
  for (const step of TECHNIQUE_MASTERY_RANKS) if (exp >= step.exp) rank = step.rank;
  return rank;
}

export function techniqueMasteryInfo(state: Pick<GameState, 'techniqueMasteryExp' | 'techniqueManuals'>, techId: string) {
  const exp = state[K_techniqueMasteryExp]?.[techId] ?? 0;
  const rank = techniqueMasteryRank(exp);
  const current = TECHNIQUE_MASTERY_RANKS[rank - 1];
  const next = TECHNIQUE_MASTERY_RANKS[rank] ?? null;
  const hasManual = state[K_techniqueManuals]?.[K_includes](techId) ?? false;
  return {
    exp,
    rank,
    name: current.name,
    [K_scale]: current[K_scale],
    nextExp: next?.exp ?? current.exp,
    isMax: !next,
    hasManual,
    progress: next ? Math_min(1, (exp - current.exp) / Math_max(1, next.exp - current.exp)) : 1,
  };
}

export function setMainTechnique(state: GameState, techId: string): Pick<GameState, 'mainTechniqueId'> | null {
  if (!state[K_unlockedTechniques][K_includes](techId) || state[K_mainTechniqueId] === techId) return null;
  return { [K_mainTechniqueId]: techId };
}

export function selectTechniqueBranch(state: GameState, techId: string, branch: TechniqueBranchChoice): Pick<GameState, 'techniqueBranch'> | null {
  if (!CORE_TECHNIQUE_SECRETS[techId] || !state[K_unlockedTechniques][K_includes](techId)) return null;
  if (techniqueMasteryRank(state[K_techniqueMasteryExp]?.[techId] ?? 0) < 3) return null;
  if (state[K_techniqueBranch]?.[techId] === branch) return null;
  return { [K_techniqueBranch]: { ...state[K_techniqueBranch], [techId]: branch } };
}

export function techniqueDeduceCost(state: Pick<GameState, 'techniqueMasteryExp' | 'mainTechniqueId' | 'lifeDoctrine'>, techId: string) {
  const rank = techniqueMasteryRank(state[K_techniqueMasteryExp]?.[techId] ?? 0);
  const mainMult = state[K_mainTechniqueId] === techId ? .70 : 1;
  const docMult = doctrineCost(state, V_gear_soul);
  return {
    [K_spirit]: Math_ceil(110 * rank * mainMult * docMult),
    deduction: Math_max(2, Math_ceil(3 * rank * mainMult * docMult)),
    gain: 120,
  };
}

export function deduceTechniqueMastery(state: GameState, techId: string, payWith: 'spirit' | 'deduction'): Partial<GameState> | null {
  if (!state[K_unlockedTechniques][K_includes](techId)) return null;
  const info = techniqueMasteryInfo(state, techId);
  if (info.isMax) return null;
  const cost = techniqueDeduceCost(state, techId);
  if (payWith === V_spirit && state[K_spirit] < cost[K_spirit]) return null;
  if (payWith === 'deduction' && state[K_deductionPoints] < cost.deduction) return null;
  const mult = info.hasManual ? 2.5 : 1;
  const nextExp = Math_min(TECHNIQUE_MASTERY_RANKS[4].exp, info.exp + Math_round(cost.gain * mult));
  const manuals = nextExp >= TECHNIQUE_MASTERY_RANKS[4].exp && !state[K_techniqueManuals][K_includes](techId)
    ? [...state[K_techniqueManuals], techId] : state[K_techniqueManuals];
  return {
    ...(payWith === V_spirit ? { [K_spirit]: state[K_spirit] - cost[K_spirit] } : { [K_deductionPoints]: state[K_deductionPoints] - cost.deduction }),
    [K_techniqueMasteryExp]: { ...state[K_techniqueMasteryExp], [techId]: nextExp },
    [K_techniqueManuals]: manuals,
  };
}

export function grantCombatTechniqueMastery(state: GameState, baseAmount: number): Pick<GameState, 'techniqueMasteryExp' | 'techniqueManuals'> | null {
  if (baseAmount <= 0 || !state[K_equippedTechniques][K_length]) return null;
  const nextExpMap = { ...state[K_techniqueMasteryExp] };
  const manuals = new Set(state[K_techniqueManuals]);
  let changed = false;
  const maxExp = TECHNIQUE_MASTERY_RANKS[4].exp;
  for (const techId of state[K_equippedTechniques]) {
    const cur = nextExpMap[techId] ?? 0;
    if (cur >= maxExp) continue;
    const isMain = state[K_mainTechniqueId] === techId;
    const manualMult = manuals.has(techId) ? 2.5 : 1;
    const gain = Math_max(1, Math_round(baseAmount * (isMain ? 2 : .4) * manualMult));
    const next = Math_min(maxExp, cur + gain);
    if (next !== cur) {
      nextExpMap[techId] = next;
      changed = true;
      if (next >= maxExp) manuals.add(techId);
    }
  }
  return changed ? { [K_techniqueMasteryExp]: nextExpMap, [K_techniqueManuals]: [...manuals] } : null;
}

export function activeTechniqueCombat(state: GameState) {
  const modifiers: StatModifier[] = [];
  let poiseMult = 1;
  let parryCdMult = 1;
  let dashCdMult = 1;
  let poisonCounter = false;
  let thunderExtra = 0;
  let hpMult = 1;
  let damageReduction = 0;
  let swordIntentDrop = 0;
  let healOnSkill = 0;
  let shieldOnSkill = false;
  let apexSecret: { techId: string; secret: CoreTechniqueSecret } | null = null;

  for (const techId of state[K_equippedTechniques]) {
    const secret = CORE_TECHNIQUE_SECRETS[techId];
    if (!secret) continue;
    const rank = techniqueMasteryRank(state[K_techniqueMasteryExp]?.[techId] ?? 0);
    if (rank >= 3) {
      const choice: TechniqueBranchChoice = state[K_techniqueBranch]?.[techId] ?? 'a';
      const branch = secret[K_branches][choice];
      modifiers.push(...branch[K_modifiers]);
      if (branch[K_flags]?.poiseMult) poiseMult *= branch[K_flags].poiseMult;
      if (branch[K_flags]?.parryCdMult) parryCdMult *= branch[K_flags].parryCdMult;
      if (branch[K_flags]?.dashCdMult) dashCdMult *= branch[K_flags].dashCdMult;
      if (branch[K_flags]?.poisonCounter) poisonCounter = true;
      if (branch[K_flags]?.thunderExtra) thunderExtra += branch[K_flags].thunderExtra;
      if (branch[K_flags]?.hpMult) hpMult *= branch[K_flags].hpMult;
      if (branch[K_flags]?.[K_damageReduction]) damageReduction += branch[K_flags][K_damageReduction];
      if (branch[K_flags]?.swordIntentDrop) swordIntentDrop += branch[K_flags].swordIntentDrop;
      if (branch[K_flags]?.healOnSkill) healOnSkill = Math_max(healOnSkill, branch[K_flags].healOnSkill);
      if (branch[K_flags]?.shieldOnSkill) shieldOnSkill = true;
    }
    if (rank >= 5 && (!apexSecret || state[K_mainTechniqueId] === techId)) {
      apexSecret = { techId, secret };
    }
  }

  const swordApexBranch = apexSecret && apexSecret.techId === state[K_mainTechniqueId] && daoTier(state, V_gear_soul) >= 5
    ? state[K_techniqueBranch][apexSecret.techId] ?? null : null;
  const apexRelease = swordApexBranch ? daoTierRelease(state, V_gear_soul, 5) : 0;
  return {
    [K_modifiers]: modifiers,
    poiseMult,
    parryCdMult,
    dashCdMult,
    poisonCounter,
    thunderExtra,
    hpMult,
    [K_damageReduction]: damageReduction,
    swordIntentDrop,
    healOnSkill,
    shieldOnSkill,
    swordApexBranch, apexRelease,
    [K_apexSkillName]: apexSecret ? apexSecret.secret[K_apexSkillName] + (swordApexBranch ? swordApexBranch === 'a' ? ' · 破锋' : ' · 返意' : '') : null,
    apexStyle: apexSecret?.secret[K_style] ?? null,
    [K_apexFlags]: apexSecret?.secret[K_apexFlags] ?? null,
  };
}

export function gearFocusSummary(state: GameState) {
  const path = state.gearFocusPath ?? 'solo';
  if (path === 'solo') {
    const id = state[K_natalWeaponId];
    if (!id) return { label: state[K_realmIndex] < NATAL_UNLOCK_REALM ? '筑基圆满启本命道兵' : '请从已穿戴法宝立本命道兵', ratio: 0, [K_ready]: false };
    const tier = natalForgeTier(state, id);
    const stars = state[K_relicStars][id] ?? 1;
    const spiritLv = relicSpiritLevel(state[K_relicSpiritExp][id] ?? 0);
    const mythicAffixes = (state[K_relicAffixes][id] ?? [])[K_filter]((a) => a.grade === 2)[K_length];
    const secondary = Math_max(stars / 5, spiritLv / 6, mythicAffixes / 2);
    const ratio = Math_min(1, (tier / 3 + Math_min(1, secondary)) / 2);
    return {
      label: `${RELIC_MAP[id]?.name ?? '本命'} · ${NATAL_FORGE_TIERS[tier].name} (${tier}/3阶)`,
      ratio,
      [K_ready]: tier >= 3 && secondary >= 1,
    };
  }
  if (path === 'set') {
    const sets = activeGearSets(state);
    const best = sets.sort((a, b) => b.count - a.count)[0];
    if (!best) return { label: '尚未激活套装（金丹起启套装共鸣）', ratio: 0, [K_ready]: false };
    const ratio = Math_min(1, best.count / 4);
    return { label: `${best.name}套 · ${best.count}/4 件${best.four ? '（四件成阵）' : ''}`, ratio, [K_ready]: best.four };
  }
  const mainId = state[K_mainTechniqueId] && state[K_unlockedTechniques][K_includes](state[K_mainTechniqueId])
    ? state[K_mainTechniqueId] : state[K_equippedTechniques][0];
  if (!mainId) return { label: '尚未选定主修绝学', ratio: 0, [K_ready]: false };
  const info = techniqueMasteryInfo(state, mainId);
  const combos = activeTechniqueCombos(state[K_equippedTechniques])[K_length];
  return {
    label: `主修 ${TECHNIQUE_MAP[mainId]?.name ?? ''} · ${info.name}(${info.rank}/5) · 合击 ${combos}`,
    ratio: Math_min(1, ((info.rank - 1) / 4 + Math_min(1, combos)) / 2),
    [K_ready]: info.rank >= 5 && combos >= 1,
  };
}
