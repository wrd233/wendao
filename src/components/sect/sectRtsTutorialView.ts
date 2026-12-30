import { RTS_WORLD } from '../../data/sectRts';
import { LESSON_PEAKS, type LessonPeak } from '../../data/sectRtsTutorial';
import { boardPoint, mapOffset, mapViewport, nodeVisualScale, type BoardSize } from './sectRtsDiorama';

// Crop only the camera. Distances, routes and marching times are identical for
// the narrow and wide compositions. All inputs and highlights share boardPoint.
export function lessonBoard(width: number, height: number): BoardSize {
  const base = width < 350 || height < 255 ? .78 : .9;
  const board = { width, height, lesson: true, scale: Math.min(1.32, Math.max(base, Math.min(width / 720, height / 400))) };
  const view = mapViewport(board);
  const offset = mapOffset(board);
  const { home, center, enemy } = LESSON_PEAKS;
  const edge = Math.min(85, width / 6);
  // Reserve the upper lane for the march preview even on a small landscape.
  const top = Math.min(91, height * .255);
  const bottom = Math.min(91, Math.max(Math.min(56, height * .34), height * .22));
  const fit = Math.min((width - 2 * edge) / (enemy.x - home.x), (height - top - bottom) / (home.y - center.y));
  return {
    ...board,
    camera: {
      zoom: fit / Math.min(view.width / RTS_WORLD.width, view.height / RTS_WORLD.height),
      cx: (enemy.x + home.x) / 2 + (offset.x + (view.width - width) / 2) / fit,
      cy: (center.y + home.y) / 2 - (top - bottom) / (2 * fit),
    },
  };
}

// Spotlight, labels and hit tests use the zoomed node, not the unzoomed board.
// The preview capsule sits 51 ink units above the target, with a 10px half-height.
export function lessonWindow(board: BoardSize, id: LessonPeak, preview = false) {
  const scale = nodeVisualScale(board);
  const { x, y } = boardPoint(board, LESSON_PEAKS[id]);
  // The first incoming arrow crosses the name, so the renderer moves that name
  // into a longer preview. The last two orders get the compact counter only.
  const previewWidth = !preview ? 0 : id === 'center' ? 85 : 60;
  const halfWidth = Math.min(Math.max(40, Math.ceil(scale * 36 + 8), previewWidth),
    x - 4, board.width - x - 4);
  const halfHeight = Math.min(preview ? Math.ceil(scale * 51 + 18) : Math.ceil(scale * 47 + 9),
    y - 3, board.height - y - 3);
  return { x, y, halfWidth, halfHeight };
}

export function lessonHit(board: BoardSize, pos: { x: number; y: number }, id: LessonPeak, preview = false) {
  const { x, y, halfWidth, halfHeight } = lessonWindow(board, id, preview);
  // The name under a peak is a valid tap too. The dark, rounded corners are not.
  const dx = Math.max(0, Math.abs(pos.x - x) - halfWidth + 17);
  const dy = Math.max(0, Math.abs(pos.y - y) - halfHeight + 17);
  return Math.hypot(dx, dy) <= 15;
}

// Lesson buttons may fan inwards in a corner. Read the mounted button instead
// of rebuilding its layout here (or measuring a moving decorative leaf).
export function petalWindow({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const rim = 5;
  return { x: x - rim, y: y - rim, width: width + 2 * rim, height: height + 2 * rim, rx: width / 2 + rim };
}
