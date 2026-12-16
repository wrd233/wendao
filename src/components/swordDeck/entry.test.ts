import { afterEach, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { startTutorial, stepTutorial } from '../../engine/swordDeck/tutorial';
import type { GameState } from '../../types/game';
import { canStartShallow, completeIntro, dismissIntro, offerIntro } from './entry';
import { emptyProfile, startJourney } from './journey';
import { owner, packPage, readPage, stamp } from './checkpoint';

afterEach(() => { vi.unstubAllGlobals(); });

function eligible(): GameState {
  const s = createInitialState(1790000000000);
  const weapon = 'relic_wooden_sword';
  return {
    ...s, realmIndex: 6, daoTiers: { gear_soul: 4 },
    equippedBySlot: { ...s.equippedBySlot, weapon },
    equippedRelics: [weapon], ownedRelics: [weapon], natalWeaponId: weapon,
    tamedSwordSpirits: ['blood'], boundSwordSpirits: { [weapon]: 'blood' },
  };
}

it('演练收剑不替换主卷、未完牌局或命名剑迹。跳过不记通关', () => {
  const s = eligible();
  const who = owner(s, null);
  const p = emptyProfile();
  const active = startJourney(s, p, {
    form: 'flying_sword', secondary: 'heavy_melee', mode: 'tomb', index: 6, from: 0, seed: 42,
  });
  expect(active).toBeDefined();
  const desk = 'wendao:sword-deck:v1';
  const archive = { version: 1, owner: who, notes: [], embers: 1, burns: [] };
  const before = {
    [SAVE_KEY]: serializeSave(s), [desk]: packPage(who, p, active),
    'wendao:sword-glory:v1': JSON.stringify({ ...archive, check: stamp(JSON.stringify(archive)) }),
  };
  const data = new Map(Object.entries(before));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, value: string) => data.set(k, value),
  });
  expect(offerIntro()).toBe(true);
  dismissIntro();
  expect(offerIntro()).toBe(false);
  expect(Object.fromEntries(data)).toEqual(before);
  let t = startTutorial();
  for (const uid of [1, 2, 0, 3, 4]) {
    t = stepTutorial(t, uid ? { type: 'play', uid } : { type: 'end' });
    expect(Object.fromEntries(data)).toEqual(before);
  }
  expect(t.battle.result).toBe('won');
  completeIntro();
  completeIntro();
  expect(Object.fromEntries(data)).toEqual({ ...before, 'wendao:sword-deck:intro:v1': 'done' });
  expect(readPage(s, who, data.get(desk)!).active).toEqual(active);
});

it('直入浅潭不绕过入冢条件、续局或守剑人借招', () => {
  const s = eligible();
  expect(canStartShallow(s, false)).toBe(true);
  expect(canStartShallow(s, true)).toBe(false);
  expect(canStartShallow({ ...s, realmIndex: 5 }, false)).toBe(false);
  const cleared = { ...s, swordTrials: { ...s.swordTrials, tombCleared: 1 } };
  expect(canStartShallow(cleared, false)).toBe(false);
  expect(canStartShallow({ ...cleared,
    swordTrials: { ...cleared.swordTrials, tombBoons: ['quick_skill'] } }, false)).toBe(true);
});
