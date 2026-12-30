import type { Vec2 } from '../../types/combat';

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 480;

// A quarter turn preserves Euclidean distances and all collision geometry.
export function arenaView(portrait: boolean) {
  const width = portrait ? ARENA_HEIGHT : ARENA_WIDTH;
  const height = portrait ? ARENA_WIDTH : ARENA_HEIGHT;
  return {
    width, height, portrait,
    project: ({ x, y }: Vec2) => portrait ? { x: width - y, y: x } : { x, y },
    unproject: (u: number, v: number) => portrait
      ? { x: v * height, y: (1 - u) * width }
      : { x: u * width, y: v * height },
    transform(ctx: CanvasRenderingContext2D, scale: number) {
      if (portrait) ctx.setTransform(0, scale, -scale, 0, width * scale, 0);
      else ctx.setTransform(scale, 0, 0, scale, 0, 0);
    },
  };
}
