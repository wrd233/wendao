import {
  RTS_COMMANDERS,
  RTS_HOLY_DURATION,
  RTS_SECT_SEALS,
  rtsMap,
  type RtsRatio,
  type RtsRoot,
  type RtsSkill,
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
  moraleTier,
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
import {
  boardPoint, bridgeAngle, hitNode, mapOffset, mapViewport, nodeVisualScale, roadPoint, roadPoints, worldScale,
  type BoardSize, type Point,
} from './sectRtsDiorama';
import { drawBuilding, drawPlaque, reliefAt, RTS_COLORS } from './sectRtsBuildings';
import { drawColumns, drawInterception, exposedSpans, interceptText, type TowerReach } from './sectRtsColumns';
export {
  boardPoint, boardToWorld, dioramaBoard, hitNode, mapOffset, mapViewport, nodeVisualScale, stageToViewport,
  sweptNode, tacticalFocusCamera, viewportDelta, viewportToStage, worldScale, type BoardSize, type Point,
} from './sectRtsDiorama';
export { drawSectRtsTerrain } from './sectRtsTerrain';
export { RTS_COLORS } from './sectRtsBuildings';
import {
  paintArrow, paintAvatar, paintCapture, paintClash, paintCommand, paintFormation, sampleNodeInk, type NodeMotion,
} from './sectRtsInk';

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

export const displayedTroops = (troops: number) => troops > 0 ? Math.max(1, Math.floor(troops)) : 0;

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

const inscriptionY = (scale: number) => 12 + Math.max(22, 17 / scale);

function skyline(node: RtsNode) {
  if (node.kind === 'tower') return node.holy ? 62 : 44 + 9 * (node.level - 1);
  if (node.holy) return 52;
  if (node.hq || node.level >= 3) return 41;
  return node.kind === 'shrine' || node.kind === 'portal' ? 34 : 28;
}

// When a high pavilion rises below a name, let the additional name yield.
// The garrison and flag remain visible, and the isolated lesson keeps its text.
function nameTouchesRoof(board: BoardSize, node: RtsNode, nodes: RtsNode[], scale: number) {
  const p = boardPoint(board, node);
  const y = p.y + inscriptionY(scale) * scale;
  return nodes.some(other => {
    if (other === node) return false;
    const q = boardPoint(board, other);
    return Math.abs(q.x - p.x) < 24 * scale + 30 && q.y >= y &&
      q.y - y < skyline(other) * scale + 10;
  });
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

  const relief = reliefAt(node, timing.troops, motion);
  const pulse = reduced ? .5 : .5 + .5 * Math.cos(lightTime * TAU / 1.8);
  const production = node.troops - Math.floor(node.troops);
  if ((full || node.holy || selected || candidate || growing || lockAge !== null) ||
    (!reduced && production < .28 && production > 0 && node.owner !== 'neutral' && !frozen &&
      !node.reforge && !node.holyRite && node.troops < capacity && (node.kind === 'camp' || node.kind === 'pass'))) {
    ctx.save();
    const breathe = full || node.holy ? pulse : 1;
    const newTroop = !full && !node.holy && !selected && !candidate && !growing && lockAge === null;
    const size = newTroop ? 25 + production * 18 : 29 + (reduced ? 0 : 1.5 * breathe);
    ctx.beginPath(); ctx.ellipse(0, 2, size, size * .49, 0, 0, TAU);
    ctx.strokeStyle = full || node.holy ? '#ffdf98' : selected ? '#aaffdd' : color;
    ctx.globalAlpha = newTroop ? .66 * (1 - production / .28) : .5 + .36 * breathe;
    ctx.lineWidth = selected || full ? 2.1 : 1.3; ctx.stroke();
    ctx.globalAlpha *= .25; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.restore();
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

  ctx.save();
  if (relief.age < 1) {
    const rise = 1 - (1 - relief.age) ** 3;
    ctx.scale(1 + .08 * (1 - rise), .58 + rise * .42 + .13 * Math.sin(relief.age * Math.PI));
  }
  const morale = node.owner === 'neutral' ? 0 : moraleTier(battle.sides[node.owner].morale);
  drawBuilding(ctx, node, motion, morale, capture, !!activeTowerRange(battle, node));
  ctx.restore();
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

  drawPlaque(ctx, node, vScale, timing.troops, relief.hop, timing.front, timing.trail, full, pulse);

  const emphasize = node.hq || selected || lockAge !== null || !!node.holy || !!motion.edges;
  if (!clearName && emphasize && (motion.edges || !nameTouchesRoof(board, node, Object.values(battle.nodes), vScale))) {
    const displayName = compactNodeName(node, colSpacing);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.max(12, 11.5 / vScale)}px ${SERIF}`;
    ctx.fillStyle = color;
    label(ctx, displayName, 0, motion.edges ? 34 : inscriptionY(vScale), (motion.edges ? 80 : Math.max(38, colSpacing - 4)) / vScale);
  }
  ctx.restore();
}

function drawMist(ctx: CanvasRenderingContext2D, board: BoardSize, motion: BattleMotion) {
  if (motion.reduced) return;
  const time = motion.now * .00011;
  ctx.save();
  for (let i = 0; i < (motion.eco ? 2 : 5); i++) {
    const x = board.width * (.5 + Math.sin(time + i * 2) * .49);
    const y = board.height * (.14 + i * .18 + .023 * Math.sin(time * 1.8 + i));
    const radius = Math.min(board.width * .45, 325);
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, .155); ctx.rotate(Math.sin(i * 3) * .35);
    const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    mist.addColorStop(0, '#cfefe21f'); mist.addColorStop(.4, '#b4ded412'); mist.addColorStop(1, '#b4ded400');
    ctx.fillStyle = mist;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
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

  for (const { at } of map.terrain.bridges ?? []) {
    const point = boardPoint(board, map.waypoints[at]);
    const tide = tideList.find((entry) => entry.waypointId === at);
    const state = tide ? tideBridgeState(battle, at) : 'open';
    if (state === 'open') continue; // Stone, planks and rails live in the terrain cache.

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(bridgeAngle(board, at));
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
      ctx.fillStyle = '#2c4a52';
      ctx.fillRect(-16, -3, 32, 6);
      ctx.strokeStyle = '#9be4ffcc';
      ctx.lineWidth = 1.4;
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
    const crowded = Object.values(battle.nodes).some(node => {
      const q = boardPoint(board, node);
      return Math.abs(q.x - pos.x) < 44 * vScale && Math.abs(q.y - pos.y - 19 * vScale) < 16;
    });
    label(ctx, '煞渊妖巢', 0, crowded ? -31 : 31);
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

// The last sampled segment can be much shorter than the target's footprint.
function approach(points: Point[], inset: number) {
  const tip = points[points.length - 1];
  for (let i = points.length - 2; i > 0; i--) {
    if (Math.hypot(tip.x - points[i].x, tip.y - points[i].y) > inset) return points[i];
  }
  return points[0];
}

function drawPreviewPath(
  ctx: CanvasRenderingContext2D,
  board: BoardSize,
  points: Point[],
  path: readonly Point[] | null,
  danger: TowerReach[],
  portal: boolean,
  offset: number,
) {
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = portal ? '#ecdfff' : '#afffdf';
  ctx.setLineDash(portal ? [2, 6] : [9, 4]);
  ctx.lineDashOffset = offset;
  polyline(ctx, points);
  ctx.setLineDash([]);
  // A projected screen circle is only a misty range hint. The ink on the
  // actual road must begin and end at the engine's *world* range thresholds.
  if (!portal && path && danger.length) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      for (const [lo, hi] of exposedSpans(a, b, danger)) {
        const cuts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * (hi - lo) * worldScale(board) / 8));
        ctx.beginPath();
        const start = roadPoint(board, a, b, lo);
        ctx.moveTo(start.x, start.y);
        for (let j = 1; j <= cuts; j++) {
          const p = roadPoint(board, a, b, lo + (hi - lo) * j / cuts);
          ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = '#6d322a';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#ffac8d';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  ctx.lineDashOffset = 0;
}

interface CaptionBox extends Point { width: number; height: number }
interface CaptionLanes { lesson: boolean; taken: CaptionBox[] }

function captionBounds(board: BoardSize, lesson: boolean) {
  if (lesson) return { low: 14, high: board.height - 14, left: 8 };
  return {
    low: board.portrait ? mapOffset(board).y + 12 : board.width <= 520 ? 119 : 78,
    high: board.portrait ? mapOffset(board).y + mapViewport(board).width - 12 : board.height - 105,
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
  const peaks = nodes.map(node => ({ ...boardPoint(board, node), height: skyline(node) }));
  const seats = [
    [0, -lift], [0, -lift - 25], [0, -34 * scale], [0, 60 * scale + 12],
    [shift, -6], [-shift, -6], [0, -lift - 50], [0, 60 * scale + 37],
    [shift, -35], [-shift, -35], [shift, 26], [-shift, 26],
    [shift + 21, -9], [-shift - 21, -9], [0, -lift - 75], [0, 60 * scale + 62],
  ];
  // First seek bare ground, then allow a name to yield (never its number).
  // On a full formation the only free lanes may lie exactly between two
  // rows of troop digits. The 44 px grid still leaves room for a 20 px tag.
  const row = 25 * worldScale(board);
  const between = [-.5, .5, -1.5, 1.5].flatMap(t =>
    [0, shift, -shift].map(dx => [dx, 12 * scale + t * row]));
  for (const pass of [0, 1, 2]) for (const [dx, dy] of pass === 2 ? between : seats) {
    const x = Math.max(left + width / 2, Math.min(board.width - width / 2 - 8, point.x + dx));
    const y = point.y + dy;
    if (y < low || y > high) continue;
    if (captions.taken.some(p => Math.abs(p.x - x) < (width + p.width) / 2 + 2 &&
      Math.abs(p.y - y) < 13 + p.height / 2)) continue;
    const covered = peaks.some(peak =>
      (Math.abs(peak.x - x) < width / 2 + 18 * scale && Math.abs(peak.y + 12 * scale - y) < (pass === 2 ? 21 : 26)) ||
      (pass < 2 && Math.abs(peak.x - x) < width / 2 + 23 * scale &&
        y > peak.y - (pass === 0 ? peak.height : peak.height * .75) * scale - 12 &&
        y < peak.y + (pass === 0 ? 42 * scale + 14 : 25 * scale)));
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
  nodes: RtsNode[], captions: CaptionLanes, lessonPeak = false,
) {
  ctx.font = `700 13.5px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 18;
  const lift = 51 * nodeVisualScale(board);
  // The three-peak exercise has a measured opening in its spotlight, not
  // the free air lanes of a campaign. Keep the sum inside that opening.
  const seat = lessonPeak ? {
    x: Math.max(8 + width / 2, Math.min(board.width - width / 2 - 8, point.x)),
    y: Math.max(14, point.y - lift),
  } : captionSeat(board, point, width, nodes, captions, lift);
  if (lessonPeak && seat) captions.taken.push({ ...seat, width, height: 20 });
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
        ctx.strokeStyle = '#ffe59ccc';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        polyline(ctx, roadPoints(board, [src, targetNode]));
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

  drawMist(ctx, board, motion);
  // Animated zone weather effects & thunder warning
  drawZoneWeatherFx(ctx, board, battle, nodes, motion);

  const danger: TowerReach[] = [];
  for (const node of nodes) {
    const range = activeTowerRange(battle, node);
    if (!range) continue;
    const { x, y } = boardPoint(board, node);
    const rx = range * wScale;
    const ry = rx;
    if (drag && node.owner !== 'player') danger.push({ x: node.x, y: node.y, range });
    const firing = battle.effects.some(e => e.type === 'shot' && e.from === node.id && battle.time - e.at < .44);
    if (!firing && node.id !== selected && !drag) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = RTS_COLORS[node.owner] + '0d';
    ctx.fill();
    ctx.strokeStyle = RTS_COLORS[node.owner] + (node.holy === 'slayer_tower' ? 'b6' : '88');
    ctx.lineWidth = node.holy === 'slayer_tower' ? 1.3 : 1;
    ctx.setLineDash([2, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!motion.edges) drawBridges(ctx, board, map, battle, motion);
  for (const [a, b] of map.portals ?? []) {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = battle.nodes[a].owner === 'neutral' ? '#bea8f066' : '#d5b4ffb8';
    ctx.setLineDash([2, 7]);
    polyline(ctx, roadPoints(board, [battle.nodes[a], battle.nodes[b]]));
    ctx.setLineDash([]);
  }

  drawDemonNests(ctx, board, battle, motion);
  drawWarBanners(ctx, board, battle, motion);

  for (const node of nodes) {
    if (node.rallyTo === null || node.owner === 'neutral') continue;
    const route = rallyRoute(battle, node.id, node.rallyTo, node.owner);
    if (!route) continue;
    const points = roadPoints(board, route.path);
    ctx.strokeStyle = '#20231999'; ctx.lineWidth = 4;
    polyline(ctx, points);
    ctx.strokeStyle = RTS_COLORS[node.owner] + 'e8';
    ctx.lineWidth = 1.7;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = reducedMotion ? 0 : -battle.time * 14;
    polyline(ctx, points);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.strokeStyle = '#ffdd91';
    const stride = Math.max(4, Math.round(14 / vScale));
    for (let i = Math.floor(stride / 2); i < points.length; i += stride) {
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
      ? preview.map(({ id, route }) => ({ id, points: roadPoints(board, route.path), path: route.path, portal: route.portal }))
      : [...drag.sources].map((id) => ({ id, points: [boardPoint(board, battle.nodes[id]), drag.point], path: null, portal: false }));
    for (const { id, points, path, portal } of traces) {
      const end = points[points.length - 1];
      const before = approach(points, 40 * vScale);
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
      drawPreviewPath(ctx, board, points, path, danger, portal, -phase * 13);
      const inset = over ? ((over.holy ? 27 : 20 + over.level * 2) + 6) * vScale : 0;
      paintArrow(ctx, before, end, inset, vScale, reducedMotion ? 0 : 1 - phase % 1);
      ctx.restore();
    }
  }

  const aiming = skillDrag?.slot ?? armed;
  const armyTargeting = aiming !== null && aiming !== 'seal' && skillTarget(battle, aiming) === 'march';
  const threatened = new Set<string>();
  for (const army of battle.armies) {
    if ((army.demon ? army.side === 'player' : army.side !== 'player') && battle.nodes[army.to].owner === 'player' &&
      marchArrivesWithin(battle, army, 2.5)) threatened.add(army.to);
  }
  drawColumns(ctx, board, battle, motion, vScale, armyTargeting);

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
    const name = over && motion.edges && clearNames.has(over.id) ? compactNodeName(over, colSpacing) + ' · ' : '';
    if (count) previewCapsule(ctx, board, aim, `${name}→ ${count}`, over ? previewColor : '#afffdf', nodes, captions, captions.lesson && !!over);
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
      if (age > .55 || age < 0) continue;
      const impact = drawInterception(ctx, board, battle, effect, vScale, motion);
      if (age >= .1 || reducedMotion) {
        const text = interceptText(battle, effect);
        ctx.font = `700 ${Math.max(12, 13 * vScale)}px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const seat = captionSeat(board, impact, ctx.measureText(text).width + 8, nodes, captions, 26 * vScale);
        if (seat) {
          ctx.globalAlpha = Math.min(1, (.55 - age) * 5);
          ctx.fillStyle = '#ffdfa8';
          label(ctx, text, seat.x, seat.y - (reducedMotion ? 0 : age * 9));
        }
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
