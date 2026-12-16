import { expect, it } from 'vitest';
import { GEAR_SETS } from '../../data/gearSets';
import { CARDS } from '../../data/swordDeck/cards';
import { SEAL_NAMES, SET_POWERS, SIGNATURES } from '../../data/swordDeck/signatures';
import { swordKit } from '../../components/swordDeck/world';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { startingEquipment } from '../gearSetEngine';
import { swordForms, swordSeals } from './equipment';
import { createBattle } from './battle';

const fixed = 1790000000000;
const fresh = () => createInitialState(fixed);
function outfit(ids: string[]) {
  const s = { ...fresh(), realmIndex: 6, daoTiers: { gear_soul: 4 }, ownedRelics: ids };
  return { ...s, ...startingEquipment(s, ids) };
}

it('炼气空身、青竹一星与图鉴预览都只识御剑甲；不会以虚影、仿品冒认真器', () => {
  const s = fresh();
  for (const player of [
    s, { ...s, ownedRelics: [], historicalRelics: [] },
    { ...s, discoveredCodex: ['codex_relic_iron_cleaver', 'codex_tech_poison'] },
    { ...s, ownedRelics: ['relic_iron_cleaver'], phantomRelicIds: ['relic_iron_cleaver'], relicStars: { relic_iron_cleaver: 5 } },
    { ...s, ownedRelics: ['relic_iron_cleaver'], starterReplicaIds: ['relic_iron_cleaver'] },
  ]) {
    const result = swordForms(player);
    expect(Object.entries(result).filter(([, entry]) => entry.learned).map(([id]) => id)).toEqual(['flying_sword']);
    expect(Object.values(result).some(gate => gate.second)).toBe(false);
  }
  expect(swordKit(s, 'heavy_melee', 'thunder_cast', []).form).toBe('flying_sword');
});

it('十四件器物与三卷功法一一悟形，卸下或赠出后只留所学，不留金简', () => {
  const s = fresh();
  const families = {
    heavy_melee: ['iron_cleaver', 'roaring_sword', 'mingwang_staff', 'taixu_blade'],
    thunder_cast: ['thunder_box', 'jiuxiao_spear', 'danhuo_fan', 'jiuxiao_armor'],
    venom_aura: ['venom_gourd', 'jiuyou_blade', 'spider_ring'],
    orbit_array: ['star_cannon', 'zhoutian_ruler', 'star_sail'],
  } as const;
  for (const [form, ids] of Object.entries(families)) for (const id of ids) {
    for (const updates of [{ ownedRelics: ['relic_' + id] }, { historicalRelics: ['relic_' + id] }]) {
      const player = { ...s, ...updates };
      const learned = Object.entries(swordForms(player)).filter(([, gate]) => gate.learned);
      expect(learned.map(([key]) => key), id).toEqual(['flying_sword', form]);
      expect(learned[1][1].second).toBe(false);
      expect(swordSeals(player).signatures).toEqual([]);
    }
  }
  expect(swordForms({ ...s, unlockedTechniques: ['tech_poison_sutra'] }).venom_aura.learned).toBe(true);
  expect(swordForms({ ...s, unlockedTechniques: ['tech_thunder_gate'] }).thunder_cast.learned).toBe(true);
  expect(swordForms({ ...s, historicalTechniques: ['tech_five_elements_cannon'] }).orbit_array.learned).toBe(true);
});

it('筑基、升星、祭炼、两件同系、功法合击各自足以变招，未悟兵形仍锁住', () => {
  const s = fresh();
  for (const player of [
    { ...s, realmIndex: 2 }, { ...s, relicStars: { relic_wooden_sword: 2 } },
    { ...s, relicRefineLevels: { relic_wooden_sword: 1 } },
    { ...s, ownedRelics: ['relic_cloud_sword', 'relic_qingming_robe'] },
    { ...s, unlockedTechniques: ['tech_qingyun_sword', 'tech_sword_rain_intent'] },
  ]) {
    const access = swordForms(player);
    expect(access.flying_sword.second).toBe(true);
    expect(access.venom_aura.second).toBe(false);
  }
  expect(swordForms({ ...s, relicStars: { relic_cloud_sword: 5 } }).flying_sword.second).toBe(false);
});

it('旧卷续用：原塔形与乙式、实战足迹、历史器谱及五阶易兵权都保全', () => {
  const s = fresh();
  const old = { ...s, towerInk: { ...s.towerInk, form: 'gu' as const, stance: 'B' as const },
    daoEvidence: { weaponForms: ['orbit_array'] }, historicalRelics: ['relic_thunder_box'] };
  const restored = parseSave(serializeSave(old, fixed), fixed)!;
  const access = swordForms(restored);
  expect(access.venom_aura).toMatchObject({ learned: true, second: true });
  expect(access.orbit_array.learned).toBe(true);
  expect(access.thunder_cast.learned).toBe(true);
  expect(access.heavy_melee.learned).toBe(false);
  expect(Object.values(swordForms({ ...s, everDaoTiers: { gear_soul: 5 } })).every(gate => gate.second)).toBe(true);
});

it('十器实佩即入首手，换装即退；借错槽、未佩、残影与破损旧列表不能出简', () => {
  expect(Object.keys(SIGNATURES)).toHaveLength(10);
  for (const [id, key] of Object.entries(SIGNATURES)) {
    const s = outfit([id]);
    const original = structuredClone(s);
    const kit = swordKit(s, 'flying_sword', 'heavy_melee', []);
    expect(kit.signatures, id).toEqual([key]);
    expect(CARDS[key].name).toBe(SEAL_NAMES[key]);
    const battle = createBattle({ ...kit, mode: 'exam', enemyRank: 1, seed: 42 });
    expect(battle.hand.filter(card => card.id === key)).toHaveLength(1);
    expect(swordSeals({ ...s, equippedRelics: [] }).signatures).toEqual([]);
    expect(swordSeals({ ...s, ownedRelics: [] }).signatures).toEqual([]);
    expect(swordSeals({ ...s, equippedBySlot: fresh().equippedBySlot }).signatures).toEqual([]);
    expect(s).toEqual(original);
  }
  const id = 'relic_cloud_sword';
  const s = outfit([id]);
  expect(swordSeals({ ...s, realmIndex: 0, phantomRelicIds: [id] }).signatures).toEqual([]);
  expect(swordSeals({ ...s, starterReplicaIds: [id] }).signatures).toEqual([]);
});

it('五套沿用真实四件判据；仅持有、只有两件、未到剑道二阶均不能预亮心法', () => {
  expect(Object.keys(SET_POWERS)).toHaveLength(5);
  for (const [id, key] of Object.entries(SET_POWERS)) {
    const ids = GEAR_SETS.find(set => set.id === id)!.pieces.map(([piece]) => 'relic_' + piece);
    const s = outfit(ids);
    const kit = swordKit(s, 'flying_sword', 'heavy_melee', []);
    expect(kit.powers, id).toEqual([key]);
    expect(CARDS[key].name).toBe(SEAL_NAMES[key]);
    expect(createBattle({ ...kit, mode: 'exam', enemyRank: 1, seed: 19 }).powers).toEqual([key]);
    expect(swordSeals({ ...s, equippedRelics: [] }).powers).toEqual([]);
    expect(swordSeals(outfit(ids.slice(0, 2))).powers).toEqual([]);
    expect(swordSeals({ ...s, daoTiers: { gear_soul: 1 } }).powers).toEqual([]);
  }
});

it('双器并佩时，塔前先提所选那一形的金简，首手次序不因提示改变', () => {
  const s = outfit(['relic_iron_cleaver', 'relic_thunder_box']);
  const heavy = swordSeals(s, 'heavy_melee');
  const thunder = swordSeals(s, 'thunder_cast');
  expect(heavy.lines[0]).toContain('铁衣横溪');
  expect(thunder.lines[0]).toContain('噬雷引');
  expect(heavy.signatures).toEqual(thunder.signatures);
});
