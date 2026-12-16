import { describe, expect, it } from 'vitest';
import { TALENT_BRANCHES, TALENT_NODES, type TalentBranch } from '../../../data/talents';
import { branchMap, compass } from './chartGeometry';
import { nearTurn, orbit, turnIndex } from './skyOrbit';

describe('问道星盘 · 指北与星脉', () => {
  it('跨过正北只走短弧，连转不回摆，拖拽按真实方位吸附', () => {
    expect(nearTurn(359, 1)).toBe(361);
    expect(nearTurn(-359, -1)).toBe(-361);
    expect(nearTurn(720, -315)).toBe(765);
    expect(turnIndex(9, 8)).toBe(0);
    expect(turnIndex(-45, 8)).toBe(1);
    expect(turnIndex(59, 12)).toBe(10);
    expect(turnIndex(-765, 8)).toBe(1);
    expect(compass).toHaveLength(8);
  });

  it('135 枚星印各有其位，连线仅取同宫真实前缘，窄屏可逐个点按', () => {
    expect(Object.values(branchMap).flat()).toHaveLength(135);
    for (const branch of Object.keys(TALENT_BRANCHES) as TalentBranch[]) {
      const stars = branchMap[branch];
      const real = TALENT_NODES.filter(n => n.branch === branch);
      expect(stars.map(({ node }) => node.id)).toEqual(real.map(n => n.id));
      const height = branch === 'path' ? 185 : 458;
      for (const [i, { node, x, y, parents }] of stars.entries()) {
        expect(x * 3.1).toBeGreaterThanOrEqual(22);
        expect((100 - x) * 3.1).toBeGreaterThanOrEqual(22);
        expect(Math.min(y, 100 - y) * height / 100).toBeGreaterThanOrEqual(22);
        expect(parents.map(p => p.node.id).sort()).toEqual(real.filter(
          p => node.requires === p.id || node.requiresAny?.includes(p.id),
        ).map(p => p.id).sort());
        for (const other of stars.slice(0, i)) {
          const gap = Math.max(Math.abs(x - other.x) * 3.1, Math.abs(y - other.y) * height / 100);
          expect(gap, node.id + '/' + other.node.id).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });

  it('手机星宿轮不退化成列表；四个方位与八宫触区互不挤占', () => {
    for (const [count, radius] of [[8, 28], [12, 41]]) {
      const points = Array.from({ length: count }, (_, i) => orbit(i, count, radius));
      if (count === 8) points.push(...Array.from({ length: 4 }, (_, i) => orbit(i, 4, 43.5)));
      for (const [i, { x, y }] of points.entries()) {
        for (const other of points.slice(0, i)) {
          expect(Math.max(Math.abs(x - other.x), Math.abs(y - other.y)) * 3.1).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });
});
