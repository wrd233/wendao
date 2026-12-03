import type { DaoPressureTier } from '../../data/karmaRealms';
import type { DuelArenaMechanic } from './duelArena';

export const DUEL_WIDTH = 800;
export const DUEL_HEIGHT = 480;
export const PLAYER_RADIUS = 11;
export const ENEMY_RADIUS = 18;
export const TURRET_RADIUS = 15;
export const DUEL_CENTER = { x: DUEL_WIDTH / 2, y: DUEL_HEIGHT / 2 };

export type DuelPatternId = 'spiral_barrage' | 'blink_slash' | 'hazard_zones' | 'golden_reflect' | 'turret_summon' |
  'cross_grid' | 'safe_eye' | 'mirror_clones' | 'orbit_blades' | 'expanding_rings' | 'vortex_pull' | 'quake_slam' |
  'sword_rain' | 'thunder_pillars' | 'toxic_tide' | 'star_beams';

export type DuelArenaTheme = 'ink' | 'sword' | 'venom' | 'five_elements' | 'thunder' | 'astral' | 'stone' | 'void' | 'ember';
export type SchoolExamRule = 'sword_aura' | 'vajra_bell' | 'thunder_pillar' | 'venom_tide' | 'array_nodes';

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
  arenaTheme?: DuelArenaTheme;
  schoolRule?: SchoolExamRule;
  grandmasterSeal?: true;
}

export type DuelHazardShape =
  | { kind: 'line'; from: DuelPoint; to: DuelPoint; radius: number; ink?: 'sword' | 'thunder' }
  | { kind: 'zone'; center: DuelPoint; radius: number; color: 'poison' | 'fire' | 'thunder' | 'quake' }
  | { kind: 'safe_eye'; center: DuelPoint; radius: number }
  | { kind: 'vortex'; center: DuelPoint; radius: number }
  | { kind: 'ring'; center: DuelPoint; radius: number; maxRadius: number; width: number; gap: number; gapWidth: number }
  | { kind: 'tide'; inset: number }
  | { kind: 'star_beam'; center: DuelPoint; radius: number; angle: number; spin: number };

export interface DuelHazardPlan {
  shape: DuelHazardShape;
  delay: number;
  duration: number;
  damageScale: number;
}

export interface DuelVolleyPlan {
  delay: number;
  angle: number;
  count: number;
  arc: number;
  speed: number;
  damageScale: number;
  origin?: DuelPoint;
  curve?: number;
  art?: 'rain' | 'void';
}

export interface DuelStrikeSequence {
  kind: 'quake' | 'thunder';
  remaining: number;
  gap: number;
  warning: number;
}

export interface DuelPatternPlan {
  windup: number;
  interruptible?: false;
  blinkTo?: DuelPoint;
  hazards?: DuelHazardPlan[];
  telegraphs?: DuelHazardShape[];
  volleys?: DuelVolleyPlan[];
  reflectDuration?: number;
  turrets?: DuelPoint[];
  clones?: DuelPoint[];
  bladeTargets?: DuelPoint[];
  strikes?: DuelStrikeSequence;
}

interface PatternContext {
  opponent: DuelPoint;
  player: DuelPoint;
  phase: 1 | 2;
  turn: number;
  cycle: number;
  theme: DuelArenaTheme;
}

export function confineDuelPoint({ x, y }: DuelPoint, margin = 16): DuelPoint {
  return { x: Math.max(margin, Math.min(DUEL_WIDTH - margin, x)),
    y: Math.max(margin, Math.min(DUEL_HEIGHT - margin, y)) };
}

export function duelAngle(from: DuelPoint, to: DuelPoint) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

export function duelAlong(origin: DuelPoint, angle: number, distance: number): DuelPoint {
  return { x: origin.x + Math.cos(angle) * distance, y: origin.y + Math.sin(angle) * distance };
}

function duelLine(center: DuelPoint, angle: number, halfLength: number, radius: number, ink?: 'sword' | 'thunder') {
  return { kind: 'line' as const, from: duelAlong(center, angle, -halfLength),
    to: duelAlong(center, angle, halfLength), radius, ink };
}

export function starBeamLine(shape: Extract<DuelHazardShape, { kind: 'star_beam' }>) {
  return duelLine(shape.center, shape.angle, 1000, shape.radius);
}

export function duelTideBounds(inset: number) {
  return { x: inset * 1.35, y: inset, width: DUEL_WIDTH - inset * 2.70, height: DUEL_HEIGHT - 2 * inset };
}

export function planDuelStrike(kind: DuelStrikeSequence['kind'], center: DuelPoint, delay: number): DuelHazardPlan[] {
  if (kind === 'thunder') return [{
    shape: { kind: 'zone', center, color: 'thunder', radius: 45 }, delay, duration: .20, damageScale: 1.58,
  }];
  return [
    { shape: { kind: 'zone', center, color: 'quake', radius: 54 }, delay, duration: .18, damageScale: 1.18 },
    { shape: duelLine(center, 0, 132, 12), delay, duration: .18, damageScale: .93 },
    { shape: duelLine(center, Math.PI / 2, 132, 12), delay, duration: .18, damageScale: .93 },
    { shape: { kind: 'ring', center, radius: 37, maxRadius: 227, width: 8, gap: 0, gapWidth: 0 },
      delay: delay + .085, duration: .76, damageScale: .71 },
  ];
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
    const flankPoint = duelAlong(player, flank, 122);
    const gap = Math.hypot(flankPoint.x - opponent.x, flankPoint.y - opponent.y);
    const blinkTo = confineDuelPoint(duelAlong(opponent, duelAngle(opponent, flankPoint), Math.min(120, gap)), 25);
    const aim = duelAngle(blinkTo, player);
    return {
      windup: .64, blinkTo,
      hazards: [-.23, 0, .23].map((offset, index) => ({
        shape: { kind: 'line', from: blinkTo, to: duelAlong(blinkTo, aim + offset, 510), radius: 13 },
        delay: index * (phase === 1 ? .13 : .085), duration: .115, damageScale: 1.22,
      })),
    };
  },
  hazard_zones: ({ player, phase, turn, cycle, theme }) => ({
    windup: .62,
    hazards: Array.from({ length: phase === 1 ? 3 : 4 }, (_, index) => ({
      shape: {
        kind: 'zone', center: index === 0 ? player : confineDuelPoint(duelAlong(player, index * 2.1 + turn, 118), 24),
        radius: index === 0 ? 73 : 60,
        color: theme === 'venom' || (theme !== 'ember' && (cycle + turn) % 2 === 1) ? 'poison' : 'fire',
      },
      delay: index * .12, duration: phase === 1 ? 2.5 : 3.2, damageScale: .48,
    })),
  }),
  golden_reflect: () => ({ windup: .45, reflectDuration: 2.8 }),
  turret_summon: ({ player }) => {
    const y = player.y < DUEL_HEIGHT / 2 ? 98 : DUEL_HEIGHT - 98;
    const turrets = [{ x: 65, y }, { x: DUEL_WIDTH - 65, y: DUEL_HEIGHT - y }];
    return { windup: .58, turrets, telegraphs: turrets.map((center) => ({ kind: 'zone', color: 'poison', center, radius: 21 })) };
  },
  cross_grid: ({ player, phase, turn }) => {
    const center = confineDuelPoint({ x: player.x + (turn % 2 ? -32 : 32), y: player.y }, 72);
    const orientation = turn % 2 ? 0 : Math.PI / 4;
    return {
      windup: .78,
      hazards: Array.from({ length: phase === 1 ? 2 : 4 }, (_, index) => ({
        shape: duelLine(center, orientation + index * Math.PI / (phase === 1 ? 2 : 4), 1000, 16, 'thunder'),
        delay: 0, duration: .22, damageScale: 1.48,
      })),
    };
  },
  safe_eye: ({ player, phase, turn }) => ({
    windup: 1.26, interruptible: false,
    hazards: [{
      shape: { kind: 'safe_eye', center: confineDuelPoint(duelAlong(player, turn * 2.4 + 1.3, 177), 70),
        radius: phase === 1 ? 62 : 54 },
      delay: 0, duration: .31, damageScale: 2.1,
    }],
  }),
  mirror_clones: ({ opponent, player }) => {
    const axis = duelAngle(opponent, player);
    const clones = [-1, 1].map((side) => confineDuelPoint(duelAlong(opponent, axis + side * 1.34, 135), 43));
    return { windup: .76, clones, telegraphs: clones.map((center) => ({ kind: 'zone', color: 'poison', center, radius: 24 })) };
  },
  orbit_blades: ({ opponent, player, phase }) => {
    const angle = duelAngle(opponent, player);
    const offsets = phase === 1 ? [-.34, 0, .34] : [-.48, -.24, 0, .24, .48];
    const bladeTargets = offsets.map((offset) => confineDuelPoint(duelAlong(opponent, angle + offset, 350), 36));
    return { windup: .68, bladeTargets, telegraphs: bladeTargets.map((to) => ({ kind: 'line', from: opponent, to, radius: 8, ink: 'sword' })) };
  },
  expanding_rings: ({ opponent, player, phase, turn }) => ({
    windup: .72,
    hazards: Array.from({ length: phase === 1 ? 2 : 3 }, (_, index) => ({
      shape: { kind: 'ring', center: opponent, radius: 36, maxRadius: 640, width: 10,
        gap: duelAngle(opponent, player) + (turn % 2 ? .65 : -.65) + index * .22, gapWidth: 1.12 },
      delay: index * .37, duration: 1.68, damageScale: 1.1,
    })),
  }),
  vortex_pull: ({ phase, turn }) => {
    const center = { x: DUEL_CENTER.x + (turn % 2 ? 88 : -88), y: DUEL_CENTER.y };
    const corners = [{ x: 23, y: 23 }, { x: 777, y: 23 }, { x: 777, y: 457 }, { x: 23, y: 457 }];
    return {
      windup: .86,
      hazards: [{ shape: { kind: 'vortex', center, radius: 122 }, delay: 0, duration: 2.6, damageScale: .64 }],
      volleys: [0, .58, 1.22].flatMap((delay) => corners.map((origin, quadrant) => ({
        origin, delay, angle: duelAngle(origin, center) - .34, count: phase === 1 ? 2 : 3, arc: .29,
        speed: 232, damageScale: .68, curve: .62 + quadrant % 2 * .13, art: 'void' as const,
      }))),
    };
  },
  quake_slam: ({ player }) => ({
    windup: .81, hazards: planDuelStrike('quake', player, 0),
    strikes: { kind: 'quake', remaining: 2, gap: .74, warning: .40 },
  }),
  sword_rain: ({ player, phase, turn }) => {
    const slope = turn % 2 ? -.33 : .33;
    const angle = Math.atan2(1, slope);
    const spacing = phase === 1 ? 53 : 43;
    const safeLane = Math.max(75, Math.min(DUEL_WIDTH - 75, player.x + (turn % 2 ? -51 : 51))) - slope * player.y;
    const lanes: DuelPoint[] = [];
    for (let x = -170; x <= DUEL_WIDTH + 170; x += spacing) {
      if (Math.abs(x - safeLane) < 57) continue;
      const y = slope > 0 ? Math.max(-10, -x / slope) : Math.max(-10, (DUEL_WIDTH - x) / slope);
      const origin = { x: x + slope * y, y };
      if (y >= DUEL_HEIGHT || origin.x < -10 || origin.x > DUEL_WIDTH + 10) continue;
      lanes.push(origin);
    }
    return {
      windup: .93,
      telegraphs: lanes.map((from) => ({ kind: 'line', from, to: duelAlong(from, angle, 535), radius: 4.5, ink: 'sword' })),
      volleys: [0, .29, .58, .87].flatMap((delay) => lanes.map((origin, index) => ({
        origin, delay: delay + index % 3 * .045, angle, count: 1, arc: 0, speed: 574, damageScale: .80, art: 'rain' as const,
      }))),
    };
  },
  thunder_pillars: ({ player }) => ({
    windup: .94, hazards: planDuelStrike('thunder', player, 0),
    strikes: { kind: 'thunder', remaining: 2, gap: .78, warning: .46 },
  }),
  toxic_tide: () => ({
    windup: 1.02,
    hazards: [{ shape: { kind: 'tide', inset: 26 }, delay: 0, duration: 3.3, damageScale: .60 }],
  }),
  star_beams: ({ player, phase, turn }) => {
    const count = phase === 1 ? 2 + turn % 2 : 3 + turn % 2;
    const start = duelAngle(DUEL_CENTER, player) + .28;
    return {
      windup: .91,
      hazards: Array.from({ length: count }, (_, index) => ({
        shape: { kind: 'star_beam', center: DUEL_CENTER, radius: 9, angle: start + index * Math.PI / count,
          spin: (turn % 2 ? -1 : 1) * (phase === 1 ? .54 : .70) },
        delay: 0, duration: 2.55, damageScale: .78,
      })),
    };
  },
};

export function planDuelPattern(id: DuelPatternId, context: PatternContext): DuelPatternPlan {
  const plan = PATTERNS[id](context);
  return context.phase === 1 ? plan : { ...plan, windup: plan.windup * .76 };
}
