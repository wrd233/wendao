import { describe, expect, it } from 'vitest';
import { READ_TABLE } from '../../data/swordDeck/tutorial';
import { startLesson, stepLesson } from '../../engine/swordDeck/tutorial';
import { enclose, placeTip, type Box } from './spotlightGeometry';

describe('问剑初演 · 识盘面与两合对练', () => {
  it('四块盘面依次亮起，一块只认一次；第一张牌必须等认完盘面才可打', () => {
    let scene = startLesson();
    const before = JSON.stringify(scene.duel);
    expect(READ_TABLE.map(step => step.id)).toEqual(['enemy', 'player', 'energy', 'piles']);
    for (const step of READ_TABLE) {
      expect(scene.chapter).toBe('read');
      expect(READ_TABLE[scene.glance]).toBe(step);
      expect(stepLesson(scene, { type: 'play', uid: 1 })).toBe(scene);
      expect(stepLesson(scene, { type: 'end' })).toBe(scene);
      for (const other of READ_TABLE) {
        if (other !== step) expect(stepLesson(scene, { type: 'read', area: other.id })).toBe(scene);
      }
      const next = { type: 'read', area: step.id } as const;
      scene = stepLesson(scene, next);
      expect(stepLesson(scene, next)).toBe(scene);
      expect(JSON.stringify(scene.duel)).toBe(before);
    }
    expect(scene.chapter).toBe('duel');
    const first = scene;
    for (const action of [
      { type: 'play', uid: 1 }, { type: 'play', uid: 2 }, { type: 'end' },
      { type: 'play', uid: 3 }, { type: 'play', uid: 4 },
    ] as const) {
      expect(scene.chapter).toBe('duel');
      scene = stepLesson(scene, action);
      expect(stepLesson(scene, action)).toBe(scene);
    }
    expect(scene.chapter).toBe('draft');
    expect(scene.duel.battle).toMatchObject({
      hp: 80, turn: 2, result: 'won', stats: { blocked: 10, interrupts: 1, openDamage: 34 },
    });
    expect(JSON.stringify(first.duel)).toBe(before);
  });

  it('单段可直接重入，跳到战后绝不伪造胜利；老回调不使战后多打一次', () => {
    const duel = stepLesson(startLesson('duel'), { type: 'play', uid: 1 });
    const draft = startLesson('draft');
    expect(duel.duel.battle.block).toBe(12);
    expect(draft.duel.battle.result).toBe('playing');
    expect(stepLesson(draft, { type: 'play', uid: 1 })).toBe(draft);
    expect(stepLesson(draft, { type: 'read', area: 'enemy' })).toBe(draft);
    expect(startLesson('duel').duel.battle.block).toBe(0);
    expect(startLesson().glance).toBe(0);
  });
});

function overlaps(a: Box, b: Box) {
  return a.x + a.width > b.x && b.x + b.width > a.x && a.y + a.height > b.y && b.y + b.height > a.y;
}

describe('问剑初演 · 窗口与亮框', () => {
  it('移动端拇指留在原位时，亮框收进上浮 56 像素的牌和原命中区', () => {
    const button = { x: 93, y: 575, width: 92, height: 172 };
    const face = { ...button, y: 519 };
    const view = { x: 0, y: 0, width: 390, height: 844 };
    expect(enclose([button, face], view)).toEqual({ x: 89, y: 515, width: 100, height: 236 });
    expect(enclose([], view)).toBeUndefined();
    expect(enclose([{ ...button, y: 920 }], view)).toBeUndefined();
  });

  it('浮签绕开定力数值，并遵守缩放后的可见边缘', () => {
    const view = { x: 30, y: 82, width: 330, height: 680 };
    const frame = { x: 208, y: 496, width: 110, height: 235 };
    const meter = { x: 185, y: 358, width: 162, height: 95 };
    const size = { width: 330, height: 90 };
    const note = { ...placeTip(frame, view, size, [meter]), ...size };
    expect(note.y).toBeGreaterThanOrEqual(view.y);
    expect(note.x).toBe(view.x);
    expect(overlaps(frame, note)).toBe(false);
    expect(overlaps(meter, note)).toBe(false);
  });

  it.each([[1280, 800], [390, 844], [320, 568]])('%i×%i 两侧人像、底栏及手牌均可读', (w, h) => {
    const view = { x: 12, y: 58, width: w - 24, height: h - 68 };
    const size = { width: Math.min(w - 24, 370), height: 118 };
    for (const frame of [
      { x: w / 2 + 3, y: 62, width: w * .46, height: h * .46 },
      { x: 12, y: 62, width: w * .46, height: h * .46 },
      { x: 8, y: h - 74, width: 90, height: 55 },
      { x: w / 2 - 80, y: h - 74, width: 160, height: 55 },
      { x: w / 2 - 80, y: h - 330, width: 104, height: 246 },
    ]) {
      const tip = { ...placeTip(frame, view, size, []), ...size };
      expect(overlaps(frame, tip)).toBe(false);
      expect(tip.x).toBeGreaterThanOrEqual(view.x);
      expect(tip.y).toBeGreaterThanOrEqual(view.y);
      expect(tip.x + tip.width).toBeLessThanOrEqual(view.x + view.width);
      expect(tip.y + tip.height).toBeLessThanOrEqual(view.y + view.height);
    }
  });
});

it('牌库旁的浮签不为绕过手牌而指向斜上方的空处', () => {
  const frame = { x: 555, y: 732, width: 169, height: 52 };
  const hand = { x: 500, y: 663, width: 280, height: 25 };
  const view = { x: 12, y: 57, width: 1256, height: 733 };
  const note = { width: 370, height: 107 };
  const tip = { ...placeTip(frame, view, note, [hand,
    { x: 180, y: 730, width: 118, height: 56 },
    { x: 945, y: 729, width: 155, height: 58 },
  ]), ...note };
  expect(tip.side).toBe('above');
  expect(tip.x + tip.pointer).toBeGreaterThan(frame.x);
  expect(tip.x + tip.pointer).toBeLessThan(frame.x + frame.width);
  expect(overlaps(hand, tip)).toBe(false);
});
