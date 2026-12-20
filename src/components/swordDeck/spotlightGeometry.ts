// Client coordinates throughout, including visual-viewport offsets on zoom.
export type Box = { x: number; y: number; width: number; height: number };
export type Attachment = 'above' | 'below' | 'left' | 'right';

const right = (r: Box) => r.x + r.width;
const bottom = (r: Box) => r.y + r.height;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

export function enclose(rects: Box[], view: Box, pad = 4): Box | undefined {
  const shown = rects.filter(r => r.width && r.height);
  if (!shown.length) return;
  const x = Math.max(view.x, Math.min(...shown.map(r => r.x)) - pad);
  const y = Math.max(view.y, Math.min(...shown.map(r => r.y)) - pad);
  const width = Math.min(right(view), Math.max(...shown.map(right)) + pad) - x;
  const height = Math.min(bottom(view), Math.max(...shown.map(bottom)) + pad) - y;
  if (width > 0 && height > 0) return { x, y, width, height };
}

function overlap(a: Box, b: Box) {
  return Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));
}

/** Prefer the nearest clear bank. The focus rectangle always takes priority
 * over nearby counters, which take priority over the ornamental pointer. */
export function placeTip(frame: Box, view: Box, note: Pick<Box, 'width' | 'height'>, avoid: Box[], beside = false) {
  const { width, height } = note;
  const cx = frame.x + frame.width / 2, cy = frame.y + frame.height / 2;
  const top = cy - height / 2, left = cx - width / 2;
  const gap = 16;
  let best = Infinity;
  let chosen = { x: view.x, y: view.y, side: 'above' as Attachment, pointer: 24 };
  function consider(x: number, y: number, side: Attachment) {
    x = clamp(x, view.x, right(view) - width);
    y = clamp(y, view.y, bottom(view) - height);
    const tip = { x, y, width, height };
    const vertical = side === 'above' || side === 'below';
    const clearance = side === 'above' ? frame.y - bottom(tip) : side === 'below' ? y - bottom(frame)
      : side === 'left' ? frame.x - right(tip) : x - right(frame);
    const blocked = avoid.reduce((sum, r) => sum + overlap(r, tip), 0);
    // A callout can clear the hand yet still point diagonally into empty air.
    // Keep the arrow's projection inside the focus, not just the box nearby.
    const miss = vertical
      ? Math.max(0, x + 20 - right(frame), frame.x - (right(tip) - 20))
      : Math.max(0, y + 18 - bottom(frame), frame.y - (bottom(tip) - 18));
    const score = overlap(frame, tip) * 1e6 + Math.max(0, gap - clearance) * 10000 + blocked * 10
      + miss * 15 + (beside && vertical ? 32 : 0) + Math.max(0, clearance)
      + Math.abs(vertical ? x - left : y - top) * .36;
    if (score >= best) return;
    best = score;
    const pointer = vertical ? clamp(cx - x, 20, width - 20) : clamp(cy - y, 18, height - 18);
    chosen = { x, y, side, pointer };
  }
  const above = frame.y - height - gap, below = bottom(frame) + gap;
  const before = frame.x - width - gap, after = right(frame) + gap;
  consider(left, above, 'above');
  consider(left, below, 'below');
  consider(before, top, 'left');
  consider(after, top, 'right');
  for (const r of avoid) {
    if (r.y < frame.y) consider(left, r.y - height - gap, 'above');
    if (bottom(r) > bottom(frame)) consider(left, bottom(r) + gap, 'below');
    consider(before, r.y - height - gap, 'left');
    consider(after, r.y - height - gap, 'right');
    consider(before, bottom(r) + gap, 'left');
    consider(after, bottom(r) + gap, 'right');
  }
  return chosen;
}
