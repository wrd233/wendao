import { describe, expect, it } from 'vitest';
import { PILL_MAP } from '../data/pills';
import { alchemyPlan } from './alchemyEngine';
import { evaluateCaveGrid } from './caveGrid';
import { createInitialState, decodeSave, encodeSave, parseSave, SCHEMA_VERSION, serializeSave } from './saveEngine';

describe('本地存档和迁移', () => {
  it('旧格式 Base64 兼容中文，未扣料的旧炉进度安全复位', () => {
    const initial = createInitialState();
    const legacy = {
      ...initial, schemaVersion: 1, screenShakeEnabled: undefined, lifeStartCodexCount: undefined,
      realmIndex: 4, herbs: { green_spirit_grass: 40 },
      alchemy: { ...initial.alchemy, batch: undefined, craftProgress: 95, furnaceInstability: 100, autoCraft: true },
    };
    const bytes = new TextEncoder().encode(JSON.stringify(legacy));
    const restored = decodeSave(btoa(String.fromCharCode(...bytes)));
    expect(restored).toMatchObject({
      schemaVersion: SCHEMA_VERSION, realmIndex: 4, screenShakeEnabled: true,
      herbs: { green_spirit_grass: 40 }, lifeStartCodexCount: 3,
      alchemy: { batch: null, autoCraft: true },
    });
    expect(restored?.logs[0].text).toContain('初入仙途');
  });

  it('往返保留设置、装备、已投药炉与时间戳，剥离运行时动作', () => {
    const state = { ...createInitialState(), soundEnabled: false, screenShakeEnabled: false, realmIndex: 4 };
    const plan = alchemyPlan(PILL_MAP.qi_gathering_pill, 'fierce', .03, evaluateCaveGrid(state.caveGrid));
    state.alchemy.batch = { ...plan, elapsedSec: 3.4 };
    const raw = serializeSave({ ...state, runtimeAction: () => 1 } as typeof state & { runtimeAction: () => number }, state.lastSavedAt);
    expect(raw).not.toContain('runtimeAction');
    expect(decodeSave(encodeSave(raw))).toMatchObject({
      soundEnabled: false, screenShakeEnabled: false, alchemy: state.alchemy,
      equippedRelics: state.equippedRelics, lastSavedAt: state.lastSavedAt,
    });
  });

  it('坏结构、未来版本、非法资源值和畸形 Base64 拒绝加载', () => {
    const state = createInitialState();
    for (const data of [
      null, { realmIndex: 5 }, { ...state, schemaVersion: 9 }, { ...state, qi: -1 },
      { ...state, caveGrid: [[], [], [], [], []] }, { ...state, equippedRelics: 'relic_wooden_sword' },
    ]) expect(parseSave(JSON.stringify(data))).toBeNull();
    expect(decodeSave('无效存档')).toBeNull();
  });
});
