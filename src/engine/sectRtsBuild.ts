import { PILL_MAP } from '../data/pills';
import { RTS_RELIC_EFFECTS, RTS_ROOT_DOCTRINE, RTS_SUPPLY_EFFECTS, RTS_TRAITS, daoAuthorities, type RtsDoctrineId,
  type RtsRoot, type RtsSideBuild, type RtsTrait } from '../data/sectRts';

export const defaultRtsBuild = (root: RtsRoot, trait: RtsTrait | null, daoTier: number, doctrineFull = false): RtsSideBuild =>
  ({ root, trait, daoTier, doctrine: RTS_ROOT_DOCTRINE[root], doctrineFull, deputy: null, relicEffect: null, supplyEffect: null });

export function doctrineStrength(build: RtsSideBuild, doctrine: RtsDoctrineId) {
  if (build.doctrine !== doctrine || !daoAuthorities(build.daoTier).allowDoctrine) return 0;
  if (!build.doctrineFull) return .5;
  return build.artScore === 3 ? 1.25 : build.artScore === 2 ? 1.12 : 1;
}

export function resolveRtsBuild(build: RtsSideBuild) {
  const authorities = daoAuthorities(build.daoTier);
  const deputy = authorities.allowDeputy ? build.deputy : null;
  const relic = authorities.allowDoctrine ? build.relicEffect : null;
  const supply = authorities.allowSectSeal ? build.supplyEffect : null;
  const focus = supply?.id === 'ancestral_focus' ? 1 + RTS_SUPPLY_EFFECTS.ancestral_focus.deputyStrength : 1;
  const resonance = deputy?.resonant ? focus : 0;
  const mixed = deputy && !deputy.resonant ? focus : 0;
  const rootBoost = (root: RtsRoot, primary: number, secondary: number) =>
    (build.root === root ? primary * (1 + .35 * resonance) : 0) + (deputy?.root === root ? secondary * mixed : 0);
  const traitValue = <T extends RtsTrait, K extends Exclude<keyof typeof RTS_TRAITS[T], 'tip'>>(
    trait: T, key: K, base: number,
  ) => base + (Number(RTS_TRAITS[trait][key]) - base) *
    (Number(build.trait === trait) + (deputy?.trait === trait ? mixed * .75 : 0));

  const pill = supply?.kind === 'pill' ? PILL_MAP[supply.id] : undefined;
  const pillBase = pill?.basePillId ?? pill?.id;
  const attackPill = pillBase === 'battle_fury' || pillBase === 'battle_pierce' || pillBase === 'battle_wind';
  const highGradePill = !!supply && supply.kind === 'pill' && /_(fine|celestial|nether)$/.test(supply.id);

  // Disciple rank milestones (1..7) & pill tribute training (0..800)
  const rank = build.discipleRank ?? 0;
  const training = Math.min(800, Math.max(0, build.training ?? 0));
  const trainingHqTroops = Math.floor(training / 200); // 0..4
  const trainingProdBonus = (training / 100) * 0.0075; // 0..0.06
  const rankHqTroops = rank >= 4 ? 2 : 0;
  const rankMoraleGain = rank >= 6 ? 1.10 : 1;
  const rankStartMorale = rank >= 7 ? 50 : 0;
  const rankQiRate = rank >= 7 ? 0.10 : 0;

  // Art mastery bonus
  const artQiRate = build.doctrineFull && authorities.allowDoctrine && build.artScore === 2 ? 0.06 : 0;
  const artStartSectQi = build.doctrineFull && authorities.allowDoctrine && build.artScore === 3 ? 15 : 0;

  // Relic scaling & soul/signature helpers
  const relicScale = relic?.powerScale ?? 1;
  const soul = relic?.soulKey ?? null;
  const sig = relic?.signatureActive ? (relic.awakened ? 1.25 : 1) : 0;
  const hasSoul = (key: string) => soul === key;

  const relicFaith = relic?.archetype === 'universal'
    ? Math.round(RTS_RELIC_EFFECTS.universal[relic.rarity].faith * relicScale)
    : 0;
  const relicHqTroops = relic?.archetype === 'universal'
    ? Math.round(RTS_RELIC_EFFECTS.universal[relic.rarity].troops * relicScale)
    : 0;
  const relicSpeed = relic?.archetype === 'thunder' ? RTS_RELIC_EFFECTS.thunder[relic.rarity] * relicScale : 0;
  const relicDefense = relic?.archetype === 'formation' ? RTS_RELIC_EFFECTS.formation[relic.rarity] * relicScale : 0;
  const relicSwordPen = relic?.archetype === 'sword'
    ? Math.max(1, Math.round(RTS_RELIC_EFFECTS.sword[relic.rarity] * relicScale))
    : 0;
  const relicCdReduction = (relic?.archetype === 'poison'
    ? Math.min(0.25, RTS_RELIC_EFFECTS.poison[relic.rarity] * relicScale)
    : 0) + (hasSoul('relic_jade_thunder_chime') ? 0.06 : 0) + (hasSoul('legendary:toxin_focus') ? 0.04 : 0);

  return {
    authorities, deputy, relic, supply,
    relicScale, soul, sig, hasSoul,
    relicFaith, relicHqTroops, relicSpeed, relicDefense, relicSwordPen,
    relicCdReduction: Math.min(0.32, relicCdReduction),
    speed: 1 + rootBoost('fire', .16, .08),
    flank: 1.28 + rootBoost('metal', .17, .10) + (hasSoul('relic_taichu_edge') && sig ? 0.12 * sig : 0),
    cost: (1 - rootBoost('earth', .22, .12)) * (hasSoul('relic_zhoutian_ruler') ? 0.90 : 1),
    defense: (1 + rootBoost('water', .12, .07)) * (hasSoul('relic_star_palace') && sig ? 1 + 0.06 * sig : 1),
    production: (1 + rootBoost('wood', .10, .06) + trainingProdBonus) * (hasSoul('relic_lucent_vessel') ? 1.07 : 1),
    qiRate: (1 + .25 * resonance + rankQiRate + artQiRate) * (hasSoul('legendary:rage') ? 1.12 : 1),
    moraleGain: rankMoraleGain * (hasSoul('relic_heaven_drum') ? 1.20 : 1) * (hasSoul('legendary:rage') ? 1.10 : 1),
    startingMorale: rankStartMorale,
    startingSectQi: (supply?.id === 'incense_tablet' ? RTS_SUPPLY_EFFECTS.incense_tablet.sectQi : 0) + artStartSectQi,
    startingHqExtra: rankHqTroops + trainingHqTroops + relicHqTroops,
    startingShieldSec: (authorities.allowSovereign ? 10 : 0) + (hasSoul('relic_star_palace') && sig ? Math.round(6 * sig) : 0),
    traitValue,
    attackPill: attackPill ? Math.min(.15, .10 + ((pill?.potency ?? 1) - 1) * .1) : 0,
    attackPillSec: highGradePill ? 24 : RTS_SUPPLY_EFFECTS.pill.attackSec,
    guardPill: !!pill?.battleOnly && !attackPill,
    guardPillSec: highGradePill ? 4 : RTS_SUPPLY_EFFECTS.pill.guardSec,
  };
}
