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
  swordDamage: number;
  swordInterval: number;
  ultimateDamage: number;
  damageReduction: number;
}

export type DuelResult = 'victory' | 'defeat';
type ShotKind = 'sword' | 'enemy' | 'reflection';
type Actor = DuelPoint & { hp: number };
type Shot = DuelPoint & { vx: number; vy: number; damage: number; kind: ShotKind; radius: number };
type Turret = Actor & { shotIn: number; timeLeft: number };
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
  assisted: boolean;
  result: DuelResult | null;
}

export interface DuelView {
  hud: DuelHud;
  player: Readonly<Actor>;
  opponent: Readonly<Actor>;
  shots: readonly Readonly<Shot>[];
  turrets: readonly Readonly<Turret>[];
  hazards: readonly { shape: DuelHazardShape; warning: boolean }[];
  dashTrail: readonly DuelPoint[];
  dashTrailTimeLeft: number;
}

export interface DuelOptions {
  onEnd?: (result: DuelResult) => void;
  onHud?: (hud: DuelHud) => void;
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
  private assisted = false;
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

  constructor(readonly challenger: DuelOpponent, private readonly stats: DuelPlayerStats,
    private readonly options: DuelOptions = {}) {
    this.player = { x: 200, y: DUEL_HEIGHT / 2, hp: stats.maxHp };
    this.opponent = { x: 600, y: DUEL_HEIGHT / 2, hp: challenger.maxHp };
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
    if (!this.result) this.frameId = requestAnimationFrame(this.animate);
  }

  stop() {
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

  setAssist(enabled: boolean) {
    this.assisted = enabled;
  }

  triggerDash(): boolean {
    if (this.result || this.dashCooldown > 0) return false;
    const from = { x: this.player.x, y: this.player.y };
    const target = this.manualTarget();
    if (target && distance(from, target) > 1) this.facing = duelAngle(from, target);
    const to = confineDuelPoint(move(from, this.facing, DASH_DISTANCE));
    this.dashCooldown = DASH_COOLDOWN;
    this.dashImmunity = DASH_IMMUNITY;
    this.perfectOnDash = false;
    this.dashTrailTimeLeft = .23;
    this.dashTrail = Array.from({ length: 6 }, (_, i) => toward(from, to, distance(from, to) * i / 6));
    Object.assign(this.player, to);
    if (this.shots.some((shot) => shot.kind !== 'sword' &&
      distanceToSegment(shot, from, to) <= PLAYER_RADIUS + shot.radius) ||
      this.hazardViews().some(({ shape }) => crossesHazard(from, to, shape))) this.perfectDodge();
    return true;
  }

  castUltimate(): boolean {
    if (this.result || this.rage < 100) return false;
    this.rage = 0;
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
    this.damageOpponent(this.stats.ultimateDamage * (this.reflectTimeLeft > 0 ? .5 : 1));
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
      assisted: this.assisted, result: this.result,
    };
  }

  getView(): DuelView {
    return {
      hud: this.getHud(), player: this.player, opponent: this.opponent,
      shots: this.shots, turrets: this.turrets, hazards: this.hazardViews(),
      dashTrail: this.dashTrail, dashTrailTimeLeft: this.dashTrailTimeLeft,
    };
  }

  /** One fixed 60 Hz tick. Canvas rendering and DOM input are optional. */
  step(): void {
    if (this.result) return;
    this.perfectDodgeFlash = Math.max(0, this.perfectDodgeFlash - STEP);
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - STEP);
      return;
    }

    this.elapsed += STEP;
    this.rage = Math.min(100, this.rage + 3.4 * STEP);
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
      if (plan.turrets) this.turrets = plan.turrets.map((point) => ({
        ...point, hp: this.challenger.maxHp * .065, timeLeft: 6.5, shotIn: .38,
      }));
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
    this.fire(this.player, duelAngle(this.player, target), 680, this.stats.swordDamage, 'sword', 4);
  }

  private fire(origin: DuelPoint, angle: number, speed: number, damage: number, kind: ShotKind, radius: number) {
    this.shots.push({ x: origin.x, y: origin.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, kind, radius });
  }

  private updateShots(previousPlayer: DuelPoint) {
    const shots = this.shots;
    this.shots = [];
    for (const shot of shots) {
      const from = { x: shot.x, y: shot.y };
      shot.x += shot.vx * STEP;
      shot.y += shot.vy * STEP;
      if (shot.kind === 'sword') {
        const turret = this.turrets.find((target) =>
          distanceToSegment(target, from, shot) <= TURRET_RADIUS + shot.radius);
        if (turret) {
          turret.hp -= shot.damage * this.damageBonus;
          if (turret.hp <= 0) this.turrets = this.turrets.filter((item) => item !== turret);
          this.rage = Math.min(100, this.rage + 2);
          continue;
        }
        if (distanceToSegment(this.opponent, from, shot) <= ENEMY_RADIUS + shot.radius) {
          if (this.reflectTimeLeft > 0) this.fire(this.opponent,
            duelAngle(this.opponent, this.player), 345, this.challenger.damage * 1.1, 'reflection', 6);
          this.rage = Math.min(100, this.rage + 4);
          this.damageOpponent(shot.damage * (this.reflectTimeLeft > 0 ? .24 : 1));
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
    this.player.hp = Math.max(0, this.player.hp - damage * (1 - this.stats.damageReduction));
    this.hitGrace = .34;
    if (this.player.hp <= 0) this.finish('defeat');
  }

  private damageOpponent(damage: number) {
    this.opponent.hp = Math.max(0, this.opponent.hp - damage * this.damageBonus);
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
  function circle(point: DuelPoint, radius: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const { hud, player, opponent } = view;
  ctx.fillStyle = '#171c24';
  ctx.fillRect(0, 0, DUEL_WIDTH, DUEL_HEIGHT);
  for (const { shape, warning } of view.hazards) {
    if (shape.kind === 'zone') {
      circle(shape.center, shape.radius, warning ? '#a8464d66' : shape.color === 'poison' ? '#824ba485' : '#ce4a3685');
    } else {
      ctx.strokeStyle = warning ? '#a8464d86' : '#ee6958';
      ctx.lineWidth = shape.radius * 2;
      ctx.beginPath();
      ctx.moveTo(shape.from.x, shape.from.y);
      ctx.lineTo(shape.to.x, shape.to.y);
      ctx.stroke();
    }
  }
  for (const turret of view.turrets) circle(turret, TURRET_RADIUS, '#8a718a');
  for (const shot of view.shots) circle(shot, shot.radius,
    shot.kind === 'sword' ? '#c5eadb' : shot.kind === 'reflection' ? REFLECT_COLOR : '#916c9d');
  ctx.globalAlpha = view.dashTrailTimeLeft * 2.2;
  if (view.dashTrailTimeLeft > 0) {
    for (const point of view.dashTrail) circle(point, PLAYER_RADIUS, '#527783');
  }
  ctx.globalAlpha = 1;
  if (hud.reflectTimeLeft > 0) circle(opponent, ENEMY_RADIUS + 8, '#b69653');
  circle(opponent, ENEMY_RADIUS, hud.phase === 2 ? '#e4846e' : '#ae7671');
  circle(player, PLAYER_RADIUS, hud.perfectDodgeFlash > 0 ? '#f4dd9e' : '#93c4b8');
}
