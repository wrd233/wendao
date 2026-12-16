import { afterEach, describe, expect, it, vi } from 'vitest';
import { LESSON_PEAKS, type LessonPeak } from '../../data/sectRtsTutorial';
import { boardPoint, nodeVisualScale } from './sectRtsCanvas';
import { hasSectRtsTutorialMark, rememberSectRtsTutorial } from './sectRtsPresentation';
import { lessonBoard, lessonHit, lessonWindow } from './sectRtsTutorialView';

afterEach(() => vi.unstubAllGlobals());

const peaks: LessonPeak[] = ['home', 'center', 'enemy'];

describe('演练聚光与手势同源', () => {
  // Measured drawing areas, excluding the guide bubble and top bar.
  it.each([[1280, 610], [390, 542], [320, 306], [844, 226]])('画幅 %i×%i：框心对准、题名可点、框外无效', (w, h) => {
    const board = lessonBoard(w, h);
    const scale = nodeVisualScale(board);
    for (const id of peaks) {
      const { x, y, halfWidth: dx, halfHeight: dy } = lessonWindow(board, id);
      expect({ x, y }).toEqual(boardPoint(board, LESSON_PEAKS[id]));
      expect(Math.min(x - dx, w - x - dx, y - dy, h - y - dy)).toBeGreaterThanOrEqual(0);
      expect(Math.min(dx, dy)).toBeGreaterThan(22);
      for (const offsetX of [-22, 22]) for (const offsetY of [-22, 22]) {
        expect(lessonHit(board, { x: x + offsetX, y: y + offsetY }, id)).toBe(true);
      }
      expect(lessonHit(board, { x, y: y + 39 * scale }, id)).toBe(true);
      expect(lessonHit(board, { x, y: y + dy + 1 }, id)).toBe(false);
      expect(lessonHit(board, { x: x + dx - 1, y: y - dy + 1 }, id)).toBe(false);
      for (const other of peaks) if (id !== other) expect(lessonHit(board, { x, y }, other)).toBe(false);
    }
  });

  it('中路题名与发兵签同框时亮边不割字', () => {
    for (const [w, h] of [[390, 542], [1280, 610]]) {
      const board = lessonBoard(w, h);
      const frame = lessonWindow(board, 'center', true);
      expect(frame.halfWidth).toBeGreaterThan(80);
      expect(frame.halfHeight - 51 * nodeVisualScale(board) - 10).toBeGreaterThanOrEqual(7);
    }
  });

  it('本机只留独立阅印，拒写时仍可回看', () => {
    const getItem = vi.fn(() => null);
    const setItem = vi.fn(() => { throw new Error('storage denied'); });
    vi.stubGlobal('localStorage', { getItem, setItem });
    expect(hasSectRtsTutorialMark()).toBe(false);
    expect(getItem.mock.calls).toEqual([['wendao:sect-lesson:v1']]);
    expect(setItem).not.toHaveBeenCalled();
    rememberSectRtsTutorial();
    expect(setItem.mock.calls).toEqual([['wendao:sect-lesson:v1', '1']]);
    expect(hasSectRtsTutorialMark()).toBe(true);
  });
});
