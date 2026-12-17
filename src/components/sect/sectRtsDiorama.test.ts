import { describe, expect, it } from 'vitest';
import { rtsMap, RTS_MAP_IDS, type RtsPoint } from '../../data/sectRts';
import { zoomCameraAt } from '../../engine/sectRtsCamera';
import { createSectRts, dispatchTroops, RTS_STEP, stepSectRts } from '../../engine/sectRtsEngine';
import {
  boardPoint, boardToWorld, bridgeAngle, dioramaBoard, hitNode, mapViewport, marchPoint,
  nodeVisualScale, roadPoint, roadPoints, shotPoint, stageToViewport,
} from './sectRtsDiorama';

const distance = (a: RtsPoint, b: RtsPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const displays = [[1280, 800], [390, 844]];

describe('山道与据点共用一幅底稿', () => {
  it.each([...displays, [320, 600], [844, 390]])('%i×%i：每座峰完整露出、可逆命中，缩放时指下不飘', (w, h) => {
    for (const id of RTS_MAP_IDS) {
      const board = dioramaBoard(w, h, id);
      const nodes = Object.values(createSectRts(id, 'water').nodes);
      const boundary = Math.max(44, nodeVisualScale(board) * 70);
      for (const n of nodes) {
        const p = boardPoint(board, n);
        const marker = id + ':' + n.id;
        expect(Math.min(p.x, p.y, w - p.x, h - p.y), marker).toBeGreaterThan(22);
        expect(distance(boardToWorld(board, p), n), marker).toBeLessThan(1e-6);
        expect(Math.min(...nodes.filter(o => o !== n).map(o => distance(p, boardPoint(board, o)))), marker)
          .toBeGreaterThan(boundary);
        for (const [dx, dy] of [[-22, 0], [22, 0], [0, -22], [0, 22]]) {
          expect(hitNode(nodes, board, { x: p.x + dx, y: p.y + dy }), marker).toBe(n);
        }
        const camera = zoomCameraAt(board.camera!, mapViewport(board), stageToViewport(board, p), 1.55);
        const magnified = { ...board, camera };
        const q = boardPoint(magnified, n);
        expect(hitNode(nodes, magnified, q), marker).toBe(n);
        expect(distance(boardToWorld(magnified, q), n), marker).toBeLessThan(1e-6);
      }
    }
  });

  it.each(displays)('%i×%i：弯道双向同轨、避开旁峰、反复绘制不改底图', (w, h) => {
    for (const id of RTS_MAP_IDS) {
      const board = dioramaBoard(w, h, id);
      const map = rtsMap(id);
      const original = JSON.stringify(map);
      const sites: Record<string, RtsPoint> = { ...map.waypoints, ...Object.fromEntries(map.nodes.map(p => [p.id, p])) };
      const coords = map.nodes.map(p => ({ ...boardPoint(board, p), id: p.id }));
      let clearance = Infinity, error = 0, smallestBend = Infinity;
      for (const [u, v] of map.edges) {
        const a = sites[u], b = sites[v];
        const line = roadPoints(board, [a, b]);
        const p = boardPoint(board, a), q = boardPoint(board, b);
        expect(line[0]).toEqual(p);
        expect(line.at(-1)).toEqual(q);
        let bend = 0;
        const nearby = coords.filter(n => n.id !== u && n.id !== v);
        for (let i = 0; i <= 64; i++) {
          const t = i / 64, r = roadPoint(board, a, b, t);
          bend = Math.max(bend, Math.abs((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / distance(p, q));
          for (const n of nearby) clearance = Math.min(clearance, distance(r, n));
          error = Math.max(error, distance(r, roadPoint(board, b, a, 1 - t)));
        }
        smallestBend = Math.min(bend, smallestBend);
      }
      expect(error, id).toBeLessThan(1e-6);
      expect(clearance, id).toBeGreaterThan(32 * nodeVisualScale(board));
      expect(smallestBend, id).toBeGreaterThan(.25);
      for (const { at } of map.terrain.bridges ?? []) expect(Number.isFinite(bridgeAngle(board, at))).toBe(true);
      expect(JSON.stringify(map)).toBe(original);
    }
  });

  it.each(displays)('%i×%i：玉壶浅脉的三条近邻岔路不能并成假路口', (w, h) => {
    const board = dioramaBoard(w, h, 'jade_spring');
    const { nodes } = createSectRts('jade_spring', 'water');
    const center = boardPoint(board, nodes.shrine), scale = nodeVisualScale(board);
    for (const radius of [30, 40, 50, 60]) {
      const exits = ['10', 'home', 'west'].map(id => {
        let lo = 0, hi = 1;
        for (let step = 0; step < 15; step++) {
          const t = (lo + hi) / 2;
          if (distance(center, roadPoint(board, nodes.shrine, nodes[id], t)) < radius * scale) lo = t;
          else hi = t;
        }
        return roadPoint(board, nodes.shrine, nodes[id], hi);
      });
      for (let i = 1; i < exits.length; i++) {
        const a = exits[i - 1], b = exits[i];
        const spread = ((a.y - center.y) * (b.x - center.x) - (a.x - center.x) * (b.y - center.y)) / (radius * scale);
        expect(spread / scale).toBeGreaterThan(8);
      }
    }
  });

  it.each(displays)('%i×%i：过桥不出栏，相邻桥面不重叠', (w, h) => {
    for (const id of RTS_MAP_IDS) {
      const board = dioramaBoard(w, h, id), scale = nodeVisualScale(board);
      const map = rtsMap(id);
      const spans: RtsPoint[][] = [];
      for (const { at } of map.terrain.bridges ?? []) {
        const point = map.waypoints[at], center = boardPoint(board, point);
        const angle = bridgeAngle(board, at), dx = Math.cos(angle), dy = Math.sin(angle);
        const deck = Array.from({ length: 39 }, (_, i) => ({
          x: center.x + (i - 19) * dx * scale, y: center.y + (i - 19) * dy * scale,
        }));
        for (const other of spans) {
          const gap = Math.min(...other.flatMap(a => deck.map(b => distance(a, b))));
          expect(gap / scale, id + ':' + at).toBeGreaterThan(10);
        }
        spans.push(deck);
        const links = map.edges.filter(e => e.includes(at));
        expect(links).toHaveLength(2);
        for (const [a, b] of links) {
          const dest = map.nodes.find(n => n.id === (at === a ? b : a))!;
          let drift = 0;
          for (let i = 0; i < 64; i++) {
            const p = roadPoint(board, point, dest, i / 64);
            if (distance(center, p) > 16 * scale) break;
            drift = Math.max(drift, Math.abs((p.y - center.y) * dx - (p.x - center.x) * dy));
          }
          expect(drift / scale, id + ':' + at).toBeLessThan(3);
        }
      }
    }
  });

  it.each(displays)('%i×%i：行军、预览、飞剑落点同轨，不改变引擎兵力与时序', (w, h) => {
    const board = dioramaBoard(w, h, 'jade_spring');
    const battle = createSectRts('jade_spring', 'fire');
    const control = createSectRts('jade_spring', 'fire');
    for (const trial of [battle, control]) expect(dispatchTroops(trial, 'home', 'west', .75)).toBe(true);
    const { home, west } = battle.nodes;
    let seen = 0;
    for (let i = 0; i < 120; i++) {
      stepSectRts(battle, RTS_STEP);
      stepSectRts(control, RTS_STEP);
      for (const army of battle.armies) {
        if (army.from !== 'home' || army.to !== 'west') continue;
        const t = army.progress;
        const shot = { x: home.x + (west.x - home.x) * t, y: home.y + (west.y - home.y) * t };
        const march = marchPoint(board, army);
        expect(distance(march, shotPoint(board, shot))).toBeLessThan(1e-6);
        expect(distance(march, roadPoint(board, home, west, t))).toBeLessThan(1e-6);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(50);
    expect(JSON.stringify(battle)).toBe(JSON.stringify(control));
  });
});
