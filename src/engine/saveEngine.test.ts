import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { createInitialState, decodeSave, encodeSave, parseSave, SAVE_KEY, SCHEMA_VERSION, serializeSave } from './saveEngine';

describe('V17 存档', () => {
  it('原键名往返保留设置、装备、已投药炉与时间戳', () => {
    const state = { ...createInitialState(1000), soundEnabled: false, screenShakeEnabled: false, realmIndex: 4 };
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', .03, evaluateCaveGrid(state.caveGrid));
    state.alchemy.batch = { ...plan, elapsedSec: 3.4 };
    const session = { ...state, saveStatus: 'ready', runtimeAction: () => 1 };
    expect(SAVE_KEY).toBe('wendao_changsheng_save_v1');
    expect(parseSave(serializeSave(session, 1000), 1000)).toEqual(state);
  });

  it('读取时清除临时结算并钳制未来时间戳', () => {
    const saved = { ...createInitialState(5000), refiningResult: { success: true } };
    expect(parseSave(JSON.stringify(saved), 3000)).toMatchObject({ lastSavedAt: 3000, refiningResult: null });
  });

  it('备份码往返保留中文', () => {
    const state = createInitialState(1000);
    expect(decodeSave(encodeSave(serializeSave(state, 1000)))).toEqual(state);
    expect(decodeSave('无效存档')).toBeNull();
  });

  it('拒绝 V1 至 V16、未来版本及无法解析的 JSON', () => {
    expect(SCHEMA_VERSION).toBe(17);
    for (const schemaVersion of [...Array.from({ length: 16 }, (_, i) => i + 1), 18]) {
      expect(parseSave(JSON.stringify({ ...createInitialState(1000), schemaVersion }), 1000)).toBeNull();
    }
    expect(parseSave('{')).toBeNull();
  });
});
