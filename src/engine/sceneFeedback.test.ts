import { expect, it } from 'vitest';
import { createInitialState } from './saveEngine';
import { computeDerivedStats } from './modifierEngine';
import { changedEffects, gearEffects } from './gearComparison';
import { equipmentPatch, equipRelicSlot } from './gearSetEngine';
import { infusionCost } from './farmEngine';

it('试换重刀预告青冥两件失效，原兵与预览互不影响', () => {
  const state = createInitialState(1000);
  state.realmIndex = 9;
  state.ownedRelics = ['relic_cloud_sword', 'relic_qingming_robe', 'relic_iron_cleaver'];
  const worn = { ...state, ...equipmentPatch({ ...state.equippedBySlot, weapon: 'relic_cloud_sword', armor: 'relic_qingming_robe' }) };
  const preview = { ...worn, ...equipRelicSlot(worn, 'weapon', 'relic_iron_cleaver') };
  const before = computeDerivedStats(worn);
  const after = computeDerivedStats(preview);
  const diff = changedEffects(gearEffects(worn, before), gearEffects(preview, after));
  expect(diff.lost.map(([key]) => key)).toContain('qingming:2');
  expect(before.gear?.echoCrit).toBe(true);
  expect(after.gear?.echoCrit).toBe(false);
  expect(after.combatForm.id).not.toBe(before.combatForm.id);
  expect(worn.equippedBySlot.weapon).toBe('relic_cloud_sword');
});

it('换装后仍有来源的器韵不计为损失', () => {
  const state = createInitialState(1000);
  state.realmIndex = 9;
  state.ownedRelics = ['relic_mingwang_staff', 'relic_jiuxiao_armor', 'relic_iron_cleaver'];
  const worn = { ...state, ...equipmentPatch({ ...state.equippedBySlot, weapon: 'relic_mingwang_staff', armor: 'relic_jiuxiao_armor' }) };
  const preview = { ...worn, ...equipRelicSlot(worn, 'weapon', 'relic_iron_cleaver') };
  const before = gearEffects(worn, computeDerivedStats(worn));
  expect(before.has('legend:retaliation')).toBe(true);
  expect(changedEffects(before, gearEffects(preview, computeDerivedStats(preview))).lost).toEqual([]);
});

it('灵田灌注按当下灵气两成报价，最低八十', () => {
  expect([79, 400, 2000].map(infusionCost)).toEqual([80, 80, 400]);
});
