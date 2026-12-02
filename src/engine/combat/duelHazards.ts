import { duelAngle, duelTideBounds, PLAYER_RADIUS, starBeamLine, type DuelHazardPlan, type DuelHazardShape, type DuelPoint } from './duelPatterns';

export type ActiveDuelHazard = DuelHazardPlan & { age: number; landed?: true };

export function segmentDistanceSquared(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const squaredLength = dx * dx + dy * dy;
  const along = squaredLength === 0 ? 0
    : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / squaredLength));
  const x = px - ax - along * dx;
  const y = py - ay - along * dy;
  return x * x + y * y;
}

function distanceToTrack(point: DuelPoint, from: DuelPoint, to: DuelPoint) {
  return segmentDistanceSquared(point.x, point.y, from.x, from.y, to.x, to.y);
}

function crossesLine(from: DuelPoint, to: DuelPoint, line: Extract<DuelHazardShape, { kind: 'line' }>) {
  const side = (p: DuelPoint, a: DuelPoint, b: DuelPoint) => (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
  if (side(from, line.from, line.to) * side(to, line.from, line.to) < 0 &&
      side(line.from, from, to) * side(line.to, from, to) < 0) return true;
  return Math.min(distanceToTrack(from, line.from, line.to), distanceToTrack(to, line.from, line.to),
    distanceToTrack(line.from, from, to), distanceToTrack(line.to, from, to)) <= (PLAYER_RADIUS + line.radius) ** 2;
}

export function crossesDuelHazard(from: DuelPoint, to: DuelPoint, shape: DuelHazardShape): boolean {
  switch (shape.kind) {
    case 'line':
      return crossesLine(from, to, shape);
    case 'star_beam':
      return crossesLine(from, to, starBeamLine(shape));
    case 'zone':
      return distanceToTrack(shape.center, from, to) <= (shape.radius + PLAYER_RADIUS) ** 2;
    case 'safe_eye':
      return (to.x - shape.center.x) ** 2 + (to.y - shape.center.y) ** 2 > (shape.radius - PLAYER_RADIUS * .5) ** 2;
    case 'vortex':
      return distanceToTrack(shape.center, from, to) <= (shape.radius * .31 + PLAYER_RADIUS) ** 2;
    case 'ring':
      return [from, to].some((point) => {
        const range = Math.hypot(point.x - shape.center.x, point.y - shape.center.y);
        if (Math.abs(range - shape.radius) > shape.width + PLAYER_RADIUS) return false;
        const angle = duelAngle(shape.center, point) - shape.gap;
        return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) >= shape.gapWidth / 2;
      });
    case 'tide': {
      const { x, y, width, height } = duelTideBounds(shape.inset);
      return to.x < x + PLAYER_RADIUS || to.y < y + PLAYER_RADIUS ||
        to.x > x + width - PLAYER_RADIUS || to.y > y + height - PLAYER_RADIUS;
    }
  }
}

export function duelHazardAt({ shape, age, delay, duration }: ActiveDuelHazard): DuelHazardShape {
  if (age < delay) return shape;
  const progress = (age - delay) / duration;
  if (shape.kind === 'zone' && (shape.color === 'fire' || shape.color === 'poison')) {
    return { ...shape, radius: shape.radius * (.58 + .66 * progress) };
  }
  if (shape.kind === 'ring') return { ...shape, radius: shape.radius + (shape.maxRadius - shape.radius) * progress };
  if (shape.kind === 'tide') return { ...shape, inset: shape.inset + progress * 110 };
  if (shape.kind === 'star_beam') return { ...shape, angle: shape.angle + (age - delay) * shape.spin };
  return shape;
}

export const parryableDuelHazard = (shape: DuelHazardShape) => shape.kind === 'line' || shape.kind === 'ring';
export const poisonousDuelHazard = (shape: DuelHazardShape) => shape.kind === 'tide' || (shape.kind === 'zone' && shape.color === 'poison');
