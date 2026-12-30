import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../engine/saveEngine';
import { filteredLandmarks, FRONTS, projectWorld } from './worldProjection';
import { adjacent, restorePan, worldPan } from './worldViewport';

const phone = { clientWidth: 390, clientHeight: 555, scrollWidth: 1120, scrollHeight: 566 };

function withLetter() {
  const state = createInitialState(1_790_000_000_000);
  state.unlockedSystems = ['clones'];
  state.realmIndex = 6;
  state.clones.notices = [{ eventId: 'robber_pass', serial: 1 }];
  return projectWorld(state).landmarks;
}

describe('山河图 · 展卷与归位', () => {
  it('中央居中，两端不露白，桌面全卷无需偏移', () => {
    expect(worldPan(phone, { x: 600, y: 330 })).toEqual({ left: 365, top: 5.5 });
    expect(worldPan(phone, { x: 119, y: 132 })).toEqual({ left: 0, top: 0 });
    expect(worldPan(phone, { x: 1056, y: 506 })).toEqual({ left: 730, top: 11 });
    const full = { clientWidth: 1280, clientHeight: 600, scrollWidth: 1280, scrollHeight: 600 };
    expect(worldPan(full, { x: 119, y: 132 })).toEqual({ left: 0, top: 0 });
  });

  it('切回只复原原地标的视野，拆信或转屏后改为照看新焦点', () => {
    const points = withLetter();
    const letter = points.find(p => p.id === 'clone:letters')!;
    const home = points.find(p => p.id === 'home')!;
    const mark = { id: 'clone:letters', width: 390, height: 555, left: 670, top: 4 };
    expect(restorePan(phone, letter, mark)).toEqual({ left: 670, top: 4 });
    expect(restorePan(phone, home, mark)).toEqual(worldPan(phone, home));
    const wide = { ...phone, clientWidth: 760 };
    expect(restorePan(wide, letter, mark)).toEqual(worldPan(wide, letter));
  });

  it('逐席看遍，首尾相连，不越过当前筛签', () => {
    const choices = filteredLandmarks(withLetter(), 'clones');
    const [one, two, three, mail] = choices;
    expect(choices.map(item => item.id)).toEqual(['clone:0', 'clone:1', 'clone:2', 'clone:letters']);
    expect(adjacent(choices, one, -1)).toBe(mail);
    expect(adjacent(choices, mail, 1)).toBe(one);
    expect(adjacent(choices, two, 1)).toBe(three);
  });

  it('最窄卷面仍能容下全部 108×82 点按区，含未拆信与同向告急的备用位置', () => {
    // Browser tests also measure the actual CSS boxes in the production build.
    const points = [...withLetter(), ...FRONTS.map(front => front.flank)];
    const width = 1120, height = 566;
    const coordinates = points.map(p => ({ x: width * p.x / 1200, y: height * p.y / 660 }));
    coordinates.forEach(({ x, y }, i) => {
      expect(Math.min(x, width - x)).toBeGreaterThanOrEqual(54);
      expect(Math.min(y, height - y)).toBeGreaterThanOrEqual(41);
      for (const p of coordinates.slice(i + 1)) {
        expect(Math.abs(x - p.x) >= 108 || Math.abs(y - p.y) >= 82).toBe(true);
      }
    });
  });
});
