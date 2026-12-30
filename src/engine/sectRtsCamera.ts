import { RTS_WORLD, type RtsPoint } from '../data/sectRts';

export interface RtsCameraState { cx: number; cy: number; zoom: number }
export interface RtsViewport { width: number; height: number }
export interface RtsAlertEvent {
  id: string;
  kind: 'danger' | 'surge' | 'tide' | 'portal';
  worldX: number;
  worldY: number;
}
export interface RtsOffscreenAlert extends RtsAlertEvent { edgeX: number; edgeY: number; angle: number }
const MAX_ZOOM = 1.85;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const scale = (camera: RtsCameraState, viewport: RtsViewport) =>
  camera.zoom * Math.min(viewport.width / RTS_WORLD.width, viewport.height / RTS_WORLD.height);

export function fitCamera(): RtsCameraState {
  return { cx: RTS_WORLD.width / 2, cy: RTS_WORLD.height / 2, zoom: 1 };
}

export function worldToScreen(point: RtsPoint, camera: RtsCameraState, viewport: RtsViewport): RtsPoint {
  const factor = scale(camera, viewport);
  return { x: (point.x - camera.cx) * factor + viewport.width / 2, y: (point.y - camera.cy) * factor + viewport.height / 2 };
}

export function screenToWorld(point: RtsPoint, camera: RtsCameraState, viewport: RtsViewport): RtsPoint {
  const factor = scale(camera, viewport);
  return { x: (point.x - viewport.width / 2) / factor + camera.cx, y: (point.y - viewport.height / 2) / factor + camera.cy };
}

export function clampCamera(camera: RtsCameraState, viewport: RtsViewport): RtsCameraState {
  const zoom = clamp(camera.zoom, 1, MAX_ZOOM);
  const factor = scale({ ...camera, zoom }, viewport);
  const halfX = Math.min(RTS_WORLD.width / 2, viewport.width / (2 * factor));
  const halfY = Math.min(RTS_WORLD.height / 2, viewport.height / (2 * factor));
  return { cx: clamp(camera.cx, halfX, RTS_WORLD.width - halfX), cy: clamp(camera.cy, halfY, RTS_WORLD.height - halfY), zoom };
}

export function zoomCameraAt(camera: RtsCameraState, viewport: RtsViewport, anchor: RtsPoint, zoom: number): RtsCameraState {
  const before = screenToWorld(anchor, camera, viewport);
  const next = { ...camera, zoom: clamp(zoom, 1, MAX_ZOOM) };
  const after = screenToWorld(anchor, next, viewport);
  return clampCamera({ ...next, cx: next.cx + before.x - after.x, cy: next.cy + before.y - after.y }, viewport);
}

export function edgePanDelta(point: RtsPoint, camera: RtsCameraState, viewport: RtsViewport, seconds: number, margin = 36): RtsPoint {
  const proximity = (value: number, extent: number) => clamp((value - extent + margin) / margin, 0, 1) - clamp((margin - value) / margin, 0, 1);
  const speed = 440 * seconds / scale(camera, viewport);
  const pan = clampCamera({ ...camera, cx: camera.cx + proximity(point.x, viewport.width) * speed,
    cy: camera.cy + proximity(point.y, viewport.height) * speed }, viewport);
  return { x: pan.cx - camera.cx, y: pan.cy - camera.cy };
}

export function offscreenAlerts(events: readonly RtsAlertEvent[], camera: RtsCameraState, viewport: RtsViewport, inset = 18): RtsOffscreenAlert[] {
  const priority = { danger: 0, portal: 0, surge: 1, tide: 2 };
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;
  return events.flatMap((event) => {
    const { x, y } = worldToScreen({ x: event.worldX, y: event.worldY }, camera, viewport);
    if (x >= 0 && x <= viewport.width && y >= 0 && y <= viewport.height) return [];
    const dx = x - cx;
    const dy = y - cy;
    const t = Math.min(Math.max(0, cx - inset) / Math.abs(dx), Math.max(0, cy - inset) / Math.abs(dy));
    return [{ ...event, edgeX: cx + dx * t, edgeY: cy + dy * t, angle: Math.atan2(dy, dx) }];
  }).sort((a, b) => priority[a.kind] - priority[b.kind]).slice(0, 3);
}
