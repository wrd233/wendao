import { GearBattle } from './gearBattle';
import { StarBattle } from './starBattle';
import { setBattleActive } from './battleActivity';
import { NO_MEDICINE, type BattleMedicine } from '../../data/alchemyDepth';
import { calamityModifiers, daoPressure, type KarmaBattleProfile } from '../karmaEngine';
import {
  confineDuelPoint, duelAngle, DUEL_HEIGHT, DUEL_WIDTH, planDuelPattern,
  type DuelHazardShape, type DuelOpponent, type DuelPatternId, type DuelPatternPlan, type DuelPoint,
} from './duelPatterns';

const STEP = 1 / 60;
const DASH_COOLDOWN = 1.6;
const DASH_IMMUNITY = .26;
const DASH_DISTANCE = 146;
const DODGE_PAUSE = .12;
const COUNTER_DURATION = 2.5;
const COUNTER_DAMAGE = 1.55;
const REFLECT_COLOR = '#e96150';
const PLAYER_RADIUS = 11;
const ENEMY_RADIUS = 18;
const TURRET_RADIUS = 15;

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
  poisonPower?: number;
}

export type DuelResult = 'victory' | 'defeat';
type ShotKind = 'sword' | 'enemy' | 'reflection';
type Actor = DuelPoint & { hp: number };
type Shot = DuelPoint & { vx: number; vy: number; damage: number; kind: ShotKind; radius: number };
type Turret = Actor & { maxHp: number; shotIn: number; timeLeft: number };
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
}

export interface DuelOptions {
  initialHp?: number;
  onStart?: () => BattleMedicine | undefined;
  onEnd?: (result: DuelResult) => void;
  onHud?: (hud: DuelHud) => void;
  karma?: KarmaBattleProfile;
  render?: (ctx: CanvasRenderingContext2D, view: DuelView) => void;
}

type ActiveHazard = HazardPlan & { age: number };
type Cast = { id: DuelPatternId; plan: DuelPatternPlan; left: number };
type Volley = NonNullable<DuelPatternPlan['volleys']>[number];

const distance = (a: DuelPoint, b: DuelPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const move = (point: DuelPoint, angle: number, length: number) => ({
  x: point.x + Math.cos(angle) * length, y: point.y + Math.sin(angle) * length,
});
const toward = (from: DuelPoint, target: DuelPoint, limit: number) =>
  move(from, duelAngle(from, target), Math.min(limit, distance(from, target)));

function distanceToSegment(point: DuelPoint, from: DuelPoint, to: DuelPoint) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const squaredLength = dx * dx + dy * dy;
  const along = squaredLength === 0 ? 0
    : Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / squaredLength));
  return Math.hypot(point.x - from.x - along * dx, point.y - from.y - along * dy);
}

function crossesHazard(from: DuelPoint, to: DuelPoint, shape: DuelHazardShape) {
  const radius = PLAYER_RADIUS + shape.radius;
  if (shape.kind === 'zone') return distanceToSegment(shape.center, from, to) <= radius;
  const side = (p: DuelPoint, a: DuelPoint, b: DuelPoint) => (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
  if (side(from, shape.from, shape.to) * side(to, shape.from, shape.to) < 0 &&
      side(shape.from, from, to) * side(shape.to, from, to) < 0) return true;
  return Math.min(distanceToSegment(from, shape.from, shape.to), distanceToSegment(to, shape.from, shape.to),
    distanceToSegment(shape.from, from, to), distanceToSegment(shape.to, from, to)) <= radius;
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
  private dashImmunity = 0;
  private perfectOnDash = false;
  private hitStop = 0;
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
    this.player = { x: 200, y: DUEL_HEIGHT / 2, hp: options.initialHp === undefined ? stats.maxHp : Math.min(stats.maxHp, Math.max(1, options.initialHp)) };
    this.opponent = { x: 600, y: DUEL_HEIGHT / 2, hp: this.challenger.maxHp };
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
    canvas.addEventListener('contextmenu', this.preventContextMenu);
    canvas.addEventListener('keydown', this.keyDown);
    canvas.addEventListener('keyup', this.keyUp);
    canvas.addEventListener('blur', this.clearMovement);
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
    canvas.removeEventListener('contextmenu', this.preventContextMenu);
    canvas.removeEventListener('keydown', this.keyDown);
    canvas.removeEventListener('keyup', this.keyUp);
    canvas.removeEventListener('blur', this.clearMovement);
    this.ctx = null;
    this.resizeObserver = null;
    this.lastFrame = 0;
    this.accumulator = 0;
    this.pointerLeave();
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
    const from = { x: this.player.x, y: this.player.y };
    const target = this.manualTarget();
    if (target && distance(from, target) > 1) this.facing = duelAngle(from, target);
    const to = confineDuelPoint(move(from, this.facing, DASH_DISTANCE));
    this.dashCooldown = DASH_COOLDOWN * (1 - (this.stats.stars?.quickDash ?? 0)) * (1 - this.medicine.wind) * (1 - (this.stats.style?.affixWind ?? 0));
    this.dashImmunity = DASH_IMMUNITY;
    this.perfectOnDash = false;
    this.gearBattle.redDash = !!this.stats.gear?.redDash;
    if (this.stats.gear?.dashThunder && distance(from, this.opponent) < 220) this.gearThunder(1.2);
    this.dashTrailTimeLeft = .23;
    this.dashTrail = Array.from({ length: 6 }, (_, i) => toward(from, to, distance(from, to) * i / 6));
    Object.assign(this.player, to);
    if (this.stats.style?.rebound && distance(to, this.opponent) < 145) this.damageOpponent(this.stats.swordDamage * this.stats.style.rebound);
    if (this.shots.some((shot) => shot.kind !== 'sword' &&
      distanceToSegment(shot, from, to) <= PLAYER_RADIUS + shot.radius) ||
      this.hazardViews().some(({ shape }) => crossesHazard(from, to, shape))) this.perfectDodge();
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
      this.stunTimeLeft = 1.15;
      this.patternIn = .65;
    }
    this.shots = this.shots.filter((shot) => shot.kind === 'sword' || distance(this.player, shot) > 112);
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

  getView(): DuelView {
    return {
      hud: this.getHud(), chief: this.stats.chief, player: this.player, opponent: this.opponent,
      shots: this.shots, turrets: this.turrets, hazards: this.hazardViews(),
      dashTrail: this.dashTrail, dashTrailTimeLeft: this.dashTrailTimeLeft,
      elapsed: this.elapsed, ultimateFlash: this.ultimateFlash, hitGrace: this.hitGrace,
    };
  }

  /** One fixed 60 Hz tick. Canvas rendering and DOM input are optional. */
  step(): void {
    if (this.paused || this.result) return;
    if (!this.started) {
      this.started = true;
      this.medicine = this.options.onStart?.() ?? NO_MEDICINE;
      if (this.medicine.focus) this.rage = 100;
    }
    this.perfectDodgeFlash = Math.max(0, this.perfectDodgeFlash - STEP);
    this.ultimateFlash = Math.max(0, this.ultimateFlash - STEP);
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - STEP);
      return;
    }

    const chief = this.stats.chief;
    const previousTime = this.elapsed;
    this.elapsed += STEP;
    if (chief && Math.floor(this.elapsed / chief.interval) > Math.floor(previousTime / chief.interval)) {
      if (chief.style === 'ward') {
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * chief.force * .035);
        this.starBattle.shield = Math.max(this.starBattle.shield, this.stats.maxHp * chief.force * .10);
      }
      else if (chief.style === 'thunder') this.gearThunder(chief.force);
      else this.fire({ x: this.player.x - 24, y: this.player.y + 21 },
        duelAngle(this.player, this.opponent), 760, this.stats.swordDamage * chief.force, 'sword', 8);
      if (this.result) return;
    }
    const gear = this.stats.gear;
    const pulse = this.gearBattle.advance(STEP, gear);
    if (pulse.shield) this.starBattle.shield = Math.max(this.starBattle.shield, pulse.shield * this.stats.maxHp);
    if (pulse.poison) this.damageOpponent(this.stats.swordDamage * .8 * (this.stats.poisonPower ?? 1) *
      (Math.random() < (this.stats.critChance ?? 0) ? 2 : 1));
    if (pulse.companion) this.fire({ x: this.player.x - 18, y: this.player.y + 20 },
      duelAngle(this.player, this.opponent), 730, this.stats.swordDamage * 1.35, 'sword', 7);
    if (pulse.thunder) this.gearThunder(1);
    if (this.result) return;
    if (this.starBattle.advance(STEP, this.stats.stars, this.stats.maxHp)) {
      this.damageOpponent(this.stats.swordDamage * 3.5);
      this.ultimateFlash = .25;
      if (this.result) return;
    }
    this.poisonExposure = Math.max(0, this.poisonExposure - STEP);
    this.rage = Math.min(100, this.rage + 3.4 * STEP * (this.stats.style?.rageRate ?? 1) * (gear?.rageRate ?? 1));
    this.dashCooldown = Math.max(0, this.dashCooldown - STEP);
    this.dashImmunity = Math.max(0, this.dashImmunity - STEP);
    this.counterTimeLeft = Math.max(0, this.counterTimeLeft - STEP);
    this.reflectTimeLeft = Math.max(0, this.reflectTimeLeft - STEP);
    this.stunTimeLeft = Math.max(0, this.stunTimeLeft - STEP);
    this.dashTrailTimeLeft = Math.max(0, this.dashTrailTimeLeft - STEP);
    this.dialogueTimeLeft = Math.max(0, this.dialogueTimeLeft - STEP);
    this.hitGrace = Math.max(0, this.hitGrace - STEP);

    const previous = { x: this.player.x, y: this.player.y };
    this.movePlayer();
    this.moveOpponent();
    this.updatePattern();
    this.updateTurrets();
    this.attackIn -= STEP;
    if (this.attackIn <= 0) this.fireSword();
    this.updateHazards(previous);
    if (!this.result) this.updateShots(previous);
    if (this.assisted && this.rage >= 100) this.castUltimate();
  }

  private get damageBonus() {
    return this.counterTimeLeft > 0 ? COUNTER_DAMAGE : 1;
  }

  private manualTarget(): DuelPoint | null {
    const { player, movement } = this;
    if (movement.x || movement.y) return { x: player.x + movement.x * 20, y: player.y + movement.y * 20 };
    return this.cursor;
  }

  private movePlayer() {
    const manual = this.manualTarget();
    const target = manual ?? (this.assisted ? this.assistTarget() : null);
    if (!target || distance(this.player, target) < 1) return;
    this.facing = duelAngle(this.player, target);
    Object.assign(this.player, confineDuelPoint(toward(this.player, target, (manual ? 246 : 144) * STEP)));
  }

  private assistTarget() {
    const hazards = this.hazardViews();
    const shots = this.shots.filter((shot) => shot.kind !== 'sword');
    const candidates = [this.player, ...Array.from({ length: 8 }, (_, i) =>
      confineDuelPoint(move(this.player, i * Math.PI / 4, 54)))];
    const score = (point: DuelPoint) => {
      const warning = hazards.some(({ shape }) => crossesHazard(point, point, shape));
      const nearby = shots.some((shot) => distance(point, { x: shot.x + shot.vx * .18, y: shot.y + shot.vy * .18 }) < 26);
      return 150 * Number(warning) + 85 * Number(nearby) +
        Math.abs(distance(point, this.opponent) - 223) * .20 + distance(point, this.player) * .18;
    };
    return candidates.reduce((best, point) => score(point) < score(best) ? point : best);
  }

  private moveOpponent() {
    if (this.cast || this.stunTimeLeft > 0) return;
    const { preferredRange, speed } = this.challenger;
    const range = distance(this.opponent, this.player);
    const aim = duelAngle(this.opponent, this.player);
    const turn = Math.sin(this.elapsed * 1.65) > 0 ? 1 : -1;
    this.blinkIn -= STEP;
    if (this.blinkIn <= 0) {
      this.blinkIn = this.phase === 1 ? 3.9 : 2.8;
      const direction = range < preferredRange ? aim + Math.PI + .75 * turn : aim + .6 * turn;
      Object.assign(this.opponent, confineDuelPoint(move(this.opponent, direction, 106), 25));
      return;
    }
    const orbit = Math.max(.2, 1.57 - (range - preferredRange) / 113);
    Object.assign(this.opponent, confineDuelPoint(move(this.opponent, aim + orbit * turn,
      STEP * speed * (this.phase === 2 ? 1.22 : 1)), 25));
  }

  private updatePattern() {
    this.volleys = this.volleys.filter((volley) => {
      volley.delay -= STEP;
      if (volley.delay > 0) return true;
      this.fireVolley(this.opponent, volley.angle, volley.count, volley.arc, volley.speed, volley.damageScale);
      return false;
    });

    if (this.stunTimeLeft > 0) return;
    if (this.cast) {
      this.cast.left -= STEP;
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

    this.patternIn -= STEP;
    if (this.patternIn > 0) return;
    const patterns = this.challenger.patterns;
    const id = patterns[this.turn % patterns.length];
    const plan = planDuelPattern(id, {
      opponent: this.opponent, player: { x: this.player.x, y: this.player.y }, phase: this.phase, turn: this.turn,
    });
    this.turn++;
    if (plan.blinkTo) Object.assign(this.opponent, plan.blinkTo);
    this.cast = { id, plan, left: plan.windup };
  }

  private fireVolley(origin: DuelPoint, angle: number, count: number, arc: number, speed: number, scale: number) {
    for (let i = 0; i < count; i++) {
      const aim = angle + (i - (count - 1) / 2) * arc / count;
      this.fire(origin, aim, speed, this.challenger.damage * scale, 'enemy', 5);
    }
  }

  private updateTurrets() {
    this.turrets = this.turrets.filter((turret) => {
      turret.timeLeft -= STEP;
      if (turret.timeLeft <= 0) return false;
      turret.shotIn -= STEP;
      if (turret.shotIn <= 0) {
        turret.shotIn += this.phase === 1 ? .86 : .61;
        this.fireVolley(turret, duelAngle(turret, this.player), this.phase === 1 ? 3 : 5, .62, 225, .55);
      }
      return true;
    });
  }

  private fireSword() {
    this.attackIn += this.stats.swordInterval;
    const target = this.turrets.reduce<Actor>((closest, turret) =>
      distance(this.player, turret) < distance(this.player, closest) ? turret : closest, this.opponent);
    const style = this.stats.style;
    if (style?.heavySword && this.shots.some((shot) => shot.kind === 'sword')) return;
    const aim = duelAngle(this.player, target);
    const count = style?.heavySword ? 1 : 1 + (style?.extraSwords ?? 0);
    const fury = this.medicine.fury > 0 && this.elapsed <= 35 && Math.random() < (this.stats.critChance ?? 0)
      ? this.medicine.fury : 0;
    const redDash = this.gearBattle.redDash ? 3.5 : 1;
    this.gearBattle.redDash = false;
    for (let i = 0; i < count; i++) {
      this.fire(this.player, aim + (i - (count - 1) / 2) * .045, 680, this.stats.swordDamage * redDash * (1 + fury) / count ** .65, 'sword', style?.heavySword ? 14 : 4);
    }
  }

  private fire(origin: DuelPoint, angle: number, speed: number, damage: number, kind: ShotKind, radius: number) {
    this.shots.push({ x: origin.x, y: origin.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, kind, radius });
  }

  private updateShots(previousPlayer: DuelPoint) {
    const shots = this.shots;
    this.shots = [];
    for (const shot of shots) {
      if (shot.kind !== 'sword' && this.starBattle.frozen) {
        this.shots.push(shot);
        continue;
      }
      const from = { x: shot.x, y: shot.y };
      shot.x += shot.vx * STEP;
      shot.y += shot.vy * STEP;
      if (shot.kind === 'sword') {
        const turret = this.turrets.find((target) =>
          distanceToSegment(target, from, shot) <= TURRET_RADIUS + shot.radius);
        if (turret) {
          turret.hp -= shot.damage * this.damageBonus;
          if (turret.hp <= 0) {
            this.turrets = this.turrets.filter((item) => item !== turret);
            if (this.stats.gear?.killShield) this.starBattle.shield = Math.min(this.stats.maxHp * .32, this.starBattle.shield + this.stats.maxHp * .05);
          }
          if (this.stats.gear?.starChain) this.damageOpponent(shot.damage * .35);
          this.rage = Math.min(100, this.rage + 2);
          if (this.result) return;
          if (this.gearBattle.dragon <= 0) continue;
        }
        if (distanceToSegment(this.opponent, from, shot) <= ENEMY_RADIUS + shot.radius) {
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
          const gearDamage = gear ? shot.damage * (gear.burn + (gearCrit && gear.fireLotus ? .48 : 0) +
            (gear.toxin + .15 * Number(gear.armorToxin)) * (this.stats.poisonPower ?? 1) +
            (gear.starChain ? .20 : 0) + (this.gearBattle.dragon > 0 ? .5 : 0) +
            (this.gearBattle.firstEcho ? gear.openingEcho : 0)) + this.gearBattle.echo : 0;
          if (gear?.armorToxin) this.poisonExposure = 4;
          this.gearBattle.firstEcho = false;
          this.gearBattle.echo = gear?.echoCrit && gearCrit ? shot.damage * .35 : 0;
          if (gear?.siphon) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + shot.damage * gear.siphon);
          if (gear?.spiritOnHit || (gear?.toxinFocus && (gear.toxin || poison))) this.rage = Math.min(100, this.rage + 2);
          if (thunder && gear?.thunderTribulation && this.gearBattle.tribulation()) this.gearThunder(1.8, false);
          const keystoneEcho = this.stats.swordApex && this.landedSwords % 5 === 0 ? this.stats.swordDamage * 1.5 : 0;
          this.damageOpponent(keystoneEcho + gearDamage + starDamage + shot.damage * (this.stats.swordTrueFraction ?? 0) + shot.damage * (reflect ? .24 + .76 * (style?.affixPierce ?? 0) : 1) + thunder + storm + poison);
          if (style?.leech) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * (style.frenzy ? .014 : .008));
          if (this.result) return;
          continue;
        }
      } else {
        const relativeFrom = { x: from.x - previousPlayer.x, y: from.y - previousPlayer.y };
        const relativeTo = { x: shot.x - this.player.x, y: shot.y - this.player.y };
        if (distanceToSegment({ x: 0, y: 0 }, relativeFrom, relativeTo) <= PLAYER_RADIUS + shot.radius) {
          this.hitPlayer(shot.damage);
          if (this.result) return;
          continue;
        }
      }
      if (shot.x >= -20 && shot.x <= DUEL_WIDTH + 20 && shot.y >= -20 && shot.y <= DUEL_HEIGHT + 20) this.shots.push(shot);
    }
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

  private updateHazards(previous: DuelPoint) {
    this.hazards = this.hazards.filter((hazard) => {
      hazard.age += STEP;
      return hazard.age < hazard.delay + hazard.duration;
    });
    for (const { shape, warning } of this.hazardViews()) {
      if (this.dashImmunity <= 0 || !warning) continue;
      if (crossesHazard(previous, this.player, shape)) this.perfectDodge();
    }
    for (const hazard of this.hazards) {
      if (hazard.age >= hazard.delay && crossesHazard(previous, this.player, this.hazardShape(hazard))) {
        this.hitPlayer(this.challenger.damage * hazard.damageScale);
        if (this.result) return;
      }
    }
  }

  private perfectDodge() {
    if (this.perfectOnDash) return;
    this.perfectOnDash = true;
    this.hitStop = DODGE_PAUSE;
    this.perfectDodgeFlash = .32;
    this.counterTimeLeft = COUNTER_DURATION;
    this.rage = Math.min(100, this.rage + 22);
  }

  private hitPlayer(damage: number) {
    if (this.dashImmunity > 0) {
      this.perfectDodge();
      return;
    }
    if (this.hitGrace > 0) return;
    const reduced = damage * (1 - this.stats.damageReduction);
    const absorbed = this.starBattle.absorb(reduced);
    this.player.hp = Math.max(0, this.player.hp - reduced + absorbed);
    this.hitGrace = .34;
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
    if (count && this.stats.gear?.thunderTribulation && this.gearBattle.tribulation()) scale += 1.8;
    this.damageOpponent(this.stats.swordDamage * scale * (this.stats.thunderPower ?? 1));
  }

  private damageOpponent(damage: number) {
    if (this.result) return;
    const opening = this.firstStrike ? (this.stats.style?.openingStrike ?? 1) * (this.stats.stars?.firstStrike ?? 1) : 1;
    this.firstStrike = false;
    const floor = this.phase === 1 && this.challenger.forceAwakening ? this.challenger.maxHp / 2 : 0;
    const damageTaken = damage * this.damageBonus * opening * this.daoPressure.damageTaken *
      (this.poisonExposure > 0 ? 1.35 : 1) * (1 + (this.stats.style?.affixHunter ?? 0) + (this.stats.gear?.spiritHunter ?? 0));
    this.opponent.hp = Math.max(floor, this.opponent.hp - damageTaken);
    if (!floor && this.opponent.hp < this.challenger.maxHp * (this.stats.gear?.execution ?? 0)) {
      this.opponent.hp *= 1 - this.daoPressure.damageTaken;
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

  private render() {
    const ctx = this.ctx!;
    const scale = ctx.canvas.width / DUEL_WIDTH;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    (this.options.render ?? renderDuel)(ctx, this.getView());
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
    this.render();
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

  private pointerLeave = () => this.setPointerTarget(null);
  private preventContextMenu = (event: MouseEvent) => event.preventDefault();

  private keyDown = (event: KeyboardEvent) => {
    if (Object.hasOwn(MOVEMENT_KEYS, event.code)) {
      event.preventDefault();
      this.keys.add(event.code as MovementKey);
      this.readKeys();
    } else if (event.key === 'Shift' || event.code === 'Space') {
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
    this.setMoveDirection({ x: 0, y: 0 });
  };
}

function renderDuel(ctx: CanvasRenderingContext2D, view: DuelView) {
  const { hud, player, opponent, elapsed } = view;
  const cx = DUEL_WIDTH / 2;
  const cy = DUEL_HEIGHT / 2;

  // 1. Dark ink stone arena floor + circular dueling ring
  const floorGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 430);
  floorGrad.addColorStop(0, '#1c242e');
  floorGrad.addColorStop(.55, '#131922');
  floorGrad.addColorStop(1, '#090d13');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);

  // Subtle circular stone platform + Eight-Trigram compass rings
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 188, 128, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 345, 208, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 188, 172, 0.10)';
  ctx.lineWidth = 1;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 224, 134, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center Taiji / ink compass emblem
  ctx.strokeStyle = 'rgba(218, 188, 128, 0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + elapsed * .06;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle border vignette
  ctx.strokeStyle = hud.phase === 2 ? 'rgba(232, 114, 88, 0.28)' : 'rgba(214, 184, 124, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, DUEL_WIDTH - 12, DUEL_HEIGHT - 12);

  if (view.chief) {
    ctx.fillStyle = '#9decdb';
    ctx.font = '700 13px serif';
    ctx.fillText('护', player.x - 29, player.y + 26);
  }

  // 2. Hazards (telegraph lines + poison/fire zones)
  const pulse = .5 + .5 * Math.sin(elapsed * 18);
  for (const { shape, warning } of view.hazards) {
    ctx.save();
    if (shape.kind === 'zone') {
      const isPoison = shape.color === 'poison';
      if (warning) {
        ctx.fillStyle = isPoison ? 'rgba(164, 96, 224, 0.16)' : 'rgba(236, 92, 72, 0.18)';
        ctx.beginPath();
        ctx.arc(shape.center.x, shape.center.y, shape.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isPoison ? `rgba(212, 152, 255, ${.52 + pulse * .35})` : `rgba(255, 136, 112, ${.56 + pulse * .35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const zGrad = ctx.createRadialGradient(
          shape.center.x, shape.center.y, shape.radius * .12,
          shape.center.x, shape.center.y, shape.radius,
        );
        if (isPoison) {
          zGrad.addColorStop(0, 'rgba(182, 108, 246, 0.56)');
          zGrad.addColorStop(.7, 'rgba(118, 52, 178, 0.36)');
          zGrad.addColorStop(1, 'rgba(84, 34, 130, 0.08)');
        } else {
          zGrad.addColorStop(0, 'rgba(255, 154, 96, 0.62)');
          zGrad.addColorStop(.68, 'rgba(216, 66, 52, 0.42)');
          zGrad.addColorStop(1, 'rgba(146, 32, 28, 0.08)');
        }
        ctx.fillStyle = zGrad;
        ctx.beginPath();
        ctx.arc(shape.center.x, shape.center.y, shape.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isPoison ? '#dfadff' : '#ff9b7d';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      ctx.lineCap = 'round';
      if (warning) {
        // Wide faint danger lane + razor-sharp pulsing crimson laser sightline
        ctx.strokeStyle = `rgba(238, 86, 76, ${.18 + pulse * .12})`;
        ctx.lineWidth = shape.radius * 2;
        ctx.beginPath();
        ctx.moveTo(shape.from.x, shape.from.y);
        ctx.lineTo(shape.to.x, shape.to.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 120, 106, ${.72 + pulse * .28})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        ctx.moveTo(shape.from.x, shape.from.y);
        ctx.lineTo(shape.to.x, shape.to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Active slash beam: glowing crimson sheath + blazing white core
        ctx.strokeStyle = 'rgba(246, 88, 72, 0.72)';
        ctx.lineWidth = shape.radius * 2;
        ctx.beginPath();
        ctx.moveTo(shape.from.x, shape.from.y);
        ctx.lineTo(shape.to.x, shape.to.y);
        ctx.stroke();

        ctx.strokeStyle = '#fff3e8';
        ctx.lineWidth = Math.max(4, shape.radius * .65);
        ctx.beginPath();
        ctx.moveTo(shape.from.x, shape.from.y);
        ctx.lineTo(shape.to.x, shape.to.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3. Ink-Puppet Turrets with independent mini HP bars
  for (const turret of view.turrets) {
    ctx.save();
    // Soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(turret.x, turret.y + 13, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Octagonal puppet body
    ctx.translate(turret.x, turret.y);
    ctx.rotate(elapsed * .85);
    ctx.fillStyle = '#33273e';
    ctx.strokeStyle = '#c496ea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const rx = Math.cos(a) * TURRET_RADIUS;
      const ry = Math.sin(a) * TURRET_RADIUS;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing violet core
    ctx.fillStyle = '#f3d8ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Independent mini HP bar
    const ratio = Math.max(0, Math.min(1, turret.hp / Math.max(1, turret.maxHp)));
    const bw = 34;
    const bh = 4.5;
    const bx = turret.x - bw / 2;
    const by = turret.y - TURRET_RADIUS - 11;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.86)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#c98cf4';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }

  // 4. Dash jade-ink afterimages
  if (view.dashTrailTimeLeft > 0 && view.dashTrail.length > 0) {
    ctx.save();
    const trailScale = Math.min(1, view.dashTrailTimeLeft / .23);
    view.dashTrail.forEach((point, i) => {
      const frac = (i + 1) / view.dashTrail.length;
      ctx.globalAlpha = trailScale * frac * .55;
      ctx.fillStyle = '#6fe3c6';
      ctx.beginPath();
      ctx.arc(point.x, point.y, PLAYER_RADIUS * (.65 + frac * .42), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d4fff3';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
    ctx.restore();
  }

  // 5. Ultimate shockwave ring
  if (view.ultimateFlash > 0) {
    const progress = 1 - view.ultimateFlash / .42;
    ctx.save();
    ctx.strokeStyle = `rgba(248, 214, 134, ${(1 - progress) * .85})`;
    ctx.lineWidth = 6 * (1 - progress) + 1.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 26 + progress * 116, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(130, 232, 206, ${(1 - progress) * .6})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 16 + progress * 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. High-contrast projectiles (swords + white-core enemy/reflect bullets)
  for (const shot of view.shots) {
    ctx.save();
    if (shot.kind === 'sword') {
      const angle = Math.atan2(shot.vy, shot.vx);
      ctx.translate(shot.x, shot.y);
      ctx.rotate(angle);
      // Sleek flying sword blade + jade glow
      ctx.fillStyle = 'rgba(116, 224, 198, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-3, 0, 13, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e7fff8';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, -3.2);
      ctx.lineTo(-9, 0);
      ctx.lineTo(shot.radius > 4 ? -14 : -4, shot.radius > 4 ? 8 : 3.2);
      ctx.closePath();
      ctx.fill();
    } else if (shot.kind === 'reflection') {
      ctx.fillStyle = 'rgba(246, 178, 72, 0.34)';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = REFLECT_COLOR;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius + .8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius * .52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Enemy bullet: vivid crimson/violet halo + crisp white core
      const outer = hud.phase === 2 ? '#ef6258' : '#b76ee6';
      const glow = hud.phase === 2 ? 'rgba(244, 96, 84, 0.34)' : 'rgba(186, 114, 240, 0.34)';
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius + 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius + .6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius * .54, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Opponent actor + Phase-2 aura + Charge telegraph + Golden Reflect Shield
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(opponent.x, opponent.y + 18, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Phase 2 fiery awakening ring
  if (hud.phase === 2) {
    ctx.strokeStyle = `rgba(246, 118, 86, ${.42 + pulse * .25})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 7 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Charging interruptible telegraph ring
  if (hud.charging) {
    ctx.strokeStyle = `rgba(255, 198, 108, ${.65 + pulse * .35})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 14 - pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Stunned ring
  if (hud.stunTimeLeft > 0) {
    ctx.strokeStyle = '#9fe9d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 11, elapsed * 5, elapsed * 5 + Math.PI * 1.3);
    ctx.stroke();
  }

  // Golden Reflect Shield: luminous layered gold ripples + overhead text callout
  if (hud.reflectTimeLeft > 0) {
    const wave = (elapsed * 2.2) % 1;
    const bellGrad = ctx.createRadialGradient(
      opponent.x, opponent.y, ENEMY_RADIUS * .6,
      opponent.x, opponent.y, ENEMY_RADIUS + 17,
    );
    bellGrad.addColorStop(0, 'rgba(255, 224, 130, 0.14)');
    bellGrad.addColorStop(.68, 'rgba(242, 192, 74, 0.36)');
    bellGrad.addColorStop(1, 'rgba(242, 192, 74, 0.04)');
    ctx.fillStyle = bellGrad;
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd978';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 226, 138, ${1 - wave})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS + 11 + wave * 18, 0, Math.PI * 2);
    ctx.stroke();

    // Overhead warning banner
    const labelY = Math.max(24, opponent.y - ENEMY_RADIUS - 26);
    ctx.font = '700 13px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = '金钟反伤 · 暂避锋芒！';
    const tw = ctx.measureText(text).width + 18;
    ctx.fillStyle = 'rgba(42, 30, 12, 0.9)';
    ctx.strokeStyle = '#f4c864';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(opponent.x - tw / 2, labelY - 12, tw, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(text, opponent.x, labelY + .5);
  }

  // Opponent body
  const enemyGrad = ctx.createRadialGradient(
    opponent.x - 5, opponent.y - 5, 2,
    opponent.x, opponent.y, ENEMY_RADIUS,
  );
  if (hud.phase === 2) {
    enemyGrad.addColorStop(0, '#ffd4be');
    enemyGrad.addColorStop(.55, '#df634e');
    enemyGrad.addColorStop(1, '#7a2520');
  } else {
    enemyGrad.addColorStop(0, '#f4cfc4');
    enemyGrad.addColorStop(.55, '#b65b55');
    enemyGrad.addColorStop(1, '#582529');
  }
  ctx.fillStyle = enemyGrad;
  ctx.beginPath();
  ctx.arc(opponent.x, opponent.y, ENEMY_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hud.phase === 2 ? '#ffbe94' : '#e6a694';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 8. Player actor + Counter buff aura + Hit flash
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (hud.counterTimeLeft > 0) {
    ctx.strokeStyle = `rgba(248, 214, 124, ${.55 + pulse * .35})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 8, elapsed * 4, elapsed * 4 + Math.PI * 1.5);
    ctx.stroke();
  }

  if (view.hitGrace > .18) {
    ctx.strokeStyle = 'rgba(245, 96, 86, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  const playerGrad = ctx.createRadialGradient(
    player.x - 3, player.y - 3, 1.5,
    player.x, player.y, PLAYER_RADIUS,
  );
  if (hud.perfectDodgeFlash > 0) {
    playerGrad.addColorStop(0, '#ffffff');
    playerGrad.addColorStop(.55, '#fae19a');
    playerGrad.addColorStop(1, '#c8983e');
  } else {
    playerGrad.addColorStop(0, '#ecfff9');
    playerGrad.addColorStop(.55, '#76d8be');
    playerGrad.addColorStop(1, '#2f7268');
  }
  ctx.fillStyle = playerGrad;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hud.perfectDodgeFlash > 0 ? '#fff6d6' : '#d6fff4';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // 9. Perfect Dodge "破绽！" floating ink seal & brief screen glow
  if (hud.perfectDodgeFlash > 0) {
    const t = Math.min(1, hud.perfectDodgeFlash / .32);
    ctx.save();
    // Subtle gold-jade edge flash
    ctx.strokeStyle = `rgba(248, 216, 134, ${t * .55})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, DUEL_WIDTH - 10, DUEL_HEIGHT - 10);

    // Bold floating calligraphy stamp near player
    const sx = Math.max(82, Math.min(DUEL_WIDTH - 82, player.x));
    const sy = Math.max(46, player.y - 38 - (1 - t) * 18);
    ctx.globalAlpha = Math.min(1, t * 1.45);
    ctx.fillStyle = 'rgba(26, 20, 14, 0.88)';
    ctx.strokeStyle = '#f6cc70';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx - 44, sy - 18, 88, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffeab2';
    ctx.font = '700 20px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('破绽！', sx, sy + 1);
    ctx.restore();
  }
}
