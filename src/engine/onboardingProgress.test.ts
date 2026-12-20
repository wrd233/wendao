import { describe, expect, it } from 'vitest';
import { REALMS } from '../data/realms';
import { MAIN_QUEST } from '../data/mainQuest';
import { onboardingProgress, meditationEvidence, type OnboardingEvents } from './onboardingProgress';
import { createInitialState } from './saveEngine';
const sword = 'relic_silk_sword';
function armed() {
  const s = createInitialState(100);
  s.realmIndex = 2; s.unlockedSystems = [...REALMS[2].unlocksSystems];
  s.unlockedMeridians.push('qi_1'); s.ownedRelics.push(sword);
  s.bestTowerWave = 15; s.spirit = 10000; s.spiritStones = 10000; s.qi = 0;
  s.caveGrid[0][0].buildingId = 'spirit_spring';
  return s;
}
const decided: OnboardingEvents = { gear: { id: sword, comparison: 'kept', retriedTower: 'auto' }, returnedHome: true };

describe('opening recommendation evidence', () => {
  it('permits the existing first four, never unlocks anything', () => {
    const s = createInitialState(100);
    expect(onboardingProgress(s).next).toMatchObject({ skill: 'meditate', anchor: 'dantian' });
    s.mainQuest.meditate = 'complete'; s.qi = 0;
    expect(onboardingProgress(s).next?.reason).toBe('gather-for-node');
    s.qi = 9999;
    expect(onboardingProgress(s).next?.reason).toBe('open-node');
    s.unlockedMeridians.push('qi_1');
    expect(onboardingProgress(s).next?.reason).toBe('try-tower');
    s.ownedRelics.push(sword);
    expect(onboardingProgress(s, { towerAttempt: 'auto', acquiredRelicId: sword }).next).toMatchObject({
      skill:'gear', system:'combat', sheet:'combat:prepare', control:{attribute:'data-kit-relic',value:sword} });
    expect(s.unlockedSystems).not.toContain('gear');
    s.unlockedSystems.push('gear');
    expect(onboardingProgress(s, { towerAttempt: 'auto' }).next).toMatchObject({ skill: 'gear', entityId: sword });
  });
  it('distinguishes actual manual action, inferred mastery, payment and unknown archive', () => {
    const s = armed(); const untouched = JSON.stringify(s);
    expect(meditationEvidence(s)).toEqual({ mastered: true, recorded: 'unrecorded', skipTeaching: true, settlement: 'unclaimed' });
    expect(JSON.stringify(s)).toBe(untouched);
    for (const mark of ['complete', 'claimed'] as const) {
      s.mainQuest.meditate = mark;
      expect(meditationEvidence(s).recorded).toBe('recorded');
    }
    s.mainQuest.meditate = 'archived';
    expect(meditationEvidence(s)).toMatchObject({ recorded: 'unknown', settlement: 'archived' });
    const reborn = createInitialState(101); reborn.reincarnationCount = 1;
    expect(meditationEvidence(reborn)).toMatchObject({ mastered: true, recorded: 'unrecorded', settlement: 'unclaimed' });
  });
  it('does not infer a comparison, a manual clear, a choice, or a repeat fight from an inventory', () => {
    const s = armed();
    expect(onboardingProgress(s)).toMatchObject({ comparison: null, tower: { record: 15, manualFloor: 0, observed: null }, nextSystem: null });
    expect(onboardingProgress(s, { gear: { id: sword, comparison: 'seen' } }).next?.reason).toBe('decide-gear');
    for (const comparison of ['equipped', 'kept', 'reverted'] as const)
      expect(onboardingProgress(s, { gear: { id: sword, comparison } }).next?.reason).toBe('retry-tower');
    expect(onboardingProgress(s, { gear: { id: 'unknown', comparison: 'kept', retriedTower: 'manual' } }).comparison).toBeNull();
    s.ownedRelics = ['relic_wooden_sword', 'relic_wood_token'];
    expect(onboardingProgress(s).next).toBeNull(); // unavailable ornament slot
  });
  it('fifth invitation requires a decision, repeat tower, return, pure real qi gap and a productive existing cave', () => {
    const s = armed(); const unchanged = JSON.stringify(s);
    const v = onboardingProgress(s, decided);
    expect(v.nextSystem).toMatchObject({ system: 'cave', anchor: 'cave-grid' });
    expect(v.nextSystem!.qiGap).toBeGreaterThan(0); expect(v.nextSystem!.qiPerSec).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toBe(unchanged);
    expect(onboardingProgress(s, { ...decided, returnedHome: false }).invitationBlock).toBe('not-home');
    expect(onboardingProgress(s, { ...decided, pendingConfirmation: true }).nextSystem).toBeNull();
    s.caveGrid[0][0].buildingId = null;
    expect(onboardingProgress(s, decided).invitationBlock).toBe('no-cave-income');
    s.caveGrid[0][0].buildingId = 'spirit_spring';
    s.spiritStones = 0; s.bestTowerWave = 0;
    expect(onboardingProgress(s, decided).nextSystem).toBeNull();
    for (const { id } of MAIN_QUEST.slice(0, 5)) s.mainQuest[id] = 'claimed';
    expect(onboardingProgress(s, decided).invitationBlock).toBe('confirmation');
  });
  it('honors dismissed tips, active explorers, returning lives, and no tracking', () => {
    const s = armed();
    expect(onboardingProgress(s, { ...decided, dismissed: true })).toMatchObject({ next: null, nextSystem: null, invitationBlock: 'dismissed' });
    expect(onboardingProgress(s, { ...decided, exploring: 'cave' }).invitationBlock).toBe('exploring');
    s.tracking = 'off'; expect(onboardingProgress(s, decided).invitationBlock).toBe('tracking-off');
    s.tracking = 'main'; s.reincarnationCount++;
    expect(onboardingProgress(s)).toMatchObject({ next: null, comparison: null, invitationBlock: 'returning' });
  });
});

it('已做选择并再战后重载，不把背包余件当作刚获得的法宝',()=>{
  const s=armed();
  s.realmIndex=0;
  s.mainQuest.meditate='complete';s.towerInk.bouts=6;
  s.unlockedSystems=['meridian','combat'];
  expect(onboardingProgress(s).next?.reason).toBe('compare-gear');
  s.towerInk.gearPractice=true;
  expect(onboardingProgress(s).next).toBeNull();
  expect(onboardingProgress(s).comparison).toBeNull();
});
