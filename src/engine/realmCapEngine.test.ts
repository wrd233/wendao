import { expect, it } from 'vitest';
import { DAO_IDS } from '../data/daoLadder';
import { DAO_CAP_OVERRIDE_TABLE as t, REALM_CAP_TABLE } from '../data/playerLoopContract';
import { getEffectiveCapsWithDao as caps, getUnifiedRealmCaps } from './realmCapEngine';
import { createGrandInitialState, parseSave, serializeSave } from './saveEngine';
import { applyLifetime } from './natalCraft/lifetime/actions';
import { newOriginal, readLifetime, projectLifetime } from './natalCraft/lifetime/core';
import { applyGrowth, effectiveWeaponEnhanceCap } from './natalCraft/growth';
import { enhanceMultiplierFor, trainingPrice24 } from './natalCraft/growth/training';
import { createStarterCaveGrid, evaluateGameCave, evaluatePracticeArrayBonus, practiceArrayExpPatch } from './caveGrid';
import { canConsumePillTier, effectiveAlchemyCap, evaluatePillConsume, creditAlchemyResult, recordAlchemyProof } from './alchemyEngine';

const base = createGrandInitialState(100);
it.each(REALM_CAP_TABLE)('$realmName 默认数值与七行拆解', realm => {
  const s = { ...base, realmIndex: realm.realmIndex };
  expect(getUnifiedRealmCaps(s)).toBe(realm);
  const snap = caps(s);
  expect(snap.weaponLevelCap).toBe(realm.weaponLevelCap);
  expect(snap.pillTierCap).toBe(realm.pillTierCap);
  expect(snap.guardianSlots).toBe(realm.realmIndex === 5 ? 4 : realm.guardianSlots);
  expect(Object.values(snap.lines)).toHaveLength(7);
  for (const row of Object.values(snap.lines)) expect(row.overrideLabel).toBeNull();
});
it.each([1, 2, 3, 4, 5, 6, 7])('七道并修 %i 重各自按表独立破限', tier => {
  const s = { ...base, realmIndex: 2, daoTiers: Object.fromEntries(DAO_IDS.map(id => [id, tier])) };
  const c = caps(s);
  expect(c.weaponLevelCap).toBe(40 + t.swordWeaponLevelLift[tier]);
  expect(c.weaponSealDecayRelief).toBeCloseTo(t.swordSealDecayRelief[tier]);
  expect(c.guardianRankCap).toBe(tier === 7 ? 11 : 2 + t.starGuardianRankLift[tier]);
  expect(c.guardianPowerCapBonus).toBe(t.starGuardianPowerCapBonus[tier]);
  expect(c.formationPracticeCap).toBeCloseTo(1.8 * (1 + t.formationPracticeCapBonus[tier]));
  expect(c.caveGridCap).toBe(tier >= 4 ? 6 : 5);
  expect(c.alchemyDoseCapMult).toBe(t.alchemyDoseCapMult[tier]);
  expect(c.pillTierCap).toBe(1 + t.alchemyPillTierLift[tier]);
  expect(c.meridianCapBonus).toBe(t.meridianCapBonus[tier]);
  expect(c.sectSlotLift).toBe(t.sectSlotLift[tier]);
  expect(c.marketRealmLift).toBe(t.marketRealmLift[tier]);
});
it('破限拆解包含实际来源，长生录只减半剩余折损', () => {
  const s = { ...base, realmIndex: 4, daoTiers: { gear_soul: 5 }, reincarnationArtifacts: { owned: { eternal_chronicle: 5, kunlun_forge_anvil: 5 }, pendingChoices: [] } };
  expect(caps(s).weaponSealDecayRelief).toBeCloseTo(.84);
  expect(caps(s).lines.weapon.effectiveLabel).toMatch(/金丹大道 Lv.100.*剑道大宗师破限 \+42.*昆仑锻神砧 \+50.*Lv.192/);
  expect(effectiveWeaponEnhanceCap(s, 1)).toBe(112);
});
it.each([20, 200])('真实付费批量越过 Lv.%i，原件可往返，余额不足整单退回', before => {
  const s = { ...base, realmIndex: 10, spiritStones: 100000000, daoTiers: { gear_soul: 5 } };
  const book = readLifetime(s);
  const weapon = book.items[0];
  weapon.enhance = before;
  weapon.stars = before === 20 ? 1 : 5;
  Object.assign(s, projectLifetime(s, book));
  const cmd = { kind: 'train-to', axis: 'enhance', objectId: weapon.id, to: before + 1, goal: 'own', credits: 'preserve' } as const;
  expect(applyGrowth({ ...s, spiritStones: 0 }, cmd).ok).toBe(false);
  const result = applyGrowth(s, cmd);
  if (!result.ok) throw Error(result.reason);
  expect(result.patch.spiritStones).toBe(s.spiritStones - trainingPrice24('enhance', before + 1).stones);
  expect(result.patch.daoMastery?.exp.gear_soul).toBe(36);
  expect(enhanceMultiplierFor(before + 1)).toBeGreaterThan(enhanceMultiplierFor(before));
  const loaded = parseSave(serializeSave({ ...s, ...result.patch }));
  expect(loaded?.relicLifetime?.items[0].enhance).toBe(before + 1);
  expect(applyGrowth(s, { ...cmd, to: before + 43 }).ok).toBe(false);
});
it('练功阵须有相生且不溢出上限，结算才记经验', () => {
  const s = { ...base, realmIndex: 2, caveGrid: createStarterCaveGrid(5, 0) };
  expect(evaluatePracticeArrayBonus(base, evaluateGameCave(base))).toBe(1);
  const summary = evaluateGameCave(s);
  const boosted = { ...s, reincarnationArtifacts: { owned: { heaven_palm_bottle: 5 }, pendingChoices: [] } };
  expect(evaluatePracticeArrayBonus(s, summary)).toBeGreaterThan(1);
  expect(evaluateGameCave(boosted).totalQiPerSec).toBeGreaterThan(summary.totalQiPerSec);
  expect(evaluatePracticeArrayBonus(boosted, { ...summary, relations: Array(100).fill({ kind: 'generate' }) })).toBe(1.8);
  expect(practiceArrayExpPatch(boosted, 3600).daoMastery?.exp.cave_world).toBe(15);
});
it('丹道跨境服药、丹毒和精丹额度、青瓶保底与开炉经验', () => {
  const s = { ...base, realmIndex: 2, pills: { star_breakthrough_pill: 1 } };
  const high = { ...s, daoTiers: { alchemy_sage: 7 }, reincarnationArtifacts: { owned: { heaven_palm_bottle: 5 }, pendingChoices: [] } };
  expect(canConsumePillTier(high, 'unknown')).toBe(false);
  expect(evaluatePillConsume(s, 'star_breakthrough_pill')).toBeNull();
  expect(evaluatePillConsume(high, 'star_breakthrough_pill')?.totalQi).toBeGreaterThan(0);
  expect(effectiveAlchemyCap(high).fineQiAllowance).toBe(3 * effectiveAlchemyCap(s).fineQiAllowance);
  expect(creditAlchemyResult(high, { pillId: 'qi_gathering_pill', count: 1 }).pills.qi_gathering_pill_fine).toBe(2);
  expect(recordAlchemyProof(high, [{ pillId: 'qi_gathering_pill_fine', manualGold: true }]).daoMastery?.study?.demand.alchemy_sage).toBe(380);
});
it('五星悟道碑联动两道，不递归，也不穿透七重上界', () => {
  const s = { ...base, realmIndex: 11, activeSingularities: ['sect_court' as const],
    daoTiers: { gear_soul: 7, cave_world: 5, alchemy_sage: 4 },
    reincarnationArtifacts: { owned: { primordial_dao_stele: 5, kunlun_forge_anvil: 5 }, pendingChoices: [] } };
  const c = caps(s);
  expect(c.weaponLevelCap).toBe(430);
  expect(c.formationPracticeCap).toBeCloseTo(32 * (1 + 1.15 * 1.5));
  expect(c.alchemyDoseCapMult).toBe(t.alchemyDoseCapMult[4]);
});
it('四星兵 210 级换装后，原兵首训履历和新兵等级仍能存取，拒收 211 级', () => {
  const s = { ...base, realmIndex: 10, daoTiers: { gear_soul: 7 }, spiritStones: 1e9,
    reincarnationArtifacts: { owned: { kunlun_forge_anvil: 5 }, pendingChoices: [] } };
  const b = readLifetime(s);
  const old = b.items.find(x => x.id === b.slots.weapon)!;
  Object.assign(old, { stars: 4, enhance: 209 });
  const next = newOriginal(b, 'relic_silk_sword', 'test');
  next.stars = 4;
  b.items.push(next);
  b.seq++;
  const setup = { ...s, ...projectLifetime(s, b) };
  const trained = applyGrowth(setup, { kind: 'enhance', objectId: old.id });
  if (!trained.ok) throw Error(trained.reason);
  const paid = { ...setup, ...trained.patch };
  expect(trained.receipt.after).toBe(210);
  const r = applyLifetime(paid, { kind: 'equip', id: next.id, inheritEnhance: true });
  if (!r.ok) throw Error(r.reason);
  const loaded = parseSave(serializeSave({ ...paid, ...r.patch }))!;
  const items = loaded.relicLifetime!.items;
  expect(items.find(o => o.id === old.id)?.enhance).toBeUndefined();
  const held = items.find(o => o.id === next.id)!;
  expect(held.enhance).toBe(210);
  held.enhance = 211;
  expect(parseSave(serializeSave(loaded))).toBeNull();
});

it.each([
  [64, 1, 20, 1], [65, 2, 40, 1], [99, 2, 40, 1], [100, 3, 60, 2],
  [164, 3, 60, 2], [165, 4, 80, 2], [179, 4, 80, 2], [180, 4, 80, 3],
])('炼气通关 %i 后只按当世关位放宽星阶、等级和护道席', (bestTowerWave, stars, level, seats) => {
  const s = { ...base, realmIndex: 1, bestTowerWave, towerPeakWave: 600 };
  const result = caps(s);
  expect(result.weaponStarCap).toBe(stars);
  expect(result.realm.weaponStarCap).toBe(stars);
  expect(result.weaponLevelCap).toBe(level);
  expect(result.guardianSlots).toBe(seats);
  expect(result.lines.weapon.effectiveLabel.includes('越境破限')).toBe(stars > 1);
  expect(result.lines.guardian.effectiveLabel.includes('越境破限')).toBe(seats > 1);
  expect(effectiveWeaponEnhanceCap(s, 1)).toBe(20);
  expect(effectiveWeaponEnhanceCap(s, stars)).toBe(level);
  expect(getUnifiedRealmCaps(s).weaponStarCap).toBe(1);
});

it('破限不吞大道和神器增益，百层模式不跟随关位抬升', () => {
  const s = { ...base, bestTowerWave: 180, realmIndex: 2, daoTiers: { gear_soul: 7, talent_sovereign: 6 },
    reincarnationArtifacts: { owned: { kunlun_forge_anvil: 5 }, pendingChoices: [] } };
  expect(caps(s)).toMatchObject({ weaponLevelCap: 170, weaponStarCap: 4, guardianSlots: 4 });
  expect(caps({ ...base, realmIndex: 2, bestTowerWave: 100 })).toMatchObject({ weaponLevelCap: 60, weaponStarCap: 3, guardianSlots: 2 });
  expect(caps({ ...base, realmIndex: 1, bestTowerWave: 100, grandTowerScale: undefined }))
    .toMatchObject({ weaponLevelCap: 20, weaponStarCap: 1, guardianSlots: 1 });
  expect(caps({ ...base, realmIndex: 5, bestTowerWave: 180 }).lines.weapon.overrideLabel).toBeNull();
});

it('炼气实付 2★ 后能强化至 Lv.40，原件、扣款和越境上限随 V21 保存', () => {
  const s = { ...base, realmIndex: 1, bestTowerWave: 65, towerPeakWave: 65, spiritStones: 1e7, relicEssence: 500 };
  const b = readLifetime(s);
  const weapon = b.items.find(o => o.id === b.slots.weapon)!;
  const objectId = weapon.id;
  weapon.enhance = 20;
  Object.assign(s, projectLifetime(s, b));
  expect(applyGrowth(s, { kind: 'enhance', objectId })).toEqual({ ok: false, reason: 'enhance-cap' });
  const star = applyGrowth(s, { kind: 'star', objectId });
  if (!star.ok) throw Error(star.reason);
  expect(star.patch.relicEssence).toBe(s.relicEssence - trainingPrice24('star', 2).essence);
  Object.assign(s, star.patch);
  const training = applyGrowth(s, { kind: 'train-to', axis: 'enhance', objectId, to: 40, goal: 'own', credits: 'preserve' });
  if (!training.ok) throw Error(training.reason);
  expect(training.patch.spiritStones).toBeLessThan(s.spiritStones);
  const loaded = parseSave(serializeSave({ ...s, ...training.patch }, 100), 100)!;
  expect(loaded.relicLifetime!.items.find(o => o.id === objectId)).toMatchObject({ stars: 2, enhance: 40 });
  expect(caps(loaded).weaponStarCap).toBe(2);
  expect(applyGrowth(loaded, { kind: 'enhance', objectId })).toEqual({ ok: false, reason: 'enhance-cap' });
});
