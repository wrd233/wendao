import { expect, it } from 'vitest';
import { arenaView } from './arenaView';

it.each([false, true])('画面、预警与触摸同一等距变换，竖屏 %s', portrait => {
  const view = arenaView(portrait);
  const center = view.project({ x: 400, y: 240 });
  for (const x of [0, 130, 400, 799, 800]) for (const y of [0, 63, 240, 480]) {
    const p = view.project({ x, y });
    const touch = view.unproject(p.x / view.width, p.y / view.height);
    expect(touch.x).toBeCloseTo(x);
    expect(touch.y).toBeCloseTo(y);
    expect(Math.hypot(p.x - center.x, p.y - center.y)).toBeCloseTo(Math.hypot(x - 400, y - 240));
  }
});
