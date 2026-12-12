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
  return (state.weaponForgeTier?.[relicId] ?? 0) as WeaponForgeTier;
}

export function isActiveNatalWeapon(state: Pick<GameState, 'natalWeaponId' | 'equippedRelics'>, relicId: string) {
  return state.natalWeaponId === relicId && state.equippedRelics.includes(relicId);
}

export function canSetNatalWeapon(state: Pick<GameState, 'realmIndex' | 'equippedRelics' | 'natalWeaponId'>, relicId: string) {
  return state.realmIndex >= NATAL_UNLOCK_REALM && state.equippedRelics.includes(relicId) && state.natalWeaponId !== relicId;
}

export function setNatalWeapon(state: GameState, relicId: string): Pick<GameState, 'natalWeaponId'> | null {
  if (!canSetNatalWeapon(state, relicId)) return null;
  return { natalWeaponId: relicId };
}

export function natalUpgradeCost(state: Pick<GameState, 'weaponForgeTier' | 'lifeDoctrine'> &
  Partial<Pick<GameState, 'sectLegacySupplies'>>, relicId: string) {
  const tier = natalForgeTier(state, relicId);
  if (tier >= MAX_WEAPON_FORGE_TIER) return null;
  const next = NATAL_FORGE_TIERS[tier + 1];
  const discount = doctrineCost(state, 'gear_soul');
  const boundFragments = next.tier === 1 ? state.sectLegacySupplies?.fragments ?? 0 : 0;
  return {
    nextTier: next.tier,
    name: next.name,
    essence: Math.ceil(next.essence * discount) - boundFragments * 10,
    boundFragments,
    stones: Math.ceil(next.stones * discount),
    spiritExp: next.spiritExp,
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
  if (state.realmIndex < NATAL_UNLOCK_REALM || state.natalWeaponId !== relicId ||
    !state.ownedRelics.includes(relicId) || isSectRelicGifted(state, relicId)) return null;
  const cost = natalUpgradeCost(state, relicId);
  if (!cost || !natalUpgradeUnlocked(state, cost.nextTier)) return null;
  if ((state.relicEssence ?? 0) < cost.essence || state.spiritStones < cost.stones || (state.relicSpiritExp[relicId] ?? 0) < cost.spiritExp) return null;
  return {
    relicEssence: state.relicEssence - cost.essence,
    spiritStones: state.spiritStones - cost.stones,
    ...(cost.boundFragments ? { sectLegacySupplies: { ...state.sectLegacySupplies,
      fragments: state.sectLegacySupplies.fragments - cost.boundFragments } } : {}),
    weaponForgeTier: { ...state.weaponForgeTier, [relicId]: cost.nextTier },
  };
}

export function relicDissolveEssence(state: Pick<GameState, 'relicStars'>, relicId: string) {
  const relic = RELIC_MAP[relicId];
  if (!relic) return 0;
  const stars = Math.max(1, state.relicStars[relicId] ?? 1);
  return DISSOLVE_RELIC_ESSENCE[relic.rarity] + (stars - 1) * 15;
}

export function canDissolveRelic(state: Pick<GameState, 'ownedRelics' | 'equippedRelics' | 'natalWeaponId'> &
  Partial<Pick<GameState, 'sectTeaching'>>, relicId: string) {
  return state.ownedRelics.length > 1 && state.ownedRelics.includes(relicId) &&
    !state.equippedRelics.includes(relicId) && state.natalWeaponId !== relicId && !isSectRelicGifted(state, relicId);
}

export function idleMinorRelics(state: GameState, trackedSetId: GearSetId | null) {
  return state.ownedRelics.filter((id) => {
    const { rarity, gearSet } = RELIC_MAP[id];
    return rarity === 'rare' && state.pendingRelicRoll?.relicId !== id &&
      (trackedSetId === null || gearSet !== trackedSetId) && canDissolveRelic(state, id);
  }).slice(0, state.ownedRelics.length - 1);
}

function dissolveRelics(state: GameState, relicIds: readonly string[]): Partial<GameState> {
  const removed = new Set(relicIds);
  const keep = (id: string) => !removed.has(id);
  return {
    ownedRelics: state.ownedRelics.filter(keep),
    phantomRelicIds: state.phantomRelicIds.filter(keep),
    inheritedRelicIds: state.inheritedRelicIds.filter(keep),
    boundSwordSpirits: Object.fromEntries(Object.entries(state.boundSwordSpirits).filter(([id]) => keep(id))),
    relicEssence: state.relicEssence + relicIds.reduce((sum, id) => sum + relicDissolveEssence(state, id), 0),
  };
}

export function dissolveIdleRelic(state: GameState, relicId: string): Partial<GameState> | null {
  return canDissolveRelic(state, relicId) ? dissolveRelics(state, [relicId]) : null;
}

export function dissolveIdleMinorRelics(state: GameState, trackedSetId: GearSetId | null) {
  const ids = idleMinorRelics(state, trackedSetId);
  return ids.length > 0 ? dissolveRelics(state, ids) : null;
}

export function canLockAffix(state: Pick<GameState, 'weaponForgeTier' | 'relicAffixes' | 'natalWeaponId' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, relicId: string) {
  return gearSoulLockUnlocked(state) && state.natalWeaponId === relicId && natalForgeTier(state, relicId) >= 1 && (state.relicAffixes[relicId]?.length ?? 0) === 2;
}

export function toggleLockAffix(state: GameState, relicId: string, index: 0 | 1): Pick<GameState, 'relicLockedAffix'> | null {
  if (!canLockAffix(state, relicId)) return null;
  const next = { ...state.relicLockedAffix };
  if (next[relicId] === index) delete next[relicId];
  else next[relicId] = index;
  return { relicLockedAffix: next };
}

export function reforgeCost(relicId: string, state: Pick<GameState, 'lifeDoctrine' | 'relicLockedAffix' | 'weaponForgeTier' | 'relicAffixes' | 'natalWeaponId' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>) {
  const tier = RELIC_MAP[relicId].rarity;
  const scale = tier === 'mythic' ? 3 : tier === 'epic' ? 2 : 1;
  const deep = scale >= 2 ? 1.25 * doctrineCost(state, 'gear_soul') : 1;
  const locked = state.relicLockedAffix?.[relicId] !== undefined && canLockAffix(state, relicId) ? 1.45 : 1;
  return { stones: Math.ceil(Math.ceil(.022 * realmStonePrice(state.realmIndex)) * scale * deep * locked), spirit: Math.ceil(Math.max(90, Math.ceil(.05 * realmSpiritReference(state.realmIndex))) * scale * deep * locked) };
}

export function rollRelicAffixes(
  random: () => number, boosted: boolean, qualityWeight = 1,
  locked?: { index: 0 | 1; affix: RelicAffix },
): RelicAffixes {
  const keys = (Object.keys(REFORGE_AFFIXES) as RelicAffix['id'][]).filter((id) => !locked || id !== locked.affix.id);
  const odds = (chance: number) => chance * qualityWeight / (1 + chance * (qualityWeight - 1));
  const high = odds(boosted ? .55 : .12);
  const enhanced = boosted ? 1 : odds(.48);
  const roll = (): RelicAffix => {
    const [id] = keys.splice(Math.floor(random() * keys.length), 1);
    const rank = random();
    return { id, grade: rank < high ? 2 : rank < enhanced ? 1 : 0 };
  };
  if (locked) {
    return locked.index === 0 ? [locked.affix, roll()] : [roll(), locked.affix];
  }
  return [roll(), roll()];
}

export function immortalReforgeQuote(state: GameState, now = Date.now()) {
  const rank = IMMORTAL_RANKS.length;
  const wave = rankGateWave(rank);
  if (state.realmIndex !== IMMORTAL_REALM_INDEX || state.immortalRank < rank || state.abyssBestWave < wave) return null;
  const day = new Date(now).toDateString();
  const used = state.immortalReforge.day === day ? state.immortalReforge.used : 0;
  return { day, used, left: 3 - used, stones: Math.floor(1.22 * towerIncome(wave)) };
}

export function startRelicReforge(state: GameState, relicId: string, boosted: boolean | 'immortal', random = Math.random, now = Date.now()) {
  if (state.pendingRelicRoll || !state.ownedRelics.includes(relicId) || boosted && !state.reforgeStones) return null;
  const cost = reforgeCost(relicId, state);
  const immortal = boosted === 'immortal' ? immortalReforgeQuote(state, now) : null;
  if (boosted === 'immortal' && !immortal?.left) return null;
  const stones = immortal?.stones ?? cost.stones;
  if (state.spirit < cost.spirit || state.spiritStones < stones) return null;
  const lockIndex = canLockAffix(state, relicId) ? state.relicLockedAffix[relicId] : undefined;
  const existing = state.relicAffixes[relicId];
  const locked = lockIndex !== undefined && existing?.[lockIndex] ? { index: lockIndex, affix: existing[lockIndex] } : undefined;
  const quality = calamityModifiers(state.calamityLevel).treasure;
  let affixes = rollRelicAffixes(random, !!boosted, quality, locked);
  if (immortal) {
    const second = rollRelicAffixes(random, true, quality, locked);
    if (second[0].grade + second[1].grade > affixes[0].grade + affixes[1].grade) affixes = second;
  }
  return {
    spirit: state.spirit - cost.spirit, spiritStones: state.spiritStones - stones,
    reforgeStones: state.reforgeStones - Number(!!boosted),
    ...(immortal ? { immortalReforge: { day: immortal.day, used: immortal.used + 1 } } : {}),
    pendingRelicRoll: { relicId, lockIndex: locked?.index, affixes },
  };
}

export function chooseRelicReforge(state: GameState, accept: boolean) {
  const pending = state.pendingRelicRoll;
  if (!pending) return null;
  const lock = pending.lockIndex;
  const newMythic = accept && lock !== undefined && pending.affixes[1 - lock].grade === 2;
  return {
    ...(newMythic ? { daoEvidence: { ...state.daoEvidence, lockedMythic: true } } : {}),
    pendingRelicRoll: null,
    relicAffixes: accept ? { ...state.relicAffixes, [pending.relicId]: pending.affixes } : state.relicAffixes,
  };
}

export function equippedAffixes(state: GameState) {
  return effectiveRelics(state).flatMap((id) => (state.relicAffixes[id] ?? []).slice(0, phantomStage(state, id) - 1).map((affix) => ({
    rule: REFORGE_AFFIXES[affix.id], value: affixValue(affix) * (natalRelicBonus(state, id) ? 1.20 : 1),
  })));
}

export function natalIdleResonanceCount(state: GameState) {
  const id = state.natalWeaponId;
  if (!id || state.realmIndex < 6 || !effectiveRelics(state).includes(id) || !natalSlotUnlocked(state) || natalForgeTier(state, id) < 3 || phantomStage(state, id) < 3) return 0;
  const arch = RELIC_MAP[id]?.archetype;
  if (!arch) return 0;
  return Math.min(12, [...new Set(state.ownedRelics)].filter((rid) => !state.equippedRelics.includes(rid) && !isSectRelicGifted(state, rid) && (state.legacyV20Privileges?.natalSlot ||
    !state.phantomRelicIds.includes(rid) && !state.starterReplicaIds.includes(rid)) && RELIC_MAP[rid]?.archetype === arch).length);
}

export function natalSpiritCombat(state: GameState) {
  const id = state.natalWeaponId;
  if (!id || !effectiveRelics(state).includes(id) || !natalSlotUnlocked(state) || natalForgeTier(state, id) < 3 || phantomStage(state, id) < 3) return null;
  const relic = RELIC_MAP[id];
  if (!relic) return null;
  return {
    relicId: id,
    name: relic.name,
    archetype: relic.archetype,
    interval: 1.8,
    damageScale: 1.35 * daoTierRelease(state, 'gear_soul', 4),
    poise: .12 * daoTierRelease(state, 'gear_soul', 4),
  };
}

// === 功法五重悟道与大成秘诀 ===

export function techniqueMasteryRank(exp = 0) {
  let rank = 1;
  for (const step of TECHNIQUE_MASTERY_RANKS) if (exp >= step.exp) rank = step.rank;
  return rank;
}

export function techniqueMasteryInfo(state: Pick<GameState, 'techniqueMasteryExp' | 'techniqueManuals'>, techId: string) {
  const exp = state.techniqueMasteryExp?.[techId] ?? 0;
  const rank = techniqueMasteryRank(exp);
  const current = TECHNIQUE_MASTERY_RANKS[rank - 1];
  const next = TECHNIQUE_MASTERY_RANKS[rank] ?? null;
  const hasManual = state.techniqueManuals?.includes(techId) ?? false;
  return {
    exp,
    rank,
    name: current.name,
    scale: current.scale,
    nextExp: next?.exp ?? current.exp,
    isMax: !next,
    hasManual,
    progress: next ? Math.min(1, (exp - current.exp) / Math.max(1, next.exp - current.exp)) : 1,
  };
}

export function setMainTechnique(state: GameState, techId: string): Pick<GameState, 'mainTechniqueId'> | null {
  if (!state.unlockedTechniques.includes(techId) || state.mainTechniqueId === techId) return null;
  return { mainTechniqueId: techId };
}

export function selectTechniqueBranch(state: GameState, techId: string, branch: TechniqueBranchChoice): Pick<GameState, 'techniqueBranch'> | null {
  if (!CORE_TECHNIQUE_SECRETS[techId] || !state.unlockedTechniques.includes(techId)) return null;
  if (techniqueMasteryRank(state.techniqueMasteryExp?.[techId] ?? 0) < 3) return null;
  if (state.techniqueBranch?.[techId] === branch) return null;
  return { techniqueBranch: { ...state.techniqueBranch, [techId]: branch } };
}

export function techniqueDeduceCost(state: Pick<GameState, 'techniqueMasteryExp' | 'mainTechniqueId' | 'lifeDoctrine'>, techId: string) {
  const rank = techniqueMasteryRank(state.techniqueMasteryExp?.[techId] ?? 0);
  const mainMult = state.mainTechniqueId === techId ? .70 : 1;
  const docMult = doctrineCost(state, 'gear_soul');
  return {
    spirit: Math.ceil(110 * rank * mainMult * docMult),
    deduction: Math.max(2, Math.ceil(3 * rank * mainMult * docMult)),
    gain: 120,
  };
}

export function deduceTechniqueMastery(state: GameState, techId: string, payWith: 'spirit' | 'deduction'): Partial<GameState> | null {
  if (!state.unlockedTechniques.includes(techId)) return null;
  const info = techniqueMasteryInfo(state, techId);
  if (info.isMax) return null;
  const cost = techniqueDeduceCost(state, techId);
  if (payWith === 'spirit' && state.spirit < cost.spirit) return null;
  if (payWith === 'deduction' && state.deductionPoints < cost.deduction) return null;
  const mult = info.hasManual ? 2.5 : 1;
  const nextExp = Math.min(TECHNIQUE_MASTERY_RANKS[4].exp, info.exp + Math.round(cost.gain * mult));
  const manuals = nextExp >= TECHNIQUE_MASTERY_RANKS[4].exp && !state.techniqueManuals.includes(techId)
    ? [...state.techniqueManuals, techId] : state.techniqueManuals;
  return {
    ...(payWith === 'spirit' ? { spirit: state.spirit - cost.spirit } : { deductionPoints: state.deductionPoints - cost.deduction }),
    techniqueMasteryExp: { ...state.techniqueMasteryExp, [techId]: nextExp },
    techniqueManuals: manuals,
  };
}

export function grantCombatTechniqueMastery(state: GameState, baseAmount: number): Pick<GameState, 'techniqueMasteryExp' | 'techniqueManuals'> | null {
  if (baseAmount <= 0 || !state.equippedTechniques.length) return null;
  const nextExpMap = { ...state.techniqueMasteryExp };
  const manuals = new Set(state.techniqueManuals);
  let changed = false;
  const maxExp = TECHNIQUE_MASTERY_RANKS[4].exp;
  for (const techId of state.equippedTechniques) {
    const cur = nextExpMap[techId] ?? 0;
    if (cur >= maxExp) continue;
    const isMain = state.mainTechniqueId === techId;
    const manualMult = manuals.has(techId) ? 2.5 : 1;
    const gain = Math.max(1, Math.round(baseAmount * (isMain ? 2 : .4) * manualMult));
    const next = Math.min(maxExp, cur + gain);
    if (next !== cur) {
      nextExpMap[techId] = next;
      changed = true;
      if (next >= maxExp) manuals.add(techId);
    }
  }
  return changed ? { techniqueMasteryExp: nextExpMap, techniqueManuals: [...manuals] } : null;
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

  for (const techId of state.equippedTechniques) {
    const secret = CORE_TECHNIQUE_SECRETS[techId];
    if (!secret) continue;
    const rank = techniqueMasteryRank(state.techniqueMasteryExp?.[techId] ?? 0);
    if (rank >= 3) {
      const choice: TechniqueBranchChoice = state.techniqueBranch?.[techId] ?? 'a';
      const branch = secret.branches[choice];
      modifiers.push(...branch.modifiers);
      if (branch.flags?.poiseMult) poiseMult *= branch.flags.poiseMult;
      if (branch.flags?.parryCdMult) parryCdMult *= branch.flags.parryCdMult;
      if (branch.flags?.dashCdMult) dashCdMult *= branch.flags.dashCdMult;
      if (branch.flags?.poisonCounter) poisonCounter = true;
      if (branch.flags?.thunderExtra) thunderExtra += branch.flags.thunderExtra;
      if (branch.flags?.hpMult) hpMult *= branch.flags.hpMult;
      if (branch.flags?.damageReduction) damageReduction += branch.flags.damageReduction;
      if (branch.flags?.swordIntentDrop) swordIntentDrop += branch.flags.swordIntentDrop;
      if (branch.flags?.healOnSkill) healOnSkill = Math.max(healOnSkill, branch.flags.healOnSkill);
      if (branch.flags?.shieldOnSkill) shieldOnSkill = true;
    }
    if (rank >= 5 && (!apexSecret || state.mainTechniqueId === techId)) {
      apexSecret = { techId, secret };
    }
  }

  const swordApexBranch = apexSecret && apexSecret.techId === state.mainTechniqueId && daoTier(state, 'gear_soul') >= 5
    ? state.techniqueBranch[apexSecret.techId] ?? null : null;
  const apexRelease = swordApexBranch ? daoTierRelease(state, 'gear_soul', 5) : 0;
  return {
    modifiers,
    poiseMult,
    parryCdMult,
    dashCdMult,
    poisonCounter,
    thunderExtra,
    hpMult,
    damageReduction,
    swordIntentDrop,
    healOnSkill,
    shieldOnSkill,
    swordApexBranch, apexRelease,
    apexSkillName: apexSecret ? apexSecret.secret.apexSkillName + (swordApexBranch ? swordApexBranch === 'a' ? ' · 破锋' : ' · 返意' : '') : null,
    apexStyle: apexSecret?.secret.style ?? null,
    apexFlags: apexSecret?.secret.apexFlags ?? null,
  };
}

export function gearFocusSummary(state: GameState) {
  const path = state.gearFocusPath ?? 'solo';
  if (path === 'solo') {
    const id = state.natalWeaponId;
    if (!id) return { label: state.realmIndex < NATAL_UNLOCK_REALM ? '筑基圆满启本命道兵' : '请从已穿戴法宝立本命道兵', ratio: 0, ready: false };
    const tier = natalForgeTier(state, id);
    const stars = state.relicStars[id] ?? 1;
    const spiritLv = relicSpiritLevel(state.relicSpiritExp[id] ?? 0);
    const mythicAffixes = (state.relicAffixes[id] ?? []).filter((a) => a.grade === 2).length;
    const secondary = Math.max(stars / 5, spiritLv / 6, mythicAffixes / 2);
    const ratio = Math.min(1, (tier / 3 + Math.min(1, secondary)) / 2);
    return {
      label: `${RELIC_MAP[id]?.name ?? '本命'} · ${NATAL_FORGE_TIERS[tier].name} (${tier}/3阶)`,
      ratio,
      ready: tier >= 3 && secondary >= 1,
    };
  }
  if (path === 'set') {
    const sets = activeGearSets(state);
    const best = sets.sort((a, b) => b.count - a.count)[0];
    if (!best) return { label: '尚未激活套装（金丹起启套装共鸣）', ratio: 0, ready: false };
    const ratio = Math.min(1, best.count / 4);
    return { label: `${best.name}套 · ${best.count}/4 件${best.four ? '（四件成阵）' : ''}`, ratio, ready: best.four };
  }
  const mainId = state.mainTechniqueId && state.unlockedTechniques.includes(state.mainTechniqueId)
    ? state.mainTechniqueId : state.equippedTechniques[0];
  if (!mainId) return { label: '尚未选定主修绝学', ratio: 0, ready: false };
  const info = techniqueMasteryInfo(state, mainId);
  const combos = activeTechniqueCombos(state.equippedTechniques).length;
  return {
    label: `主修 ${TECHNIQUE_MAP[mainId]?.name ?? ''} · ${info.name}(${info.rank}/5) · 合击 ${combos}`,
    ratio: Math.min(1, ((info.rank - 1) / 4 + Math.min(1, combos)) / 2),
    ready: info.rank >= 5 && combos >= 1,
  };
}
