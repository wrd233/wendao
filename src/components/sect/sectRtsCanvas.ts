import { clampCamera, fitCamera, screenToWorld, worldToScreen, type RtsCameraState, type RtsViewport } from '../../engine/sectRtsCamera';
import {
  RTS_COMMANDERS,
  RTS_HOLY_DURATION,
  RTS_SECT_SEALS,
  RTS_WORLD,
  rtsMap,
  type RtsMapId,
  type RtsOwner,
  type RtsRatio,
  type RtsRoot,
  type RtsSkill,
  type RtsZoneKind,
} from '../../data/sectRts';
import {
  RTS_EARTH_UPGRADE_MORALE,
  RTS_TARGET_SKILL_SECONDS,
  activeTowerRange,
  armyPosition,
  burnLoss,
  canDispatch,
  canOverrun,
  dispatchCount,
  dispatchRoute,
  marchArrivesWithin,
  nodeCapacity,
  rallyRoute,
  sectSealReady,
  skillReady,
  skillTarget,
  tideBridgeState,
  troopsPastPasses,
  troopsAfterRecall,
  validSkillTarget,
  type RtsBattle,
  type RtsNode,
} from '../../engine/sectRtsEngine';
import { ZONE_META } from './sectRtsPresentation';
import {
  paintArrow, paintAvatar, paintCapture, paintClash, paintCommand, paintFormation, sampleNodeInk, type NodeMotion,
} from './sectRtsInk';

export interface Point { x: number; y: number }
export interface BoardSize { width: number; height: number; scale: number; camera?: RtsCameraState; portrait?: boolean }
export interface DragLine {
  sources: Set<string>;
  point: Point;
  target: string | null;
  lockedAt: number;
}
export type AimSlot = RtsSkill | 'seal';
export interface SkillDrag { slot: AimSlot; point: Point }
export interface SkillImpact { point: Point; color: string; at: number }
export interface SealWave { point: Point; color: string; radius: number; at: number }
export interface SovereignWave { point: Point; at: number }
export interface BattleMotion {
  now: number;
  ripples: Map<string, number>;
  nodes: WeakMap<RtsNode, NodeMotion>;
  impact: SkillImpact | null;
  sealWave: SealWave | null;
  sovereignWave: SovereignWave | null;
  avatarWave?: SovereignWave | null;
  formationWave?: { at: number; color: string } | null;
  eco?: boolean;
  /** The isolated exercise has its own three-peak route graph. */
  edges?: readonly (readonly [string, string])[];
  reduced: boolean;
}

export const RTS_COLORS: Record<RtsOwner, string> = {
  player: '#91e5c4',
  enemy: '#f48e79',
  rival: '#c49bff',
  neutral: '#c3bcab',
};
const TAU = Math.PI * 2;
export const SKILL_COLORS: Record<RtsRoot, string> = {
  fire: '#f48e79',
  metal: '#f6cd86',
  earth: '#e8ba7e',
  water: '#a1dcff',
  wood: '#91e5c4',
};
const SERIF = '"Songti SC", "Noto Serif SC", serif';
const SANS = '"PingFang SC", system-ui, sans-serif';

const leftInset = (board: BoardSize) => board.portrait ? 8 : board.width >= 700 ? board.width * 0.075 : board.width <= 520 ? 54 : 49;
const rightInset = (board: BoardSize) => board.portrait ? 8 : board.width >= 700 ? board.width * 0.075 : 13;
const mapWidth = (board: BoardSize) => Math.max(120, board.width - leftInset(board) - rightInset(board));
// Eight columns become rows; the two command decks need 160 / 162 px.
// Keep at least 44 px between adjacent peaks, even on a 320 × 600 screen.
const mapHeight = (board: BoardSize) => board.portrait
  ? Math.max(8 * 44, board.height - 160 - 162)
  : Math.max(160, board.height - 154, board.height * 0.64);

const overview = fitCamera();

export function mapViewport(board: BoardSize): RtsViewport {
  // Turn the landscape by one quarter on tall phones, never its labels or hit circles.
  // Camera, routing and edge-pan still consume the same landscape coordinates.
  if (board.portrait) return { width: mapHeight(board), height: mapWidth(board) };
  return { width: mapWidth(board), height: mapHeight(board) };
}

export function mapOffset(board: BoardSize): Point {
  const height = mapHeight(board);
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

export function boardPoint(board: BoardSize, point: Point): Point {
  return viewportToStage(board, worldToScreen(point, board.camera ?? overview, mapViewport(board)));
}

export function boardToWorld(board: BoardSize, point: Point): Point {
  return screenToWorld(stageToViewport(board, point), board.camera ?? overview, mapViewport(board));
}

export function worldScale(board: BoardSize): number {
  const viewport = mapViewport(board);
  const zoom = board.camera?.zoom ?? 1;
  return zoom * Math.min(viewport.width / RTS_WORLD.width, viewport.height / RTS_WORLD.height);
}

export function nodeVisualScale(board: BoardSize): number {
  const zoom = board.camera?.zoom ?? 1;
  const scale = board.portrait ? Math.max(board.scale, Math.min(.93, worldScale(board) * .34)) : board.scale;
  return Math.min(1.36, scale * Math.pow(zoom, 0.36));
}

export function tacticalFocusCamera(battle: RtsBattle, board: BoardSize, zoom = 1.42, anchor?: Point): RtsCameraState {
  const viewport = mapViewport(board);
  if (anchor) return clampCamera({ cx: anchor.x, cy: anchor.y, zoom }, viewport);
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

export const displayedTroops = (troops: number) => troops > 0 ? Math.max(1, Math.floor(troops)) : 0;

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
    if (distance >= limit || (accept && !accept(node))) continue;
    closest = node;
    limit = distance;
  }
  return closest;
}

export function magneticDispatchTarget(battle: RtsBattle, board: BoardSize, drag: DragLine) {
  return hitNode(
    Object.values(battle.nodes),
    board,
    drag.point,
    Math.max(32, 42 * nodeVisualScale(board)),
    (node) => [...drag.sources].some((id) => canDispatch(battle, battle.nodes[id], node)),
  );
}

export function validSectSealTarget(battle: RtsBattle, nodeId: string): boolean {
  const node = battle.nodes[nodeId];
  if (!node || !sectSealReady(battle)) return false;
  const targetKind = RTS_SECT_SEALS[battle.sides.player.doctrine].target;
  if (targetKind === 'enemy') return node.owner !== 'neutral' && node.owner !== 'player';
  if (targetKind === 'friendly') return node.owner === 'player';
  return false;
}

export function magneticSkillTarget(battle: RtsBattle, board: BoardSize, { slot, point }: SkillDrag) {
  const snapRadius = Math.max(34, 42 * nodeVisualScale(board));
  if (slot === 'seal') {
    if (!sectSealReady(battle)) return;
    const node = hitNode(Object.values(battle.nodes), board, point, snapRadius, (candidate) => validSectSealTarget(battle, candidate.id));
    if (node) return { id: node.id, position: node };
    return;
  }
  if (!skillReady(battle, slot)) return;
  if (skillTarget(battle, slot) === 'march') {
    let limit = snapRadius;
    let closest: { id: number; position: Point } | undefined;
    for (const army of battle.armies) {
      if (army.side !== 'player' || army.demon || army.troops <= 0) continue;
      const position = armyPosition(army);
      const screen = boardPoint(board, position);
      const distance = Math.hypot(screen.x - point.x, screen.y - point.y);
      if (distance >= limit) continue;
      closest = { id: army.id, position };
      limit = distance;
    }
    return closest;
  }
  const node = hitNode(
    Object.values(battle.nodes),
    board,
    point,
    snapRadius,
    (candidate) => validSkillTarget(battle, slot, candidate.id),
  );
  if (node) return { id: node.id, position: node };
}

function fortressLinkedNodes(battle: RtsBattle, targetId: string): RtsNode[] {
  const graph = battle.routeGraph.neighbors;
  const edges = graph[targetId] ?? [];
  const links = new Set([
    targetId,
    ...edges.flatMap(({ to }) => (battle.nodes[to] ? [to] : (graph[to] ?? []).map((edge) => edge.to))),
  ]);
  return Object.values(battle.nodes).filter((node) => node.owner === 'player' && links.has(node.id));
}

function flankSealSources(battle: RtsBattle, target: RtsNode): RtsNode[] {
  return Object.values(battle.nodes)
    .filter((node) => node.owner === 'player')
    .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))
    .slice(0, RTS_SECT_SEALS.flank.sources);
}

function skillPreview(battle: RtsBattle, slot: AimSlot, id: string | number) {
  if (slot === 'seal') {
    const doctrine = battle.sides.player.doctrine;
    const node = battle.nodes[id as string];
    switch (doctrine) {
      case 'blitz': return `战旗六秒 · 行军快四成，破城强两成半`;
      case 'fortress': {
        const count = fortressLinkedNodes(battle, node.id).length;
        return `${count}座各增六兵 · 护四秒半`;
      }
      case 'flank': {
        const count = flankSealSources(battle, node).length;
        return `${count}路剑影齐发 · 各6兵`;
      }
      case 'arcane': return `冰封三秒半 · 夺三十香火`;
      case 'bloom': return `全营产兵×2 · 召回25%死兵`;
    }
  }
  const { surge, disabled, shield, frozen, growth } = RTS_TARGET_SKILL_SECONDS;
  const node = battle.nodes[id as string];
  switch (battle.sides.player.root) {
    case 'fire':
      if (slot === 'minor') return `疾行破城 · ${surge}秒`;
      if (node.shieldUntil > battle.time) return '金钟免疫';
      return `${displayedTroops(node.troops)} → ${displayedTroops(node.troops - burnLoss(node))} 兵`;
    case 'metal': return `${node.kind === 'tower' ? '停火失防' : '失防'} ${disabled}秒`;
    case 'earth': return slot === 'minor' ? `护身 ${shield}秒`
      : `升至${node.level + 1}阶 · 战意 +${RTS_EARTH_UPGRADE_MORALE}`;
    case 'water': return `冰封 ${frozen}秒`;
    case 'wood': {
      if (slot === 'minor') return `聚兵翻倍 · ${growth}秒`;
      const before = displayedTroops(node.troops);
      const after = displayedTroops(troopsAfterRecall(battle, node));
      return after < before ? `${before} → ${after} 兵` : `+${after - before} 兵`;
    }
  }
}

export function sweptNode(board: BoardSize, node: RtsNode, from: Point, to: Point) {
  const center = boardPoint(board, node);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const projection = dx || dy ? ((center.x - from.x) * dx + (center.y - from.y) * dy) / (dx * dx + dy * dy) : 0;
  const t = Math.min(1, Math.max(0, projection));
  return Math.hypot(center.x - from.x - t * dx, center.y - from.y - t * dy) <= Math.max(19, 25 * nodeVisualScale(board));
}

function line(ctx: CanvasRenderingContext2D, from: Point, to: Point) {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function polyline(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const { x, y } of points.slice(1)) ctx.lineTo(x, y);
  ctx.stroke();
}

function arc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, end = TAU, start = -Math.PI / 2) {
  ctx.beginPath();
  ctx.arc(x, y, radius, start, start + end);
}

function polygon(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function octagonPath(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * (TAU / 8);
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roof(ctx: CanvasRenderingContext2D, width: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(-width, y + 5);
  ctx.quadraticCurveTo(-width * 0.48, y + 5, 0, y - 4);
  ctx.quadraticCurveTo(width * 0.48, y + 5, width, y + 5);
  ctx.quadraticCurveTo(0, y + 9, -width, y + 5);
  ctx.fill();
}

function renderHolyBuilding(ctx: CanvasRenderingContext2D, node: RtsNode, time: number, color: string, reduced: boolean) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#f6cd86';
  ctx.lineWidth = 1.2;
  switch (node.holy) {
    case 'imperial_camp': {
      // Grand triple-tier sanctuary palace breaking above the ring
      roof(ctx, 13, -36);
      roof(ctx, 18, -28);
      roof(ctx, 25, -19);
      ctx.fillRect(-13, -10, 26, 11);
      ctx.fillStyle = '#0f1c1d';
      ctx.fillRect(-3.5, -8, 7, 9);
      ctx.fillStyle = '#f6cd86';
      // Golden celestial finial & twin imperial banners
      polygon(ctx, [[-2, -39], [0, -45], [2, -39]]);
      for (const x of [-16, 16]) {
        polygon(ctx, [[x, -17], [x, -35], [x + Math.sign(x) * 8, -32], [x, -27]]);
      }
      ctx.strokeStyle = '#f6cd86aa';
      ctx.beginPath();
      ctx.moveTo(-22, -14);
      ctx.quadraticCurveTo(0, -10, 22, -14);
      ctx.stroke();
      break;
    }
    case 'slayer_tower': {
      // Towering sword-sanctuary spire piercing past y = -40 with orbiting spirit swords
      polygon(ctx, [[-4, -22], [0, -42], [4, -22]]);
      ctx.fillRect(-4, -24, 8, 26);
      roof(ctx, 10, -28);
      roof(ctx, 14, -19);
      roof(ctx, 19, -9);
      ctx.strokeStyle = '#f6cd86cc';
      ctx.beginPath();
      ctx.ellipse(0, 1, 21, 5, 0, 0, TAU);
      ctx.stroke();
      // Twin orbiting mini spirit swords
      for (const dir of [-1, 1]) {
        const angle = (reduced ? 0.3 : time * 1.8) + (dir < 0 ? Math.PI : 0);
        const sx = Math.cos(angle) * 19;
        const sy = -22 + Math.sin(angle) * 5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#fff0bc';
        polygon(ctx, [[0, -7], [1.8, 0], [0, 3], [-1.8, 0]]);
        ctx.restore();
      }
      break;
    }
    case 'void_forge': {
      // Astral tripod cauldron with floating gold-violet celestial ring
      ctx.save();
      ctx.strokeStyle = '#d7b8ffbb';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -14, 21, 7, reduced ? -0.2 : Math.sin(time * 0.9) * 0.25, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#f5be72';
      ctx.beginPath();
      ctx.ellipse(0, -7, 15, 9, 0, 0, TAU);
      ctx.fill();
      polygon(ctx, [
        [-14, -10], [-20, -17], [-14, -17], [-10, -10], [10, -10], [14, -17], [20, -17], [14, -10],
        [11, 5], [6, 5], [7, -1], [-7, -1], [-6, 5], [-11, 5],
      ]);
      // Astral diamond core & soaring sparks
      ctx.fillStyle = '#fff5cf';
      polygon(ctx, [[0, -13], [4, -7], [0, -2], [-4, -7]]);
      for (let i = 0; i < 5; i++) {
        const phase = ((reduced ? 0.35 : time * 0.9) + i * 0.2) % 1;
        ctx.globalAlpha = 1 - phase;
        ctx.fillStyle = i % 2 === 0 ? '#ffe09b' : '#d6b4ff';
        arc(ctx, (i - 2) * 5 + Math.sin(phase * 5 + i) * 2.5, -16 - phase * 24, 1.7 - phase * 0.7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
}

function renderBuilding(ctx: CanvasRenderingContext2D, node: RtsNode, time: number, color: string, reduced: boolean) {
  if (node.holy) {
    renderHolyBuilding(ctx, node, time, color, reduced);
    return;
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  switch (node.kind) {
    case 'camp':
      if (node.level === 3) roof(ctx, 11, -28);
      if (node.level >= 2) roof(ctx, 14, -21);
      roof(ctx, node.level >= 2 ? 22 : 13, -16);
      ctx.fillRect(-11, -8, 22, 8);
      ctx.fillStyle = '#101b1c';
      ctx.fillRect(-2, -7, 4, 7);
      ctx.fillStyle = color;
      if (node.hq && node.level < 3) polygon(ctx, [[-1, -17], [-1, -27], [7, -25], [-1, -22]]);
      if (node.level === 3) ctx.fillStyle = '#f6cd86';
      if (node.level === 3) for (const x of [-13, 13]) {
        polygon(ctx, [[x, -16], [x, -31], [x + Math.sign(x) * 7, -28], [x, -24]]);
      }
      break;
    case 'tower':
      if (node.level === 1) {
        polygon(ctx, [[-3, 1], [-4, -15], [0, -32], [4, -15], [3, 1]]);
        ctx.fillRect(-10, -5, 20, 2);
      } else {
        polygon(ctx, [[-3, -20], [0, -32], [3, -20]]);
        ctx.fillRect(-3, -22, 6, 24);
        roof(ctx, 8, -23);
        roof(ctx, 11, -15);
        roof(ctx, 15, -6);
        ctx.beginPath();
        ctx.ellipse(0, 1, 18, 4, 0, 0, TAU);
        ctx.stroke();
      }
      break;
    case 'forge':
      ctx.fillStyle = node.owner === 'neutral' ? '#bd8c64' : '#f0ad69';
      ctx.beginPath();
      ctx.ellipse(0, -6, 13, 8, 0, 0, TAU);
      ctx.fill();
      polygon(ctx, [[-12, -9], [-17, -14], [-12, -14], [-8, -9], [8, -9], [12, -14], [17, -14], [12, -9],
        [9, 4], [5, 4], [6, -1], [-6, -1], [-5, 4], [-9, 4]]);
      for (let i = 0; i < 4; i++) {
        const phase = (time * 0.7 + i * 0.25) % 1;
        ctx.globalAlpha = 1 - phase;
        arc(ctx, (i - 1.5) * 4 + 2 * Math.sin(phase * 4), -14 - phase * 20, 1.4 - phase * 0.6);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'shrine':
      ctx.fillRect(-13, -11, 26, 2);
      polygon(ctx, [[-11, -9], [11, -9], [7, -2], [-7, -2]]);
      for (const x of [-6, 0, 6]) ctx.fillRect(x - 1, -3, 2, 6);
      ctx.strokeStyle = node.owner === 'neutral' ? '#a89674' : '#c7e7af';
      ctx.globalAlpha = 0.65;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 4, -11);
        ctx.bezierCurveTo(
          i * 8 + Math.sin(time * 2 + i) * 4,
          -20,
          i * 5 - 6,
          -25,
          i * 6 + Math.sin(time * 2 + i) * 3,
          -31 - (1 - Math.abs(i)) * 4,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    case 'pass':
      ctx.fillRect(-25, -7, 50, 5);
      for (const x of [-25, 20]) ctx.fillRect(x, -12, 5, 6);
      if (node.level === 2) {
        ctx.strokeRect(-19, -17, 38, 18);
        for (const x of [-14, 0, 12]) ctx.fillRect(x, -22, 4, 5);
      }
      polygon(ctx, [[-16, 1], [-16, -14], [-10, -14], [-10, -9], [-4, -9], [-4, -14], [4, -14],
        [4, -9], [10, -9], [10, -14], [16, -14], [16, 1], [4, 1], [4, -4], [-4, -4], [-4, 1]]);
      break;
    case 'portal':
      ctx.save();
      ctx.translate(0, -8);
      ctx.rotate(time * 0.38);
      arc(ctx, 0, 0, 13);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(TAU / 8);
        ctx.fillRect(-2.5, -16, 5, 1);
        ctx.fillRect(-2.5, -18, 5, 1);
      }
      ctx.restore();
      arc(ctx, 0, -8, 5);
      ctx.fill();
      break;
  }
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#10191a';
  ctx.strokeText(text, x, y, maxWidth);
  ctx.fillText(text, x, y, maxWidth);
}

function compactNodeName(node: RtsNode, colSpacing: number): string {
  if (colSpacing >= 83 || node.name.length <= 4 || node.hq) return node.name;
  // Keep the place and building. Only fold the generated grid direction;
  // proper names from special maps must never be cut in the middle.
  return node.name.replace(/^(北麓|北岸|中脉|南岸|南麓)(?:[东西][前内]?|中[西东])/, '$1');
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  node: RtsNode,
  battle: RtsBattle,
  selected: boolean,
  candidate: boolean,
  danger: boolean,
  lockAge: number | null,
  colSpacing: number,
  clearName: boolean,
  motion: BattleMotion,
) {
  const now = battle.time;
  const { x, y } = boardPoint(board, node);
  const { reduced, now: frameTime } = motion;
  const vScale = nodeVisualScale(board);
  const color = RTS_COLORS[node.owner];
  const frozen = node.frozenUntil > now;
  const shielded = node.shieldUntil > now;
  const disabled = node.disabledUntil > now;
  const growing = Math.max(node.growthUntil, node.sealGrowthUntil) > now;
  const blighted = node.blightedUntil > now;
  const radius = (node.holy ? 27 : 20 + node.level * 2);
  const capacity = nodeCapacity(battle, node);
  const full = node.owner === 'player' && (node.kind === 'camp' || node.kind === 'pass') &&
    node.rallyTo === null && node.troops >= capacity * 0.9;
  const timing = sampleNodeInk(motion, node, capacity, displayedTroops(node.troops));
  const hitAge = (frameTime - timing.hitAt) / 340;
  const capture = (frameTime - timing.captureAt) / 850;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(vScale, vScale);
  if (motion.formationWave && node.owner === 'player') {
    paintFormation(ctx, (frameTime - motion.formationWave.at) / 820, radius, motion.formationWave.color, motion);
  }
  paintCapture(ctx, capture, radius, color, motion);
  paintCommand(ctx, (frameTime - (motion.ripples.get(node.id) ?? -Infinity)) / 460, radius, motion);
  if (!reduced && hitAge >= 0 && hitAge < .5) {
    const impulse = (1 - hitAge * 2) ** 2;
    ctx.translate(2.8 * impulse * Math.sin(hitAge * 42), -.9 * impulse);
    const punch = 1 - .11 * impulse * Math.cos(hitAge * TAU * 2);
    ctx.scale(punch, punch);
  }
  const recoil = (frameTime - timing.launchAt) / 100;
  if (!reduced && recoil < 1) {
    const shrink = 1 - 0.07 * (1 - recoil) ** 2;
    ctx.scale(shrink, shrink);
  }
  const lightTime = reduced ? 0 : frameTime / 1000;

  if (node.holy) {
    const holyGlow = ctx.createRadialGradient(0, -6, 8, 0, -6, 46);
    holyGlow.addColorStop(0, '#f6cd8666');
    holyGlow.addColorStop(0.6, color + '28');
    holyGlow.addColorStop(1, '#f6cd8600');
    ctx.fillStyle = holyGlow;
    ctx.fillRect(-48, -52, 96, 96);
    arc(ctx, 0, 0, radius + 5);
    ctx.strokeStyle = '#f6cd86a6';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.save();
    ctx.rotate(reduced ? 0 : lightTime * 0.35);
    ctx.strokeStyle = '#f6cd8670';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      arc(ctx, 0, 0, radius + 8.5, 0.45, -0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (node.kind === 'forge') {
    const flame = ctx.createRadialGradient(0, -8, 3, 0, -8, node.holy ? 45 : 39);
    flame.addColorStop(0, node.holy ? '#ffcf76c0' : '#f6a159a8');
    flame.addColorStop(1, '#f6a15900');
    ctx.globalAlpha = (node.owner === 'neutral' ? 0.27 : 0.56) * (0.75 + 0.25 * Math.cos(lightTime * TAU / 1.8));
    ctx.fillStyle = flame;
    ctx.fillRect(-45, -52, 90, 90);
    ctx.globalAlpha = 1;
  }
  const ink = ctx.createRadialGradient(0, 0, 14, 0, 0, 39);
  ink.addColorStop(0, color + (selected || candidate ? '62' : node.owner === 'neutral' ? '18' : '27'));
  ink.addColorStop(1, color + '00');
  ctx.fillStyle = ink;
  ctx.fillRect(-40, -40, 80, 80);
  arc(ctx, 0, 0, radius);
  ctx.fillStyle = node.holy ? '#142122' : '#101b1c';
  ctx.fill();
  ctx.strokeStyle = node.holy ? '#f6cd8696' : color + '58';
  ctx.lineWidth = node.holy ? 1.5 : 1;
  ctx.stroke();
  // The bright ring reacts first; the second ring carries the old level away.
  arc(ctx, 0, 0, radius + 1, TAU * timing.trail);
  ctx.strokeStyle = capture < 1 ? RTS_COLORS[node.previousOwner] + 'b8' : '#f9d49cb0';
  ctx.lineWidth = 4;
  ctx.stroke();
  arc(ctx, 0, 0, radius + 1, TAU * timing.front);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (full) {
    arc(ctx, 0, 0, radius + 5);
    ctx.strokeStyle = '#f6cd86';
    ctx.globalAlpha = 0.48 + 0.26 * Math.cos(lightTime * TAU / 1.8);
    ctx.shadowColor = '#f6cd86';
    ctx.shadowBlur = 8 * vScale;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  if (danger) {
    ctx.strokeStyle = '#f48e79';
    ctx.globalAlpha = 0.68 + 0.28 * Math.cos(lightTime * 8);
    ctx.lineWidth = 2.6;
    for (const angle of [-2.8, 0.35]) {
      arc(ctx, 0, 0, radius + 9, 1.65, angle);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (shielded || growing || selected || candidate || lockAge !== null) {
    const snap = lockAge === null ? 1 : reduced ? 1.1 : 1 + 0.1 * (1 - Math.max(0, 1 - lockAge / 120) ** 3);
    arc(ctx, 0, 0, (radius + 5) * snap);
    ctx.strokeStyle = shielded ? '#fad888' : lockAge !== null ? '#a4ffdb' : growing ? '#adefc8' : color;
    ctx.setLineDash(!selected && !shielded && lockAge === null ? [2, 4] : []);
    ctx.lineWidth = shielded || selected || lockAge !== null ? 2 : 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const upgradeAge = (now - node.lastUpgradeAt) / 0.58;
  if (upgradeAge < 1) {
    arc(ctx, 0, 0, 30 + (reduced ? 0 : 22 * upgradeAge));
    ctx.globalAlpha = 1 - upgradeAge;
    ctx.strokeStyle = '#ffda8c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  renderBuilding(ctx, node, lightTime, frozen ? '#caedff' : color, reduced);
  paintClash(ctx, hitAge, radius, motion);

  if (blighted) {
    ctx.save();
    arc(ctx, 0, 0, radius + 3);
    ctx.strokeStyle = '#9279d8cc';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a48ee6bb';
    for (let i = 0; i < 3; i++) {
      const phase = ((reduced ? 0.4 : lightTime * 0.75) + i * 0.33) % 1;
      const bx = (i - 1) * 11;
      const by = -14 + phase * 22;
      ctx.globalAlpha = (1 - phase) * 0.85;
      arc(ctx, bx, by, 1.6);
      ctx.fill();
    }
    ctx.restore();
  }
  if (disabled) {
    ctx.strokeStyle = '#ffc18e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(19, -24);
    ctx.lineTo(12, -11);
    ctx.lineTo(18, -7);
    ctx.lineTo(7, 4);
    ctx.stroke();
  }
  if (frozen) {
    const points = Array.from({ length: 6 }, (_, i) => [34 * Math.sin(i * TAU / 6), -34 * Math.cos(i * TAU / 6)] as [number, number]);
    ctx.fillStyle = '#77cafa35';
    ctx.strokeStyle = '#a9e2ffcc';
    ctx.lineWidth = 1.2;
    polygon(ctx, points);
    ctx.stroke();
    for (const [px, py] of points) line(ctx, { x: px * 0.76, y: py * 0.76 }, { x: px, y: py });
  }
  if (node.reforge) {
    const ratio = Math.min(1, Math.max(0, (now - node.reforge.start) / (node.reforge.end - node.reforge.start)));
    arc(ctx, 0, 0, radius + 8, TAU * 0.28, reduced ? 0 : now * 11);
    ctx.strokeStyle = '#f4ca7e70';
    ctx.lineWidth = 4;
    ctx.stroke();
    arc(ctx, 0, 0, radius + 11, TAU * ratio);
    ctx.strokeStyle = '#f4ca7e';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (node.holyRite) {
    const ratio = Math.min(1, Math.max(0, 1 - (node.holyRite.end - now) / RTS_HOLY_DURATION));
    arc(ctx, 0, 0, radius + 9, TAU * 0.36, reduced ? 0 : -now * 9);
    ctx.strokeStyle = '#fff0b888';
    ctx.lineWidth = 4;
    ctx.stroke();
    arc(ctx, 0, 0, radius + 13, TAU * ratio);
    ctx.strokeStyle = '#ffd97e';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.fillStyle = node.holy ? '#ffe59c' : '#f2ca82';
  if (node.holy) {
    ctx.font = `700 9px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    label(ctx, '圣', 0, radius + 6);
  } else {
    for (let i = 0; i < node.level; i++) {
      arc(ctx, (i - (node.level - 1) / 2) * 6, radius + 6, 1.65);
      ctx.fill();
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(15, 12 / vScale)}px ${SANS}`;
  ctx.fillStyle = '#faf0d9';
  ctx.fillText(String(displayedTroops(node.troops)), 0, 12);

  if (clearName) { ctx.restore(); return; }
  const emphasize = selected || lockAge !== null || node.hq || !!node.holy || !!motion.edges;
  const displayName = compactNodeName(node, colSpacing);
  const labelSize = colSpacing < 58 && !emphasize ? 10 : colSpacing < 78 && !emphasize ? 10.8 : 12;
  ctx.font = `600 ${Math.max(labelSize, (emphasize ? 11.5 : 10) / vScale)}px ${SERIF}`;
  ctx.fillStyle = color;
  if (!emphasize && colSpacing < 62 && node.owner === 'neutral') ctx.globalAlpha = 0.78;
  label(ctx, displayName, 0, radius + 17, (motion.edges ? 80 : Math.max(38, colSpacing - 4)) / vScale);
  ctx.restore();
}

function swordArc(ctx: CanvasRenderingContext2D, color: string, start: Point, end: Point) {
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(
    (start.x + end.x) / 2 - (end.y - start.y) * 0.16,
    (start.y + end.y) / 2 + (end.x - start.x) * 0.16,
    end.x,
    end.y,
  );
  ctx.strokeStyle = color + '92';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#fff0bd';
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function offsetTerrain(points: Point[], offset: (index: number) => number): Point[] {
  return points.map((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(i + 1, points.length - 1)];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const len = Math.hypot(dx, dy) || 1;
    const scale = offset(i) / len;
    return { x: point.x - dy * scale, y: point.y + dx * scale };
  });
}

function riverCurve(points: Point[]): Point[] {
  const curve = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1];
    const end = points[i];
    const before = points[Math.max(0, i - 2)];
    const after = points[Math.min(i + 1, points.length - 1)];
    for (let step = 1; step <= 10; step++) {
      const t = step / 10;
      const a = 1 - t;
      curve.push({
        x: a ** 3 * start.x + 3 * a * a * t * (start.x + (end.x - before.x) / 6) +
          3 * a * t * t * (end.x - (after.x - start.x) / 6) + t ** 3 * end.x,
        y: a ** 3 * start.y + 3 * a * a * t * (start.y + (end.y - before.y) / 6) +
          3 * a * t * t * (end.y - (after.y - start.y) / 6) + t ** 3 * end.y,
      });
    }
  }
  return curve;
}

function fillTerrainBand(ctx: CanvasRenderingContext2D, points: Point[], left: (i: number) => number, right: (i: number) => number) {
  const banks = [...offsetTerrain(points, left), ...offsetTerrain(points, right).reverse()];
  polygon(ctx, banks.map(({ x, y }) => [x, y]));
}

const ZONE_WASH: Record<RtsZoneKind, { inner: string; mid: string; rim: string }> = {
  fire_vein: { inner: '#d45a3832', mid: '#c44b2c1a', rim: '#f48e7946' },
  frost_mist: { inner: '#62b8df2e', mid: '#4b98bf18', rim: '#8fd7f442' },
  metal_vein: { inner: '#d9bc6b2c', mid: '#bfa25416', rim: '#ebd49444' },
  fertile_soil: { inner: '#56b8802a', mid: '#3f966416', rim: '#82daa642' },
  thunder_ridge: { inner: '#9573de32', mid: '#6e4fb81a', rim: '#c49bff4c' },
};

export function drawSectRtsTerrain(ctx: CanvasRenderingContext2D, board: BoardSize, mapId: RtsMapId, lesson = false) {
  const { terrain, mutators } = rtsMap(mapId);
  ctx.clearRect(0, 0, board.width, board.height);
  if (lesson) {
    // The tutorial has no campaign ford. A ribbon of drifting mountain mist
    // takes its place; no phantom bridge, cliff or strategic zone on this map.
    ctx.save();
    ctx.scale(board.width, board.height);
    const mist = ctx.createLinearGradient(0, 0, 1, 0);
    mist.addColorStop(0, '#bfe3da00');
    mist.addColorStop(.25, '#bfe3da09');
    mist.addColorStop(.61, '#bfe3da12');
    mist.addColorStop(1, '#bfe3da00');
    ctx.fillStyle = mist;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, .55);
      ctx.bezierCurveTo(.25, .62, .6, .36, 1, .43);
      ctx.bezierCurveTo(.62, .37 + i * .015, .24, .67 - i * .02, 0, .55);
      ctx.fill();
      ctx.translate(0, .046);
    }
    ctx.restore();
    return;
  }
  const spread = Math.min(1.6, Math.max(0.62, board.width / 670)) * Math.pow(board.camera?.zoom ?? 1, 0.55);
  const wScale = worldScale(board);
  ctx.save();

  // 1. Terrain ink-wash zones (5 elemental zones)
  for (const zone of mutators?.zones ?? []) {
    const center = boardPoint(board, zone);
    const rx = (board.portrait ? zone.ry : zone.rx) * wScale;
    const ry = (board.portrait ? zone.rx : zone.ry) * wScale;
    const palette = ZONE_WASH[zone.kind];
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(1, ry / (rx || 1));
    const wash = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    wash.addColorStop(0, palette.inner);
    wash.addColorStop(0.68, palette.mid);
    wash.addColorStop(1, '#00000000');
    ctx.fillStyle = wash;
    arc(ctx, 0, 0, rx);
    ctx.fill();
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([7, 7]);
    arc(ctx, 0, 0, rx * 0.96);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Subtle zone watermark seal at top edge of the zone
    ctx.save();
    ctx.font = `600 ${Math.max(10, 11 * board.scale)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ZONE_META[zone.kind].color + '88';
    ctx.fillText(ZONE_META[zone.kind].shortTag, center.x, center.y - ry * 0.84);
    ctx.restore();
  }

  for (const river of terrain.rivers ?? []) {
    const curve = riverCurve(river.map(([x, y]) => boardPoint(board, { x, y })));
    const first = curve[0];
    const last = curve[curve.length - 1];
    const wash = (color: string) => {
      const gradient = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
      gradient.addColorStop(0, color.slice(0, 7) + '00');
      gradient.addColorStop(.34, color);
      gradient.addColorStop(.66, color);
      gradient.addColorStop(1, color.slice(0, 7) + '00');
      return gradient;
    };
    const width = (i: number, shift = 0) => Math.sin(Math.PI * i / (curve.length - 1)) ** .46 *
      (1 + .16 * Math.sin((i + shift) * .28) + .11 * Math.cos((i + shift) * .64));
    ctx.shadowBlur = 15 * spread;
    ctx.shadowColor = '#091a2166';
    ctx.fillStyle = wash('#121d2545');
    fillTerrainBand(ctx, curve, (i) => -20 * spread * width(i), (i) => 22 * spread * width(i));
    ctx.shadowBlur = 0;
    for (const [left, right, color] of [[-16, 17, '#15282e76'], [-12, 13, '#364f5287'], [-7, 9, '#53707135']] as const) {
      ctx.fillStyle = wash(color);
      fillTerrainBand(ctx, curve, (i) => left * spread * width(i), (i) => right * spread * width(i, 4));
    }
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = wash('#b2b4a33c');
    ctx.setLineDash([6, 13, 2, 17]);
    polyline(ctx, offsetTerrain(curve, (i) => spread * (3 + Math.sin(i * 0.42) * 1.6)));
    ctx.strokeStyle = wash('#a6a99729');
    ctx.lineDashOffset = 11;
    polyline(ctx, offsetTerrain(curve, (i) => spread * (-7 + Math.cos(i * 0.34) * 1.8)));
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
  if (mapId === 'broken_tide') {
    const fogDepth = Math.min(180, board.height * 0.23);
    const fog = ctx.createLinearGradient(0, 0, 0, fogDepth);
    fog.addColorStop(0, '#000f');
    fog.addColorStop(0.24, '#000b');
    fog.addColorStop(1, '#0000');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, board.width, fogDepth);
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const cliff of terrain.cliffs ?? []) {
    const spine = cliff.map(([x, y]) => boardPoint(board, { x, y }));
    const facets = [spine[0]];
    for (let i = 1; i < spine.length; i++) {
      const from = spine[i - 1];
      const to = spine[i];
      const facetsPerEdge = 3;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy) || 1;
      const scale = spread / len;
      for (let step = 1; step <= facetsPerEdge; step++) {
        const t = step / facetsPerEdge;
        const fault = step === facetsPerEdge ? 0 : (step === 1 ? -4 : 5) * scale;
        facets.push({ x: from.x + dx * t - dy * fault, y: from.y + dy * t + dx * fault });
      }
    }
    const taper = (i: number) => i === 0 || i === facets.length - 1 ? 0.15 : 1;
    const left = (i: number) => -spread * (i % 3 === 1 ? 12 : 6) * taper(i);
    const right = (i: number) => spread * (i % 3 === 2 ? 18 : 11) * taper(i);
    ctx.shadowBlur = 12 * spread;
    ctx.shadowColor = '#070e135d';
    ctx.fillStyle = '#0b1116d6';
    fillTerrainBand(ctx, facets, left, right);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#56605533';
    fillTerrainBand(ctx, facets, left, (i) => right(i) * 0.08);
    ctx.lineJoin = 'bevel';
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#c1b38d55';
    polyline(ctx, offsetTerrain(facets, (i) => left(i) * 0.67));
    ctx.strokeStyle = '#ad9e7e3d';
    polyline(ctx, offsetTerrain(facets, (i) => right(i) * 0.59));
  }
  ctx.restore();
}

function drawZoneWeatherFx(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  battle: RtsBattle,
  nodes: RtsNode[],
  motion: BattleMotion,
) {
  const zones = rtsMap(battle.mapId).mutators?.zones ?? [];
  if (!zones.length) return;
  const wScale = worldScale(board);
  const vScale = nodeVisualScale(board);
  const t = motion.reduced ? 0 : motion.now / 1000;

  for (const zone of zones) {
    const center = boardPoint(board, zone);
    const rx = (board.portrait ? zone.ry : zone.rx) * wScale;
    const ry = (board.portrait ? zone.rx : zone.ry) * wScale;

    if (!motion.reduced) {
      ctx.save();
      if (zone.kind === 'fire_vein') {
        ctx.fillStyle = '#ff9a6b';
        for (let i = 0; i < 6; i++) {
          const p = (t * 0.32 + i * 0.17) % 1;
          const angle = i * 1.15;
          const px = center.x + Math.cos(angle) * rx * 0.65;
          const py = center.y + Math.sin(angle) * ry * 0.55 - p * 18;
          ctx.globalAlpha = (1 - p) * 0.55;
          arc(ctx, px, py, 1.5 * vScale);
          ctx.fill();
        }
      } else if (zone.kind === 'frost_mist') {
        ctx.strokeStyle = '#a6e0ff45';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) {
          const drift = Math.sin(t * 0.6 + i * 2.1) * 12;
          const my = center.y + (i - 1) * ry * 0.42;
          ctx.beginPath();
          ctx.moveTo(center.x - rx * 0.45 + drift, my);
          ctx.quadraticCurveTo(center.x + drift, my - 7, center.x + rx * 0.45 + drift, my + 2);
          ctx.stroke();
        }
      } else if (zone.kind === 'metal_vein') {
        ctx.strokeStyle = '#f8e3a055';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          const flash = Math.max(0, Math.sin(t * 1.9 + i * 1.7));
          if (flash < 0.5) continue;
          ctx.globalAlpha = (flash - 0.5) * 1.1;
          const px = center.x + Math.cos(i * 1.6) * rx * 0.52;
          const py = center.y + Math.sin(i * 2.1) * ry * 0.45;
          line(ctx, { x: px - 6, y: py + 6 }, { x: px + 6, y: py - 6 });
        }
      } else if (zone.kind === 'fertile_soil') {
        ctx.fillStyle = '#92eab6';
        for (let i = 0; i < 5; i++) {
          const p = (t * 0.25 + i * 0.21) % 1;
          const px = center.x + Math.cos(i * 1.3 + t * 0.3) * rx * 0.58;
          const py = center.y + Math.sin(i * 1.8) * ry * 0.48 - p * 14;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.45;
          arc(ctx, px, py, 1.8 * vScale);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (zone.kind === 'thunder_ridge') {
      const target = nodes
        .filter((node) => ((node.x - zone.x) / zone.rx) ** 2 + ((node.y - zone.y) / zone.ry) ** 2 <= 1)
        .sort((a, b) => b.troops - a.troops)[0];
      if (!target) continue;
      const rem = 28 - (battle.time % 28);
      if (battle.time > 0 && rem <= 5) {
        const pos = boardPoint(board, target);
        const pulse = motion.reduced ? 0.85 : 0.65 + 0.35 * Math.sin(t * 14);
        ctx.save();
        ctx.strokeStyle = '#d3b2ff';
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = pulse;
        ctx.setLineDash([4, 4]);
        arc(ctx, pos.x, pos.y, 33 * vScale);
        ctx.stroke();
        ctx.setLineDash([]);
        arc(ctx, pos.x, pos.y, 37 * vScale, TAU * (rem / 5));
        ctx.strokeStyle = '#ffda8c';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        microBadge(ctx, pos.x, pos.y - 42 * vScale, `劫雷 ${Math.ceil(rem)}秒`, '#e2ccff', '#281d3fe8');
      }
    }
  }
}

function microBadge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, bg: string) {
  ctx.save();
  ctx.font = `700 10.5px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 12;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 8.5, w, 17, 8.5);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = color + '88';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawBridges(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  map: ReturnType<typeof rtsMap>,
  battle: RtsBattle,
  motion: BattleMotion,
) {
  const vScale = nodeVisualScale(board);
  const tideList = map.mutators?.tideBridges ?? [];
  const t = motion.reduced ? 0 : motion.now / 1000;

  for (const { at, angle } of map.terrain.bridges ?? []) {
    const point = boardPoint(board, map.waypoints[at]);
    const tide = tideList.find((entry) => entry.waypointId === at);
    const state = tide ? tideBridgeState(battle, at) : 'open';

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate((angle - (board.portrait ? 90 : 0)) * Math.PI / 180);
    ctx.scale(vScale, vScale);

    if (state === 'closed') {
      // Submerged bridge with foaming ink tide waves
      ctx.fillStyle = '#1b3d4a99';
      ctx.fillRect(-16, -3, 32, 6);
      ctx.strokeStyle = '#7cd2eecc';
      ctx.lineWidth = 1.6;
      for (const offset of [-6, 0, 6]) {
        const shift = motion.reduced ? 0 : Math.sin(t * 4 + offset) * 2.5;
        ctx.beginPath();
        ctx.moveTo(-18, offset + shift);
        ctx.quadraticCurveTo(-6, offset - 4 + shift, 6, offset + 2 + shift);
        ctx.quadraticCurveTo(14, offset + 5 + shift, 19, offset - 1 + shift);
        ctx.stroke();
      }
      // Subtle cinnabar-frost cross seal
      ctx.strokeStyle = '#c8f1ffbb';
      ctx.lineWidth = 1.4;
      line(ctx, { x: -7, y: -7 }, { x: 7, y: 7 });
      line(ctx, { x: 7, y: -7 }, { x: -7, y: 7 });
    } else {
      ctx.fillStyle = state === 'warning' ? '#2c4a52' : '#423d2e';
      ctx.fillRect(-16, -3, 32, 6);
      ctx.strokeStyle = state === 'warning' ? '#9be4ffcc' : tide ? '#9bc7c9b0' : '#dcc48c9c';
      ctx.lineWidth = state === 'warning' ? 1.4 : 1;
      for (const y of [-3, 3]) line(ctx, { x: -17, y }, { x: 17, y });
      for (const x of [-14, -7, 0, 7, 14]) line(ctx, { x, y: -3 }, { x, y: 3 });

      if (state === 'warning') {
        ctx.strokeStyle = '#b4ecffaa';
        ctx.lineWidth = 1.2;
        const ripple = motion.reduced ? 0 : Math.sin(t * 7) * 2;
        for (const side of [-8, 8]) {
          ctx.beginPath();
          ctx.moveTo(-15, side + ripple);
          ctx.quadraticCurveTo(0, side - Math.sign(side) * 3 + ripple, 15, side + ripple);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    if (tide && (state === 'warning' || state === 'closed')) {
      const cycle = tide.openSec + tide.closedSec;
      const phase = (battle.time + (tide.phaseOffset ?? 0)) % cycle;
      const secLeft = state === 'warning' ? Math.ceil(tide.openSec - phase) : Math.ceil(cycle - phase);
      microBadge(
        ctx,
        point.x,
        point.y - 18 * vScale,
        state === 'warning' ? `涨潮 ${secLeft}秒` : `封潮 ${secLeft}秒`,
        state === 'warning' ? '#d4f5ff' : '#8fd7f4',
        state === 'warning' ? '#12313ee8' : '#0b2029ee',
      );
    }
  }
}

function drawSpiritSurges(ctx: CanvasRenderingContext2D, board: BoardSize, battle: RtsBattle, motion: BattleMotion) {
  const surges = rtsMap(battle.mapId).mutators?.spiritSurges ?? [];
  if (!surges.length) return;
  const vScale = nodeVisualScale(board);
  const t = motion.reduced ? 0 : motion.now / 1000;

  for (const surge of surges) {
    const rem = surge.intervalSec - (battle.time % surge.intervalSec);
    const warning = battle.time > 0 && rem <= surge.warnSec;
    for (const id of surge.nodeIds) {
      const node = battle.nodes[id];
      if (!node) continue;
      const active = (battle.activeSurges[id] ?? 0) > battle.time;
      if (!warning && !active) continue;
      const pos = boardPoint(board, node);

      ctx.save();
      if (warning) {
        // 6s Golden light pillar warning
        const grad = ctx.createLinearGradient(pos.x, pos.y, pos.x, pos.y - 88 * vScale);
        grad.addColorStop(0, '#f6cd86a8');
        grad.addColorStop(0.5, '#f6cd8642');
        grad.addColorStop(1, '#f6cd8600');
        ctx.fillStyle = grad;
        ctx.fillRect(pos.x - 10 * vScale, pos.y - 88 * vScale, 20 * vScale, 88 * vScale);
        ctx.strokeStyle = '#ffe59c';
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = motion.reduced ? 0.85 : 0.65 + 0.35 * Math.sin(t * 7);
        arc(ctx, pos.x, pos.y, (32 + (rem / surge.warnSec) * 14) * vScale);
        ctx.stroke();
        ctx.restore();
        microBadge(ctx, pos.x, pos.y - 44 * vScale, `灵泉 ${Math.ceil(rem)}秒`, '#ffe6a6', '#2a2214ee');
      } else if (active) {
        // Active spring fountain ripples
        for (let i = 0; i < 2; i++) {
          const phase = ((motion.reduced ? 0.35 : t * 0.9) + i * 0.5) % 1;
          ctx.strokeStyle = '#ffe399';
          ctx.lineWidth = 2.2 * (1 - phase);
          ctx.globalAlpha = (1 - phase) * 0.9;
          arc(ctx, pos.x, pos.y, (24 + phase * 34) * vScale);
          ctx.stroke();
        }
        ctx.restore();
        microBadge(ctx, pos.x, pos.y - 44 * vScale, '灵泉涌出', '#fff0be', '#362912f0');
      }
    }
  }
}

function drawDemonNests(ctx: CanvasRenderingContext2D, board: BoardSize, battle: RtsBattle, motion: BattleMotion) {
  const nests = rtsMap(battle.mapId).mutators?.demonNests ?? [];
  if (!nests.length) return;
  const vScale = nodeVisualScale(board);
  const t = motion.reduced ? 0 : motion.now / 1000;

  for (const nest of nests) {
    const pos = boardPoint(board, nest);
    const charge = (battle.time % nest.intervalSec) / nest.intervalSec;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(vScale, vScale);

    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 38);
    aura.addColorStop(0, '#9a54e880');
    aura.addColorStop(0.55, '#d6455d30');
    aura.addColorStop(1, '#00000000');
    ctx.fillStyle = aura;
    arc(ctx, 0, 0, 38);
    ctx.fill();

    // Jagged dark abyss crater
    ctx.fillStyle = '#130c1c';
    ctx.strokeStyle = '#b47bff88';
    ctx.lineWidth = 1.5;
    arc(ctx, 0, 0, 17);
    ctx.fill();
    ctx.stroke();

    // Spinning cursed rune spikes
    ctx.save();
    ctx.rotate(motion.reduced ? 0 : -t * 0.7);
    ctx.fillStyle = '#c88dff';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      polygon(ctx, [[-2.4, -15], [0, -23], [2.4, -15]]);
    }
    ctx.restore();

    // Demon eye core
    ctx.fillStyle = '#ff5e73';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 3.8, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#16081a';
    ctx.fillRect(-1.2, -3.5, 2.4, 7);

    // 42s spawn charge ring
    arc(ctx, 0, 0, 22, TAU * charge);
    ctx.strokeStyle = charge > 0.85 ? '#ff6978' : '#b783f7aa';
    ctx.lineWidth = charge > 0.85 ? 2.4 : 1.5;
    ctx.stroke();

    ctx.font = `600 10.5px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d7b2ff';
    label(ctx, '煞渊妖巢', 0, 31);
    ctx.restore();
  }
}

function drawWarBanners(ctx: CanvasRenderingContext2D, board: BoardSize, battle: RtsBattle, motion: BattleMotion) {
  const wScale = worldScale(board);
  const vScale = nodeVisualScale(board);
  const t = motion.reduced ? 0 : motion.now / 1000;

  for (const side of battle.activeSides) {
    const banner = battle.sides[side].warBanner;
    if (!banner || banner.until <= battle.time) continue;
    const pos = boardPoint(board, banner);
    const radius = RTS_SECT_SEALS.blitz.radius * wScale;
    const color = side === 'player' ? '#f6cd86' : RTS_COLORS[side];

    ctx.save();
    const grad = ctx.createRadialGradient(pos.x, pos.y, radius * 0.1, pos.x, pos.y, radius);
    grad.addColorStop(0, color + '28');
    grad.addColorStop(0.75, color + '12');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    arc(ctx, pos.x, pos.y, radius);
    ctx.fill();

    ctx.strokeStyle = color + '99';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = motion.reduced ? 0 : -t * 16;
    arc(ctx, pos.x, pos.y, radius);
    ctx.stroke();
    ctx.setLineDash([]);

    // Planted battle standard pole
    ctx.translate(pos.x, pos.y);
    ctx.scale(vScale, vScale);
    ctx.fillStyle = color;
    ctx.fillRect(-1.5, -24, 3, 24);
    polygon(ctx, [[1.5, -24], [15, -18], [1.5, -12]]);
    ctx.restore();
  }
}

function drawFirstDrag(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  battle: RtsBattle,
  nodes: RtsNode[],
  home: RtsNode,
  time: number,
  reducedMotion: boolean,
) {
  // Specialized dual-sweep guide for Drill 1 《双翼合围》
  if (battle.drill?.mapId === 'drill_flank' && battle.nodes.left && battle.nodes.right && battle.nodes.goal) {
    const p1 = boardPoint(board, battle.nodes.left);
    const p2 = boardPoint(board, battle.nodes.right);
    const p3 = boardPoint(board, battle.nodes.goal);
    ctx.save();
    ctx.globalAlpha = reducedMotion ? 0.85 : 0.72 + Math.sin(time / 360) * 0.18;
    ctx.strokeStyle = '#ffdf9c';
    ctx.shadowColor = '#f6cd86';
    ctx.shadowBlur = 9;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = reducedMotion ? 0 : -time / 35;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo((p1.x + p2.x) / 2 - 14, (p1.y + p2.y) / 2, p2.x, p2.y);
    ctx.quadraticCurveTo((p2.x + p3.x) / 2, (p2.y + p3.y) / 2 + 12, p3.x, p3.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    const midX = (p1.x + p3.x) / 2;
    const midY = Math.min(p1.y, p3.y) - 34;
    microBadge(ctx, midX, Math.max(76, midY), '按住左营滑过右营，一笔拖向敌关', '#ffdf9c', '#231e14f2');
    ctx.restore();
    return;
  }

  const from = boardPoint(board, home);
  const target = nodes.filter(({ owner, kind }) => owner === 'neutral' && kind === 'camp')
    .map((node) => boardPoint(board, node))
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
  if (!target) return;
  const x = (from.x + target.x) / 2;
  const y = (from.y + target.y) / 2;
  const bend = 27;
  ctx.save();
  ctx.globalAlpha = reducedMotion ? 0.82 : 0.73 + Math.sin(time / 390) * 0.16;
  ctx.strokeStyle = '#cbfce5';
  ctx.shadowColor = '#a3f4cb';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(x + bend, y, target.x, target.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  const text = '按住拖向目标出兵';
  ctx.font = `600 ${board.width <= 520 ? 11 : 13}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 18;
  const pillX = Math.min(board.width - width / 2 - 12, x + bend / 2 + width / 2 + 9);
  ctx.beginPath();
  ctx.roundRect(pillX - width / 2, y - 11, width, 22, 11);
  ctx.fillStyle = '#142822';
  ctx.fill();
  ctx.strokeStyle = '#79bd9a';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e1f5e6';
  ctx.fillText(text, pillX, y + 1);
  ctx.restore();
}

interface TowerReach extends Point { rx: number; ry: number }

function drawPreviewPath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  danger: TowerReach[],
  color: string,
  dash: number[],
  offset: number,
) {
  ctx.lineWidth = 2.3;
  if (danger.length === 0) {
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = offset;
    polyline(ctx, points);
  } else {
    let traveled = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const dx = (b.x - a.x) / 8;
      const dy = (b.y - a.y) / 8;
      const length = Math.hypot(dx, dy);
      for (let cut = 0; cut < 8; cut++) {
        const from = { x: a.x + dx * cut, y: a.y + dy * cut };
        const to = { x: from.x + dx, y: from.y + dy };
        const midX = from.x + dx / 2;
        const midY = from.y + dy / 2;
        const exposed = danger.some(({ x, y, rx, ry }) => ((midX - x) / rx) ** 2 + ((midY - y) / ry) ** 2 <= 1);
        ctx.strokeStyle = exposed ? '#f48e79d8' : color;
        ctx.setLineDash(exposed ? [4, 4] : dash);
        ctx.lineDashOffset = offset + traveled;
        line(ctx, from, to);
        traveled += length;
      }
    }
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

interface CaptionBox extends Point { width: number; height: number }
interface CaptionLanes { lesson: boolean; taken: CaptionBox[] }

function captionBounds(board: BoardSize, lesson: boolean) {
  if (lesson) return { low: 14, high: board.height - 14, left: 8 };
  return {
    low: board.portrait ? mapOffset(board).y + 12 : board.width <= 520 ? 119 : 78,
    high: board.portrait ? mapOffset(board).y + mapHeight(board) - 12 : board.height - 105,
    left: board.portrait ? 6 : board.width <= 520 ? 56 : 64,
  };
}

/** Reserve a clear lane near the affected peak. The seal and text must not mask troop digits. */
function captionSeat(
  board: BoardSize, point: Point, width: number, nodes: RtsNode[], captions: CaptionLanes, lift: number,
): Point | undefined {
  if (point.x < -10 || point.x > board.width + 10 || point.y < 0 || point.y > board.height) return;
  const scale = nodeVisualScale(board);
  const { low, high, left } = captionBounds(board, captions.lesson);
  const shift = width / 2 + 31 * scale;
  const peaks = nodes.map(node => boardPoint(board, node));
  const seats = [
    [0, -lift], [0, -lift - 25], [0, -34 * scale], [0, 60 * scale + 12],
    [shift, -6], [-shift, -6], [0, -lift - 50], [0, 60 * scale + 37],
  ];
  // First seek bare ground, then allow a name to yield (never its number).
  // On a full formation the only free lanes may lie exactly between two
  // rows of troop digits. The 44 px grid still leaves room for a 20 px tag.
  const row = 25 * worldScale(board);
  const between = [-.5, .5, -1.5, 1.5].map(t => [0, 12 * scale + t * row]);
  for (const pass of [0, 1, 2]) for (const [dx, dy] of pass === 2 ? between : seats) {
    const x = Math.max(left + width / 2, Math.min(board.width - width / 2 - 8, point.x + dx));
    const y = point.y + dy;
    if (y < low || y > high) continue;
    if (captions.taken.some(p => Math.abs(p.x - x) < (width + p.width) / 2 + 2 &&
      Math.abs(p.y - y) < 13 + p.height / 2)) continue;
    const covered = peaks.some(peak =>
      (Math.abs(peak.x - x) < width / 2 + 18 * scale && Math.abs(peak.y + 12 * scale - y) < (pass === 2 ? 21 : 26)) ||
      (pass === 0 && Math.abs(peak.x - x) < width / 2 + 25 && Math.abs(peak.y + 40 * scale - y) < 19));
    if (!covered) {
      const box = { x, y, width, height: 23 };
      captions.taken.push(box);
      return box;
    }
  }
}

function sealSeat(board: BoardSize, point: Point, nodes: RtsNode[], captions: CaptionLanes) {
  const scale = nodeVisualScale(board);
  const { low, high, left } = captionBounds(board, captions.lesson);
  const peaks = nodes.map(node => boardPoint(board, node));
  const seats = [[0, -65], [-58, -49], [58, -49], [68, 0], [-68, 0], [0, 68], [-38, -38], [38, -38]];
  const [dx, dy] = seats.find(([u, v]) => {
    const x = point.x + u * scale;
    const y = point.y + v * scale;
    return x > left + 15 && x < board.width - 22 && y > low + 12 && y < high - 12 &&
      !peaks.some(p => Math.hypot(x - p.x, y - p.y) < 48 * scale);
  }) ?? seats[0];
  captions.taken.push({ x: point.x + dx * scale, y: point.y + dy * scale, width: 50 * scale, height: 50 * scale });
  return { x: dx, y: dy };
}

function previewCapsule(
  ctx: CanvasRenderingContext2D, board: BoardSize, point: Point, text: string, color: string,
  nodes: RtsNode[], captions: CaptionLanes,
) {
  ctx.font = `700 13.5px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 18;
  const seat = captionSeat(board, point, width, nodes, captions, 51 * nodeVisualScale(board));
  if (!seat) return;
  const { x, y } = seat;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 10, width, 20, 10);
  ctx.fillStyle = '#10191af6';
  ctx.fill();
  ctx.strokeStyle = color + '85';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}

function drawSkillDrag(ctx: CanvasRenderingContext2D, board: BoardSize, battle: RtsBattle, drag: SkillDrag, motion: BattleMotion, nodes: RtsNode[], captions: CaptionLanes) {
  const target = magneticSkillTarget(battle, board, drag);
  const pos = target ? boardPoint(board, target.position) : drag.point;
  const x = Math.max(20, Math.min(board.width - 20, pos.x));
  const y = Math.max(57, Math.min(board.height - 26, pos.y));
  const vScale = nodeVisualScale(board);
  const wScale = worldScale(board);
  const isSeal = drag.slot === 'seal';
  const color = isSeal ? '#f6cd86' : SKILL_COLORS[battle.sides.player.root];
  const radius = Math.max(18, 29 * vScale);

  // Sect Seal R range/target previews
  if (isSeal) {
    const doctrine = battle.sides.player.doctrine;
    ctx.save();
    if (doctrine === 'blitz' || doctrine === 'arcane') {
      const aoe = (doctrine === 'blitz' ? RTS_SECT_SEALS.blitz.radius : RTS_SECT_SEALS.arcane.radius) * wScale;
      const aoeColor = doctrine === 'blitz' ? '#f48e79' : '#7cc7e8';
      ctx.fillStyle = aoeColor + '1c';
      arc(ctx, pos.x, pos.y, aoe);
      ctx.fill();
      ctx.strokeStyle = aoeColor + 'bb';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (doctrine === 'fortress' && target) {
      for (const linked of fortressLinkedNodes(battle, target.id as string)) {
        const lp = boardPoint(board, linked);
        arc(ctx, lp.x, lp.y, 31 * vScale);
        ctx.strokeStyle = '#ffdf9ccc';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (doctrine === 'flank' && target) {
      const targetNode = battle.nodes[target.id as string];
      for (const src of flankSealSources(battle, targetNode)) {
        const sp = boardPoint(board, src);
        ctx.strokeStyle = '#ffe59ccc';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        line(ctx, sp, pos);
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  const glow = ctx.createRadialGradient(x, y, radius * 0.67, x, y, radius * 1.48);
  glow.addColorStop(0, color + '00');
  glow.addColorStop(0.43, color + '68');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  arc(ctx, x, y, radius * 1.48);
  ctx.fill();

  if (isSeal) {
    octagonPath(ctx, x, y, radius);
    ctx.fillStyle = target ? '#261e121a' : '#171510ee';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else {
    arc(ctx, x, y, radius);
    ctx.fillStyle = target ? '#1023201a' : '#10191ae8';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const spin = motion.reduced ? -Math.PI / 2 : motion.now * 0.005;
  for (const angle of [spin, spin + Math.PI]) {
    arc(ctx, x, y, radius + 5, 1.15, angle);
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(12, 15 * vScale)}px ${SERIF}`;
  const glyph = isSeal
    ? RTS_SECT_SEALS[battle.sides.player.doctrine].name.slice(0, 2)
    : RTS_COMMANDERS[battle.sides.player.root].seals[drag.slot === 'minor' ? 0 : 1];
  if (!target) ctx.fillText(glyph, x, y + 1);
  else previewCapsule(ctx, board, pos, skillPreview(battle, drag.slot, target.id), color, nodes, captions);
}

function drawLightningBolt(ctx: CanvasRenderingContext2D, target: Point, age: number, vScale: number) {
  if (age > 0.52) return;
  const alpha = 1 - age / 0.52;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#d3b2ff';
  ctx.lineWidth = 4.5 * vScale * alpha;
  ctx.shadowColor = '#c49bff';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(target.x - 16 * vScale, target.y - 120 * vScale);
  ctx.lineTo(target.x + 12 * vScale, target.y - 78 * vScale);
  ctx.lineTo(target.x - 10 * vScale, target.y - 42 * vScale);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();

  ctx.strokeStyle = '#fff9e6';
  ctx.lineWidth = 1.6 * vScale;
  ctx.stroke();
  ctx.shadowBlur = 0;
  arc(ctx, target.x, target.y, (18 + age * 60) * vScale);
  ctx.strokeStyle = '#e7d4ff';
  ctx.lineWidth = 2 * alpha;
  ctx.stroke();
  ctx.restore();
}

export function drawSectRts(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  battle: RtsBattle,
  selected: string | null,
  drag: DragLine | null,
  ratio: RtsRatio,
  armed: AimSlot | null,
  rallyFrom: string | null,
  guideTime: number | null,
  skillDrag: SkillDrag | null,
  motion: BattleMotion,
) {
  const map = rtsMap(battle.mapId);
  const reducedMotion = motion.reduced;
  const nodes = Object.values(battle.nodes);
  const vScale = nodeVisualScale(board);
  const wScale = worldScale(board);
  const colSpacing = 25 * wScale;

  ctx.clearRect(0, 0, board.width, board.height);

  if (battle.rushed) {
    const ember = ctx.createRadialGradient(
      board.width / 2,
      board.height / 2,
      Math.min(board.width, board.height) * 0.38,
      board.width / 2,
      board.height / 2,
      Math.hypot(board.width, board.height) * 0.65,
    );
    ember.addColorStop(0, '#a3591600');
    ember.addColorStop(1, '#bf711a96');
    ctx.globalAlpha = 0.74 + (reducedMotion ? 0 : Math.sin(battle.time * 3) * 0.16);
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, board.width, board.height);
    ctx.globalAlpha = 1;
  }

  // Tier-7 Sovereign Command active golden edge aura
  if (battle.sides.player.sovereignUntil > battle.time) {
    const aura = ctx.createRadialGradient(
      board.width / 2,
      board.height / 2,
      Math.min(board.width, board.height) * 0.4,
      board.width / 2,
      board.height / 2,
      Math.hypot(board.width, board.height) * 0.62,
    );
    aura.addColorStop(0, '#f6cd8600');
    aura.addColorStop(1, '#f6cd8655');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, board.width, board.height);
  }

  const captions: CaptionLanes = { lesson: !!motion.edges, taken: [] };
  if (motion.avatarWave && motion.now >= motion.avatarWave.at && motion.now - motion.avatarWave.at < 940) {
    const point = boardPoint(board, motion.avatarWave.point);
    const seal = sealSeat(board, point, nodes, captions);
    paintAvatar(ctx, point, (motion.now - motion.avatarWave.at) / 940, vScale, motion, seal);
  }

  // Animated zone weather effects & thunder warning
  drawZoneWeatherFx(ctx, board, battle, nodes, motion);

  const danger: TowerReach[] = [];
  for (const node of nodes) {
    const range = activeTowerRange(battle, node);
    if (!range) continue;
    const { x, y } = boardPoint(board, node);
    const rx = range * wScale;
    const ry = rx;
    if (drag && node.owner !== 'player') danger.push({ x, y, rx, ry });
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = RTS_COLORS[node.owner] + (node.holy === 'slayer_tower' ? '3d' : '23');
    ctx.lineWidth = node.holy === 'slayer_tower' ? 1.3 : 1;
    ctx.setLineDash([2, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const [a, b] of motion.edges ?? map.edges) {
    const from = battle.nodes[a] ?? map.waypoints[a];
    const to = battle.nodes[b] ?? map.waypoints[b];
    const start = boardPoint(board, from);
    const end = boardPoint(board, to);
    ctx.strokeStyle = '#0d191bc9';
    ctx.lineWidth = 3;
    line(ctx, start, end);
    ctx.strokeStyle = '#e4cfa75c';
    ctx.lineWidth = 1;
    line(ctx, start, end);
  }
  if (!motion.edges) drawBridges(ctx, board, map, battle, motion);
  for (const [a, b] of map.portals ?? []) {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = battle.nodes[a].owner === 'neutral' ? '#bea8f066' : '#d5b4ffb8';
    ctx.setLineDash([2, 7]);
    line(ctx, boardPoint(board, battle.nodes[a]), boardPoint(board, battle.nodes[b]));
    ctx.setLineDash([]);
  }

  drawDemonNests(ctx, board, battle, motion);
  drawWarBanners(ctx, board, battle, motion);

  for (const node of nodes) {
    if (node.rallyTo === null || node.owner === 'neutral') continue;
    const route = rallyRoute(battle, node.id, node.rallyTo, node.owner);
    if (!route) continue;
    const points = route.path.map((point) => boardPoint(board, point));
    ctx.strokeStyle = RTS_COLORS[node.owner] + 'af';
    ctx.lineWidth = 1.7;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = reducedMotion ? 0 : -battle.time * 14;
    polyline(ctx, points);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const tip = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      const size = 5 * vScale;
      for (const offset of [-0.55, 0.55]) {
        line(ctx, tip, { x: tip.x - size * Math.cos(angle + offset), y: tip.y - size * Math.sin(angle + offset) });
      }
    }
  }

  const over = drag?.target ? battle.nodes[drag.target] : null;
  const preview = [];
  if (drag && over) {
    for (const id of drag.sources) {
      const route = dispatchRoute(battle, battle.nodes[id], over);
      if (route) {
        const troops = dispatchCount(battle.nodes[id], ratio);
        preview.push({ id, route, troops, survivors: troopsPastPasses(battle, route, 'player', troops) });
      }
    }
  }
  const planned = preview.reduce((sum, { troops }) => sum + troops, 0);
  const survivors = preview.reduce((sum, entry) => sum + entry.survivors, 0);
  const sources = preview.filter((entry) => entry.survivors > 0).map(({ id }) => id);
  const previewColor = over && (over.owner === 'player' || survivors > 0 && canOverrun(battle, over, survivors, sources))
    ? '#baf6cb' : '#edc48c';
  const clearNames = new Set<string>();
  if (drag) {
    const traces = over
      ? preview.map(({ id, route }) => ({ id, points: route.path.map((point) => boardPoint(board, point)), portal: route.portal }))
      : [...drag.sources].map((id) => ({ id, points: [boardPoint(board, battle.nodes[id]), drag.point], portal: false }));
    for (const { id, points, portal } of traces) {
      const end = points[points.length - 1];
      const before = points[points.length - 2];
      // A northbound arrow arrives through the target's nameplate on portrait.
      // Lift only the obstructing ink off the path until the order is released.
      if (over && before.y - end.y > .85 * Math.abs(before.x - end.x)) clearNames.add(over.id);
      if (points[1].y - points[0].y > .85 * Math.abs(points[1].x - points[0].x)) clearNames.add(id);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#072421cc';
      ctx.lineWidth = 7;
      polyline(ctx, points);
      ctx.strokeStyle = portal ? '#c5aeff55' : '#80fbd857';
      ctx.lineWidth = 5;
      polyline(ctx, points);
      const phase = reducedMotion ? 0 : motion.now / 420;
      drawPreviewPath(ctx, points, over && !portal ? danger : [], portal ? '#ecdfff' : '#afffdf',
        portal ? [2, 6] : [9, 4], -phase * 13);
      const inset = over ? ((over.holy ? 27 : 20 + over.level * 2) + 6) * vScale : 0;
      paintArrow(ctx, before, end, inset, vScale, reducedMotion ? 0 : 1 - phase % 1);
      ctx.restore();
    }
  }

  const aiming = skillDrag?.slot ?? armed;
  const armyTargeting = aiming !== null && aiming !== 'seal' && skillTarget(battle, aiming) === 'march';
  const threatened = new Set<string>();
  // A glint only where opposite columns physically cross the same route segment.
  // The simulation has no field-collision damage, so never assign a loss here.
  const crossings = new Map<Point, { to: Point; side: string; front: Point }[]>();
  for (const army of battle.armies) {
    if ((army.demon ? army.side === 'player' : army.side !== 'player') && battle.nodes[army.to].owner === 'player' &&
      marchArrivesWithin(battle, army, 2.5)) threatened.add(army.to);
    const color = army.demon
      ? '#b97aff'
      : army.spectral
        ? '#ffe8a3'
        : army.portal
          ? '#d6beff'
          : army.slowUntil > battle.time
            ? '#a1dcff'
            : army.surgeUntil > battle.time
              ? '#ffd69c'
              : RTS_COLORS[army.side];
    const dots = Math.ceil(army.troops);
    const position = armyPosition(army);
    const front = boardPoint(board, position);
    const origin = boardPoint(board, position.from);
    const end = boardPoint(board, position.to);
    const heading = Math.atan2(end.y - origin.y, end.x - origin.x);
    ctx.save();
    ctx.translate(front.x, front.y);
    ctx.rotate(heading);
    ctx.scale(vScale, vScale);
    if (motion.formationWave && army.side === 'player' && !army.demon) {
      paintFormation(ctx, (motion.now - motion.formationWave.at) / 820, 10, motion.formationWave.color, motion);
    }
    const trail = ctx.createLinearGradient(-16, 0, 2, 0);
    trail.addColorStop(0, army.demon ? '#4a1b6e00' : color + '00');
    trail.addColorStop(1, army.demon ? '#8e3fd8c8' : color + 'b0');
    for (let i = 0; i < dots; i++) {
      const y = (i - (dots - 1) / 2) * 4.9;
      const x = dots >= 3 ? -Math.abs(y) * 0.62 : 0;
      ctx.fillStyle = trail;
      ctx.fillRect(x - 16, y - (army.demon ? 1.1 : 0.85), 16, army.demon ? 2.2 : 1.7);
      ctx.fillStyle = color;
      if (army.demon) {
        // Jagged demonic wraith arrowhead with crimson core
        polygon(ctx, [[x + 6, y], [x - 4.5, y - 3], [x - 1.5, y], [x - 4.5, y + 3]]);
        ctx.fillStyle = '#ff5b6e';
        arc(ctx, x + 1, y, 1.25);
        ctx.fill();
      } else {
        polygon(ctx, [[x + 5, y], [x - 4, y - 2.2], [x - 2.2, y], [x - 4, y + 2.2]]);
        if (i === Math.floor(dots / 2)) {
          ctx.fillStyle = army.spectral ? '#ffffffef' : '#fff8e6cc';
          arc(ctx, x + 2, y, 1.05);
          ctx.fill();
        }
      }
    }
    if (armyTargeting && army.side === 'player' && !army.demon) {
      arc(ctx, 0, 0, 17);
      ctx.strokeStyle = '#bdf8e3';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
    if (!army.portal && !army.demon && !reducedMotion) {
      const near = crossings.get(position.to)?.find(other => other.side !== army.side && other.to === position.from &&
        Math.hypot(other.front.x - front.x, other.front.y - front.y) <= 10 * vScale);
      if (near) {
        ctx.save();
        ctx.translate((front.x + near.front.x) / 2, (front.y + near.front.y) / 2);
        ctx.scale(vScale * .68, vScale * .68);
        const separation = Math.hypot(near.front.x - front.x, near.front.y - front.y);
        paintClash(ctx, separation / (10 * vScale), 4, motion);
        ctx.restore();
      }
      const incoming = crossings.get(position.from) ?? [];
      incoming.push({ to: position.to, side: army.side, front });
      crossings.set(position.from, incoming);
    }
  }

  if (guideTime !== null) drawFirstDrag(ctx, board, battle, nodes, battle.nodes.home ?? nodes[0], guideTime, reducedMotion);

  for (const node of nodes) {
    const candidate = rallyFrom
      ? !!rallyRoute(battle, rallyFrom, node.id)
      : aiming === 'seal'
        ? validSectSealTarget(battle, node.id)
        : aiming
          ? !armyTargeting && validSkillTarget(battle, aiming, node.id)
          : over === node
            ? planned > 0
            : !!drag && [...drag.sources].some((id) => canDispatch(battle, battle.nodes[id], node));
    const recentlyHit = node.hits.length > 0 && battle.time - node.lastHitAt <= 1.2;
    const dangerFlag = node.owner === 'player' && (recentlyHit || threatened.has(node.id));
    drawNode(
      ctx,
      board,
      node,
      battle,
      node.id === selected || !!drag?.sources.has(node.id),
      candidate,
      dangerFlag,
      drag && over === node && planned > 0 ? motion.now - drag.lockedAt : null,
      colSpacing,
      clearNames.has(node.id),
      motion,
    );
  }

  // Spirit surge light pillars and ripples rendered above nodes for clarity
  drawSpiritSurges(ctx, board, battle, motion);

  if (drag && (!over || planned)) {
    const count = over ? planned : [...drag.sources].reduce((n, id) => n + dispatchCount(battle.nodes[id], ratio), 0);
    const aim = over ? boardPoint(board, over) : drag.point;
    const name = over && clearNames.has(over.id) ? compactNodeName(over, colSpacing) + ' · ' : '';
    if (count) previewCapsule(ctx, board, aim, `${name}${ratio * 100}% · ${count}兵`, over ? previewColor : '#afffdf', nodes, captions);
  }
  for (const node of nodes) {
    const timing = motion.nodes.get(node);
    if (!timing?.loss) continue;
    const age = (motion.now - timing.hitAt) / 720;
    if (age < 0 || age >= 1) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - age) * 2.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(14, 16 * vScale)}px ${SANS}`;
    ctx.fillStyle = '#ffb197';
    const text = `−${timing.loss}`;
    const point = boardPoint(board, node);
    const seat = captionSeat(board, point, ctx.measureText(text).width + 8, nodes, captions, 35 * vScale);
    if (seat) label(ctx, text, seat.x, seat.y - (reducedMotion ? 0 : 7 * age));
    ctx.restore();
  }

  for (const effect of battle.effects) {
    const age = battle.time - effect.at;
    if (effect.type === 'shot') {
      if (age > 0.28 || reducedMotion) continue;
      const tower = battle.nodes[effect.from];
      ctx.globalAlpha = 1 - age / 0.28;
      const impact = boardPoint(board, effect);
      swordArc(ctx, RTS_COLORS[effect.side], boardPoint(board, tower), impact);
      ctx.strokeStyle = '#f9e1b9';
      ctx.lineWidth = 1;
      const spread = (3 + age * 44) * vScale;
      const sparks = motion.eco ? 2 : 5;
      for (let i = 0; i < sparks; i++) {
        const angle = i * TAU / sparks + effect.at;
        line(
          ctx,
          { x: impact.x + Math.cos(angle) * spread * 0.5, y: impact.y + Math.sin(angle) * spread * 0.5 },
          { x: impact.x + Math.cos(angle) * spread, y: impact.y + Math.sin(angle) * spread },
        );
      }
    } else if (effect.type === 'inscription') {
      const point = boardPoint(board, battle.nodes[effect.node]);
      if (!reducedMotion && effect.text === '劫雷劈落') drawLightningBolt(ctx, point, age, vScale);
      ctx.globalAlpha = Math.min(1, (1.1 - age) * 2.5);
      if (effect.text === '一息护脉') {
        arc(ctx, point.x, point.y, (34 + (reducedMotion ? 0 : 19 * age)) * vScale);
        ctx.strokeStyle = '#ecfff3';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const shake = effect.text === '破阵降阶' && !reducedMotion ? Math.sin(age * 38) * (1.1 - age) * 4 : 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.max(13, 15 * vScale)}px ${SERIF}`;
      ctx.fillStyle = effect.text === '合围破防'
        ? '#ffda8c'
        : effect.text === '破阵降阶'
          ? '#ff917b'
          : effect.text === '一息护脉'
            ? '#ecfff3'
            : effect.text === '劫雷劈落'
              ? '#e2ccff'
              : effect.text === '妖巢反噬'
                ? '#ff7a90'
                : RTS_COLORS[effect.side];
      const text = effect.text === '夺脉' ? '易主！' : effect.text;
      const seat = captionSeat(board, point, ctx.measureText(text).width + 12, nodes, captions, 46 * vScale);
      if (seat) label(ctx, text, seat.x + shake, seat.y - (reducedMotion ? 0 : 7 * age));
    }
    ctx.globalAlpha = 1;
  }

  // Skill impact ring
  if (motion.impact) {
    const age = (motion.now - motion.impact.at) / 300;
    if (age < 1) {
      const { x, y } = boardPoint(board, motion.impact.point);
      arc(ctx, x, y, (24 + (motion.reduced ? 0 : 28 * age)) * vScale);
      ctx.strokeStyle = motion.impact.color;
      ctx.lineWidth = 2.4 * (1 - age);
      ctx.globalAlpha = 1 - age;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Sect Seal R shockwave (octagonal ink-gold wave)
  if (motion.sealWave) {
    const age = (motion.now - motion.sealWave.at) / 520;
    if (age < 1) {
      const { x, y } = boardPoint(board, motion.sealWave.point);
      const maxR = motion.sealWave.radius > 0 ? motion.sealWave.radius * wScale : 84 * vScale;
      const r = motion.reduced ? maxR * 0.72 : 20 * vScale + (maxR - 20 * vScale) * (1 - (1 - age) ** 3);
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.9;
      ctx.strokeStyle = motion.sealWave.color;
      ctx.lineWidth = 3 * (1 - age * 0.6);
      octagonPath(ctx, x, y, r);
      ctx.stroke();
      arc(ctx, x, y, r * 0.84);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fff1be';
      ctx.stroke();
      ctx.restore();
    }
  }

  // Tier-7 Sovereign Command full-screen ink-gold shockwave
  if (motion.sovereignWave) {
    const age = (motion.now - motion.sovereignWave.at) / 920;
    if (age < 1) {
      const { x, y } = boardPoint(board, motion.sovereignWave.point);
      const maxR = Math.hypot(board.width, board.height);
      const r = motion.reduced ? Math.min(board.width, board.height) * 0.42 : 28 + maxR * (1 - (1 - age) ** 2.4);
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.85;
      ctx.strokeStyle = '#f6cd86';
      ctx.lineWidth = 5 * (1 - age * 0.7);
      arc(ctx, x, y, r);
      ctx.stroke();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 1.6;
      arc(ctx, x, y, Math.max(8, r - 18));
      ctx.stroke();
      ctx.restore();
    }
  }

  if (skillDrag) drawSkillDrag(ctx, board, battle, skillDrag, motion, nodes, captions);
}
