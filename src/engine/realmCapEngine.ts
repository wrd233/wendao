import { DISCLOSURE_REGISTRY, type DisclosureNodeSpec } from '../data/fiveDomainsContract';
import { DAO_IDS, DAO_LADDER, DAO_ORDINALS } from '../data/daoLadder';
import { GUARDIAN_RANKS } from '../data/starGuardians';
import {
  DAO_CAP_OVERRIDE_TABLE as table, realmCapFor, STARTER_GUARDIAN_UNLOCK_STAGE,
  type CapOverrideLine, type EffectiveCapsSnapshot,
} from '../data/playerLoopContract';
import type { GameState, SingularityId } from '../types/game';
import { effectiveDaoTier } from './daoMasteryEngine';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';

export { effectiveDaoTier };
type CapsInput = Pick<GameState, 'realmIndex'> & Partial<Pick<GameState,
  'grandTowerScale' | 'daoTiers' | 'daoMastery' | 'reincarnationArtifacts' | 'bestTowerWave' | 'activeSingularities' | 'starGuardians'>>;

export function getUnifiedRealmCaps(state: Pick<GameState, 'realmIndex'>) {
  return realmCapFor(state.realmIndex);
}

const bypassFloors = {
  weapon_star_2: { stars: 2, slots: 0 },
  weapon_star_3: { stars: 3, slots: 0 },
  weapon_star_4: { stars: 4, slots: 0 },
  guardian_slot_2: { stars: 0, slots: 2 },
  guardian_slot_3: { stars: 0, slots: 3 },
} satisfies Record<NonNullable<DisclosureNodeSpec['crossRealmCapBypass']>, { stars: number; slots: number }>;

const stageFloors = DISCLOSURE_REGISTRY.flatMap(node => node.crossRealmCapBypass
  ? [{ stage: node.unlockStage, ...bypassFloors[node.crossRealmCapBypass] }] : []);

export function getEffectiveCapsWithDao(state: CapsInput): EffectiveCapsSnapshot & { weaponStarCap: number } {
  const realm = getUnifiedRealmCaps(state);
  const r = realm.realmIndex;
  const a = readArtifactAggregateBonuses(state);
  const tier = (id: SingularityId) => effectiveDaoTier(state, id);
  // 已装主印优先，否则按最高阶确定主道。碑只增幅其余最高的两道，不再把增幅递归传给第三道。
  const ranked = a.secondaryDaoShare ? DAO_IDS.filter(id => tier(id)).sort((x, y) => tier(y) - tier(x)) : [];
  const main = state.activeSingularities?.[0] ?? ranked[0];
  const linked = ranked.filter(id => id !== main).slice(0, 2);
  function lift(id: SingularityId, values: readonly number[], integer = false) {
    const base = values[tier(id)];
    const extra = linked.includes(id) ? (base - values[0]) * a.secondaryDaoShare : 0;
    return Math.min(values[values.length - 1], base + (integer ? Math.floor(extra) : extra));
  }
  const relief = r < 11 ? a.mortalSealRelief : 0;
  const sword = lift('gear_soul', table.swordWeaponLevelLift, true);
  let weaponStarCap = realm.weaponStarCap;
  let slotFloor = 0;
  if (state.grandTowerScale === 600) {
    for (const floor of stageFloors) {
      if ((state.bestTowerWave ?? 0) < floor.stage) continue;
      weaponStarCap = Math.max(weaponStarCap, floor.stars);
      slotFloor = Math.max(slotFloor, floor.slots);
    }
  }
  const starBypass = weaponStarCap > realm.weaponStarCap;
  const originalLevel = realm.weaponLevelCap + sword + a.weaponLevelLift;
  const weaponLevelCap = starBypass ? Math.max(originalLevel, weaponStarCap * 20) : originalLevel;
  // training 按“星阶截断后的境界基线 + 额外等级”计价。只抬高基线，避免一星也吃到二星的额度。
  const effectiveRealm = starBypass ? { ...realm, weaponStarCap,
    weaponLevelCap: realm.weaponLevelCap + (weaponLevelCap - originalLevel) } : realm;
  const weaponSealDecayRelief = 1 - (1 - Math.min(1, lift('gear_soul', table.swordSealDecayRelief))) * (1 - relief);
  const star = tier('talent_sovereign');
  const rankLift = lift('talent_sovereign', table.starGuardianRankLift, true);
  const full = star === 7 && r >= 2;
  const seal = a.guardianRankLift;
  const rank = realm.guardianRankCap + rankLift + seal;
  const guardianRankCap = full ? 11 : Math.min(11, rank);
  const opened = r > 0 || (state.bestTowerWave ?? 0) >= STARTER_GUARDIAN_UNLOCK_STAGE;
  const seats = r >= 5 || star >= 6 ? 4 : Math.max(Number(opened), realm.guardianSlots);
  const originalSlots = Math.min(4, seats + Number(!!state.starGuardians?.activeReflections.includes('sect')));
  const guardianSlots = Math.max(originalSlots, slotFloor);
  const guardianGuCap = full ? 30 : Math.max(realm.guardianGuCap, star >= 4 && r >= 3 ? 20 : 0,
    seal && rank >= 4 ? 30 : 0);
  const guardianApertureCap = full || (star >= 6 && r >= 4) || (seal && rank >= 6) ? 9 : realm.guardianApertureCap;
  const guardianEngraveCap = full || (seal && rank >= 7) ? 60 : realm.guardianEngraveCap;
  const guardianPowerCapBonus = lift('talent_sovereign', table.starGuardianPowerCapBonus);
  const arrayBonus = lift('cave_world', table.formationPracticeCapBonus);
  const formationPracticeCap = realm.formationPracticeCap * (1 + arrayBonus);
  const caveGridCap = r >= 2 && tier('cave_world') >= 4 ? 6 : realm.caveGridCap;
  const pillTierCap = Math.min(9, realm.pillTierCap + lift('alchemy_sage', table.alchemyPillTierLift, true));
  const alchemyDoseCapMult = lift('alchemy_sage', table.alchemyDoseCapMult);
  const meridianCapBonus = lift('meridian_innate', table.meridianCapBonus);
  const sectSlotLift = lift('sect_court', table.sectSlotLift, true);
  const marketRealmLift = lift('market_tycoon', table.marketRealmLift, true);

  function line(dimension: CapOverrideLine['dimension'], dao: SingularityId, baseValue: number, effectiveValue: number,
    format: (x: number) => string, effect = '', artifact = ''): CapOverrideLine {
    const daoTier = tier(dao);
    const baseLabel = realm.realmName + ' ' + format(baseValue);
    const daoLabel = daoTier && effect ? DAO_LADDER[dao].name + DAO_ORDINALS[daoTier] + '破限 ' + effect : '';
    const overrideLabel = [daoLabel, linked.includes(dao) && daoLabel ? '悟道碑联动' : '', artifact].filter(Boolean).join(' · ') || null;
    return { dimension, dao, daoTier, baseLabel, overrideLabel, baseValue, effectiveValue,
      lifted: effectiveValue > baseValue || !!overrideLabel,
      effectiveLabel: overrideLabel ? baseLabel + ' + ' + overrideLabel + ' = ' + format(effectiveValue) : baseLabel };
  }
  const pct = (x: number) => Math.round(x * 100) + '%';
  const mult = (x: number) => '×' + Number(x.toFixed(2));
  const seatsText = (x: number) => '+' + x + ' 席';
  return { realm: effectiveRealm, weaponStarCap, weaponLevelCap, weaponSealDecayRelief, guardianRankCap, guardianSlots, guardianGuCap,
    guardianApertureCap, guardianEngraveCap, guardianPowerCapBonus, formationPracticeCap, caveGridCap,
    pillTierCap, alchemyDoseCapMult, meridianCapBonus, sectSlotLift, marketRealmLift,
    lines: {
      weapon: line('weapon', 'gear_soul', realm.weaponLevelCap, weaponLevelCap, x => 'Lv.' + x, '+' + sword,
        [a.weaponLevelLift && '昆仑锻神砧 +' + a.weaponLevelLift, relief && '长生录压制减半',
          starBypass && '越境破限至 ' + weaponStarCap + '★'].filter(Boolean).join(' · ')),
      guardian: line('guardian', 'talent_sovereign', realm.guardianRankCap, guardianRankCap, x => GUARDIAN_RANKS[x].label,
        full ? '九转满威' : '+' + rankLift + ' 阶，承载 +' + pct(guardianPowerCapBonus), [
          seal && '万灵印 +' + seal + ' 阶', guardianSlots > originalSlots && '越境破限至 ' + guardianSlots + ' 席',
        ].filter(Boolean).join(' · ')),
      formation: line('formation', 'cave_world', realm.formationPracticeCap, formationPracticeCap, mult, '+' + pct(arrayBonus)),
      alchemy: line('alchemy', 'alchemy_sage', realm.pillTierCap, pillTierCap, x => x ? x + ' 品' : '未开',
        '+' + (pillTierCap - realm.pillTierCap) + ' 品，承载 ' + mult(alchemyDoseCapMult)),
      meridian: line('meridian', 'meridian_innate', 1, 1 + meridianCapBonus, pct, '+' + pct(meridianCapBonus)),
      sect: line('sect', 'sect_court', 0, sectSlotLift, seatsText, sectSlotLift ? seatsText(sectSlotLift) : ''),
      market: line('market', 'market_tycoon', r, Math.min(11, r + marketRealmLift), x => realmCapFor(x).realmName,
        marketRealmLift ? '+' + marketRealmLift + ' 境' : ''),
    } };
}
