import { PLAYER_RADIUS, type DuelPoint } from './duelPatterns';

export type DuelArenaMechanic = 'sword_graves' | 'venom_pools' | 'five_nodes' | 'lightning_rods' | 'star_eyes';
export type DuelArenaSpotKind = 'sword_eye' | 'healing_crystal' | 'ancient_sword' | 'cleansing_lotus' | 'element_node' | 'astral_eye';
export type DuelArenaSpot = DuelPoint & { kind: DuelArenaSpotKind; radius: number; timeLeft: number };

export const DUEL_LIGHTNING_RODS = [{ x: 308, y: 138 }, { x: 492, y: 342 }] as const;
export const ROD_CAPTURE_RADIUS = 38;

function onSpot(point: DuelPoint, spot: DuelArenaSpot, margin = 0) {
  return (point.x - spot.x) ** 2 + (point.y - spot.y) ** 2 <= (spot.radius + margin) ** 2;
}

const CENTER_SPOTS = [{ x: 366, y: 150 }, { x: 464, y: 326 }, { x: 287, y: 277 }, { x: 538, y: 203 }];
const SWORD_SPOTS = [{ x: 120, y: 143 }, { x: 680, y: 337 }, { x: 670, y: 136 }, { x: 130, y: 340 }];
const ELEMENT_SPOTS = Array.from({ length: 5 }, (_, index) => {
  const angle = (index / 5 - .25) * 2 * Math.PI;
  return { x: 400 + Math.cos(angle) * 174, y: 240 + Math.sin(angle) * 112 };
});

const EXCLUSIVE_SPOTS = {
  sword_graves: { kind: 'ancient_sword', firstIn: 4.2, period: 9, duration: 7, radius: 22, points: SWORD_SPOTS },
  venom_pools: { kind: 'cleansing_lotus', firstIn: 3.6, period: 8, duration: 6, radius: 24, points: CENTER_SPOTS },
  five_nodes: { kind: 'element_node', firstIn: 1.8, period: 3.6, duration: 3.6, radius: 42, points: ELEMENT_SPOTS },
  star_eyes: { kind: 'astral_eye', firstIn: 4.8, period: 8, duration: 5.8, radius: 24, points: CENTER_SPOTS },
} satisfies Partial<Record<DuelArenaMechanic, {
  kind: DuelArenaSpotKind; firstIn: number; period: number; duration: number; radius: number; points: DuelPoint[];
}>>;

export class DuelArena {
  spot: DuelArenaSpot | null = null;
  swordEyeTime = 0;
  readonly rods: readonly DuelPoint[];
  private untilSpawn: number;
  private turn = 0;
  private readonly landmark: (typeof EXCLUSIVE_SPOTS)[keyof typeof EXCLUSIVE_SPOTS] | null;

  constructor(mechanic: DuelArenaMechanic | undefined) {
    this.landmark = mechanic && mechanic !== 'lightning_rods' ? EXCLUSIVE_SPOTS[mechanic] : null;
    this.rods = mechanic === 'lightning_rods' ? DUEL_LIGHTNING_RODS : [];
    this.untilSpawn = mechanic === 'lightning_rods' ? Infinity : this.landmark?.firstIn ?? 11;
  }

  advance(dt: number, player: DuelPoint, canClaimLotus = true): DuelArenaSpot | null {
    this.swordEyeTime = Math.max(0, this.swordEyeTime - dt);
    if (this.spot) {
      this.spot.timeLeft -= dt;
      if (this.spot.timeLeft <= 0) this.spot = null;
    }
    this.untilSpawn -= dt;
    if (this.untilSpawn <= 0) {
      const landmark = this.landmark;
      const points = landmark?.points ?? CENTER_SPOTS;
      const kind = landmark?.kind ?? (this.turn % 2 === 0 ? 'sword_eye' : 'healing_crystal');
      this.spot = { ...points[this.turn % points.length], kind, radius: landmark?.radius ?? 24, timeLeft: landmark?.duration ?? 7 };
      this.untilSpawn += landmark?.period ?? 11;
      this.turn++;
    }
    const spot = this.spot;
    if (!spot || (spot.kind === 'cleansing_lotus' && !canClaimLotus) || spot.kind === 'element_node' || !onSpot(player, spot, PLAYER_RADIUS)) return null;
    this.spot = null;
    return spot;
  }

  revealAstralEye(point: DuelPoint) {
    this.spot = { ...point, kind: 'astral_eye', radius: 24, timeLeft: 5.8 };
    this.untilSpawn = 8;
  }

  damageMultiplier(player: DuelPoint) {
    return this.spot?.kind === 'element_node' && onSpot(player, this.spot) ? 1.55 : 1;
  }
}

export function findGroundingRod(point: DuelPoint, rods: readonly DuelPoint[]) {
  return rods.find((rod) => (point.x - rod.x) ** 2 + (point.y - rod.y) ** 2 <= ROD_CAPTURE_RADIUS ** 2);
}
