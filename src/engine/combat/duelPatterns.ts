import type { DaoPressureTier } from '../../data/karmaRealms';
import type { DuelArenaMechanic } from './duelArena';

export const DUEL_WIDTH = 800;
export const DUEL_HEIGHT = 480;
export const PLAYER_RADIUS = 11;
export const ENEMY_RADIUS = 18;
export const TURRET_RADIUS = 15;

export type DuelPatternId = 'spiral_barrage' | 'blink_slash' | 'hazard_zones' |
  'golden_reflect' | 'turret_summon' | 'cross_grid';

export interface DuelPoint { x: number; y: number }

export interface DuelOpponent {
  id: string;
  name: string;
  maxHp: number;
  damage: number;
  speed: number;
  preferredRange: number;
  patterns: readonly [DuelPatternId, DuelPatternId, DuelPatternId] |
    readonly [DuelPatternId, DuelPatternId, DuelPatternId, DuelPatternId];
  openingLine: string;
  awakeningLine: string;
  forceAwakening?: boolean;
  daoPressureTier?: DaoPressureTier;
  arenaMechanic?: DuelArenaMechanic;
}

export type DuelHazardShape =
  | { kind: 'line'; from: DuelPoint; to: DuelPoint; radius: number }
  | { kind: 'zone'; center: DuelPoint; radius: number; color: 'poison' | 'fire' };

interface HazardPlan {
  shape: DuelHazardShape;
  delay: number;
  duration: number;
  damageScale: number;
}

interface VolleyPlan {
  delay: number;
  angle: number;
  count: number;
  arc: number;
  speed: number;
  damageScale: number;
}

export interface DuelPatternPlan {
  windup: number;
  interruptible?: false;
  strikeAt?: DuelPoint;
  blinkTo?: DuelPoint;
  hazards?: HazardPlan[];
  volleys?: VolleyPlan[];
  reflectDuration?: number;
  turrets?: DuelPoint[];
}

interface PatternContext {
  opponent: DuelPoint;
  player: DuelPoint;
  phase: 1 | 2;
  turn: number;
}

export function confineDuelPoint({ x, y }: DuelPoint, margin = 16): DuelPoint {
  return { x: Math.max(margin, Math.min(DUEL_WIDTH - margin, x)),
    y: Math.max(margin, Math.min(DUEL_HEIGHT - margin, y)) };
}

export function duelAngle(from: DuelPoint, to: DuelPoint) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function pointAlong(origin: DuelPoint, angle: number, distance: number): DuelPoint {
  return { x: origin.x + Math.cos(angle) * distance, y: origin.y + Math.sin(angle) * distance };
}

const PATTERNS: Record<DuelPatternId, (context: PatternContext) => DuelPatternPlan> = {
  spiral_barrage: ({ opponent, player, phase }) => ({
    windup: .52,
    volleys: Array.from({ length: phase === 1 ? 10 : 14 }, (_, index) => ({
      delay: index * (phase === 1 ? .12 : .082), angle: duelAngle(opponent, player) + index * .39,
      count: phase === 1 ? 2 : 4, arc: Math.PI * 2, speed: phase === 1 ? 205 : 248, damageScale: .72,
    })),
  }),
  blink_slash: ({ opponent, player, phase, turn }) => {
    const flank = duelAngle(player, opponent) + (turn % 2 ? 1 : -1) * Math.PI / 2;
    const flankPoint = pointAlong(player, flank, 122);
    const gap = Math.hypot(flankPoint.x - opponent.x, flankPoint.y - opponent.y);
    const blinkTo = confineDuelPoint(pointAlong(opponent, duelAngle(opponent, flankPoint), Math.min(120, gap)), 25);
    const aim = duelAngle(blinkTo, player);
    return {
      windup: .64, blinkTo,
      hazards: [-.23, 0, .23].map((offset, index) => ({
        shape: { kind: 'line', from: blinkTo, to: pointAlong(blinkTo, aim + offset, 510), radius: 13 },
        delay: index * (phase === 1 ? .13 : .085), duration: .115, damageScale: 1.22,
      })),
    };
  },
  hazard_zones: ({ player, phase, turn }) => ({
    windup: .62,
    hazards: Array.from({ length: phase === 1 ? 3 : 4 }, (_, index) => ({
      shape: {
        kind: 'zone', center: index === 0 ? player : confineDuelPoint(pointAlong(player, index * 2.1 + turn, 118), 24),
        radius: index === 0 ? 73 : 60, color: turn % 2 ? 'poison' : 'fire',
      },
      delay: index * .12, duration: phase === 1 ? 2.5 : 3.2, damageScale: .48,
    })),
  }),
  golden_reflect: () => ({ windup: .45, reflectDuration: 2.8 }),
  turret_summon: ({ player }) => {
    const y = player.y < DUEL_HEIGHT / 2 ? 98 : DUEL_HEIGHT - 98;
    return { windup: .58, turrets: [{ x: 65, y }, { x: DUEL_WIDTH - 65, y: DUEL_HEIGHT - y }] };
  },
  cross_grid: ({ player, phase, turn }) => {
    const center = confineDuelPoint({ x: player.x + (turn % 2 ? -32 : 32), y: player.y }, 72);
    const orientation = turn % 2 ? 0 : Math.PI / 4;
    return {
      windup: .78, strikeAt: player,
      hazards: Array.from({ length: phase === 1 ? 2 : 4 }, (_, index) => {
        const angle = orientation + index * Math.PI / (phase === 1 ? 2 : 4);
        return {
          shape: { kind: 'line', from: pointAlong(center, angle, -1000), to: pointAlong(center, angle, 1000), radius: 16 },
          delay: 0, duration: .22, damageScale: 1.48,
        };
      }),
    };
  },
};

export function planDuelPattern(id: DuelPatternId, context: PatternContext): DuelPatternPlan {
  const plan = PATTERNS[id](context);
  return context.phase === 1 ? plan : { ...plan, windup: plan.windup * .76 };
}
