import { expect, it } from 'vitest';
import { clampCamera, edgePanDelta, fitCamera, offscreenAlerts, screenToWorld, worldToScreen, zoomCameraAt } from './sectRtsCamera';

it('往返坐标、锚定缩放及宽窄视口边界', () => {
  for (const viewport of [{ width: 800, height: 504 }, { width: 390, height: 844 }]) {
    const overview = fitCamera();
    const point = { x: 105.5, y: 62.25 };
    const anchor = worldToScreen(point, overview, viewport);
    const zoomed = zoomCameraAt(overview, viewport, anchor, 1.5);
    const restored = screenToWorld(worldToScreen(point, zoomed, viewport), zoomed, viewport);
    expect(restored.x).toBeCloseTo(point.x);
    expect(restored.y).toBeCloseTo(point.y);
    expect(worldToScreen(point, zoomed, viewport).x).toBeCloseTo(anchor.x);
    const clamped = clampCamera({ cx: 200, cy: 0, zoom: 3 }, viewport);
    expect(clamped.zoom).toBe(1.85);
    expect(worldToScreen({ x: 200, y: 0 }, clamped, viewport).x).toBeCloseTo(viewport.width);
    expect(edgePanDelta({ x: viewport.width, y: viewport.height / 2 }, clamped, viewport, 0.1).x).toBeCloseTo(0);
    expect(edgePanDelta({ x: 2, y: viewport.height / 2 }, clamped, viewport, 0.1).x).toBeLessThan(0);
  }
});

it('镜外告警贴边，按优先级最多三枚', () => {
  const camera = { ...fitCamera(), zoom: 1.85 };
  const viewport = { width: 800, height: 504 };
  const alerts = offscreenAlerts([
    { id: 't', kind: 'tide', worldX: 12, worldY: 50 },
    { id: 's', kind: 'surge', worldX: 190, worldY: 25 },
    { id: 'd', kind: 'danger', worldX: 180, worldY: 63 },
    { id: 'p', kind: 'portal', worldX: 100, worldY: 5 },
    { id: 'i', kind: 'danger', worldX: 100, worldY: 63 },
  ], camera, viewport);
  expect(alerts.map(({ id }) => id)).toEqual(['d', 'p', 's']);
  expect(alerts[0]).toMatchObject({ edgeX: 782, edgeY: 252, angle: 0 });
  expect(alerts[1].edgeY).toBeCloseTo(18);
});
