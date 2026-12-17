import type { RtsRatio } from '../../data/sectRts';
import { canDispatch, type RtsBattle, type RtsNode } from '../../engine/sectRtsEngine';
import { boardPoint, type BoardSize, type DragLine } from './sectRtsCanvas';

// The four stances are dispatch orders, not combat modifiers. The existing
// engine remains the sole authority on rounding, pass losses and route cost.
export const FORMATIONS = {
  1: { name: '锋矢', color: '#f1bf78', tip: '倾巢而出，趁势夺峰。' },
  .75: { name: '掠阵', color: '#e8df94', tip: '派出四分之三，留一队守山。' },
  .5: { name: '灵犀', color: '#91e5c4', tip: '分兵一半，进退都有照应。' },
  .25: { name: '玄甲', color: '#9ccaff', tip: '派少数探路，留重兵守山。' },
} as const satisfies Record<RtsRatio, { name: string; color: string; tip: string }>;

// A zoomed map extends behind the seals. Do not offer keyboard targets or
// suggest destinations where a real finger would land on a command instead.
export function clearOrderPoint(board: BoardSize, { x, y }: { x: number; y: number }) {
  const { width, height, portrait } = board;
  const inset = Math.abs(x - width / 2);
  const header = width < 850 ? 103 : 61;
  if (x < 22 || x > width - 22 || y < 22 || y > height - 22) return false;
  if (inset < (width < 850 ? 296 : 536) && y < header + 20) return false;
  if (inset < 260 && y > height - (portrait ? 142 : 90)) return false;
  return portrait || x >= 77 || Math.abs(y - height / 2) > 145;
}

export function orderPreview(
  battle: RtsBattle,
  board: BoardSize,
  from: RtsNode,
  now: number,
  pointed?: RtsNode,
): DragLine | null {
  const choices = pointed ? [pointed] : Object.values(battle.nodes)
    .filter(node => node.owner !== 'player')
    // Equal paths favour the central advance, not the order of numeric ids.
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)
      || Math.abs(a.y - from.y) - Math.abs(b.y - from.y));

  for (const node of choices) {
    if (node.id === from.id || node.owner === 'player') continue;
    const point = boardPoint(board, node);
    // A suggestion must be tappable in this camera. Never steer the camera or
    // issue an order on behalf of the player.
    if (!clearOrderPoint(board, point)) continue;
    if (!canDispatch(battle, from, node)) continue;
    return { sources: new Set([from.id]), point, target: node.id, lockedAt: now };
  }
  return null;
}
