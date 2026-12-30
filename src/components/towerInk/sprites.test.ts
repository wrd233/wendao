import { describe, expect, it } from 'vitest';
import { resolveSpriteSheetSpec } from '../../data/spriteSheets';
import { computeSpriteTransform } from './sprites';

describe('2x2 sprite sheet layout & Soul Knight procedural motion', () => {
  it('resolves registered 2x2 sheets, 1x1 enraged/static bosses, and 1x1 prop fallbacks accurately', () => {
    const root = ['', 'art'].join('/');
    expect(resolveSpriteSheetSpec(`${root}/enemies/sprites/wolf_stalker.webp`, 512)).toEqual({
      cols: 2, rows: 2, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/guardians/sprites/long_gong.webp`, 512)).toEqual({
      cols: 2, rows: 2, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/guardians/sprites/long_gong-awakened.webp`, 512)).toEqual({
      cols: 2, rows: 2, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/guardians/sprites/long_gong-awakened.webp`, 256)).toEqual({
      cols: 1, rows: 1, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/enemies/bosses/python_king.webp`, 768)).toEqual({
      cols: 2, rows: 2, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/enemies/bosses/python_king-enraged.webp`, 384)).toEqual({
      cols: 1, rows: 1, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/enemies/bosses/abyss_lord.webp`, 384)).toEqual({
      cols: 1, rows: 1, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/hero/sword.webp`, 512)).toEqual({
      cols: 2, rows: 2, footRatio: 0.92,
    });
    expect(resolveSpriteSheetSpec(`${root}/props/spirit_spring.webp`, 128)).toEqual({
      cols: 1, rows: 1, footRatio: 0.92,
    });
  });

  it('selects exact 2x2 action frames and applies bouncy run hop, attack lunge, cast swell, and hit recoil', () => {
    const idle = computeSpriteTransform({ size: 64, facing: 1, action: 'idle', bobPhase: Math.PI / 2 });
    expect(idle.frameIndex).toBe(0);
    expect(idle.scaleY).toBeGreaterThan(1);
    expect(idle.scaleX).toBeGreaterThan(0);

    const movePeak = computeSpriteTransform({ size: 64, facing: -1, action: 'move', bobPhase: (Math.PI / 2) / 1.45 });
    expect(movePeak.frameIndex).toBe(1);
    expect(movePeak.offsetY).toBeLessThan(-3);
    expect(movePeak.scaleX).toBeLessThan(0);
    expect(Math.abs(movePeak.rotate)).toBeGreaterThan(0.05);

    const moveStrideAlt = computeSpriteTransform({ size: 64, facing: 1, action: 'move', bobPhase: 2.5 });
    expect(moveStrideAlt.frameIndex).toBe(0);

    const attack = computeSpriteTransform({ size: 64, facing: 1, action: 'attack', actionProgress: 0.5 });
    expect(attack.frameIndex).toBe(2);
    expect(attack.offsetX).toBeGreaterThan(4);
    expect(attack.scaleX).toBeGreaterThan(1.08);
    expect(attack.scaleY).toBeLessThan(0.96);

    const cast = computeSpriteTransform({ size: 64, facing: 1, action: 'cast', actionProgress: 0.5 });
    expect(cast.frameIndex).toBe(3);
    expect(cast.offsetY).toBeLessThan(-4);
    expect(cast.scaleX).toBeGreaterThan(1.08);
    expect(cast.scaleY).toBeGreaterThan(1.08);

    const hit = computeSpriteTransform({ size: 64, facing: 1, action: 'idle', flash: true });
    expect(hit.scaleX).toBeLessThan(0.95);
    expect(hit.scaleY).toBeGreaterThan(1.05);
    expect(hit.offsetX).toBeLessThan(0);
  });

  it('keeps crisp 2x2 keyframe pose switching while zeroing procedural motion in quiet mode', () => {
    const quietAtk = computeSpriteTransform({
      size: 64, facing: -1, action: 'attack', actionProgress: 0.5, flash: true, quiet: true,
    });
    expect(quietAtk).toEqual({
      frameIndex: 2,
      offsetX: 0,
      offsetY: 0,
      scaleX: -1,
      scaleY: 1,
      rotate: 0,
    });
  });
});
