import type { RtsDoctrineId } from './sectRts';

// Tournament settlement only needs the doctrine. Load names and descriptions with the battle.
export const signatures = {
  relic_jiuxiao_spear: 'blitz',
  relic_sun_furnace: 'blitz',
  relic_jade_thunder_chime: 'blitz',
  relic_danhuo_fan: 'blitz',
  relic_thunder_box: 'blitz',
  relic_heaven_drum: 'blitz',
  relic_cloud_sword: 'flank',
  relic_qingming_case: 'flank',
  relic_roaring_sword: 'flank',
  relic_shennian_sword: 'flank',
  relic_taichu_edge: 'flank',
  relic_water_mirror: 'fortress',
  relic_zhoutian_ruler: 'fortress',
  relic_star_cannon: 'fortress',
  relic_star_sail: 'fortress',
  relic_taixu_blade: 'fortress',
  relic_star_palace: 'fortress',
  relic_jiuyou_blade: 'arcane',
  relic_venom_gourd: 'arcane',
  relic_spider_ring: 'arcane',
  relic_hidden_jade: 'arcane',
  relic_primordial_gourd: 'arcane',
  relic_ink_lantern: 'bloom',
  relic_moon_bell: 'bloom',
  relic_wandering_seal: 'bloom',
  relic_mingwang_staff: 'bloom',
  relic_tianji_sword: 'bloom',
  relic_lucent_vessel: 'bloom',
  relic_dusk_brocade: 'bloom',
} as const satisfies Readonly<Record<string, RtsDoctrineId>>;

export function isRelicSignatureForDoctrine(relicId: string, doctrine: RtsDoctrineId): boolean {
  return Object.hasOwn(signatures, relicId) && signatures[relicId as keyof typeof signatures] === doctrine;
}
