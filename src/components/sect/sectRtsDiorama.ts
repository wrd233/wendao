import { rtsMap, RTS_WORLD, type RtsMapId, type RtsPoint } from '../../data/sectRts';
import { LESSON_PEAKS, LESSON_ROADS } from '../../data/sectRtsTutorial';
import { clampCamera, fitCamera, screenToWorld, worldToScreen, type RtsCameraState, type RtsViewport } from '../../engine/sectRtsCamera';
import { armyPosition, type MarchWave, type RtsBattle, type RtsNode } from '../../engine/sectRtsEngine';

export type Point = RtsPoint;
export interface BoardSize extends RtsViewport {
  scale: number;
  camera?: RtsCameraState;
  portrait?: boolean;
  mapId?: RtsMapId;
  lesson?: boolean;
}

/** One frame for the war council, live board and pointer probes. All distances here are CSS pixels. */
export function dioramaBoard(width: number, height: number, mapId: RtsMapId): BoardSize {
  return {
    width, height, mapId, camera: fitCamera(),
    portrait: width <= 520 && height >= Math.max(600, width * 1.5),
    scale: Math.min(1.32, Math.max(.72, Math.min(width / 640, height / 530))),
  };
}

const campaign = (board: BoardSize) => !!board.mapId && !board.lesson;
const leftInset = (b: BoardSize) => campaign(b) ? b.portrait ? 5 : 19
  : b.portrait ? 8 : b.width >= 700 ? b.width * .075 : b.width <= 520 ? 54 : 49;
const rightInset = (b: BoardSize) => campaign(b) ? leftInset(b)
  : b.portrait ? 8 : b.width >= 700 ? b.width * .075 : 13;
const mapWidth = (board: BoardSize) => Math.max(120, board.width - leftInset(board) - rightInset(board));
// The foreground brush and the army dial share the lower margin. Leave the old
// framing to callers without a map and to the independently cropped lesson.
function mapHeight(b: BoardSize) {
  if (!campaign(b)) return b.portrait ? Math.max(352, b.height - 322) : Math.max(160, b.height - 154, b.height * .64);
  return b.portrait ? Math.max(413, b.height - 242) : Math.max(160, b.height - 169, b.height * .69);
}

const overview = fitCamera();
export function mapViewport(board: BoardSize): RtsViewport {
  // Turn the landscape by one quarter on tall phones, never its labels or hit circles.
  // Camera, routing and edge-pan still consume the same landscape coordinates.
  if (board.portrait) return { width: mapHeight(board), height: mapWidth(board) };
  return { width: mapWidth(board), height: mapHeight(board) };
}

export function mapOffset(board: BoardSize): Point {
  const height = mapHeight(board);
  if (campaign(board)) return { x: leftInset(board), y: (board.height - height) * (board.portrait ? .45 : .465) };
  const y = board.portrait ? Math.max(102, board.height - height - 162) : (board.height - height) / 2;
  return { x: leftInset(board), y };
}

export function viewportDelta(board: BoardSize, dx: number, dy: number): Point {
  return board.portrait ? { x: -dy, y: dx } : { x: dx, y: dy };
}

export function stageToViewport(board: BoardSize, point: Point): Point {
  const offset = mapOffset(board);
  if (board.portrait) return { x: mapHeight(board) - (point.y - offset.y), y: point.x - offset.x };
  return { x: point.x - offset.x, y: point.y - offset.y };
}

export function viewportToStage(board: BoardSize, point: Point): Point {
  const offset = mapOffset(board);
  if (board.portrait) return { x: point.y + offset.x, y: mapHeight(board) - point.x + offset.y };
  return { x: point.x + offset.x, y: point.y + offset.y };
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const coordinate = (p: Point) => p.x * 512 + p.y; // integer & half-integer engraving coordinates
const segmentId = (a: Point, b: Point) => coordinate(a) * 131072 + coordinate(b);
export function inkSeed(name: string) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}

interface Bend { a: Point; b: Point; c: Point; d: Point }
interface Road extends Bend { from: Point; to: Point }
interface Engraving {
  nodes: Map<number, { world: Point; projected: Point }>;
  edges: Map<number, Road>;
  paths: Road[];
  bridges: Map<string, number>;
}
const layouts = new Map<string, Engraving>();

function cubic({ a, b, c, d }: Bend, t: number) {
  if (t <= 0) return a;
  if (t >= 1) return d;
  const u = 1 - t;
  const p = u * u * u, q = 3 * t * u * u, r = 3 * t * t * u, s = t * t * t;
  return { x: a.x * p + b.x * q + c.x * r + d.x * s, y: a.y * p + b.y * q + c.y * r + d.y * s };
}

// At forks, leave a wedge of untouched paper between neighbouring paths.
// Otherwise a random bend can make two separate exits look like a junction.
function fan(a: Point, d: Point, exits: Point[], wish: number) {
  const dx = d.x - a.x, dy = d.y - a.y, arm = .3 * length(a, d);
  let lo = -.68, hi = .68;
  for (const p of exits) {
    if (p === d) continue;
    const x = p.x - a.x, y = p.y - a.y;
    const angle = Math.atan2(dx * y - dy * x, dx * x + dy * y);
    if (angle < 0) lo = Math.max(lo, (angle + 1.16) * .52);
    else hi = Math.min(hi, (angle - 1.16) * .52);
  }
  const turn = lo > hi ? (lo + hi) / 2 : clamp(Math.atan2(wish, arm), lo, hi);
  return clamp(Math.tan(turn) * arm, -18, 18);
}

// Use a deterministic, inexpensive clearance search once per map. A few boss
// maps even have a direct edge running through a third peak in logical space.
function bendBetween(
  a: Point, d: Point, peaks: Point[], random: () => number,
  start: Point[] | undefined, end: Point[] | undefined, bridge?: number,
) {
  const dx = d.x - a.x, dy = d.y - a.y, l = length(a, d) || 1;
  const control = (t: number, rise: number) => ({ x: a.x + dx * t - dy * rise / l, y: a.y + dy * t + dx * rise / l });
  // Honour a timber span's own axis even on an offset mountain pass.
  const span = (at: Point, dir: number) => {
    const u = Math.cos(bridge ?? 0), v = Math.sin(bridge ?? 0);
    const magnitude = Math.min(12, .61 * l) * Math.sign(u * dx + v * dy) * dir;
    return { x: at.x + u * magnitude, y: at.y + v * magnitude };
  };
  const sign = random() > .5 ? 1 : -1;
  const bow = sign * Math.min(14, l * (.14 + random() * .13));
  const tail = l > 45 && random() < .65 ? -bow * 1.08 : bow * (.36 + random() * .55);
  const first = start ? fan(a, d, start, bow) : 0;
  const last = end ? -fan(d, a, end, -tail) : 0;
  const trials = Math.max(Math.abs(first), Math.abs(last)) > .85 ? [[first, last]] : [];
  // If the middle of the path grazes a third site, redirect one approach
  // first. Throwing away both tangents at once can fold a fork back on itself.
  if (start && end) {
    for (const rise of [6, 11, 17]) {
      for (const delta of [rise, -rise]) trials.push([first + delta, last], [first, last + delta]);
    }
  }
  trials.push([bow, tail], [-bow, -tail]);
  for (const rise of [4, 9, 15, 20, 24]) trials.push([rise, rise], [-rise, -rise]);
  let best = { a, b: a, c: d, d };
  let score = -Infinity;
  const nearby = peaks.filter(p => p !== a && p !== d &&
    length(p, a) + length(p, d) < l + 56);
  for (const [h, k] of trials) {
    const curve = { a, b: start ? control(.3, h) : span(a, 1), c: end ? control(.69, k) : span(d, -1), d };
    let clearance = Infinity;
    for (let i = 1; i < 24; i++) {
      const p = cubic(curve, i / 24);
      clearance = Math.min(clearance, 10 + Math.min(p.x, 200 - p.x, p.y, 126 - p.y));
      for (const n of nearby) clearance = Math.min(clearance, length(p, n));
      if (clearance <= score) break;
    }
    if (clearance > score) { score = clearance; best = curve; }
    if (score >= Math.min(11.9, l * .98)) break;
  }
  return best;
}

function layout(board: BoardSize): Engraving | undefined {
  if (!board.mapId && !board.lesson) return;
  const compact = board.portrait && board.height < 695;
  const key = board.lesson ? 'lesson' : board.mapId + (board.portrait ? compact ? ':compact' : ':scroll' : ':wide');
  const cached = layouts.get(key);
  if (cached) return cached;
  const map = !board.lesson && board.mapId ? rtsMap(board.mapId) : undefined;
  const raw: Record<string, Point> = map ? { ...map.waypoints } : { ...LESSON_PEAKS };
  const points: Record<string, Point> = {};
  const peaks: Point[] = [];
  const nodes = new Map<number, { world: Point; projected: Point }>();
  const edges = new Map<number, Road>();
  const paths: Road[] = [];
  const bridges = new Map<string, number>();
  const links = map?.edges ?? LESSON_ROADS;
  for (const n of map?.nodes ?? []) {
    raw[n.id] = n;
    const roll = inkSeed(board.mapId + ':' + n.id);
    const lift = compact ? .95 : 6.35;
    const depth = board.portrait ? .5 - n.x / RTS_WORLD.width : n.y / RTS_WORLD.height - .5;
    const perspective = compact ? 0 : depth * .102;
    const p = {
      x: clamp(n.x + (roll() * 2 - 1) * lift + (board.portrait ? 0 : (n.x - 100) * perspective), 10, 190),
      y: clamp(n.y + (roll() * 2 - 1) * lift + (board.portrait ? (n.y - 63) * perspective : 0), 10, 116),
    };
    peaks.push(p);
    points[n.id] = p;
  }
  // Repel against other peaks only, before laying the causeways. A fixed
  // sweep order keeps positions stable through captures, resizes and loads.
  for (let pass = 0; pass < 16; pass++) {
    let moved = false;
    for (const [i, p] of peaks.entries()) for (let j = 0; j < i; j++) {
      const q = peaks[j], d = length(p, q);
      if (d >= 22) continue;
      const k = (22.02 - d) / (d * 2);
      const dx = (p.x - q.x) * k, dy = (p.y - q.y) * k;
      p.x = clamp(p.x + dx, 10, 190); p.y = clamp(p.y + dy, 10, 116);
      q.x = clamp(q.x - dx, 10, 190); q.y = clamp(q.y - dy, 10, 116);
      moved = true;
    }
    if (!moved) break;
  }
  if (!map) Object.assign(points, raw);
  for (const { at } of map?.terrain.bridges ?? []) {
    const [a, b] = links.filter(e => e[0] === at || e[1] === at).map(([u, v]) => points[u === at ? v : u]);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    // Swing a whole span clear of a nearby summit (not just the approach).
    // Both adjoining cubics finish tangent to their end of the span.
    const dx = (b.x - a.x) / length(a, b), dy = (b.y - a.y) / length(a, b);
    let best = -Infinity;
    for (const offset of [0, 4, -4, 8, -8, 13, -13, 17, -17]) {
      const candidate = { x: mid.x - dy * offset, y: mid.y + dx * offset };
      const clearance = Math.min(...peaks.map(p => length(p, candidate)),
        ...[...bridges.keys()].map(id => length(points[id], candidate)));
      if (clearance > best) { best = clearance; points[at] = candidate; }
      if (best >= Math.min(16, length(a, b) * .49)) break;
    }
    bridges.set(at, Math.atan2(b.y - a.y, b.x - a.x));
  }
  for (const [id, p] of Object.entries(points)) nodes.set(coordinate(raw[id]), { world: raw[id], projected: p });
  const exits: Partial<Record<string, Point[]>> = {};
  for (const [u, v] of links) {
    if (!bridges.has(u)) (exits[u] ??= []).push(points[v]);
    if (!bridges.has(v)) (exits[v] ??= []).push(points[u]);
  }
  for (const [u, v] of links) {
    const from = raw[u], to = raw[v];
    const curve = bendBetween(points[u], points[v], peaks, inkSeed(key + u + ':' + v), exits[u], exits[v], bridges.get(u) ?? bridges.get(v));
    const road = { ...curve, from, to };
    edges.set(segmentId(from, to), road);
    edges.set(segmentId(to, from), { a: road.d, b: road.c, c: road.b, d: road.a, from: to, to: from });
    paths.push(road);
  }
  const result = { nodes, edges, paths, bridges };
  layouts.set(key, result);
  return result;
}

const project = (board: BoardSize, point: Point) =>
  viewportToStage(board, worldToScreen(point, board.camera ?? overview, mapViewport(board)));

function anchor(board: BoardSize, point: Point) {
  const found = layout(board)?.nodes.get(coordinate(point));
  return found && found.world.x === point.x && found.world.y === point.y ? found.projected : point;
}
function fraction(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
}

export function boardPoint(board: BoardSize, point: Point & { from?: Point | string; to?: Point | string }): Point {
  if (typeof point.from === 'object' && typeof point.to === 'object') {
    return roadPoint(board, point.from, point.to, fraction(point, point.from, point.to));
  }
  return project(board, anchor(board, point));
}

/** Tower shots retain only their world impact. Reattach to the engraved edge
 * when its world segment is identifiable, without changing combat distance. */
export function shotPoint(board: BoardSize, point: Point): Point {
  for (const road of layout(board)?.paths ?? []) {
    const { from, to } = road;
    const t = fraction(point, from, to);
    if (t >= 0 && t <= 1 && Math.abs(point.x - from.x - (to.x - from.x) * t) < 1e-6 &&
      Math.abs(point.y - from.y - (to.y - from.y) * t) < 1e-6) return project(board, cubic(road, t));
  }
  return boardPoint(board, point);
}

export function boardToWorld(board: BoardSize, point: Point): Point {
  const p = screenToWorld(stageToViewport(board, point), board.camera ?? overview, mapViewport(board));
  for (const { world, projected } of layout(board)?.nodes.values() ?? []) {
    if (length(projected, p) < 1e-6) return { x: world.x, y: world.y };
  }
  return p;
}

export function roadPoint(board: BoardSize, from: Point, to: Point, progress: number): Point {
  const curve = layout(board)?.edges.get(segmentId(from, to));
  if (curve) return project(board, cubic(curve, progress));
  // Off-road summons and portals do not add a path to the ground graph.
  const a = anchor(board, from), b = anchor(board, to);
  const t = clamp(progress, 0, 1);
  return project(board, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
}

export function roadPoints(board: BoardSize, path: readonly Point[]): Point[] {
  if (!path.length) return [];
  const points = [boardPoint(board, path[0])];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const curve = layout(board)?.edges.get(segmentId(a, b));
    if (curve) {
      const count = Math.max(12, Math.ceil(length(a, b) * .45));
      for (let j = 1; j <= count; j++) points.push(project(board, cubic(curve, j / count)));
    } else points.push(boardPoint(board, b));
  }
  return points;
}

export function marchPoint(board: BoardSize, army: MarchWave): Point {
  return boardPoint(board, armyPosition(army));
}

export function bridgeAngle(board: BoardSize, id: string): number {
  return (layout(board)?.bridges.get(id) ?? 0) - (board.portrait ? Math.PI / 2 : 0);
}
export function worldScale(board: BoardSize): number {
  const viewport = mapViewport(board);
  const zoom = board.camera?.zoom ?? 1;
  return zoom * Math.min(viewport.width / RTS_WORLD.width, viewport.height / RTS_WORLD.height);
}

export function nodeVisualScale(board: BoardSize): number {
  const zoom = board.camera?.zoom ?? 1;
  if (campaign(board)) return Math.min(1.36, board.scale * (board.portrait ? 1.21 : 1) * Math.pow(zoom, .36), worldScale(board) * .309);
  const scale = board.portrait ? Math.max(board.scale, Math.min(.93, worldScale(board) * .34)) : board.scale;
  return Math.min(1.36, scale * Math.pow(zoom, 0.36));
}

export function tacticalFocusCamera(battle: RtsBattle, board: BoardSize, zoom = 1.42, anchor?: Point): RtsCameraState {
  const viewport = mapViewport(board);
  if (anchor) {
    const p = layout(board)?.nodes.get(coordinate(anchor))?.projected ?? anchor;
    return clampCamera({ cx: p.x, cy: p.y, zoom }, viewport);
  }
  const nodes = Object.values(battle.nodes);
  const friendly = nodes.filter((n) => n.owner === 'player');
  const hq = friendly.find((n) => n.hq) ?? friendly[0];
  if (!hq) return clampCamera({ cx: RTS_WORLD.width * 0.42, cy: RTS_WORLD.height * 0.5, zoom }, viewport);
  const avgX = friendly.reduce((sum, n) => sum + n.x, 0) / friendly.length;
  const avgY = friendly.reduce((sum, n) => sum + n.y, 0) / friendly.length;
  const cx = avgX * 0.62 + RTS_WORLD.width * 0.5 * 0.38;
  const cy = avgY * 0.72 + RTS_WORLD.height * 0.5 * 0.28;
  const camera = clampCamera({ cx, cy, zoom }, viewport);
  // A distant friendly front tower can pull the opening frame so far east
  // that the first drag starts under the troop rail. Only adjust automatic
  // framing; an explicit focus, pan or pinch remains entirely player-led.
  if (!board.portrait && board.width <= 520) {
    const safeX = 5 + 44 + 22 + 4; // rail inset, width, half a node, breathing room
    const focused = { ...board, camera };
    const remaining = safeX - boardPoint(focused, hq).x;
    if (remaining > 0) return clampCamera({ ...camera, cx: camera.cx - remaining / worldScale(focused) }, viewport);
  }
  return camera;
}

export function hitNode(
  nodes: RtsNode[],
  board: BoardSize,
  point: Point,
  radius = Math.max(22, 29 * nodeVisualScale(board)),
  accept?: (node: RtsNode) => boolean,
): RtsNode | undefined {
  let closest: RtsNode | undefined;
  let limit = radius;
  for (const node of nodes) {
    const pos = boardPoint(board, node);
    const distance = Math.hypot(point.x - pos.x, point.y - pos.y);
    if (distance > limit + 1e-7 || (accept && !accept(node))) continue;
    closest = node;
    limit = distance;
  }
  return closest;
}

export function sweptNode(board: BoardSize, node: RtsNode, from: Point, to: Point) {
  const center = boardPoint(board, node);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const projection = dx || dy ? ((center.x - from.x) * dx + (center.y - from.y) * dy) / (dx * dx + dy * dy) : 0;
  const t = Math.min(1, Math.max(0, projection));
  return Math.hypot(center.x - from.x - t * dx, center.y - from.y - t * dy) <= Math.max(19, 25 * nodeVisualScale(board));
}
