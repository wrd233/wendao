import { rtsMap, type RtsOwner, type RtsRatio, type RtsSkill } from '../../data/sectRts';
import {
  armyPosition, canDispatch, dispatchCount, nodeCapacity, skillTarget, validSkillTarget,
  type RtsBattle, type RtsNode,
} from '../../engine/sectRtsEngine';

export interface Point { x: number; y: number }
export interface BoardSize { width: number; height: number; scale: number }
export interface DragLine { from: string; point: Point }

export const RTS_COLORS: Record<RtsOwner, string> = { player: '#6ec4a8', enemy: '#d96b59', neutral: '#e5b95c' };
const TAU = Math.PI * 2;
const SERIF = '"Songti SC", "Noto Serif SC", serif';
const SANS = '"PingFang SC", system-ui, sans-serif';

export const boardPoint = (board: BoardSize, point: Point): Point =>
  ({ x: point.x * board.width / 100, y: point.y * board.height / 100 });

export function hitNode(battle: RtsBattle, board: BoardSize, point: Point): RtsNode | undefined {
  return Object.values(battle.nodes).find((node) => {
    const pos = boardPoint(board, node);
    return Math.hypot(point.x - pos.x, point.y - pos.y) <= 31 * board.scale;
  });
}

function line(ctx: CanvasRenderingContext2D, from: Point, to: Point) {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function arc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, end = TAU) {
  ctx.beginPath();
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + end);
}

function renderBuilding(ctx: CanvasRenderingContext2D, node: RtsNode) {
  ctx.beginPath();
  switch (node.kind) {
    case 'camp':
      ctx.moveTo(-12, -4);
      ctx.quadraticCurveTo(-5, -5, 0, -13);
      ctx.quadraticCurveTo(5, -5, 12, -4);
      ctx.closePath();
      ctx.rect(-8, -4, 16, 7);
      ctx.moveTo(-2, 3);
      ctx.lineTo(-2, -1);
      ctx.lineTo(2, -1);
      ctx.lineTo(2, 3);
      if (node.hq) {
        ctx.moveTo(0, -13);
        ctx.lineTo(0, -18);
        ctx.lineTo(7, -16);
        ctx.lineTo(0, -15);
      }
      break;
    case 'tower':
      ctx.moveTo(-8, 3);
      ctx.lineTo(8, 3);
      ctx.moveTo(-5, 3);
      ctx.lineTo(-4, -8);
      ctx.lineTo(0, -17);
      ctx.lineTo(4, -8);
      ctx.lineTo(5, 3);
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, -8);
      ctx.moveTo(-7, -3);
      ctx.lineTo(7, -3);
      break;
    case 'shrine':
      ctx.moveTo(-11, 3);
      ctx.lineTo(11, 3);
      ctx.moveTo(-8, 2);
      ctx.lineTo(-5, -4);
      ctx.lineTo(5, -4);
      ctx.lineTo(8, 2);
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(7, -12, 5, -6, 0, -7);
      ctx.bezierCurveTo(-5, -7, -4, -12, 0, -16);
      break;
    case 'pass':
      ctx.moveTo(-10, 3);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-5, -10);
      ctx.lineTo(-5, -6);
      ctx.lineTo(5, -6);
      ctx.lineTo(5, -10);
      ctx.lineTo(10, -10);
      ctx.lineTo(10, 3);
      ctx.moveTo(-4, 3);
      ctx.lineTo(-4, 0);
      ctx.arc(0, 0, 4, Math.PI, 0);
      ctx.lineTo(4, 3);
      break;
    case 'portal':
      ctx.ellipse(0, -6, 7, 10, 0, 0, TAU);
      ctx.moveTo(0, -13);
      ctx.lineTo(4, -6);
      ctx.lineTo(0, 1);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.moveTo(-10, 3);
      ctx.lineTo(10, 3);
      break;
  }
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0e1418';
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

function drawNode(ctx: CanvasRenderingContext2D, board: BoardSize, node: RtsNode, battle: RtsBattle, selected: boolean, candidate: boolean) {
  const { x, y } = boardPoint(board, node);
  const color = RTS_COLORS[node.owner];
  const frozen = node.frozenUntil > battle.time;
  const shielded = node.shieldUntil > battle.time;
  const disabled = node.disabledUntil > battle.time;
  const growing = node.growthUntil > battle.time;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(board.scale, board.scale);
  const ink = ctx.createRadialGradient(0, 0, 13, 0, 0, 39);
  ink.addColorStop(0, color + (candidate ? '77' : '33'));
  ink.addColorStop(1, color + '00');
  ctx.fillStyle = ink;
  ctx.fillRect(-39, -39, 78, 78);
  arc(ctx, 0, 0, 24);
  ctx.fillStyle = '#12191e';
  ctx.fill();
  ctx.strokeStyle = color + '84';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  arc(ctx, 0, 0, 25, TAU * node.troops / nodeCapacity(node));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (shielded || frozen || growing || selected || candidate || disabled) {
    arc(ctx, 0, 0, 29);
    ctx.strokeStyle = shielded ? '#f8d581' : frozen ? '#a1dcff' : disabled ? '#de946d' : growing ? '#adefc8' : color;
    ctx.setLineDash(shielded || selected ? [] : [3, 3]);
    ctx.lineWidth = shielded ? 3 : 1.4;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = frozen ? '#a1dcff' : color;
  ctx.lineWidth = 1.4;
  renderBuilding(ctx, node);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillStyle = '#f5ecdb';
  ctx.fillText(String(Math.floor(node.troops)), 0, 13);
  ctx.font = `600 12px ${SERIF}`;
  ctx.fillStyle = color;
  label(ctx, node.name, 0, 38);
  if (node.level > 1) {
    ctx.font = `700 9px ${SANS}`;
    label(ctx, `Lv${node.level}`, 22, -22);
  }
  ctx.restore();
}

export function drawSectRts(
  ctx: CanvasRenderingContext2D, board: BoardSize, battle: RtsBattle,
  selected: string | null, drag: DragLine | null, ratio: RtsRatio, armed: RtsSkill | null,
) {
  const map = rtsMap(battle.mapId);
  ctx.clearRect(0, 0, board.width, board.height);

  ctx.lineWidth = 4;
  ctx.strokeStyle = '#10161bd6';
  for (const [a, b] of map.roads) line(ctx, boardPoint(board, battle.nodes[a]), boardPoint(board, battle.nodes[b]));
  ctx.lineWidth = 1.1;
  for (const [a, b] of map.roads) {
    const from = battle.nodes[a];
    const to = battle.nodes[b];
    ctx.strokeStyle = from.owner === to.owner && from.owner !== 'neutral' ? RTS_COLORS[from.owner] + '9e' : '#dcd6b580';
    line(ctx, boardPoint(board, from), boardPoint(board, to));
  }
  if (map.portal) {
    const [a, b] = map.portal;
    ctx.lineWidth = 2;
    ctx.strokeStyle = battle.nodes[a].owner === 'neutral' ? '#b2a4dc70' : '#c4adf4';
    ctx.setLineDash([6, 7]);
    line(ctx, boardPoint(board, battle.nodes[a]), boardPoint(board, battle.nodes[b]));
    ctx.setLineDash([]);
  }

  const over = drag && hitNode(battle, board, drag.point);
  if (drag) {
    const from = battle.nodes[drag.from];
    const valid = over && canDispatch(battle, from, over, ratio);
    const origin = boardPoint(board, from);
    const end = valid ? boardPoint(board, over) : drag.point;
    ctx.strokeStyle = valid ? '#a9efd7' : '#e3dcca85';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    line(ctx, origin, end);
    ctx.setLineDash([]);
    ctx.font = `700 14px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = valid ? '#c3ffeb' : '#f1e5cf';
    label(ctx, `${dispatchCount(from, ratio)} 兵`, end.x, Math.max(15, end.y - 37));
  }

  const armyTargeting = armed && skillTarget(battle, armed) === 'army';
  for (const army of battle.armies) {
    const color = army.portal ? '#d1baff' : army.slowUntil > battle.time ? '#a1dcff' :
      army.surgeUntil > battle.time ? '#ffd69c' : RTS_COLORS[army.side];
    ctx.fillStyle = color;
    const dots = Math.min(8, 2 + Math.ceil(army.troops / 5));
    const front = boardPoint(board, armyPosition(battle, army));
    for (let i = dots - 1; i >= 0; i--) {
      const point = boardPoint(board, armyPosition(battle, army, Math.max(0, army.progress - i * 0.018)));
      ctx.globalAlpha = 1 - i / (dots + 2);
      arc(ctx, point.x, point.y, (i === 0 ? 4 : 2.5) * board.scale);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (armyTargeting && army.side === 'player') {
      arc(ctx, front.x, front.y, 12);
      ctx.strokeStyle = '#bdf8e3';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 12px ${SANS}`;
    label(ctx, String(army.troops), front.x, front.y - 12);
  }

  for (const node of Object.values(battle.nodes)) {
    const candidate = armed ? validSkillTarget(battle, armed, node.id) :
      !!drag && canDispatch(battle, battle.nodes[drag.from], node, ratio);
    drawNode(ctx, board, node, battle, node.id === selected || node.id === over?.id, candidate);
  }

  for (const effect of battle.effects) {
    const age = battle.time - effect.at;
    if (effect.type === 'shot') {
      if (age > 0.28) continue;
      const tower = battle.nodes[effect.from];
      ctx.globalAlpha = 1 - age / 0.28;
      ctx.lineWidth = 4;
      ctx.strokeStyle = RTS_COLORS[tower.owner] + '80';
      const start = boardPoint(board, tower);
      const hit = boardPoint(board, effect);
      line(ctx, start, hit);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#fff1d1';
      line(ctx, start, hit);
    } else {
      const point = boardPoint(board, battle.nodes[effect.node]);
      ctx.globalAlpha = Math.min(1, (1.1 - age) * 2.5);
      ctx.font = `700 ${15 * board.scale}px ${SERIF}`;
      ctx.fillStyle = RTS_COLORS[effect.side];
      label(ctx, effect.text, point.x, point.y - (34 + 18 * age) * board.scale);
    }
    ctx.globalAlpha = 1;
  }
}
