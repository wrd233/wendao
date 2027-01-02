import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGrandInitialState, serializeSave } from '../../engine/saveEngine';
import { saveSession } from '../../store/saveSession';
import { useWorldStore } from '../../store/worldStore';
import {
  hasBlockingModalInDom,
  isMountainHubUnlocked,
  isPracticeRoomActive,
  resolveEscapeAction,
  resolveReturnToHubView,
  sheetBelongsToActiveView,
  shouldSettleBackgroundResume,
} from './appGuards';

const baselineStore = useWorldStore.getState();

afterEach(() => {
  useWorldStore.setState(baselineStore);
  vi.restoreAllMocks();
});

describe('V16 G0 App Shell Safety & Navigation Guards', () => {
  it('blocks F0..F49 Escape and returnToHub from leaking the hidden Immortal Mountain shell', () => {
    const fresh = createGrandInitialState(1_767_571_200_000);
    expect(isMountainHubUnlocked(fresh)).toBe(false);

    // F0 fresh combat / cultivation / armory views: Escape must be a no-op
    for (const activeView of ['combat', 'meridian', 'gear', 'talents'] as const) {
      expect(
        resolveEscapeAction({
          activeView,
          hasWorldVisit: false,
          worldScrollOpen: false,
          hasActiveOverlay: false,
          mountainUnlocked: isMountainHubUnlocked(fresh),
        }),
      ).toBe('ignore');
    }

    // Even explicit returnToHub before mountain unlocks falls back to combat, never hub
    expect(resolveReturnToHubView('combat', fresh)).toBe('combat');
    expect(resolveReturnToHubView('meridian', fresh)).toBe('combat');

    // Stage 10 (Armory unlocked, Mountain still locked): still cannot escape to hub
    const stage10 = { ...fresh, bestTowerWave: 10 };
    expect(isMountainHubUnlocked(stage10)).toBe(false);
    expect(
      resolveEscapeAction({
        activeView: 'gear',
        hasWorldVisit: false,
        worldScrollOpen: false,
        hasActiveOverlay: false,
        mountainUnlocked: isMountainHubUnlocked(stage10),
      }),
    ).toBe('ignore');
  });

  it('allows Escape to step back to Immortal Mountain once F50 or R2 unlocks it, and respects world layers', () => {
    const unlockedByStage = { ...createGrandInitialState(1_767_571_200_000), bestTowerWave: 50 };
    const unlockedByRealm = { ...createGrandInitialState(1_767_571_200_000), realmIndex: 2 };
    expect(isMountainHubUnlocked(unlockedByStage)).toBe(true);
    expect(isMountainHubUnlocked(unlockedByRealm)).toBe(true);

    expect(
      resolveEscapeAction({
        activeView: 'combat',
        hasWorldVisit: false,
        worldScrollOpen: false,
        hasActiveOverlay: false,
        mountainUnlocked: true,
      }),
    ).toBe('return-to-hub');
    expect(resolveReturnToHubView('combat', unlockedByStage)).toBe('hub');

    // World scroll closes before stepping out to hub
    expect(
      resolveEscapeAction({
        activeView: 'world',
        hasWorldVisit: false,
        worldScrollOpen: true,
        hasActiveOverlay: false,
        mountainUnlocked: true,
      }),
    ).toBe('close-world-scroll');

    // Arena / School / World visits always return one level to world
    expect(
      resolveEscapeAction({
        activeView: 'arena',
        hasWorldVisit: false,
        worldScrollOpen: false,
        hasActiveOverlay: false,
        mountainUnlocked: false,
      }),
    ).toBe('open-world');
    expect(resolveReturnToHubView('school', unlockedByStage)).toBe('world');
  });

  it('detects PracticeRoom and ARIA modal dialogs as Escape blockers', () => {
    const makeDoc = (matched: string | null) => ({
      querySelector: (sel: string) => (matched && sel.includes(matched) ? ({} as Element) : null),
    });

    expect(hasBlockingModalInDom(makeDoc('[data-practice-active="true"]'))).toBe(true);
    expect(hasBlockingModalInDom(makeDoc('[role="dialog"][aria-modal="true"]'))).toBe(true);
    expect(hasBlockingModalInDom(makeDoc('dialog[open]'))).toBe(true);
    expect(hasBlockingModalInDom(makeDoc(null))).toBe(false);

    expect(isPracticeRoomActive(makeDoc('[data-practice-active="true"]'))).toBe(true);
    expect(isPracticeRoomActive(makeDoc(null))).toBe(false);

    expect(
      resolveEscapeAction({
        activeView: 'combat',
        hasWorldVisit: false,
        worldScrollOpen: false,
        hasActiveOverlay: true,
        mountainUnlocked: true,
      }),
    ).toBe('ignore');
  });

  it('prevents background visibility/pageshow resume from settling or writing while PracticeRoom is active (K10)', () => {
    const now = 1_767_571_200_000;
    const state = {
      ...createGrandInitialState(now),
      saveStatus: 'ready' as const,
      saveEpoch: 7,
      lastSavedAt: now,
    };
    useWorldStore.setState(state);
    const beforeState = useWorldStore.getState();
    const beforeBytes = serializeSave(beforeState, now);
    const writeSpy = vi.spyOn(saveSession, 'write');
    const resumeSpy = vi.spyOn(useWorldStore.getState(), 'resumeFromBackground');

    expect(shouldSettleBackgroundResume({ prologueActive: false, practiceActive: true })).toBe(false);
    expect(shouldSettleBackgroundResume({ prologueActive: true, practiceActive: false })).toBe(false);
    expect(shouldSettleBackgroundResume({ prologueActive: false, practiceActive: false })).toBe(true);

    // Simulate App.tsx resume() path while PracticeRoom is mounted
    const practiceActive = true;
    if (shouldSettleBackgroundResume({ prologueActive: false, practiceActive })) {
      useWorldStore.getState().resumeFromBackground(now - 3_600_000);
    }

    expect(resumeSpy).not.toHaveBeenCalled();
    expect(writeSpy).not.toHaveBeenCalled();
    expect(useWorldStore.getState()).toBe(beforeState);
    expect(serializeSave(useWorldStore.getState(), now)).toBe(beforeBytes);
  });

  it('allows Armory embedded sub-hall sheets (e.g. refining:affixes) when activeView is gear', () => {
    expect(sheetBelongsToActiveView('refining:affixes', 'gear', 'inscribe')).toBe(true);
    expect(sheetBelongsToActiveView('refining:payment', 'gear', 'inscribe')).toBe(true);
    expect(sheetBelongsToActiveView('refining:affixes', 'gear', 'enhance')).toBe(false);
    expect(sheetBelongsToActiveView('forge:recipe', 'gear', 'forge')).toBe(true);
    expect(sheetBelongsToActiveView('annals:detail', 'gear', 'annals')).toBe(true);
    expect(sheetBelongsToActiveView('shell:save', 'hub', 'enhance')).toBe(true);
    expect(sheetBelongsToActiveView('gear:sword-arts', 'gear', 'enhance')).toBe(true);
  });
});
