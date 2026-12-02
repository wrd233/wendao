import { GearBattle } from './gearBattle';
import { DuelFeedback, type DuelHitTone } from './duelFeedback';
import { renderDuel } from './duelRenderer';
import { StarBattle } from './starBattle';
import { setBattleActive } from './battleActivity';
import { NO_MEDICINE, type BattleMedicine } from '../../data/alchemyDepth';
import { calamityModifiers, daoPressure, type KarmaBattleProfile } from '../karmaEngine';
import {
  confineDuelPoint, duelAngle, DUEL_HEIGHT, DUEL_WIDTH, ENEMY_RADIUS, PLAYER_RADIUS, TURRET_RADIUS, planDuelPattern,
  type DuelHazardShape, type DuelOpponent, type DuelPatternId, type DuelPatternPlan, type DuelPoint,
} from './duelPatterns';

export const DUEL_STEP = 1 / 120;
const STEP = DUEL_STEP;
const DASH_COOLDOWN = 1.6;
const DASH_DURATION = .14;
const DASH_DISTANCE = 146;
const DODGE_SLOW = .28;
const SLOW_RATE = .25;
const GLIDE_WINDUP = .20;
const GLIDE_DURATION = .18;
const MAX_SHOTS = 112;
const MAX_ENEMY_SHOTS = 96;
const COUNTER_DURATION = 2.5;
const COUNTER_DAMAGE = 1.55;

export interface DuelPlayerStats {
  maxHp: number;
  swordTrueFraction?: number;
  swordApex?: boolean;
  bodyApex?: boolean;
  chief?: import('../../types/modifiers').DerivedStats['chief'];
  gear?: import('../../types/modifiers').DerivedStats['gear'];
  stars?: import('../../types/modifiers').DerivedStats['stars'];
  swordDamage: number;
  swordInterval: number;
  ultimateDamage: number;
  damageReduction: number;
  style?: import('../../types/modifiers').DerivedStats['style'];
  thunderPower?: number;
  critChance?: number;
  critMultiplier?: number;
  poisonPower?: number;
}

export type DuelResult = 'victory' | 'defeat';
type ShotKind = 'sword' | 'enemy' | 'reflection' | 'counter';
type MotionPoint = DuelPoint & { prevX: number; prevY: number };
type Actor = MotionPoint & { hp: number; vx: number; vy: number; flash: number };
type Shot = MotionPoint & {
  vx: number; vy: number; damage: number; kind: ShotKind; radius: number; tone: DuelHitTone;
  dragon: boolean; pastTurret?: Turret; pastOpponent?: boolean;
};
type Turret = DuelPoint & { hp: number; maxHp: number; shotIn: number; timeLeft: number };
type Glide = { origin: DuelPoint; target: DuelPoint; age: number };
type HazardPlan = NonNullable<DuelPatternPlan['hazards']>[number];

export interface DuelHud {
  playerHp: number;
  playerMaxHp: number;
  opponentHp: number;
  opponentMaxHp: number;
  rage: number;
  dashCooldown: number;
  perfectDodgeFlash: number;
  counterTimeLeft: number;
  phase: 1 | 2;
  charging: DuelPatternId | null;
  reflectTimeLeft: number;
  stunTimeLeft: number;
  dialogue: string | null;
  daoPressure: ReturnType<typeof daoPressure>;
  assisted: boolean;
  result: DuelResult | null;
}

export interface DuelView {
  hud: DuelHud;
  chief?: DuelPlayerStats['chief'];
  chiefPoint: DuelPoint;
  chiefCast: number;
  player: Readonly<Actor>;
  opponent: Readonly<Actor>;
  shots: readonly Readonly<Shot>[];
  turrets: readonly Readonly<Turret>[];
  hazards: readonly { shape: DuelHazardShape; warning: boolean }[];
  dashTrail: readonly DuelPoint[];
  dashTrailTimeLeft: number;
  elapsed: number;
  ultimateFlash: number;
  hitGrace: number;
  slowTimeLeft: number;
  playerShield: 'lotus' | 'shell' | null;
  feedback: Readonly<DuelFeedback>;
  shake: number;
  reducedMotion: boolean;
}

export interface DuelOptions {
  initialHp?: number;
  onStart?: () => BattleMedicine | undefined;
  onEnd?: (result: DuelResult) => void;
  onHud?: (hud: DuelHud) => void;
  karma?: KarmaBattleProfile;
  screenShakeEnabled?: () => boolean;
  render?: (ctx: CanvasRenderingContext2D, view: DuelView) => void;
}

type ActiveHazard = HazardPlan & { age: number };
type Cast = { id: DuelPatternId; plan: DuelPatternPlan; left: number };
type Volley = NonNullable<DuelPatternPlan['volleys']>[number];

const distance = (a: DuelPoint, b: DuelPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const move = (point: DuelPoint, angle: number, length: number) => ({
  x: point.x + Math.cos(angle) * length, y: point.y + Math.sin(angle) * length,
});
const isHostile = (shot: Shot) => shot.kind === 'enemy' || shot.kind === 'reflection';
const position = ({ x, y }: DuelPoint) => ({ x, y });
const lerp = (from: number, to: number, alpha: number) => from + (to - from) * alpha;

function atFrame<T extends MotionPoint>(point: T, alpha: number): T {
  return { ...point, x: lerp(point.prevX, point.x, alpha), y: lerp(point.prevY, point.y, alpha) };
}

function actorAt(x: number, y: number, hp: number): Actor {
  return { x, y, prevX: x, prevY: y, hp, vx: 0, vy: 0, flash: 0 };
}

function drift(actor: Actor, dt: number, margin: number) {
  const x = actor.x + actor.vx * dt;
  const y = actor.y + actor.vy * dt;
  Object.assign(actor, confineDuelPoint({ x, y }, margin));
  if (actor.x !== x) actor.vx = 0;
  if (actor.y !== y) actor.vy = 0;
}

function steer(actor: Actor, vx: number, vy: number, dt: number, response: number, margin: number) {
  const blend = 1 - Math.exp(-response * dt);
  actor.vx += (vx - actor.vx) * blend;
  actor.vy += (vy - actor.vy) * blend;
  drift(actor, dt, margin);
}

function segmentDistanceSquared(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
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

function shotContacts(shot: Shot, actor: Actor, radius: number) {
  return segmentDistanceSquared(0, 0, shot.prevX - actor.prevX, shot.prevY - actor.prevY,
    shot.x - actor.x, shot.y - actor.y) <= (radius + shot.radius) ** 2;
}

function crossesHazard(from: DuelPoint, to: DuelPoint, shape: DuelHazardShape) {
  const radiusSquared = (PLAYER_RADIUS + shape.radius) ** 2;
  if (shape.kind === 'zone') return distanceToTrack(shape.center, from, to) <= radiusSquared;
  const side = (p: DuelPoint, a: DuelPoint, b: DuelPoint) => (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
  if (side(from, shape.from, shape.to) * side(to, shape.from, shape.to) < 0 &&
      side(shape.from, from, to) * side(shape.to, from, to) < 0) return true;
  return Math.min(distanceToTrack(from, shape.from, shape.to), distanceToTrack(to, shape.from, shape.to),
    distanceToTrack(shape.from, from, to), distanceToTrack(shape.to, from, to)) <= radiusSquared;
}

const MOVEMENT_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
} as const;
type MovementKey = keyof typeof MOVEMENT_KEYS;

export class DuelEngine {
  readonly challenger: DuelOpponent;
  private readonly daoPressure: ReturnType<typeof daoPressure>;
  private poisonExposure = 0;
  private bodyApexUsed = false;
  private readonly gearBattle = new GearBattle();
  private readonly starBattle = new StarBattle();
  private player: Actor;
  private opponent: Actor;
  private result: DuelResult | null = null;
  private phase: 1 | 2 = 1;
  private rage = 20;
  private dashCooldown = 0;
  private dashTimeLeft = 0;
  private dashAngle = 0;
  private perfectOnDash = false;
  private slowTimeLeft = 0;
  private opponentGlide: Glide | null = null;
  private readonly feedback = new DuelFeedback();
  private shieldArt: 'lotus' | 'shell' = 'lotus';
  private chiefCast = 0;
  private poJunIn = 0;
  private perfectDodgeFlash = 0;
  private counterTimeLeft = 0;
  private hitGrace = 0;
  private firstStrike = true;
  private medicine = NO_MEDICINE;
  private started = false;
  private savedByPill = false;
  private landedSwords = 0;
  private attackIn = .22;
  private patternIn = 1.15;
  private blinkIn = 2.7;
  private turn = 0;
  private reflectTimeLeft = 0;
  private stunTimeLeft = 0;
  private dialogueTimeLeft = 2.4;
  private cast: Cast | null = null;
  private shots: Shot[] = [];
  private hazards: ActiveHazard[] = [];
  private volleys: Volley[] = [];
  private turrets: Turret[] = [];
  private dashTrail: DuelPoint[] = [];
  private dashTrailTimeLeft = 0;
  private ultimateFlash = 0;
  private assisted = false;
  private paused = false;
  private elapsed = 0;
  private facing = 0;
  private cursor: DuelPoint | null = null;
  private keys = new Set<MovementKey>();
  private movement: DuelPoint = { x: 0, y: 0 };

  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private motionQuery: MediaQueryList | null = null;
  private frameId = 0;
  private lastFrame = 0;
  private accumulator = 0;
  private hudTime = 0;

  constructor(challenger: DuelOpponent, private readonly stats: DuelPlayerStats,
    private readonly options: DuelOptions = {}) {
    const calamity = calamityModifiers(options.karma?.calamityLevel ?? 0);
    this.daoPressure = daoPressure(challenger.daoPressureTier ?? 0, options.karma);
    this.challenger = {
      ...challenger,
      maxHp: challenger.maxHp * calamity.enemyHp,
      damage: challenger.damage * calamity.enemyAttack * this.daoPressure.attack,
      openingLine: this.daoPressure.taunt ?? challenger.openingLine,
    };
    const playerHp = options.initialHp === undefined ? stats.maxHp : Math.min(stats.maxHp, Math.max(1, options.initialHp));
    this.player = actorAt(200, DUEL_HEIGHT / 2, playerHp);
    this.opponent = actorAt(600, DUEL_HEIGHT / 2, this.challenger.maxHp);
  }

  /** Mount on a canvas whose displayed size is set by CSS. The engine owns its pixel dimensions. */
  start(canvas: HTMLCanvasElement) {
    this.stop();
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    if (canvas.tabIndex < 0) canvas.tabIndex = 0;
    canvas.addEventListener('pointermove', this.pointerMove);
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointerleave', this.pointerLeave);
    canvas.addEventListener('pointercancel', this.cancelPointer);
    canvas.addEventListener('contextmenu', this.preventContextMenu);
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.clearMovement);
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.resizeObserver = new ResizeObserver(this.resizeCanvas);
    this.resizeObserver.observe(canvas);
    this.resizeCanvas();
    if (!this.result) {
      setBattleActive(this, true);
      this.frameId = requestAnimationFrame(this.animate);
    }
  }

  stop() {
    setBattleActive(this, false);
    if (!this.ctx) return;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
    const { canvas } = this.ctx;
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerdown', this.pointerDown);
    canvas.removeEventListener('pointerleave', this.pointerLeave);
    canvas.removeEventListener('pointercancel', this.cancelPointer);
    canvas.removeEventListener('contextmenu', this.preventContextMenu);
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.clearMovement);
    this.motionQuery = null;
    this.ctx = null;
    this.resizeObserver = null;
    this.lastFrame = 0;
    this.accumulator = 0;
    this.clearMovement();
  }

  setPointerTarget(target: DuelPoint | null) {
    this.cursor = target && confineDuelPoint(target);
  }

  setMoveDirection(direction: DuelPoint) {
    this.movement = direction;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) this.clearMovement();
  }

  setAssist(enabled: boolean) {
    this.assisted = enabled;
  }

  triggerDash(): boolean {
    if (this.paused || this.result || this.dashCooldown > 0) return false;
    const target = this.manualTarget() ?? (this.assisted ? this.assistTarget() : null);
    if (target && distance(this.player, target) > 1) this.facing = duelAngle(this.player, target);
    this.dashAngle = this.facing;
    this.dashTimeLeft = DASH_DURATION;
    this.dashCooldown = DASH_COOLDOWN * (1 - (this.stats.stars?.quickDash ?? 0)) * (1 - this.medicine.wind) * (1 - (this.stats.style?.affixWind ?? 0));
    this.perfectOnDash = false;
    this.gearBattle.redDash = !!this.stats.gear?.redDash;
    if (this.stats.gear?.dashThunder && distance(this.player, this.opponent) < 220) this.gearThunder(1.2);
    this.dashTrail.length = 0;
    return true;
  }

  castUltimate(): boolean {
    if (this.paused || this.result || this.rage < 100) return false;
    this.rage = this.medicine.focusReserve ?? 0;
    if (this.medicine.focusReserve) this.medicine = { ...this.medicine, focusReserve: 0 };
    if (this.stats.gear?.freeze) this.starBattle.frozen = Math.max(2, this.starBattle.frozen);
    if (this.stats.gear?.swordDragon) this.gearBattle.dragon = 8;
    this.ultimateFlash = .42;
    if (this.cast) {
      this.cast = null;
      this.opponentGlide = null;
      this.stunTimeLeft = 1.15;
      this.patternIn = .65;
    }
    this.shots = this.shots.filter((shot) => !isHostile(shot) || distance(this.player, shot) > 112);
    for (const turret of this.turrets) {
      turret.hp -= this.stats.ultimateDamage * this.damageBonus;
    }
    this.turrets = this.turrets.filter(({ hp }) => hp > 0);
    const execution = this.stats.gear?.executeUltimate;
    const damage = execution && this.opponent.hp < this.challenger.maxHp * execution ? this.challenger.maxHp : this.stats.ultimateDamage;
    this.damageOpponent(damage * (this.reflectTimeLeft > 0 && !this.medicine.pierce ? .5 : 1));
    return true;
  }

  getHud(): DuelHud {
    return {
      playerHp: this.player.hp, playerMaxHp: this.stats.maxHp, opponentHp: this.opponent.hp,
      opponentMaxHp: this.challenger.maxHp, rage: this.rage, dashCooldown: this.dashCooldown,
      perfectDodgeFlash: this.perfectDodgeFlash, counterTimeLeft: this.counterTimeLeft, phase: this.phase,
      charging: this.cast?.id ?? null, reflectTimeLeft: this.reflectTimeLeft, stunTimeLeft: this.stunTimeLeft,
      dialogue: this.dialogueTimeLeft > 0
        ? (this.phase === 1 ? this.challenger.openingLine : this.challenger.awakeningLine) : null,
      daoPressure: this.daoPressure,
      assisted: this.assisted, result: this.result,
    };
  }

  getView(alpha = 1): DuelView {
    const reducedMotion = this.motionQuery?.matches ?? false;
    const player = alpha === 1 ? this.player : atFrame(this.player, alpha);
    return {
      hud: this.getHud(), chief: this.stats.chief, chiefPoint: this.chiefPosition(player), chiefCast: this.chiefCast,
      player, opponent: alpha === 1 ? this.opponent : atFrame(this.opponent, alpha),
      shots: alpha === 1 ? this.shots : this.shots.map((shot) => atFrame(shot, alpha)),
      turrets: this.turrets, hazards: this.hazardViews(),
      dashTrail: this.dashTrail, dashTrailTimeLeft: this.dashTrailTimeLeft,
      elapsed: this.elapsed, ultimateFlash: this.ultimateFlash, hitGrace: this.hitGrace,
      slowTimeLeft: this.slowTimeLeft, playerShield: this.starBattle.shield > 0 ? this.shieldArt : null,
      feedback: this.feedback, shake: !reducedMotion && (this.options.screenShakeEnabled?.() ?? true) ? this.feedback.shake : 0,
      reducedMotion,
    };
  }

  /** Advance one real-time 120 Hz tick. Canvas rendering and DOM input are optional. */
  step(): void {
    if (this.paused || this.result) return;
    if (!this.started) {
      this.started = true;
      this.medicine = this.options.onStart?.() ?? NO_MEDICINE;
      if (this.medicine.focus) this.rage = 100;
    }
    const slow = Math.min(STEP, this.slowTimeLeft);
    const dt = STEP - slow * (1 - SLOW_RATE);
    this.slowTimeLeft -= slow;
    this.perfectDodgeFlash = Math.max(0, this.perfectDodgeFlash - STEP);
    this.ultimateFlash = Math.max(0, this.ultimateFlash - STEP);
    this.dashTrailTimeLeft = Math.max(0, this.dashTrailTimeLeft - STEP);
    this.chiefCast = Math.max(0, this.chiefCast - STEP);
    this.feedback.advance(STEP);
    for (const actor of [this.player, this.opponent]) {
      actor.prevX = actor.x;
      actor.prevY = actor.y;
      actor.flash = Math.max(0, actor.flash - STEP);
    }

    this.advanceBuild(dt);
    if (this.result) return;
    const gear = this.stats.gear;
    this.poisonExposure = Math.max(0, this.poisonExposure - dt);
    this.rage = Math.min(100, this.rage + 3.4 * dt * (this.stats.style?.rageRate ?? 1) * (gear?.rageRate ?? 1));
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.counterTimeLeft = Math.max(0, this.counterTimeLeft - dt);
    this.reflectTimeLeft = Math.max(0, this.reflectTimeLeft - dt);
    this.stunTimeLeft = Math.max(0, this.stunTimeLeft - dt);
    this.dialogueTimeLeft = Math.max(0, this.dialogueTimeLeft - dt);
    this.hitGrace = Math.max(0, this.hitGrace - dt);

    const sliding = this.dashTimeLeft > 0;
    const previous = { x: this.player.prevX, y: this.player.prevY };
    this.movePlayer(dt);
    this.moveOpponent(dt);
    this.updatePattern(dt);
    this.updateTurrets(dt);
    this.attackIn -= dt;
    if (this.attackIn <= 0) this.fireSword();
    this.updateHazards(previous, dt, sliding);
    if (!this.result) this.updateShots(dt, sliding);
    if (sliding && this.dashTimeLeft === 0 && this.stats.style?.rebound && distance(this.player, this.opponent) < 145) {
      this.damageOpponent(this.stats.swordDamage * this.stats.style.rebound);
    }
    if (this.assisted && this.rage >= 100) this.castUltimate();
  }

  private chiefPosition(player = this.player): DuelPoint {
    return { x: player.x - 28 + player.vx * .015, y: player.y + 24 + Math.sin(this.elapsed * 3.2) * 5 };
  }

  private grantShield(amount: number, art: 'lotus' | 'shell') {
    if (amount < this.starBattle.shield) return;
    this.starBattle.shield = amount;
    this.shieldArt = art;
    this.feedback.effect(art, this.player, 39, .38);
  }

  private advanceBuild(dt: number) {
    const previous = this.elapsed;
    this.elapsed += dt;
    if (this.poJunIn > 0) {
      this.poJunIn = Math.max(0, this.poJunIn - dt);
      if (!this.poJunIn) this.damageOpponent(this.stats.swordDamage * 3.5, 'critical');
      if (this.result) return;
    }
    const chief = this.stats.chief;
    if (chief && Math.floor(this.elapsed / chief.interval) > Math.floor(previous / chief.interval)) {
      const origin = this.chiefPosition();
      this.chiefCast = .45;
      if (chief.style === 'ward') {
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * chief.force * .035);
        this.grantShield(this.stats.maxHp * chief.force * .10, 'lotus');
        this.feedback.effect('chain', origin, 14, .25, this.player);
      } else if (chief.style === 'thunder') {
        this.feedback.effect('chain', origin, 14, .22, this.opponent);
        this.gearThunder(chief.force);
      } else {
        this.fire(origin, duelAngle(origin, this.opponent), 760, this.stats.swordDamage * chief.force, 'sword', 8);
      }
      if (this.result) return;
    }
    const gear = this.stats.gear;
    const pulse = this.gearBattle.advance(dt, gear);
    if (pulse.shield) this.grantShield(pulse.shield * this.stats.maxHp, 'lotus');
    if (pulse.poison) {
      this.feedback.effect('poison', this.opponent, 78, 1.2);
      this.damageOpponent(this.stats.swordDamage * .8 * (this.stats.poisonPower ?? 1) *
        (Math.random() < (this.stats.critChance ?? 0) ? 2 : 1), 'poison');
    }
    if (pulse.companion) {
      const origin = this.chiefPosition();
      this.feedback.effect('lotus', origin, 21, .30);
      this.fire(origin, duelAngle(origin, this.opponent), 730, this.stats.swordDamage * 1.35, 'sword', 7);
    }
    if (pulse.thunder) this.gearThunder(1);
    if (this.result) return;
    const oldShield = this.starBattle.shield;
    const poJun = this.starBattle.advance(dt, this.stats.stars, this.stats.maxHp);
    if (this.starBattle.shield !== oldShield) {
      this.shieldArt = 'shell';
      this.feedback.effect('shell', this.player, 39, .4);
    }
    if (poJun) {
      this.feedback.effect('pojun', this.opponent, 86, .62);
      this.poJunIn = .20;
    }
  }

  private get damageBonus() {
    return this.counterTimeLeft > 0 ? COUNTER_DAMAGE : 1;
  }

  private manualTarget(): DuelPoint | null {
    const { player, movement } = this;
    if (movement.x || movement.y) return { x: player.x + movement.x * 20, y: player.y + movement.y * 20 };
    return this.cursor;
  }

  private movePlayer(dt: number) {
    const player = this.player;
    if (this.dashTimeLeft > 0) {
      const age = DASH_DURATION - this.dashTimeLeft;
      const tick = Math.min(STEP, this.dashTimeLeft);
      if (this.dashTrail.length < 6 && age + tick > this.dashTrail.length * DASH_DURATION / 6) {
        this.dashTrail.push(position(player));
      }
      this.dashTrailTimeLeft = .23;
      const speed = DASH_DISTANCE / DASH_DURATION * (1.22 - .44 * (age + tick / 2) / DASH_DURATION);
      player.vx = Math.cos(this.dashAngle) * speed;
      player.vy = Math.sin(this.dashAngle) * speed;
      drift(player, tick, 16);
      this.dashTimeLeft -= tick;
      if (this.dashTimeLeft === 0) {
        player.vx *= .29;
        player.vy *= .29;
      }
      return;
    }
    const manual = this.manualTarget();
    const target = manual ?? (this.assisted ? this.assistTarget() : null);
    const range = target ? distance(player, target) : 0;
    let speed = 0;
    if (target && range > 2) {
      this.facing = duelAngle(player, target);
      speed = Math.min(manual ? 246 : 176, range * 14);
    }
    steer(player, Math.cos(this.facing) * speed, Math.sin(this.facing) * speed, dt, speed ? 21 : 24, 16);
  }

  private assistTarget() {
    const hazards = this.hazardViews();
    const shots = this.shots.filter(isHostile);
    const candidates = [this.player, ...Array.from({ length: 8 }, (_, i) =>
      confineDuelPoint(move(this.player, i * Math.PI / 4, 54)))];
    const score = (point: DuelPoint) => {
      const warning = hazards.some(({ shape }) => crossesHazard(point, point, shape));
      const nearby = shots.some((shot) => distance(point, { x: shot.x + shot.vx * .18, y: shot.y + shot.vy * .18 }) < 26);
      return 150 * Number(warning) + 85 * Number(nearby) +
        Math.abs(distance(point, this.opponent) - 223) * .20 + distance(point, this.player) * .18;
    };
    let best = candidates[0];
    let bestScore = score(best);
    for (const point of candidates.slice(1)) {
      const value = score(point);
      if (value < bestScore) {
        best = point;
        bestScore = value;
      }
    }
    return best;
  }

  private moveOpponent(dt: number) {
    const opponent = this.opponent;
    if (this.stunTimeLeft > 0) {
      steer(opponent, 0, 0, dt, 24, 25);
      return;
    }
    const glide = this.opponentGlide;
    if (glide) {
      glide.age += dt;
      const t = Math.min(1, Math.max(0, (glide.age - GLIDE_WINDUP) / GLIDE_DURATION));
      const ease = t * t * (3 - 2 * t);
      opponent.x = lerp(glide.origin.x, glide.target.x, ease);
      opponent.y = lerp(glide.origin.y, glide.target.y, ease);
      opponent.vx = (opponent.x - opponent.prevX) / dt;
      opponent.vy = (opponent.y - opponent.prevY) / dt;
      if (t === 1) this.opponentGlide = null;
      return;
    }
    if (this.cast) {
      steer(opponent, 0, 0, dt, 28, 25);
      return;
    }
    const { preferredRange, speed } = this.challenger;
    const range = distance(opponent, this.player);
    const aim = duelAngle(opponent, this.player);
    const side = Math.sin(this.elapsed * 1.13);
    this.blinkIn -= dt;
    if (speed > 0 && this.blinkIn <= 0 && this.patternIn > GLIDE_WINDUP + GLIDE_DURATION) {
      this.blinkIn = this.phase === 1 ? 3.9 : 2.8;
      const direction = range < preferredRange ? aim + Math.PI + .75 * side : aim + .6 * side;
      this.queueGlide(confineDuelPoint(move(opponent, direction, 94), 25));
      return;
    }
    const radial = Math.max(-1, Math.min(1, (range - preferredRange) / 94));
    const pace = speed * (this.phase === 2 ? 1.22 : 1);
    steer(opponent, (Math.cos(aim) * radial - Math.sin(aim) * side * .72) * pace,
      (Math.sin(aim) * radial + Math.cos(aim) * side * .72) * pace, dt, 11, 25);
  }

  private queueGlide(target: DuelPoint) {
    this.opponentGlide = { origin: position(this.opponent), target, age: 0 };
    this.feedback.effect('glide', this.opponent, 24, GLIDE_WINDUP + GLIDE_DURATION + .16, target);
  }

  private updatePattern(dt: number) {
    this.volleys = this.volleys.filter((volley) => {
      volley.delay -= dt;
      if (volley.delay > 0) return true;
      this.fireVolley(this.opponent, volley.angle, volley.count, volley.arc, volley.speed, volley.damageScale);
      return false;
    });

    if (this.stunTimeLeft > 0) return;
    if (this.cast) {
      this.cast.left -= dt;
      if (this.cast.left > 0) return;
      const { plan } = this.cast;
      this.cast = null;
      if (plan.hazards) this.hazards.push(...plan.hazards.map((hazard) => ({ ...hazard, age: 0 })));
      if (plan.volleys) this.volleys.push(...plan.volleys);
      if (plan.reflectDuration) this.reflectTimeLeft = plan.reflectDuration;
      if (plan.turrets) {
        const turretHp = this.challenger.maxHp * .065;
        this.turrets = plan.turrets.map((point) => ({
          ...point, hp: turretHp, maxHp: turretHp, timeLeft: 6.5, shotIn: .38,
        }));
      }
      this.patternIn = this.phase === 1 ? 1.7 : 1.08;
      return;
    }

    this.patternIn -= dt;
    if (this.patternIn > 0) return;
    const patterns = this.challenger.patterns;
    const id = patterns[this.turn % patterns.length];
    const plan = planDuelPattern(id, {
      opponent: this.opponent, player: { x: this.player.x, y: this.player.y }, phase: this.phase, turn: this.turn,
    });
    this.turn++;
    if (plan.blinkTo) this.queueGlide(plan.blinkTo);
    this.cast = { id, plan, left: plan.windup };
  }

  private fireVolley(origin: DuelPoint, angle: number, count: number, arc: number, speed: number, scale: number) {
    for (let i = 0; i < count; i++) {
      const aim = angle + (i - (count - 1) / 2) * arc / count;
      this.fire(origin, aim, speed, this.challenger.damage * scale, 'enemy', 5);
    }
  }

  private updateTurrets(dt: number) {
    this.turrets = this.turrets.filter((turret) => {
      turret.timeLeft -= dt;
      if (turret.timeLeft <= 0) return false;
      turret.shotIn -= dt;
      if (turret.shotIn <= 0) {
        turret.shotIn += this.phase === 1 ? .86 : .61;
        this.fireVolley(turret, duelAngle(turret, this.player), this.phase === 1 ? 3 : 5, .62, 225, .55);
      }
      return true;
    });
  }

  private fireSword() {
    this.attackIn += this.stats.swordInterval;
    const target = this.turrets.reduce<DuelPoint>((closest, turret) =>
      distance(this.player, turret) < distance(this.player, closest) ? turret : closest, this.opponent);
    const style = this.stats.style;
    if (style?.heavySword && this.shots.some((shot) => shot.kind === 'sword')) return;
    const aim = duelAngle(this.player, target);
    const count = style?.heavySword ? 1 : 1 + (style?.extraSwords ?? 0);
    const chance = this.stats.critChance ?? 0;
    const multiplier = this.stats.critMultiplier ?? 1.65;
    const critical = chance > 0 && Math.random() < chance;
    const critDamage = (critical ? multiplier : 1) / (1 + chance * (multiplier - 1));
    const fury = critical && this.elapsed <= 35 ? this.medicine.fury : 0;
    const redDash = this.gearBattle.redDash;
    this.gearBattle.redDash = false;
    const tone = redDash || (critical && this.stats.stars?.redCrit) ? 'red' : critical ? 'critical' : 'normal';
    const dragon = this.gearBattle.dragon > 0;
    const damage = this.stats.swordDamage * critDamage * (redDash ? 3.5 : 1) * (1 + fury) / count ** .65;
    for (let i = 0; i < count; i++) {
      this.fire(this.player, aim + (i - (count - 1) / 2) * .045, 680, damage, 'sword',
        style?.heavySword ? 14 : dragon ? 9 : 4, tone, dragon);
    }
  }

  private fire({ x, y }: DuelPoint, angle: number, speed: number, damage: number, kind: ShotKind, radius: number,
    tone: DuelHitTone = 'normal', dragon = false) {
    const hostile = kind === 'enemy' || kind === 'reflection';
    if (this.shots.length >= (hostile ? MAX_ENEMY_SHOTS : MAX_SHOTS)) return;
    this.shots.push({ x, y, prevX: x, prevY: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage, kind, radius, tone, dragon });
  }

  private updateShots(dt: number, sliding: boolean) {
    const activeCount = this.shots.length;
    let kept = 0;
    for (let i = 0; i < activeCount; i++) {
      const shot = this.shots[i];
      if (this.advanceShot(shot, dt, sliding)) this.shots[kept++] = shot;
      if (this.result) break;
    }
    // Return shots spawned by an impact to the live list without moving them this tick.
    this.shots.copyWithin(kept, activeCount);
    this.shots.length = kept + this.shots.length - activeCount;
  }

  private advanceShot(shot: Shot, dt: number, sliding: boolean) {
    shot.prevX = shot.x;
    shot.prevY = shot.y;
    const hostile = isHostile(shot);
    if (hostile && this.starBattle.frozen) return true;
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (hostile) {
      if (shotContacts(shot, this.player, PLAYER_RADIUS)) {
        if (sliding) {
          this.perfectDodge();
          return true;
        }
        this.hitPlayer(shot.damage, shot);
        return false;
      }
    } else {
      if (shot.kind === 'sword' && this.turrets.length) {
        const turret = this.turrets.find((target) =>
          target !== shot.pastTurret && segmentDistanceSquared(target.x, target.y,
            shot.prevX, shot.prevY, shot.x, shot.y) <= (TURRET_RADIUS + shot.radius) ** 2);
        if (turret) {
          this.hitTurret(turret, shot);
          if (this.result || !shot.dragon) return false;
        }
      }
      if (!shot.pastOpponent && shotContacts(shot, this.opponent, ENEMY_RADIUS)) {
        const from = { x: shot.prevX, y: shot.prevY };
        if (shot.kind === 'counter') this.damageOpponent(shot.damage, 'critical', from);
        else this.hitWithSword(shot, from);
        if (!shot.dragon) return false;
        shot.pastOpponent = true;
      }
    }
    return shot.x >= -30 && shot.x <= DUEL_WIDTH + 30 && shot.y >= -30 && shot.y <= DUEL_HEIGHT + 30;
  }

  private hitTurret(turret: Turret, shot: Shot) {
    shot.pastTurret = turret;
    const damage = shot.damage * this.damageBonus;
    turret.hp -= damage;
    this.feedback.number(turret, damage, shot.tone);
    this.feedback.scatter(turret, shot.tone, 3);
    if (turret.hp <= 0) {
      this.turrets = this.turrets.filter((item) => item !== turret);
      if (this.stats.gear?.killShield) {
        this.grantShield(Math.min(this.stats.maxHp * .32, this.starBattle.shield + this.stats.maxHp * .05), 'lotus');
      }
    }
    if (this.stats.gear?.starChain) {
      this.feedback.effect('chain', this.player, 28, .28, this.opponent, turret);
      this.damageOpponent(shot.damage * .35);
    }
    this.rage = Math.min(100, this.rage + 2);
  }

  private hitWithSword(shot: Shot, from: DuelPoint) {
    const style = this.stats.style;
    const reflect = this.reflectTimeLeft > 0 && !style?.heavySword && !this.medicine.pierce;
    if (reflect) this.fire(this.opponent,
      duelAngle(this.opponent, this.player), 345, this.challenger.damage * 1.1, 'reflection', 6);
    this.rage = Math.min(100, this.rage + 4);
    this.landedSwords++;
    const thunder = style?.thunderChains && this.landedSwords % 4 === 0
      ? shot.damage * .5 * style.thunderChains * (this.stats.thunderPower ?? 1) : 0;
    const storm = style?.stormChance && Math.random() < style.stormChance ? shot.damage * .9 : 0;
    const poison = style?.plague || style?.duskPoison ? shot.damage * .24 * (this.stats.poisonPower ?? 1) : 0;
    const stars = this.stats.stars;
    const starCrit = (stars?.lightning || stars?.redCrit) && Math.random() < (this.stats.critChance ?? 0);
    const starDamage = shot.damage * ((stars?.burn ?? 0) +
      (starCrit ? (stars?.lightning ? .55 : 0) + (stars?.redCrit ? .48 : 0) : 0));
    if (stars?.leech) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + shot.damage * stars.leech);
    const gear = this.stats.gear;
    const gearCrit = (gear?.echoCrit || gear?.fireLotus) && Math.random() < (this.stats.critChance ?? 0);
    const gearPoison = gear ? shot.damage * (gear.toxin + .15 * Number(gear.armorToxin)) * (this.stats.poisonPower ?? 1) : 0;
    const gearDamage = gear ? shot.damage * (gear.burn + (gearCrit && gear.fireLotus ? .48 : 0) +
      (gear.starChain ? .20 : 0) + (shot.dragon ? .5 : 0) +
      (this.gearBattle.firstEcho ? gear.openingEcho : 0)) + this.gearBattle.echo + gearPoison : 0;
    if (gear?.armorToxin) this.poisonExposure = 4;
    this.gearBattle.firstEcho = false;
    this.gearBattle.echo = gear?.echoCrit && gearCrit ? shot.damage * .35 : 0;
    if (gear?.siphon) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + shot.damage * gear.siphon);
    if (gear?.spiritOnHit || (gear?.toxinFocus && (gear.toxin || poison))) this.rage = Math.min(100, this.rage + 2);
    if (gear?.starChain) this.feedback.effect('chain', this.player, 28, .24, this.opponent, this.turrets[0] ?? this.chiefPosition());
    if (thunder || storm || (starCrit && stars?.lightning)) this.feedback.effect('thunder', this.opponent, 34, .28);
    if (thunder && gear?.thunderTribulation && this.gearBattle.tribulation()) this.gearThunder(1.8, false);
    const keystoneEcho = this.stats.swordApex && this.landedSwords % 5 === 0 ? this.stats.swordDamage * 1.5 : 0;
    this.damageOpponent(keystoneEcho + gearDamage + starDamage + shot.damage * (this.stats.swordTrueFraction ?? 0) +
      shot.damage * (reflect ? .24 + .76 * (style?.affixPierce ?? 0) : 1) + thunder + storm + poison,
    starCrit && stars?.redCrit ? 'red' : shot.tone, from, poison + gearPoison);
    if (style?.leech) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * (style.frenzy ? .014 : .008));
  }

  private hazardShape(hazard: ActiveHazard): DuelHazardShape {
    const { shape, age, delay, duration } = hazard;
    if (shape.kind === 'line' || age < delay) return shape;
    return { ...shape, radius: shape.radius * (.58 + .66 * (age - delay) / duration) };
  }

  private hazardViews() {
    return [
      ...this.hazards.map((hazard) => ({ shape: this.hazardShape(hazard), warning: hazard.age < hazard.delay })),
      ...(this.cast?.plan.hazards ?? []).map(({ shape }) => ({ shape, warning: true })),
    ];
  }

  private updateHazards(previous: DuelPoint, dt: number, sliding: boolean) {
    this.hazards = this.hazards.filter((hazard) => {
      hazard.age += dt;
      return hazard.age < hazard.delay + hazard.duration;
    });
    for (const hazard of this.hazards) {
      const untilActive = hazard.delay - hazard.age;
      if (untilActive > (sliding ? .12 : 0) || !crossesHazard(previous, this.player, this.hazardShape(hazard))) continue;
      if (sliding) this.perfectDodge();
      else this.hitPlayer(this.challenger.damage * hazard.damageScale,
        hazard.shape.kind === 'zone' ? hazard.shape.center : hazard.shape.from);
      if (this.result) return;
    }
    if (!sliding || !this.cast) return;
    for (const hazard of this.cast.plan.hazards ?? []) {
      if (this.cast.left + hazard.delay <= .12 && crossesHazard(previous, this.player, hazard.shape)) this.perfectDodge();
    }
  }

  private perfectDodge() {
    if (this.perfectOnDash) return;
    this.perfectOnDash = true;
    this.slowTimeLeft = Math.max(this.slowTimeLeft, DODGE_SLOW);
    this.perfectDodgeFlash = .32;
    this.counterTimeLeft = COUNTER_DURATION;
    this.rage = Math.min(100, this.rage + 22);
    this.feedback.effect('ripple', this.player, 100, DODGE_SLOW);
    this.feedback.number(this.player, '破绽', 'critical');
    this.fire(this.player, duelAngle(this.player, this.opponent), 1050, this.stats.swordDamage * 1.65, 'counter', 15, 'critical');
  }

  private hitPlayer(damage: number, source: DuelPoint) {
    if (this.hitGrace > 0) return;
    const reduced = damage * (1 - this.stats.damageReduction);
    const absorbed = this.starBattle.absorb(reduced);
    const applied = Math.min(this.player.hp, reduced - absorbed);
    this.player.hp -= applied;
    this.hitGrace = .34;
    if (absorbed) this.feedback.effect(this.shieldArt, this.player, 44, .23);
    if (applied > 0) this.showHit(this.player, applied, 'red', source, 95);
    if (this.player.hp <= 0 && this.medicine.revive && !this.savedByPill) {
      this.savedByPill = true;
      this.player.hp = this.stats.maxHp * this.medicine.revive;
    }
    if (this.player.hp <= 0 && this.stats.bodyApex && !this.bodyApexUsed) {
      this.bodyApexUsed = true;
      this.player.hp = this.stats.maxHp * .30;
    }
    if (this.player.hp <= 0) this.finish('defeat');
    else {
      const gear = this.stats.gear;
      const retaliation = (absorbed ? (gear?.shieldBurst ? 1.95 : this.stats.stars?.shieldFraction ? .65 : 0) : 0) +
        (gear?.retaliation ?? 0) + (this.stats.style?.rebound ?? 0) + (gear?.shieldBurst && absorbed && !this.starBattle.shield ? 2 : 0);
      if (retaliation) this.damageOpponent(this.stats.swordDamage * retaliation);
    }
  }

  private gearThunder(scale: number, count = true) {
    const tribulation = count && this.stats.gear?.thunderTribulation && this.gearBattle.tribulation();
    this.feedback.effect('thunder', this.opponent, tribulation || !count ? 74 : 41, .38);
    this.damageOpponent(this.stats.swordDamage * (scale + (tribulation ? 1.8 : 0)) * (this.stats.thunderPower ?? 1), 'thunder');
  }

  private showHit(actor: Actor, damage: number, tone: DuelHitTone, source: DuelPoint, recoil: number) {
    actor.flash = .08;
    const angle = duelAngle(source, actor);
    if (actor !== this.opponent || (this.challenger.speed > 0 && !this.opponentGlide)) {
      actor.vx += Math.cos(angle) * recoil;
      actor.vy += Math.sin(angle) * recoil;
    }
    this.feedback.number(actor, damage, tone);
    this.feedback.scatter(actor, tone, tone === 'normal' ? 3 : 6, angle);
    this.feedback.shake = Math.max(this.feedback.shake, tone === 'normal' ? .036 : .09);
  }

  private damageOpponent(damage: number, tone: DuelHitTone = 'normal', source: DuelPoint = this.player, poison = 0) {
    if (this.result || damage <= 0) return;
    const opening = this.firstStrike ? (this.stats.style?.openingStrike ?? 1) * (this.stats.stars?.firstStrike ?? 1) : 1;
    this.firstStrike = false;
    const floor = this.phase === 1 && this.challenger.forceAwakening ? this.challenger.maxHp / 2 : 0;
    const damageTaken = damage * this.damageBonus * opening * this.daoPressure.damageTaken *
      (this.poisonExposure > 0 ? 1.35 : 1) * (1 + (this.stats.style?.affixHunter ?? 0) + (this.stats.gear?.spiritHunter ?? 0));
    const before = this.opponent.hp;
    this.opponent.hp = Math.max(floor, before - damageTaken);
    if (!floor && this.opponent.hp < this.challenger.maxHp * (this.stats.gear?.execution ?? 0)) {
      this.opponent.hp *= 1 - this.daoPressure.damageTaken;
    }
    const applied = before - this.opponent.hp;
    if (applied > 0) {
      const poisonPart = applied * poison / damage;
      this.showHit(this.opponent, applied - poisonPart, tone, source, tone === 'normal' ? 38 : 58);
      if (poisonPart > 0) this.feedback.number({ x: this.opponent.x + 18, y: this.opponent.y + 12 }, poisonPart, 'poison');
    }
    if (this.opponent.hp <= 0) {
      this.finish('victory');
    } else if (this.phase === 1 && this.opponent.hp <= this.challenger.maxHp / 2) {
      this.phase = 2;
      this.dialogueTimeLeft = 2.6;
      this.patternIn = Math.min(this.patternIn, .7);
      this.blinkIn = Math.min(this.blinkIn, 1.4);
    }
  }

  private finish(result: DuelResult) {
    this.result = result;
    setBattleActive(this, false);
    this.options.onHud?.(this.getHud());
    this.options.onEnd?.(result);
  }

  private resizeCanvas = () => {
    const { canvas } = this.ctx!;
    const cssWidth = canvas.getBoundingClientRect().width;
    if (cssWidth <= 0) return;
    const width = Math.max(5, Math.min(DUEL_WIDTH * 2, Math.round(cssWidth * window.devicePixelRatio / 5) * 5));
    const height = width * DUEL_HEIGHT / DUEL_WIDTH;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    this.render();
  };

  private render(alpha = 1) {
    const ctx = this.ctx!;
    const scale = ctx.canvas.width / DUEL_WIDTH;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    (this.options.render ?? renderDuel)(ctx, this.getView(alpha));
  }

  private animate = (now: number) => {
    const elapsed = this.lastFrame ? Math.min(.1, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    this.accumulator += elapsed;
    while (this.accumulator >= STEP && this.ctx && !this.result) {
      this.accumulator -= STEP;
      this.step();
    }
    if (!this.ctx) return;
    this.render(this.paused || this.result ? 1 : this.accumulator / STEP);
    this.hudTime += elapsed;
    if (!this.result && this.hudTime >= 1 / 20) {
      this.hudTime = 0;
      this.options.onHud?.(this.getHud());
    }
    if (this.ctx && !this.result) this.frameId = requestAnimationFrame(this.animate);
  };

  private pointerMove = (event: PointerEvent) => {
    const bounds = this.ctx!.canvas.getBoundingClientRect();
    this.setPointerTarget({ x: (event.clientX - bounds.left) * DUEL_WIDTH / bounds.width,
      y: (event.clientY - bounds.top) * DUEL_HEIGHT / bounds.height });
  };

  private pointerDown = (event: PointerEvent) => {
    this.ctx!.canvas.focus({ preventScroll: true });
    this.pointerMove(event);
    if (event.button === 2) this.triggerDash();
  };

  private pointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') this.setPointerTarget(null);
  };

  private cancelPointer = () => this.setPointerTarget(null);
  private preventContextMenu = (event: MouseEvent) => event.preventDefault();

  private keyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || this.paused || this.result) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="dialog"]') ||
      document.querySelector('dialog[open]')) return;
    if (Object.hasOwn(MOVEMENT_KEYS, event.code)) {
      event.preventDefault();
      this.keys.add(event.code as MovementKey);
      this.readKeys();
    } else if (event.key === 'Shift' || event.code === 'Space') {
      if (event.code === 'Space' && target?.closest('button, a[href], [role="button"], summary')) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === 'Shift') this.triggerDash();
      else this.castUltimate();
    }
  };

  private keyUp = (event: KeyboardEvent) => {
    if (this.keys.delete(event.code as MovementKey)) this.readKeys();
  };

  private readKeys() {
    let x = 0;
    let y = 0;
    for (const key of this.keys) {
      x += MOVEMENT_KEYS[key][0];
      y += MOVEMENT_KEYS[key][1];
    }
    this.setMoveDirection({ x: Math.sign(x), y: Math.sign(y) });
  }

  private clearMovement = () => {
    this.keys.clear();
    this.setPointerTarget(null);
    this.setMoveDirection({ x: 0, y: 0 });
  };
}
