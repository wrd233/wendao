import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from './inkSynth';
import { enterInkScene } from './useInkScene';

vi.mock('./inkSynth', () => ({ inkSynth: { setScene: vi.fn(), setDialogue: vi.fn() } }));

describe('声景取舍', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('子层先于父层到场：旧画迟退不能掩过对白；离席恢复现时画卷而非旧快照', async () => {
    const end = enterInkScene('rain', 'dialogue');
    const roll = enterInkScene('ferry', 'foreground');
    const base = enterInkScene('mountain', 'base');
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenCalledExactlyOnceWith('rain');
    expect(inkSynth.setDialogue).toHaveBeenCalledExactlyOnceWith(true);
    const turn = enterInkScene('stars', 'foreground');
    roll();
    roll();
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenCalledTimes(1);
    end();
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenLastCalledWith('stars');
    expect(inkSynth.setDialogue).toHaveBeenLastCalledWith(false);
    turn();
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenLastCalledWith('mountain');
    base();
    await Promise.resolve();
  });

  it('同批卸挂、换幕与仪式交叠：不夹入仙山，不提前解除压低', async () => {
    const end = enterInkScene('alchemy', 'base', true);
    enterInkScene('rain', 'dialogue')();
    const close = enterInkScene('incense', 'dialogue');
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenCalledExactlyOnceWith('incense');
    close();
    await Promise.resolve();
    expect(inkSynth.setScene).toHaveBeenLastCalledWith('alchemy');
    expect(inkSynth.setDialogue).toHaveBeenCalledExactlyOnceWith(true);
    end();
    await Promise.resolve();
    expect(inkSynth.setDialogue).toHaveBeenLastCalledWith(false);
    expect(inkSynth.setScene).toHaveBeenLastCalledWith('mountain');
  });
});
