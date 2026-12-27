import { expect, it } from 'vitest';
import { AUDIT_SAVE_IDS, createUiAuditFixture } from '../test/uiAuditFixtures';
import type { GameState } from '../types/game';
import { evaluatePillConsume } from './alchemyEngine';
import { battlePower } from './arenaRules';
import { buildCaveCell } from './caveBlueprint';
import { caveBuildPayment, caveUpgradeCost, evaluateGameCave } from './caveGrid';
import { equipRelicSlot } from './gearSetEngine';
import { toggleLaw } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { applyGrowth } from './natalCraft/growth';
import * as api from './powerDeltaPreview';
import { validateRichText } from './richText';
import { unlockTalent } from './talentEngine';

const fixture = (i: number) => createUiAuditFixture(AUDIT_SAVE_IDS[i], 1700000000000);
const sword = 'relic_wooden_sword', spare = 'relic_iron_cleaver';
function verify(state: GameState, run: () => api.PowerDeltaPreview, expected?: Partial<GameState>) {
  const copy = structuredClone(state);
  const quote = run();
  expect(state).toEqual(copy);
  expect(quote.canAfford).toBe(true);
  expect(quote.beforePower).toBe(battlePower(computeDerivedStats(state)));
  expect(quote.deltaPower).toBe(quote.afterPower - quote.beforePower);
  expect(quote.deltaPercent).toBeCloseTo(quote.deltaPower / quote.beforePower * 100);
  expect(validateRichText(quote.summaryRichText)).toEqual([]);
  if (expected) expect(quote.afterPower).toBe(battlePower(computeDerivedStats({ ...state,...expected })));
  return quote;
}

it.each([1,5] as const)('连续强化 %i 级与逐笔结算一致', steps => {
  const s = fixture(1);
  let actual = s;
  for (let i=0;i<steps;i++) {
    const result = applyGrowth(actual,{kind:'enhance',objectId:sword});
    if (!result.ok) throw new Error(result.reason);
    actual = { ...actual,...result.patch };
  }
  const q = verify(s,()=>api.previewRelicEnhanceDelta(s,sword,steps),actual);
  expect(q.nextMilestone).toBe(10);
  expect(q.deltaPower).toBeGreaterThan(0);
});
it('五级费用只够一级时不虚报部分结果', () => {
  const s = { ...fixture(1),spiritStones:60 };
  expect(api.previewRelicEnhanceDelta(s,sword).canAfford).toBe(true);
  expect(api.previewRelicEnhanceDelta(s,sword,5)).toMatchObject({canAfford:false,deltaPower:0});
});
it('未佩戴的原物升星不凭空加战力', () => {
  const s = fixture(1);
  const star = applyGrowth(s,{kind:'star',objectId:spare});
  if (!star.ok) throw new Error(star.reason);
  verify(s,()=>api.previewRelicStarUpDelta(s,spare),star.patch);
  expect(api.previewRelicEnhanceDelta(s,spare).canAfford).toBe(false);
});
it('换装双向可逆并标出下降', () => {
  const s = fixture(1);
  const patch = equipRelicSlot(s,'weapon',spare)!;
  const up = verify(s,()=>api.previewRelicEquipDelta(s,'weapon',spare),patch);
  const down = api.previewRelicEquipDelta({...s,...patch},'weapon',sword);
  expect(down.deltaPower).toBeCloseTo(-up.deltaPower);
  expect(down.summaryRichText).toContain('--');
  expect(api.previewRelicEquipDelta(s,'armor',spare).canAfford).toBe(false);
});
it('灵海穴真实产速和扣气', () => {
  const s = fixture(0);
  const patch = { qi: s.qi - 70, unlockedMeridians: [...s.unlockedMeridians,'qi_1'] };
  const q = verify(s,()=>api.previewAcupointBreakDelta(s,'qi_1'),patch);
  expect(q.after.qiPerSec).toBe(computeDerivedStats({...s,...patch}).qiPerSec);
  expect(q.delta.qiPerSec).toBeGreaterThan(0);
  expect(q.delta.qi).toBe(-70);
});
it('境内冲关不越过下一大境', () => {
  const s = fixture(2);
  verify(s,()=>api.previewRealmBreakthroughDelta(s),{realmSubStage:2});
});
it('大乘按成功飞升后的新身计算', () => {
  const s = fixture(5);
  expect(verify(s,()=>api.previewRealmBreakthroughDelta(s)).summaryRichText).toContain('太初真仙');
});
it('建造和升级均重新计算相邻建筑与温养', () => {
  const s = fixture(1), id = 'sword_pool';
  const caveGrid = structuredClone(s.caveGrid);
  caveGrid[1][3] = buildCaveCell(1,3,id,s.lastSavedAt);
  const built = {...s,caveGrid,spiritStones:s.spiritStones - caveBuildPayment(s,id).stones};
  const q = verify(s,()=>api.previewCaveBuildingDelta(s,id,1,3,'build'),built);
  expect(q.after.caveQiPerSec).toBe(evaluateGameCave(built).totalQiPerSec);
  expect(q.delta.warmthMultiplier).toBeGreaterThan(0);
  const cost = caveUpgradeCost(built,id,1);
  const grid = structuredClone(caveGrid);
  grid[1][3].level = 2;
  verify(built,()=>api.previewCaveBuildingDelta(built,id,1,3,'upgrade'),
    { caveGrid:grid, qi:built.qi-cost.qi, spiritStones:built.spiritStones-cost.stones });
  expect(api.previewCaveBuildingDelta(built,id,1,3,'build').canAfford).toBe(false);
  expect(api.previewCaveBuildingDelta(built,id,-1,0,'build').canAfford).toBe(false);
});
it('法则满槽须明确换下哪一道', () => {
  const s = fixture(4);
  expect(api.previewLawEquipDelta(s,'reverse_venom').canAfford).toBe(false);
  verify(s,()=>api.previewLawEquipDelta(s,'reverse_venom','double_pupil'),toggleLaw(s,'reverse_venom','double_pupil')!);
});
it('星印遵守连线和点数', () => {
  const s = fixture(4);
  verify(s,()=>api.previewTalentUpgradeDelta(s,'path_breath'),unlockTalent(s,'path_breath')!);
  expect(api.previewTalentUpgradeDelta({...s,talentPoints:0},'path_breath').canAfford).toBe(false);
});
it('服药报告实际药效和丹毒，拒绝战备药', () => {
  const s = fixture(2), id = 'qi_gathering_pill';
  const effect = evaluatePillConsume(s,id)!;
  const q = verify(s,()=>api.previewPillConsumeDelta(s,id));
  expect(q.after.qi).toBe(s.qi + effect.totalQi);
  expect(q.after.toxicity).toBe(effect.nextToxicity);
  expect(api.previewPillConsumeDelta(s,'battle_fury').canAfford).toBe(false);
});
