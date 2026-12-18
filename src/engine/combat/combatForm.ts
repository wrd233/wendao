import { Array_from, Math_PI, Math_abs, Math_atan2, Math_cos, Math_hypot, Math_min, Math_round, Math_sin } from '../../data/natalCraft/builtinRules';
import { K_activeSchoolId, K_archetype, K_charge, K_equippedBySlot, K_guard, K_includes, K_length, K_mainTechniqueId, K_orbit, K_poise, K_radius, K_relic_iron_cleaver, K_relic_silk_sword, K_relic_wooden_sword, K_schoolRank, K_shield, K_sword, K_techniqueBranch, K_techniqueMasteryExp, K_thunder, K_venom, V_formation, V_poison, V_relic_silk_sword, V_relic_venom_gourd, V_relic_wooden_sword, V_sword, V_tech_poison_sutra, V_tech_qingyun_sword, V_thunder } from '../../data/natalCraft/compactKeys';
import { schoolRankScale } from '../../data/schools';
import { TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import type { RoguelikeBoon, Vec2 } from '../../types/combat';
import type { ArchetypeTag, GameState } from '../../types/game';
import { activeGearSets, effectiveRelics } from '../gearSetEngine';
import { techniqueMasteryRank } from '../gearDepthEngine';
import { hasTalent } from '../talentEngine';

export const COMBAT_FORMS = {
  flying_sword: { name: '游龙御剑', [K_archetype]: V_sword, color: '#8ce8cf' },
  heavy_melee: { name: '斩岳近战', [K_archetype]: V_sword, color: '#edbd78' },
  thunder_cast: { name: '引雷天劫', [K_archetype]: V_thunder, color: '#d9b6ff' },
  venom_aura: { name: '千蛊瘟域', [K_archetype]: V_poison, color: '#87db91' },
  orbit_array: { name: '周天星轨', [K_archetype]: V_formation, color: '#f1ce81' },
} as const satisfies Record<string, { name: string; archetype: ArchetypeTag; color: string }>;

export type CombatFormId = keyof typeof COMBAT_FORMS;

const WEAPON_FORMS: Readonly<Partial<Record<string, CombatFormId>>> = {
  [K_relic_iron_cleaver]: 'heavy_melee', relic_roaring_sword: 'heavy_melee',
  relic_mingwang_staff: 'heavy_melee', relic_taixu_blade: 'heavy_melee',
  relic_jiuxiao_spear: 'thunder_cast', relic_danhuo_fan: 'thunder_cast',
  relic_jiuyou_blade: 'venom_aura', relic_zhoutian_ruler: 'orbit_array',
  [K_relic_wooden_sword]: 'flying_sword', [K_relic_silk_sword]: 'flying_sword', relic_cloud_sword: 'flying_sword',
  relic_tianji_sword: 'flying_sword', relic_shennian_sword: 'flying_sword', relic_taichu_edge: 'flying_sword',
};

const CORE_ARTIFACTS = [
  [V_relic_venom_gourd, 'venom_aura'], ['relic_star_cannon', 'orbit_array'], ['relic_thunder_box', 'thunder_cast'],
] as const;

const GENERIC_SWORDS = new Set([V_relic_wooden_sword, V_relic_silk_sword]);
const radians = (degrees: number) => degrees * Math_PI / 180;

export function relicCombatForm(id: string) {
  return WEAPON_FORMS[id] ?? CORE_ARTIFACTS.find(([relic]) => relic === id)?.[1];
}

export function resolveCombatForm(state: GameState, sets = activeGearSets(state)) {
  const weapon = state[K_equippedBySlot].weapon;
  const weaponForm = weapon ? WEAPON_FORMS[weapon] : undefined;
  const main = state[K_mainTechniqueId];
  const mainTag = main ? TECHNIQUE_MAP[main][K_archetype] : undefined;
  const secret = main && techniqueMasteryRank(state[K_techniqueMasteryExp][main]) >= 5
    ? state[K_techniqueBranch][main] ?? 'a' : null;
  const setStrength = (id: typeof sets[number]['id']) => {
    const set = sets.find((piece) => piece.id === id);
    return Number(!!set?.two) + Number(!!set?.four);
  };
  const mingwang = setStrength('mingwang');
  const jiuxiao = setStrength('jiuxiao');
  const jiuyou = setStrength('jiuyou');
  const zhoutian = setStrength('zhoutian');
  const qingming = setStrength('qingming');
  const heavyTalent = hasTalent(state, 'sword_great');
  let id: CombatFormId = 'flying_sword';

  if (main === V_tech_qingyun_sword && secret === 'b') id = 'heavy_melee';
  else if (main === V_tech_poison_sutra && secret === 'a') id = 'venom_aura';
  else if (weaponForm && weapon && !GENERIC_SWORDS.has(weapon)) id = weaponForm;
  else if (heavyTalent || mingwang) id = 'heavy_melee';
  else {
    const core = CORE_ARTIFACTS.find(([relic, form]) => effectiveRelics(state)[K_includes](relic) &&
      mainTag === COMBAT_FORMS[form][K_archetype]);
    if (core) id = core[1];
  }

  const temple = state[K_activeSchoolId] === 'jingang' ? schoolRankScale(state[K_schoolRank]) : 0;
  const storm = state[K_activeSchoolId] === 'taixu' ? schoolRankScale(state[K_schoolRank]) : 0;
  return {
    id,
    melee: { arc: radians(210 + 18 * mingwang), [K_radius]: 115 + 6 * mingwang,
      [K_guard]: .22 + .035 * mingwang + .035 * temple, leech: .025 + .012 * mingwang,
      [K_poise]: 2.2, quakePoise: 1 },
    [K_thunder]: { jumps: 2 + jiuxiao + Number(storm >= .7), returns: jiuxiao === 2 ? 1 : 0, cloudSeconds: 4 },
    [K_venom]: { [K_radius]: 113 + 12 * jiuyou, burstRadius: 90, burstScale: 1 + .28 * jiuyou,
      [K_shield]: 0, refresh: false, awakened: hasTalent(state, 'alchemy_apex') },
    [K_orbit]: { count: 3 + zhoutian, focus: 1.80 + .15 * zhoutian, [K_charge]: 3, beams: 1 },
    [K_sword]: { pierce: qingming, guardArc: radians(235 + 55 * qingming),
      guardDamage: .95 + .20 * qingming, salvoSeconds: 4 },
  };
}

export type CombatForm = ReturnType<typeof resolveCombatForm>;

export function applyFormBoons(base: CombatForm, boons: readonly RoguelikeBoon[]): CombatForm {
  const has = (id: string) => boons.some((boon) => boon.id === id);
  const whirl = has('boon_melee_whirl');
  const blood = has('boon_melee_blood');
  const bounce = has('boon_thunder_bounce');
  const chain = has('boon_venom_chain');
  const shell = has('boon_venom_shell');
  const aegis = has('boon_orbit_aegis');
  const ring = has('boon_sword_ring');
  return {
    id: base.id,
    melee: { ...base.melee, arc: whirl ? radians(320 + Math_round((base.melee.arc - radians(210)) * 180 / Math_PI)) : base.melee.arc,
      [K_radius]: base.melee[K_radius] * (whirl ? 1.35 : 1), leech: base.melee.leech * (blood ? 2 : 1), quakePoise: blood ? 2 : 1 },
    [K_thunder]: { ...base[K_thunder], jumps: base[K_thunder].jumps + (bounce ? 3 : 0),
      returns: bounce ? 2 : base[K_thunder].returns, cloudSeconds: base[K_thunder].cloudSeconds * (has('boon_thunder_cloud') ? 2 : 1) },
    [K_venom]: { ...base[K_venom], [K_radius]: base[K_venom][K_radius] * (shell ? 1.3 : 1), [K_shield]: shell ? .18 : 0,
      burstRadius: base[K_venom].burstRadius * (chain ? 2 : 1), refresh: chain },
    [K_orbit]: { ...base[K_orbit], count: Math_min(6, base[K_orbit].count + (aegis ? 2 : 0)),
      [K_charge]: base[K_orbit][K_charge] * (aegis ? 2 : 1), beams: has('boon_orbit_twin') ? 2 : 1 },
    [K_sword]: { ...base[K_sword], pierce: base[K_sword].pierce + (ring ? 2 : 0),
      guardArc: ring ? 2 * Math_PI : base[K_sword].guardArc,
      salvoSeconds: base[K_sword].salvoSeconds * (has('boon_sword_salvo') ? 2 : 1) },
  };
}

export const MELEE_WAVE_DISTANCE = 155;
export const SWORD_GUARD_DISTANCE = 95;
export const ARRAY_FOCUS_TIME = 1.2;
export const VENOM_AWAKEN_TOXICITY = 100;

export function combatAngle(origin: Vec2, target: Vec2) {
  return Math_atan2(target.y - origin.y, target.x - origin.x);
}

export function insideSweep(origin: Vec2, target: Vec2, angle: number, radius: number, arc: number) {
  if (Math_hypot(target.x - origin.x, target.y - origin.y) > radius) return false;
  const delta = combatAngle(origin, target) - angle;
  return Math_abs(Math_atan2(Math_sin(delta), Math_cos(delta))) <= arc / 2;
}

export function beamTouches(from: Vec2, to: Vec2, target: Vec2, thickness: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math_hypot(dx, dy) || 1;
  const projection = ((target.x - from.x) * dx + (target.y - from.y) * dy) / length;
  return projection >= 0 && projection <= length &&
    Math_abs((target.x - from.x) * dy - (target.y - from.y) * dx) / length <= thickness;
}

export function formDistance(id: CombatFormId) {
  return id === 'heavy_melee' ? 60 : id === 'venom_aura' ? 102 : id === 'orbit_array' ? 145 : 185;
}

export function orbitNodes(origin: Vec2, time: number, count: number, focused: boolean): Vec2[] {
  const radius = focused ? 81 : 55;
  return Array_from({ [K_length]: count }, (_, i) => {
    const angle = time * 6 + i * Math_PI * 2 / count;
    return { x: origin.x + Math_cos(angle) * radius, y: origin.y + Math_sin(angle) * radius };
  });
}
