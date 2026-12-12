import { saveSession } from '../store/saveSession';
import { vi } from 'vitest';
import { inkSynth } from '../audio/inkSynth';
import type { CombatEngine } from '../engine/combat/CombatEngine';
import type { CombatHudSnapshot } from '../types/combat';

export function chooseOpeningBoons(engine: CombatEngine, snapshot: () => CombatHudSnapshot | undefined) {
  for (let pick = snapshot(); pick?.openingPicksLeft && pick.pendingBoonChoices.length; pick = snapshot()) {
    engine.pickBoon(pick.pendingBoonChoices[0].id);
  }
}

export function createCombatTestEnvironment(onText?: (text: string) => void) {
  // Keep the game clock and canvas independent of the test runner's wall time.
  let milliseconds = 0;
  let nextFrame: FrameRequestCallback | null = null;
  vi.stubGlobal('performance', { now: () => milliseconds });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { nextFrame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { nextFrame = null; });
  const context = new Proxy({}, {
    get: (_, property) => {
      if (property === 'canvas') return canvas;
      if (property === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (property === 'measureText') return (text: string) => ({ width: text.length * 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 });
      if (property === 'fillText' && onText) return onText;
      return () => {};
    },
  });
  const canvas = { width: 800, height: 480, getContext: () => context, getBoundingClientRect: () => ({ width: 800 }) } as unknown as HTMLCanvasElement;
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('window', {
    devicePixelRatio: 1, matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  });
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => storage.set(key, value), getItem: (key: string) => storage.get(key) ?? null });
  saveSession.load(); // Each simulated browser has a new localStorage.
  vi.spyOn(Date, 'now').mockImplementation(() => 1_790_000_000_000 + Math.floor(milliseconds));
  inkSynth.enabled = false;
  return {
    canvas, storage,
    frame() {
      milliseconds += 1000 / 30;
      const callback = nextFrame;
      nextFrame = null;
      callback?.(milliseconds);
    },
  };
}

export function seedCombatRandom(seed: number) {
  let value = seed;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
}
