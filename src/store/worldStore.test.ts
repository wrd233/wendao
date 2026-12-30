import { expect, it, vi } from 'vitest';
import { saveSession } from './saveSession';

// Observe module evaluation, including work done before the first render.
const load = vi.spyOn(saveSession, 'load');
const write = vi.spyOn(saveSession, 'write');
const { useWorldStore } = await import('./worldStore');
const mountain = useWorldStore.getState();
const initialLoads = load.mock.calls.length;
const { useGameStore } = await import('./useGameStore');
const totalLoads = load.mock.calls.length;
const writes = write.mock.calls.length;
load.mockRestore();
write.mockRestore();

it('attaches duel constructors to the same live session without replaying offline time', () => {
  expect(initialLoads).toBe(1);
  expect(useGameStore).toBe(useWorldStore);
  expect(useGameStore.getState()).toBe(mountain);
  expect(useGameStore.getState().createArenaGauntlet).toBeTypeOf('function');
  expect(totalLoads).toBe(1);
  expect(writes).toBe(0);
});
