import { describe, expect, it } from 'vitest';
import { RTS_MAP_IDS } from '../../data/sectRts';
import { fitCamera, zoomCameraAt } from '../../engine/sectRtsCamera';
import { createSectRts, dispatchTroops, nodeCapacity, RTS_STEP, stepSectRts, type RtsNode } from '../../engine/sectRtsEngine';
import {
  boardPoint, boardToWorld, displayedTroops, hitNode, mapViewport,
  stageToViewport, viewportDelta, viewportToStage, type BoardSize,
} from './sectRtsCanvas';
import { sampleNodeInk, type NodeMotion } from './sectRtsInk';

const phone: BoardSize = { width: 390, height: 844, scale: .72, camera: fitCamera(), portrait: true };
const desktop: BoardSize = { width: 1280, height: 800, scale: 1.32, camera: fitCamera() };

describe('夺脉 · 竖卷与横卷共用一幅山河', () => {
  it('竖卷的山门在下、敌峰在上；横卷仍从左至右', () => {
    const { home, enemy } = createSectRts('jade_spring', 'wood').nodes;
    expect(boardPoint(phone, home).y).toBeGreaterThan(boardPoint(phone, enemy).y);
    expect(boardPoint(desktop, home).x).toBeLessThan(boardPoint(desktop, enemy).x);
    expect(viewportDelta(phone, 11, -7)).toEqual({ x: 7, y: 11 });
    expect(viewportDelta(desktop, 11, -7)).toEqual({ x: 11, y: -7 });
  });

  it('竖屏总览的据点完整露出，直径四十四像素的命中区不串点', () => {
    for (const id of RTS_MAP_IDS) {
      const nodes = Object.values(createSectRts(id, 'fire').nodes);
      for (const node of nodes) {
        const { x, y } = boardPoint(phone, node);
        const title = id + ':' + node.name;
        expect(x, title).toBeGreaterThanOrEqual(22);
        expect(x, title).toBeLessThanOrEqual(phone.width - 22);
        expect(y, title).toBeGreaterThanOrEqual(160 + 22);
        expect(y, title).toBeLessThanOrEqual(phone.height - 162 - 22);
        for (const [dx, dy] of [[-22, 0], [22, 0], [0, -22], [0, 22]]) {
          expect(hitNode(nodes, phone, { x: x + dx, y: y + dy }), title).toBe(node);
        }
      }
    }
  });

  it('短屏仍给相邻据点保留完整的指腹间距', () => {
    const small = { ...phone, width: 320, height: 600 };
    for (const id of RTS_MAP_IDS) {
      const points = Object.values(createSectRts(id, 'wood').nodes).map(n => boardPoint(small, n));
      const distances = points.flatMap((p, i) => points.slice(i + 1).map(q => Math.hypot(p.x - q.x, p.y - q.y)));
      expect(Math.min(...distances), id).toBeGreaterThanOrEqual(44 - 1e-8);
    }
  });

  it('双指缩放、拖动、边缘提示和战场命中都用同一投影', () => {
    const focus = { x: 108, y: 71 };
    for (const board of [phone, desktop]) {
      const center = boardPoint(board, focus);
      const anchor = stageToViewport(board, center);
      const camera = zoomCameraAt(fitCamera(), mapViewport(board), anchor, 1.48);
      const zoomed = { ...board, camera };
      const fixed = boardPoint(zoomed, focus);
      expect(fixed.x).toBeCloseTo(center.x, 8);
      expect(fixed.y).toBeCloseTo(center.y, 8);
      const d = viewportDelta(board, -21, 45);
      const shifted = viewportToStage(zoomed, { x: anchor.x + d.x, y: anchor.y + d.y });
      expect(shifted.x).toBeCloseTo(center.x - 21, 8);
      expect(shifted.y).toBeCloseTo(center.y + 45, 8);
      const world = boardToWorld(zoomed, shifted);
      expect(boardPoint(zoomed, world).x).toBeCloseTo(shifted.x, 8);
      expect(boardPoint(zoomed, world).y).toBeCloseTo(shifted.y, 8);
    }
  });
});

describe('夺脉 · 只读演出', () => {
  const newInk = () => ({ now: 0, reduced: false, nodes: new WeakMap<RtsNode, NodeMotion>() });

  it('显示值用实数兵力计算；前圈先追、残影后追，极静立即贴合，连击只报净减量', () => {
    const motion = newInk();
    const node = createSectRts('jade_spring', 'wood').nodes.home;
    const read = () => sampleNodeInk(motion, node, 40, displayedTroops(node.troops));
    expect(read().front).toBe(.8);
    motion.now = 40;
    node.lastHitAt = .04;
    node.troops = 20.5;
    const hit = read();
    expect(hit.loss).toBe(12);
    expect(hit.front).toBeGreaterThan(20.5 / 40);
    expect(hit.front).toBeLessThan(hit.trail);
    expect(hit.trail).toBeLessThan(.8);
    motion.now += 80;
    node.troops -= 2;
    node.lastHitAt += .08;
    expect(read().loss).toBe(14);
    expect(read().loss).toBe(14);
    motion.reduced = true;
    expect(read()).toMatchObject({ front: 18.5 / 40, trail: 18.5 / 40 });
    motion.now += 500;
    node.troops -= 6;
    node.lastLaunchAt = node.lastHitAt = .62;
    expect(read().loss).toBe(0);
    node.troops -= 3;
    node.lastUpgradeAt = node.lastHitAt = .64;
    expect(read().loss).toBe(0);
  });

  it('一笔实战发兵与占领仅触发一次，换主不虚报损兵，也不改变下一次结算', () => {
    const motion = newInk();
    const battle = createSectRts('jade_spring', 'wood');
    const control = createSectRts('jade_spring', 'wood');
    const read = (node: RtsNode) => sampleNodeInk(motion, node, nodeCapacity(battle, node), displayedTroops(node.troops));
    const { home, west } = battle.nodes;
    expect(read(home).launchAt).toBe(-Infinity);
    expect(read(west).captureAt).toBe(-Infinity);
    for (const b of [battle, control]) expect(dispatchTroops(b, 'home', 'west', .5)).toBe(true);
    let capture = -Infinity;
    for (let i = 0; i < 200; i++) {
      stepSectRts(battle, RTS_STEP);
      stepSectRts(control, RTS_STEP);
      motion.now += RTS_STEP * 1000;
      const launched = read(home);
      const taken = read(west);
      if (i === 0) expect(launched.launchAt).toBe(motion.now);
      expect(launched.loss).toBe(0);
      if (west.owner !== 'player') continue;
      if (capture === -Infinity) capture = motion.now;
      expect(taken.captureAt).toBe(capture);
      expect(taken.loss).toBe(0);
    }
    expect(capture).toBeGreaterThan(0);
    expect(JSON.stringify(battle)).toBe(JSON.stringify(control));
  });
});
