import { describe, expect, it } from 'vitest';
import { ASCENSION_RITE } from '../../data/ascension';
import { MAHAYANA_REALM_INDEX, REALMS } from '../../data/realms';
import type { GameState } from '../../types/game';
import type { AscensionTrial } from '../../types/longLife';
import { actLives } from '../chronicle/lives';
import { advanceAscension, completeAscension, validEpochInheritance, ascensionSpiritCost, guardAscension, startAscension } from '../ascensionEngine';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { TRIBULATION_GUARD_WINDOW } from '../tribulationEngine';
import { skyBeat, skyLegacy } from './skyBeat';

function atGate(): GameState {
  const r = REALMS[MAHAYANA_REALM_INDEX];
  const s = createInitialState(1000);
  s.caveGrid[2][2] = { row: 2, col: 2, buildingId: 'pocket_core', pocketCoreId: 2 };
  const state: GameState = {
    ...s, realmIndex: r.index, realmSubStage: 2, ascensionMirrorCleared: true, unlockedSystems: r.unlocksSystems,
    qi: r.qiCap, spirit: r.breakthroughReq.spiritMin, spiritStones: r.breakthroughReq.spiritStones!,
    towerManualFirstClears: [100], bestTowerWave: 104, towerPeakWave: 107, towerRewardWave: 100,
    towerStartWave: 101, imprintedSweepWave: 100, daoFruits: 120,
    daoEvidence: { verifiedLaws: ['inverted_elements', 'double_pupil'] },
    learnedLaws: ['inverted_elements', 'double_pupil'], equippedLaws: ['inverted_elements', 'double_pupil'],
    pocketCores: [{ id: 2, generation: 3, qiPerSec: 850, spiritPerSec: 44, relicExpPerSec: .6 }],
    epochInheritance: { kind: 'core', id: 2 },
  };
  return { ...state, ascensionTrial: startAscension(state) };
}

describe('九霄仙门 · 只随真雷落笔', () => {
  it('亮弧与护持同刻开放，压线、重复与耗尽都与真实护法一致', () => {
    const state = atGate();
    const trial = state.ascensionTrial!;
    const edge = TRIBULATION_GUARD_WINDOW;
    for (const remaining of [edge + .001, edge, edge - .001]) {
      for (const kind of ['relic', 'spirit', 'law'] as const) {
        for (const depleted of [false, true]) {
          const current = { ...trial, strikeTimeLeft: remaining, ...(depleted && { relicCharges: 0, lawCharges: 0 }) };
          const input = { ...state, spirit: depleted ? ascensionSpiritCost(state) - 1 : state.spirit, ascensionTrial: current };
          const feel = skyBeat(current, input.spirit, ascensionSpiritCost(input));
          const change = guardAscension(input, kind);
          expect(feel.open).toBe(remaining <= edge);
          expect(feel.can[kind]).toBe(change !== null);
          if (change) {
            expect(skyBeat(change.ascensionTrial!, change.spirit, ascensionSpiritCost(input)).can)
              .toEqual({ spirit: false, law: false, relic: false });
          }
        }
      }
    }
  });

  it.each(['rich', 'eco', 'still'] as const)('%s：九道雷中每次护持后续劫，不重扣、不重演上一雷', (power) => {
    let s = atGate();
    const initialSpirit = s.spirit;
    for (let index = 0; index < 9; index++) {
      const current = s.ascensionTrial!;
      const incoming = advanceAscension(current, current.strikeTimeLeft - .45).trial;
      const guard = index === 0 ? 'law' : index === 1 ? 'relic' : 'spirit';
      const paid = guardAscension({ ...s, ascensionTrial: incoming }, guard)!;
      const restored = parseSave(serializeSave({ ...s, ...paid }, 1000), 1000)!;
      const trial = restored.ascensionTrial!;
      expect(trial).toEqual(paid.ascensionTrial);
      expect(guardAscension(restored, 'spirit')).toBeNull();
      const before = serializeSave(restored, 1000);
      const beat = skyBeat(trial, restored.spirit, ascensionSpiritCost(restored), power, index);
      expect(beat.phase).toBe(ASCENSION_RITE.phases[Math.floor(index / 3)]);
      expect(beat.strike).toBe(index + 1);
      expect(beat.guard).toBe(guard);
      expect(beat.impact).toBe(false);
      expect(beat.hp).toBe(trial.hp / trial.maxHp);
      expect(beat.lastHit).toEqual(trial.lastHit);
      expect(serializeSave(restored, 1000)).toEqual(before);

      const hit = advanceAscension(trial, trial.strikeTimeLeft);
      expect(hit).toEqual(advanceAscension(paid.ascensionTrial!, trial.strikeTimeLeft));
      expect(hit.outcome).toBe(index === 8 ? 'success' : 'struck');
      if (index < 8) {
        const next = skyBeat(hit.trial, restored.spirit, ascensionSpiritCost(restored), power, index);
        expect(next.impact).toBe(power === 'rich');
        expect(next.lastHit).toEqual(hit.trial.lastHit);
        expect(next.hp).toEqual(hit.trial.hp / hit.trial.maxHp);
      }
      s = { ...restored, ascensionTrial: hit.trial };
    }
    expect(s.spirit).toBe(initialSpirit - ascensionSpiritCost(s) * 7);
    expect(s.ascensionTrial).toMatchObject({ relicCharges: 0, lawCharges: 1, strike: 9, hp: 65 });
  });
});

describe('九霄仙门 · 飞升与托付分清', () => {
  it('返凡后的大乘仍待圆满；不把旧游当作这一世又能叩关', () => {
    const s = { ...atGate(), ascensionTrial: null, ascensionCount: 1, reincarnationCount: 1 };
    expect(skyLegacy({ ...s, realmSubStage: 1 }).mayAscend).toBe(false);
    expect(skyLegacy(s)).toMatchObject({ mayAscend: true, hasPlan: false });
  });

  it('淬铭之物虽可传承，留赠在先；飞升成功清去兵解托付，不会交给弟子', () => {
    const id = '1:qingxuan';
    const item = 'relic_thunder_box';
    const s = atGate();
    s.ascensionTrial = null;
    s.ownedRelics.push(item);
    s.historicalRelics.push(item);
    s.relicInscriptions[item] = { id: 'storm_etch', tierId: 'violet' };
    Object.assign(s, actLives(s, { type: 'admit', id }));
    Object.assign(s, actLives(s, { type: 'plan', plan: { gift: { id, item } } }));
    const before = serializeSave(s, 1000);
    const restored = parseSave(before, 1000)!;
    expect(validEpochInheritance(restored, { kind: 'relic', id: item })).not.toBeNull();
    expect(skyLegacy(restored)).toMatchObject({ reserved: item, hasPlan: true, promise: expect.stringContaining('清玄') });
    expect(restored.lives!.plan.gift).toEqual({ id, item });
    restored.ascensionTrial = startAscension(restored)!;
    for (let i = 0; i < 9; i++) {
      const t: AscensionTrial = restored.ascensionTrial!;
      restored.ascensionTrial = advanceAscension(t, t.strikeTimeLeft - .4).trial;
      Object.assign(restored, guardAscension(restored, 'spirit'));
      restored.ascensionTrial = advanceAscension(restored.ascensionTrial, .401).trial;
    }
    const upper = completeAscension(restored, restored.ascensionTrial, createInitialState(1000))!;
    expect(upper.lives!.students[0].gift).toBeUndefined();
    expect(skyLegacy(upper).hasPlan).toBe(false);
    expect(serializeSave(s, 1000)).toEqual(before);
  });
});
