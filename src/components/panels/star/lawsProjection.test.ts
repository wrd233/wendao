import { describe, expect, it } from 'vitest';
import { LAWS, LAW_MAP } from '../../../data/laws';
import { CONCORD_REALM_INDEX, IMMORTAL_REALM_INDEX } from '../../../data/realms';
import { lawName } from '../../../data/starDao/laws';
import { activeLaws, learnLaw, recordLawProof, toggleLaw } from '../../../engine/lawEngine';
import { computeDerivedStats } from '../../../engine/modifierEngine';
import { calculateOfflineProgress, offlineEfficiencyCap, SWEEP_INTERVAL_SEC } from '../../../engine/offlineEngine';
import { createInitialState } from '../../../engine/saveEngine';
import type { GameState } from '../../../types/game';
import { readLaw } from './lawsProjection';

const dawn = () => ({ ...createInitialState(1_000, () => .1), realmIndex: CONCORD_REALM_INDEX, daoEssence: 300 });

describe('法则星穹 · 只读问法', () => {
  it('每颗星都有去处、实数与一句解法，不靠天书旧文案冒充当下领悟', () => {
    const state = dawn();
    const before = JSON.stringify(state);
    const expected: Record<string, string> = {
      reverse_venom: '2400', inverted_elements: '+45%', double_pupil: '×1',
      sumeru_wheel: '36 小时', incense_mandate: '×2.2', wall_word: '65%',
      emerald_rebirth: '2 株', return_journey: '每 3 趟', astral_echo: '72%',
      thunder_reprise: '5 点', mirror_imprint: '6 趟', life_guard: '50 点',
    };
    expect(LAWS.map(law => law.id).sort()).toEqual(Object.keys(expected).sort());
    for (const law of LAWS) {
      const view = readLaw(state, law);
      expect(view.mode).toBe('learn');
      expect(view.system).toBeTruthy();
      expect(view.detail).not.toMatch(/结算|软上限|入库|账|回填|槽|百分比|undefined|NaN/);
      expect(view.rows[0].on).toBe(expected[law.id]);
      expect(view.rows[0].off).not.toBe(view.rows[0].on);
      expect(lawName(law.id)).not.toContain('账');
    }
    expect(JSON.stringify(state)).toBe(before);
  });

  it('合体未至、道韵不足、满席、替换与真正生效分开判断，旧档重号不占两席', () => {
    const state = { ...dawn(), learnedLaws: ['reverse_venom', 'inverted_elements'],
      equippedLaws: ['reverse_venom', 'reverse_venom', 'inverted_elements', 'lost'] };
    const law = LAW_MAP.mirror_imprint;
    expect(readLaw({ ...state, realmIndex: 8 }, law)).toMatchObject({ mode: 'sealed', rows: [] });
    expect(readLaw({ ...state, daoEssence: law.cost - .01 }, law).mode).toBe('short');
    expect(readLaw(state, law)).toMatchObject({ mode: 'learn', free: false });
    const learned = { ...state, ...learnLaw(state, law.id) };
    expect(readLaw(learned, law).mode).toBe('replace');
    const woven = { ...learned, ...toggleLaw(learned, law.id, 'reverse_venom') };
    expect(readLaw(woven, law).mode).toBe('woven');
    expect(readLaw(woven, LAW_MAP.reverse_venom).mode).toBe('replace');
    expect(activeLaws(woven).map(entry => entry.id)).toEqual([law.id, 'inverted_elements']);
    const free = { ...woven, ...toggleLaw(woven, law.id) };
    expect(readLaw(free, law).mode).toBe('weave');
    expect(free.daoEssence).toBe(state.daoEssence - law.cost);
  });

  it('星律不能冒充真法；仙阶、实证与星道三阶一并照入数字，解下仍是已悟', () => {
    const state = { ...dawn(), realmIndex: IMMORTAL_REALM_INDEX, immortalRank: 2,
      learnedLaws: LAWS.map(law => law.id), equippedLaws: ['sumeru_wheel'], daoTiers: { talent_sovereign: 3 } };
    expect(readLaw(state, LAW_MAP.sumeru_wheel)).toMatchObject({ boosted: false, verified: false });
    const once = { ...state, ...recordLawProof(state, ['sumeru_wheel', 'inverted_elements']) };
    expect(readLaw(once, LAW_MAP.sumeru_wheel).rows[1].on).toBe('×2.1344');
    expect(readLaw(once, LAW_MAP.inverted_elements).rows[0].on).toBe('+52.2%');
    const all = { ...once, daoEvidence: { verifiedLaws: state.learnedLaws } };
    const first = (id: string) => readLaw(all, LAW_MAP[id]).rows[0].on;
    expect(first('inverted_elements')).toBe('+62.2%');
    expect(first('double_pupil')).toBe('×1.334');
    expect(first('incense_mandate')).toBe('×2.4');
    expect(first('wall_word')).toBe('73%');
    expect(first('astral_echo')).toBe('96.048%');
    expect(first('life_guard')).toBe('42 点');
    expect(first('return_journey')).toBe('每 2 趟');
    expect(first('mirror_imprint')).toBe('5 趟');
    expect(first('thunder_reprise')).toBe('6 点');
    expect(readLaw(all, LAW_MAP.emerald_rebirth).rows[1].on).toBe('+15%');
    expect(readLaw(all, LAW_MAP.reverse_venom).rows[1].on).toBe('14 点');
    expect(readLaw({ ...all, equippedLaws: [] }, LAW_MAP.sumeru_wheel))
      .toMatchObject({ mode: 'weave', boosted: true, verified: true });
    expect(readLaw({ ...all, daoTiers: { talent_sovereign: 2 } }, LAW_MAP.life_guard).rows[0].on).toBe('50 点');
  });

  it('岁轮满效保留道忆和碑额；时印从现有扫荡进度推算，不凭空编造道韵', () => {
    const state = { ...dawn(), towerPeakWave: 55, towerRewardWave: 50, bestTowerWave: 55, imprintedSweepWave: 55,
      sweepSerial: 4, daoUpgrades: { dao_offline_extend: 3 }, learnedLaws: ['sumeru_wheel', 'mirror_imprint'],
      equippedLaws: ['sumeru_wheel', 'mirror_imprint'] };
    const bare = { ...state, equippedLaws: [] };
    const wheel = readLaw(state, LAW_MAP.sumeru_wheel);
    expect(wheel.rows[0]).toMatchObject({ off: offlineEfficiencyCap(bare) / 3600 + ' 小时', on: '50 小时' });
    const study = readLaw(state, LAW_MAP.mirror_imprint);
    // Isolate the imprint; regular auto-climbing also awards essence but isn't part of this view.
    const run = (s: GameState) => calculateOfflineProgress(s, SWEEP_INTERVAL_SEC * 5, () => .9, true).summary;
    const before = run(bare), after = run(state);
    const show = (earnings: number) => Number(earnings.toFixed(2)) + ' 缕';
    expect(study.rows[1]).toMatchObject({ off: show(before.daoEssenceGained), on: show(after.daoEssenceGained) });
    const sage: GameState = { ...state, activeSchoolId: 'xingqiong' };
    expect(readLaw(sage, LAW_MAP.mirror_imprint).rows[1].on).toBe(show(run(sage).daoEssenceGained));
    expect(readLaw({ ...state, daoEssence: Number.MAX_SAFE_INTEGER }, LAW_MAP.mirror_imprint).rows[1].on).toBe('0 缕');
    expect(after.sweepRuns).toBe(before.sweepRuns + 1);
    expect(readLaw({ ...state, daoEssence: Number.MAX_SAFE_INTEGER }, LAW_MAP.mirror_imprint).detail).toContain('仍与先前相同');
    expect(readLaw({ ...state, imprintedSweepWave: 49 }, LAW_MAP.mirror_imprint).detail).toContain('50 层');
    expect(readLaw({ ...state, imprintedSweepWave: 0 }, LAW_MAP.mirror_imprint).detail).toContain('尚未拓印');
  });

  it('看眼下的凝露、星器与分身：折射不是另加一道，游历不从领悟那天重新起算', () => {
    const state = dawn();
    state.equippedRelics = ['relic_zhoutian_ruler'];
    state.equippedBySlot = { ...state.equippedBySlot, weapon: 'relic_zhoutian_ruler' };
    const current = { starChain: !!computeDerivedStats(state).gear?.starChain, trips: 8, dewFull: true };
    expect(readLaw(state, LAW_MAP.astral_echo, current).rows[0]).toMatchObject({ off: '55%', on: '72%' });
    expect(readLaw(state, LAW_MAP.astral_echo, { ...current, starChain: false }).rows[0].off).toBe('无');
    expect(readLaw(state, LAW_MAP.return_journey, current).detail).toContain('再走 1 趟');
    expect(readLaw(state, LAW_MAP.return_journey, { ...current, trips: 9 }).detail).toContain('再走 3 趟');
    expect(readLaw(state, LAW_MAP.sumeru_wheel, current).detail).toContain('凝露已满');
    expect(readLaw(state, LAW_MAP.sumeru_wheel, { ...current, dewFull: false }).detail).not.toContain('凝露已满');
  });

  it('九幽道印对丹毒的影响和丹房实值相同', () => {
    const state: GameState = { ...dawn(), earnedSchoolSeals: ['jiuyou'], learnedLaws: ['reverse_venom'], equippedLaws: ['reverse_venom'] };
    const shown = readLaw(state, LAW_MAP.reverse_venom).rows[0];
    expect(shown.on).toBe(String(computeDerivedStats(state).lawRules?.toxinThreshold));
    expect(shown.off).toBe(String(computeDerivedStats({ ...state, equippedLaws: [] }).lawRules?.toxinThreshold));
  });
});
