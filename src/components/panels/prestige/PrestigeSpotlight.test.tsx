import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { sampleFates } from '../../../data/prestige/guide';
import { practice, startPractice } from '../../../engine/prestige/guide';
import { PrestigeSpotlight } from './PrestigeSpotlight';

// A guide must remain usable in a context that cannot even import the writer.
vi.mock('../../../store/worldStore', () => { throw new Error('问津不得接入玩家角色'); });
vi.mock('../../../engine/saveEngine', () => { throw new Error('问津不得触及本世存档'); });
vi.mock('../../../engine/prestigeEngine', () => { throw new Error('问津不执行真实兵解'); });

it('初入、任一步退出与重温都不碰角色、存档或抽签的随机数', () => {
  const close = vi.fn();
  const store = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
  vi.stubGlobal('localStorage', store);
  vi.stubGlobal('sessionStorage', store);
  const random = vi.spyOn(Math, 'random');
  try {
    const scene = () => renderToStaticMarkup(<PrestigeSpotlight onClose={close} />);
    const first = scene();
    expect(first).toContain('data-ferry-step="1"');
    expect(first).toContain('data-ferry-target');
    expect(first).toContain('data-ferry-exit');
    const walk = ['try', 'next', 'try', 'next', 'try', 'next', ...sampleFates] as const;
    for (let exit = 0; exit <= walk.length; exit++) {
      const paused = walk.slice(0, exit).reduce(practice, startPractice());
      const snapshot = structuredClone(paused);
      expect(walk.reduce(practice, startPractice()).chosen).toBe(sampleFates[2]);
      expect(paused).toEqual(snapshot);
      expect(scene()).toBe(first);
    }
    expect(random).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    for (const access of Object.values(store)) expect(access).not.toHaveBeenCalled();
  } finally {
    random.mockRestore();
    vi.unstubAllGlobals();
  }
});
