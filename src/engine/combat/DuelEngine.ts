import { getPowerMode, PaintCadence, paintDpr, powerProfile, subscribePower } from '../../utils/powerProfile';
import type { DaoCombatMoment } from '../daoLadderEngine';
import type { LawRules } from '../../data/laws';
import {
  ARRAY_FOCUS_TIME, COMBAT_FORMS, MELEE_WAVE_DISTANCE, SWORD_GUARD_DISTANCE, VENOM_AWAKEN_TOXICITY,
  beamTouches, formDistance, insideSweep, orbitNodes, type CombatForm,
} from './combatForm';
import type { FormInk } from './InkRenderer';
import { inkSynth } from '../../audio/inkSynth';
import { GearBattle } from './gearBattle';
import { DUEL_LIGHTNING_RODS, DuelArena, findGroundingRod, type DuelArenaSpot } from './duelArena';
import type { ArchetypeTag } from '../../types/game';
import type { GauntletBoonId } from '../../data/arena';
import type { SchoolCombatPerks } from '../schoolEngine';
import { DUEL_FEEDBACK_LIMITS, DuelFeedback, POJUN_FALL_TIME, type DuelEffect, type DuelHitTone } from './duelFeedback';
import { renderDuel } from './duelRenderer';
import { StarBattle } from './starBattle';
import { setBattleActive } from './battleActivity';
import { NO_MEDICINE, type BattleMedicine } from '../../data/alchemyDepth';
import { calamityModifiers, daoPressure, type KarmaBattleProfile } from '../karmaEngine';
import {
  confineDuelPoint, duelAngle, duelAlong, DUEL_HEIGHT, DUEL_WIDTH, ENEMY_RADIUS, PLAYER_RADIUS, TURRET_RADIUS,
  planDuelPattern, planDuelStrike,
  type DuelArenaTheme, type DuelHazardShape, type DuelOpponent, type DuelPatternId, type DuelPatternPlan,
  type DuelPoint, type DuelStrikeSequence, type DuelVolleyPlan, type SchoolExamRule,
} from './duelPatterns';
import {
  crossesDuelHazard, duelHazardAt, parryableDuelHazard, poisonousDuelHazard, segmentDistanceSquared, type ActiveDuelHazard,
} from './duelHazards';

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
const PARRY_WINDOW = .24;
export const DUEL_PARRY_COOLDOWN = 2.4;
const PARRY_SLOW = .18;
const MAX_POISE = 100;
const GRANDMASTER_SEAL_HP = .15;
const GRANDMASTER_BREAK_HINT: Record<SchoolExamRule, string> = {
  sword_aura: '亲手弹反或极限闪避',
  thunder_pillar: '走位引雷落入石柱',
  vajra_bell: '亲手出招打空定力',
  venom_tide: '踏清毒莲，或叠毒后出战技反攻',
  array_nodes: '瞄准阵眼攻击，或亲放神通击碎阵眼',
};
const STAGGER_TIME = 3;
const ORBIT_OUT = .55;
const ORBIT_HOLD = .32;

export type DuelStyle = Exclude<ArchetypeTag, 'universal'> | 'body';
export const DUEL_STYLE_SKILLS = {
  sword: { name: '万剑聚锋', cooldown: 4.5 },
  poison: { name: '引毒爆煞', cooldown: 5 },
  formation: { name: '星轨落阵', cooldown: 6 },
  thunder: { name: '紫霄锁雷', cooldown: 5.5 },
  body: { name: '金刚镇岳', cooldown: 5.5 },
} as const satisfies Record<DuelStyle, { name: string; cooldown: number }>;
const COUNTER_DURATION = 2.5;
const COUNTER_DAMAGE = 1.55;

export interface DuelPlayerStats {
  primaryStyle: DuelStyle;
  combatForm: CombatForm;
  toxicity: number;
  primarySwords: number;
  maxHp: number;
  swordTrueFraction?: number;
  swordApex?: boolean;
  bodyApex?: boolean;
  swordDao?: import('../../types/modifiers').DerivedStats['swordDao'];
  singularities?: import('../../types/modifiers').DerivedStats['singularities'];
  chief?: import('../../types/modifiers').DerivedStats['chief'];
  gear?: import('../../types/modifiers').DerivedStats['gear'];
  stars?: import('../../types/modifiers').DerivedStats['stars'];
  natalSpirit?: import('../../types/modifiers').DerivedStats['natalSpirit'];
  techCombat?: import('../../types/modifiers').DerivedStats['techCombat'];
  activeTriggers?: import('../../types/modifiers').DerivedStats['activeTriggers'];
  schoolPerks?: SchoolCombatPerks;
  gauntletBoons?: readonly GauntletBoonId[];
  swordDamage: number;
  swordInterval: number;
  ultimateDamage: number;
  damageReduction: number;
  style?: import('../../types/modifiers').DerivedStats['style'];
  thunderPower?: number;
  critChance?: number;
  critMultiplier?: number;
  poisonPower?: number;
  lawRules?: LawRules;
}

export type DuelResult = 'victory' | 'defeat';
type ShotKind = 'sword' | 'orbit_blade' | 'enemy' | 'reflection' | 'counter' | 'parry' | 'skill' | 'ancient_sword';
type MotionPoint = DuelPoint & { prevX: number; prevY: number };
type Actor = MotionPoint & { hp: number; vx: number; vy: number; flash: number };
type OrbitFlight = { origin: DuelPoint; apex: DuelPoint; age: number };
type Shot = MotionPoint & {
  vx: number; vy: number; damage: number; kind: ShotKind; radius: number; tone: DuelHitTone;
  dragon: boolean; passedTurrets?: Set<Turret>; pastOpponent?: boolean;
  rolledCritical?: boolean; homing?: boolean; formPierce?: number; crescent?: string;
  manual?: boolean;
  orbit?: OrbitFlight; art?: DuelVolleyPlan['art']; curve?: number;
};
type ShotAppearance = Partial<Pick<Shot, 'tone' | 'dragon' | 'orbit' | 'art' | 'curve' | 'homing' | 'formPierce' | 'crescent' | 'manual' | 'rolledCritical'>>;
type Turret = DuelPoint & { kind: 'turret' | 'clone' | 'node' | 'twin'; hp: number; maxHp: number; shotIn: number; timeLeft: number };
type Glide = { origin: DuelPoint; target: DuelPoint; age: number };
type TechniqueField = DuelPoint & { kind: 'poison' | 'formation'; radius: number; timeLeft: number; pulseIn: number; manual?: boolean };
type BossImpact = { tone?: DuelHitTone; source?: DuelPoint; poison?: number; poise?: number; execute?: number; trueDamage?: boolean; manual?: boolean; techniqueLink?: boolean };

export interface DuelHud {
  playerHp: number;
  playerMaxHp: number;
  opponentHp: number;
  opponentMaxHp: number;
  rage: number;
  dashCooldown: number;
  skillName: string;
  skillCooldown: number;
  skillMaxCooldown: number;
  parryCooldown: number;
  poise: number;
  maxPoise: number;
  staggerTimeLeft: number;
  perfectDodgeFlash: number;
  counterTimeLeft: number;
  phase: 1 | 2;
  charging: DuelPatternId | null;
  reflectTimeLeft: number;
  stunTimeLeft: number;
  dialogue: string | null;
  ruleBadge: string | null;
  grandmasterSeal?: { hint: string; shattering: boolean };
  forbidUltimate: boolean;
  daoPressure: ReturnType<typeof daoPressure>;
  assisted: boolean;
  result: DuelResult | null;
}

type ActiveFormInk = { ink: FormInk; left: number; life: number };

export interface DuelView {
  formEffects: readonly ActiveFormInk[];
  formNodes: readonly DuelPoint[];
  arrayFocused: boolean;
  natalHub: boolean;
  hud: DuelHud;
  playerStyle: DuelStyle;
  opponentStyle: DuelStyle;
  chief?: DuelPlayerStats['chief'];
  chiefPoint: DuelPoint;
  spiritPoint: DuelPoint | null;
  chiefCast: number;
  player: Readonly<Actor>;
  opponent: Readonly<Actor>;
  shots: readonly Readonly<Shot>[];
  turrets: readonly Readonly<Turret>[];
  hazards: readonly { shape: DuelHazardShape; warning: boolean; startsIn: number }[];
  dashTrail: readonly DuelPoint[];
  dashTrailTimeLeft: number;
  elapsed: number;
  ultimateFlash: number;
  hitGrace: number;
  slowTimeLeft: number;
  playerShield: 'lotus' | 'shell' | null;
  parryTimeLeft: number;
  bodyWardLeft: number;
  field: Readonly<TechniqueField> | null;
  arenaSpot: Readonly<DuelArenaSpot> | null;
  arenaRods: readonly DuelPoint[];
  arenaTheme: DuelArenaTheme;
  poisoned: boolean;
  feedback: Readonly<DuelFeedback>;
  shake: number;
  reducedMotion: boolean;
}

export interface DuelOptions {
  initialHp?: number;
  manualOnly?: boolean;
  initialRage?: number;
  forbidUltimate?: boolean;
  oneSwordDuel?: boolean;
  twinPartner?: { name: string; hp: number; damage: number };
  closedExam?: { gap: number; examCost: number; examWindow: number; peer: boolean };
  onStart?: () => BattleMedicine | undefined;
  onEnd?: (result: DuelResult, proof?: { hpFraction: number; manualCounters: number }) => void;
  bossInsight?: ReturnType<typeof import('../sinkEngine').bossInsightBonuses>;
  onSpendBossIntent?: (stacks: number) => void;
  onHud?: (hud: DuelHud) => void;
  onParry?: () => void;
  onDaoMoment?: (moment: DaoCombatMoment) => void;
  onLawWitness?: (id: string) => void;
  onDaoForm?: (form: NonNullable<DuelPlayerStats['combatForm']>['id'], combo?: boolean) => string | undefined;
  onTechniqueMastery?: (exp: number) => void;
  karma?: KarmaBattleProfile;
  screenShakeEnabled?: () => boolean;
  render?: (ctx: CanvasRenderingContext2D, view: DuelView) => void;
}

type Cast = { id: DuelPatternId; plan: DuelPatternPlan; left: number };

const distance = (a: DuelPoint, b: DuelPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const isHostile = ({ kind }: Shot) => kind === 'enemy' || kind === 'reflection' || kind === 'orbit_blade';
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

function shotContacts(shot: Shot, actor: Actor, radius: number) {
  return segmentDistanceSquared(0, 0, shot.prevX - actor.prevX, shot.prevY - actor.prevY,
    shot.x - actor.x, shot.y - actor.y) <= (radius + shot.radius) ** 2;
}

const MOVEMENT_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
} as const;
type MovementKey = keyof typeof MOVEMENT_KEYS;

// Effects can carry telegraphs and even the landing point of a strike. Only
// decorative motes and text are disposable; neither consumes battle RNG.
class PaintFeedback extends DuelFeedback {
  trim() {
    const profile = powerProfile();
    const excess = this.numbers.length - DUEL_FEEDBACK_LIMITS.numbers * profile.labels;
    if (excess > 0) this.numbers.splice(0, excess);
    const extra = this.particles.length - DUEL_FEEDBACK_LIMITS.particles * profile.ink;
    if (extra > 0) this.particles.splice(0, extra);
  }

  override number(...args: Parameters<DuelFeedback['number']>) {
    super.number(...args);
    this.trim();
  }

  override scatter(point: DuelPoint, tone: DuelHitTone, count: number, direction = 0) {
    super.scatter(point, tone, Math.floor(count * powerProfile().ink), direction);
    this.trim();
  }
}

export class DuelEngine {
  readonly challenger: DuelOpponent & { arenaTheme: DuelArenaTheme };
  private readonly daoPressure: ReturnType<typeof daoPressure>;
  private readonly arena: DuelArena;
  private readonly skill: { name: string; cooldown: number };
  private readonly maxPoise: number;
  private readonly boons: ReadonlySet<GauntletBoonId>;
  private masteryAcc = 0;
  private baicaoReviveUsed = false;
  private arrayRespawnIn = 0;
  private poisonExposure = 0;
  private venomStacks = 0;
  private playerPoisonLeft = 0;
  private playerPoisonIn = 0;
  private cleansingLeft = 0;
  private bodyApexUsed = false;
  private readonly gearBattle = new GearBattle();
  private readonly starBattle = new StarBattle();
  private player: Actor;
  private opponent: Actor;
  private result: DuelResult | null = null;
  private phase: 1 | 2 = 1;
  private rage = 20;
  private dashCooldown = 0;
  private skillCooldown = 0;
  private hitstopTicks = 0;
  private sealActive = false;
  private sealShatterLeft = 0;
  private guidedRod: DuelPoint | undefined;
  private manualDash = false;
  private manualParry = false;
  private manualThunder = false;
  private manualCounters = 0;
  private examManualHit = false;
  private examPhaseCounters = 0;
  private examPhaseGuardUntil = 0;
  private lastSwordPulse = -Infinity;
  private swordWardUntil = 0;
  private lastSwordUltimate = -Infinity;
  private swordThunderCharges = 0;
  private swordBloodHealed = false;
  private firstPoiseBroken = false;
  private parryCooldown = 0;
  private parryTimeLeft = 0;
  private poise = MAX_POISE;
  private staggerTimeLeft = 0;
  private bodyWardLeft = 0;
  private field: TechniqueField | null = null;
  private thunderIn = 0;
  private thunderStrikes = 0;
  private dashTimeLeft = 0;
  private dashAngle = 0;
  private perfectOnDash = false;
  private slowTimeLeft = 0;
  private opponentGlide: Glide | null = null;
  private readonly feedback = new PaintFeedback();
  private shieldArt: 'lotus' | 'shell' = 'lotus';
  private chiefCast = 0;
  private poJunStrike: { effect: DuelEffect; timeLeft: number } | null = null;
  private perfectDodgeFlash = 0;
  private counterTimeLeft = 0;
  private hitGrace = 0;
  private witnessedForm = false;
  private readonly daoMoments = new Set<DaoCombatMoment>();
  private firstStrike = true;
  private medicine = NO_MEDICINE;
  private started = false;
  private savedByPill = false;
  private landedSwords = 0;
  private attackIn = .22;
  private formEffects: ActiveFormInk[] = [];
  private formNodes: DuelPoint[] = [];
  private formStand = 0;
  private formNodePulse = 0;
  private formSlashes = 0;
  private formWoundUntil = 0;
  private formGuardUntil = 0;
  private formSalvoUntil = 0;
  private formIntent = 0;
  private bossIntentPending = 0;
  private thunderCrits = 0;
  private etchReady = 0;
  private formTribulation = -Infinity;
  private formCloudUntil = 0;
  private formCloudPulse = 0;
  private formVenomPulse = 0;
  private formShock = new WeakMap<Actor | Turret, number>();
  private formVenom = new Map<Actor | Turret, { stacks: number; until: number }>();
  private patternIn = 1.15;
  private blinkIn = 2.7;
  private turn = 0;
  private reflectTimeLeft = 0;
  private stunTimeLeft = 0;
  private dialogueTimeLeft = 2.4;
  private cast: Cast | null = null;
  private shots: Shot[] = [];
  private hazards: ActiveDuelHazard[] = [];
  private volleys: DuelVolleyPlan[] = [];
  private strikes: (DuelStrikeSequence & { nextIn: number }) | null = null;
  private rodsLeft = 0;
  private turrets: Turret[] = [];
  private dashTrail: DuelPoint[] = [];
  private dashTrailTimeLeft = 0;
  private ultimateFlash = 0;
  private assisted = false;
  private assistIn = 0;
  private assistPoint: DuelPoint | null = null;
  private paused = false;
  private elapsed = 0;
  private facing = 0;
  private cursor: DuelPoint | null = null;
  private releasedTap = false;
  private keys = new Set<MovementKey>();
  private movement: DuelPoint = { x: 0, y: 0 };

  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private motionQuery: MediaQueryList | null = null;
  private cadence = new PaintCadence();
  private unsubscribe?: () => void;
  private frameId: number | null = null;
  private get quiet() { return !!this.motionQuery?.matches || getPowerMode() === 'still'; }
  private lastFrame = 0;
  private accumulator = 0;
  private hudTime = 0;

  constructor(challenger: DuelOpponent, private readonly stats: DuelPlayerStats,
    private readonly options: DuelOptions = {}) {
    this.swordThunderCharges = stats.swordDao?.thunderCharges ?? 0;
    this.arena = new DuelArena(challenger.arenaMechanic);
    this.boons = new Set(stats.gauntletBoons ?? []);
    this.maxPoise = challenger.schoolRule === 'vajra_bell' ? MAX_POISE * 1.5 : MAX_POISE;
    this.poise = this.maxPoise;
    const baseSkill = DUEL_STYLE_SKILLS[stats.primaryStyle];
    const cdMult = (this.boons.has('quick_skill') ? .5 : 1) * (options.closedExam?.examCost ?? 1);
    this.skill = stats.techCombat?.apexSkillName && stats.techCombat.apexStyle === stats.primaryStyle
      ? { name: stats.techCombat.apexSkillName, cooldown: baseSkill.cooldown * cdMult }
      : { ...baseSkill, cooldown: baseSkill.cooldown * cdMult };
    const calamity = calamityModifiers(options.karma?.calamityLevel ?? 0);
    this.daoPressure = daoPressure(challenger.daoPressureTier ?? 0, options.karma);
    this.challenger = {
      ...challenger,
      arenaTheme: challenger.arenaTheme ?? 'ink',
      maxHp: challenger.maxHp * calamity.enemyHp,
      damage: challenger.damage * calamity.enemyAttack * this.daoPressure.attack * (options.oneSwordDuel ? 2 : 1),
      openingLine: this.daoPressure.taunt ?? challenger.openingLine,
    };
    const playerHp = options.initialHp === undefined ? stats.maxHp : Math.min(stats.maxHp, Math.max(1, options.initialHp));
    if (options.initialRage !== undefined) this.rage = Math.max(0, Math.min(100, options.initialRage));
    this.player = actorAt(200, DUEL_HEIGHT / 2, playerHp);
    this.opponent = actorAt(600, DUEL_HEIGHT / 2, this.challenger.maxHp);
    if (challenger.schoolRule === 'array_nodes') this.spawnArrayNodes();
    if (options.twinPartner) {
      this.turrets.push({
        x: 620, y: 120, kind: 'twin', hp: options.twinPartner.hp, maxHp: options.twinPartner.hp,
        timeLeft: Infinity, shotIn: 1.4,
      });
    }
  }

  private get arrayNodeCount() {
    return this.turrets.reduce((count, { kind }) => count + Number(kind === 'node'), 0);
  }

  private spawnArrayNodes() {
    const hp = this.challenger.maxHp * .085;
    this.turrets.push(
      { x: 640, y: 112, kind: 'node', hp, maxHp: hp, timeLeft: Infinity, shotIn: 1.2 },
      { x: 640, y: 368, kind: 'node', hp, maxHp: hp, timeLeft: Infinity, shotIn: 1.6 },
    );
    this.arrayRespawnIn = 15;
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
    canvas.addEventListener('pointerup', this.pointerUp);
    canvas.addEventListener('pointerleave', this.pointerLeave);
    canvas.addEventListener('pointercancel', this.cancelPointer);
    canvas.addEventListener('contextmenu', this.preventContextMenu);
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.clearMovement);
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.unsubscribe = subscribePower(this.refreshPaint);
    document.addEventListener('visibilitychange', this.visibility);
    this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
    this.resizeObserver.observe(canvas);
    if (!this.result) setBattleActive(this, true);
    this.visibility();
  }

  stop() {
    setBattleActive(this, false);
    if (!this.ctx) return;
    this.spendBossIntent();
    this.cancelFrame();
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    document.removeEventListener('visibilitychange', this.visibility);
    this.resizeObserver?.disconnect();
    const { canvas } = this.ctx;
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerdown', this.pointerDown);
    canvas.removeEventListener('pointerup', this.pointerUp);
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
    this.releasedTap = false;
  }

  setMoveDirection(direction: DuelPoint) {
    this.movement = direction;
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) this.clearMovement();
    if (this.ctx) this.visibility();
  }

  setAssist(enabled: boolean) {
    this.assisted = enabled && !this.options.manualOnly;
    this.assistIn = 0;
    this.assistPoint = null;
  }

  triggerDash(manual = true): boolean {
    if (this.paused || this.result || this.sealShatterLeft || this.dashCooldown > 0) return false;
    this.beginCombat();
    const target = this.manualTarget() ?? this.assistPoint;
    if (target && distance(this.player, target) > 1) this.facing = duelAngle(this.player, target);
    this.dashAngle = this.facing;
    this.dashTimeLeft = DASH_DURATION;
    this.dashCooldown = DASH_COOLDOWN * (1 - (this.stats.stars?.quickDash ?? 0)) * (1 - this.medicine.wind) *
      (1 - (this.stats.style?.affixWind ?? 0)) * (this.stats.techCombat?.dashCdMult ?? 1);
    this.perfectOnDash = false;
    this.manualDash = manual;
    this.gearBattle.redDash = !!this.stats.gear?.redDash;
    if (this.stats.gear?.dashThunder && distance(this.player, this.opponent) < 220) this.gearThunder(1.2);
    if (this.boons.has('dodge_phantom')) {
      this.fire(position(this.player), duelAngle(this.player, this.opponent), 920, this.stats.swordDamage * 2.4, 'ancient_sword', 12, { tone: 'critical' });
    }
    this.dashTrail.length = 0;
    return true;
  }

  castStyleSkill(manual = true): boolean {
    if (this.paused || this.result || this.sealShatterLeft || this.skillCooldown > 0) return false;
    this.beginCombat();
    this.skillCooldown = this.skill.cooldown;
    inkSynth.playStyleSkill(this.stats.primaryStyle);
    this.masteryAcc += 5;
    const { player, opponent, cursor } = this;
    const skill = this.stats.singularities?.styleSkill ?? 1;
    const power = this.stats.swordDamage * skill;
    const tech = this.stats.techCombat;
    const apex = tech?.apexStyle === this.stats.primaryStyle ? tech.apexFlags : null;
    const poiseBonus = 1 + (apex?.poiseBonus ?? 0);
    if (manual && this.swordThunderCharges > 0) {
      this.swordThunderCharges--;
      this.rage = Math.min(100, this.rage + 15);
    }
    if (manual && apex && tech?.swordApexBranch === 'b') this.rage = Math.min(100, this.rage + 10 * tech.apexRelease);
    const perks = this.stats.schoolPerks;
    const skillHeal = (tech?.healOnSkill ?? 0) + (perks?.baicaoSkillHeal ?? 0);
    if (skillHeal) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * skillHeal);
    if (tech?.shieldOnSkill) this.grantShield(this.stats.maxHp * .15, 'lotus');
    if (perks?.taixuSkillThunder) {
      this.gearThunder(1.05);
      this.gearThunder(1.05);
    }
    if (perks?.jingangSkillShock) {
      this.feedback.effect('ripple', player, 150, .32);
      this.depletePoise(.20, manual);
    }
    switch (this.stats.primaryStyle) {
      case 'sword': {
        const angle = cursor && distance(player, cursor) > 2 ? duelAngle(player, cursor)
          : this.assisted && !this.manualTarget() ? duelAngle(player, opponent) : this.facing;
        const half = 2 + Math.floor((apex?.extraProjectiles ?? 0) / 2);
        for (let i = -half; i <= half; i++) {
          this.fire(player, angle + i * .095, 960, power * (apex ? .86 : .78), 'skill', apex ? 17 : 15, { tone: 'critical', dragon: !!apex?.piercing, manual });
        }
        break;
      }
      case 'poison': {
        const stacks = this.venomStacks;
        this.venomStacks = apex ? 2 : 0;
        if (stacks >= 5 && this.breakGrandmasterSeal('venom_tide', manual)) return true;
        const radius = apex?.poisonRadius ?? 96;
        if (apex?.healFraction) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * apex.healFraction);
        this.feedback.effect('poison', opponent, radius, .86);
        this.damageOpponent(power * (.9 + stacks * .32) * (this.stats.poisonPower ?? 1), { tone: 'poison', poise: (.14 + stacks * .012) * skill * poiseBonus, manual, techniqueLink: manual });
        this.field = { ...position(opponent), kind: 'poison', radius, timeLeft: apex ? 4.5 : 3.5, pulseIn: .5, manual };
        break;
      }
      case 'formation':
        this.field = { ...position(cursor ?? opponent), kind: 'formation', radius: apex ? 46 : 36,
          timeLeft: (apex ? 5.5 : 4.5) + (perks?.xuantianFieldExtend ?? 0), pulseIn: .12, manual };
        if (apex) this.grantShield(this.stats.maxHp * .14, 'lotus');
        break;
      case 'thunder':
        this.thunderStrikes = (apex?.thunderStrikes ? apex.thunderStrikes - 1 : 2) + (tech?.thunderExtra ?? 0);
        this.thunderIn = .20;
        this.manualThunder = manual;
        this.styleThunder();
        break;
      case 'body':
        this.bodyWardLeft = 1.5 + (apex?.bodyWardBonus ?? 0);
        this.feedback.effect('lotus', player, apex ? 60 : 46, .46);
        if (apex?.bodyShockPoise || (skill > 1 && distance(player, opponent) <= 145)) {
          this.feedback.effect('ripple', player, 165, .36);
          this.damageOpponent(power * (apex ? 1.35 : 1), { tone: 'critical', poise: (apex?.bodyShockPoise ?? .18 * skill), manual, techniqueLink: manual });
        }
        break;
    }
    return true;
  }

  triggerParry(manual = true): boolean {
    if (this.paused || this.result || this.sealShatterLeft || this.parryCooldown > 0 || this.dashTimeLeft > 0) return false;
    this.parryTimeLeft = this.options.closedExam?.examWindow ?? PARRY_WINDOW;
    this.manualParry = manual;
    this.parryCooldown = DUEL_PARRY_COOLDOWN * (this.stats.techCombat?.parryCdMult ?? 1) * (this.options.closedExam?.examCost ?? 1);
    return true;
  }

  castUltimate(manual = true): boolean {
    if (this.paused || this.result || this.sealShatterLeft || this.options.forbidUltimate || this.rage < 100) return false;
    this.rage = Math.max(this.medicine.focusReserve ?? 0, this.boons.has('rage_overflow') ? 25 : 0);
    if (this.medicine.focusReserve) this.medicine = { ...this.medicine, focusReserve: 0 };
    if (this.stats.gear?.freeze || this.stats.schoolPerks?.xingqiongUltFreeze) {
      this.starBattle.frozen = Math.max(this.stats.gear?.freeze ? 2 : 1.5, this.starBattle.frozen);
    }
    if (this.stats.gear?.swordDragon) this.gearBattle.dragon = 8;
    this.ultimateFlash = .42;
    const interrupted = this.interruptCast(1.15);
    this.shots = this.shots.filter((shot) => !isHostile(shot) || distance(this.player, shot) > 112);
    for (const turret of this.turrets) {
      this.damageSummon(turret, this.stats.ultimateDamage * this.damageBonus, 'critical', manual);
      if (this.sealShatterLeft) return true;
    }
    if (this.opponent.hp === 0) return true;
    const execution = this.stats.gear?.executeUltimate;
    const damage = execution && this.opponent.hp < this.challenger.maxHp * execution ? this.challenger.maxHp : this.stats.ultimateDamage;
    const before = this.opponent.hp;
    this.damageOpponent(damage * (this.reflectTimeLeft > 0 && !this.medicine.pierce ? .5 : 1),
      { tone: 'critical', poise: interrupted ? .30 : .10, manual });
    if (before > this.opponent.hp) {
      const refund = this.stats.swordDao?.ultimateReturn ?? 0;
      if (manual && refund && this.elapsed - this.lastSwordUltimate >= 4) {
        this.lastSwordUltimate = this.elapsed;
        this.formIntent += Math.ceil(3 * refund);
      }
      this.witness('ultimate');
      if (this.stats.stars?.ultimatePower) this.witness('star');
    }
    return true;
  }

  getHud(): DuelHud {
    const twin = this.options.twinPartner && this.turrets.find(({ kind }) => kind === 'twin');
    return {
      playerHp: this.player.hp, playerMaxHp: this.stats.maxHp, opponentHp: this.opponent.hp + (twin?.hp ?? 0),
      opponentMaxHp: this.challenger.maxHp + (this.options.twinPartner?.hp ?? 0), rage: this.rage, dashCooldown: this.dashCooldown,
      skillName: this.skill.name, skillCooldown: this.skillCooldown, skillMaxCooldown: this.skill.cooldown,
      parryCooldown: this.parryCooldown, poise: this.poise, maxPoise: this.maxPoise, staggerTimeLeft: this.staggerTimeLeft,
      perfectDodgeFlash: this.quiet ? 0 : this.perfectDodgeFlash, counterTimeLeft: this.counterTimeLeft, phase: this.phase,
      charging: this.cast?.id ?? null, reflectTimeLeft: this.reflectTimeLeft, stunTimeLeft: this.stunTimeLeft,
      dialogue: this.dialogueTimeLeft > 0
        ? (this.phase === 1 ? this.challenger.openingLine : this.challenger.awakeningLine) : null,
      ruleBadge: this.currentRuleBadge(),
      grandmasterSeal: (this.sealActive || this.sealShatterLeft > 0) && this.challenger.schoolRule
        ? { hint: GRANDMASTER_BREAK_HINT[this.challenger.schoolRule], shattering: !this.sealActive } : undefined,
      forbidUltimate: !!this.options.forbidUltimate,
      daoPressure: this.daoPressure,
      assisted: this.assisted, result: this.result,
    };
  }

  getView(alpha = 1): DuelView {
    const reducedMotion = this.quiet;
    if (this.hitstopTicks > 0) alpha = 1;
    const themes = { ink: 'body', sword: 'sword', venom: 'poison', five_elements: 'formation',
      thunder: 'thunder', astral: 'formation', stone: 'body', void: 'body', ember: 'thunder' } as const;
    const player = alpha === 1 ? this.player : atFrame(this.player, alpha);
    return {
      hud: this.getHud(), playerStyle: this.stats.primaryStyle, opponentStyle: themes[this.challenger.arenaTheme],
      chief: this.stats.chief, chiefPoint: this.chiefPosition(player), chiefCast: this.chiefCast,
      formEffects: this.formEffects, formNodes: this.formNodes, arrayFocused: this.arrayFocused,
      natalHub: !!this.stats.natalSpirit,
      spiritPoint: this.stats.natalSpirit && this.stats.combatForm.id !== 'orbit_array' ? this.spiritPosition(player, reducedMotion ? 0 : this.elapsed) : null,
      player, opponent: alpha === 1 ? this.opponent : atFrame(this.opponent, alpha),
      shots: alpha === 1 ? this.shots : this.shots.map((shot) => atFrame(shot, alpha)),
      turrets: this.turrets, hazards: this.hazardViews(),
      dashTrail: this.dashTrail, dashTrailTimeLeft: this.dashTrailTimeLeft,
      elapsed: this.elapsed, ultimateFlash: reducedMotion ? 0 : this.ultimateFlash, hitGrace: this.hitGrace,
      slowTimeLeft: this.slowTimeLeft, playerShield: this.starBattle.shield > 0 ? this.shieldArt : null,
      parryTimeLeft: this.parryTimeLeft, bodyWardLeft: this.bodyWardLeft, field: this.field,
      arenaSpot: this.arena.spot, arenaRods: this.activeRods, arenaTheme: this.challenger.arenaTheme,
      poisoned: this.playerPoisonLeft > 0,
      feedback: this.feedback, shake: !reducedMotion && (this.options.screenShakeEnabled?.() ?? true) ? this.feedback.shake : 0,
      reducedMotion,
    };
  }

  /** Advance one real-time 120 Hz tick. Canvas rendering and DOM input are optional. */
  step(): void {
    if (this.paused || this.result) return;
    this.beginCombat();
    if (this.hitstopTicks > 0) {
      this.hitstopTicks--;
      return;
    }
    if (this.sealShatterLeft > 0) {
      this.feedback.advance(STEP, STEP);
      this.sealShatterLeft = Math.max(0, this.sealShatterLeft - STEP);
      if (!this.sealShatterLeft) this.finish('victory');
      return;
    }
    const slow = Math.min(STEP, this.slowTimeLeft);
    const dt = STEP - slow * (1 - SLOW_RATE);
    this.slowTimeLeft -= slow;
    this.perfectDodgeFlash = Math.max(0, this.perfectDodgeFlash - STEP);
    this.ultimateFlash = Math.max(0, this.ultimateFlash - STEP);
    this.dashTrailTimeLeft = Math.max(0, this.dashTrailTimeLeft - STEP);
    this.chiefCast = Math.max(0, this.chiefCast - STEP);
    this.feedback.advance(STEP, dt);
    for (const actor of [this.player, this.opponent]) {
      actor.prevX = actor.x;
      actor.prevY = actor.y;
      actor.flash = Math.max(0, actor.flash - STEP);
    }

    this.advanceBuild(dt);
    if (this.result || this.sealShatterLeft) return;
    const gear = this.stats.gear;
    this.poisonExposure = Math.max(0, this.poisonExposure - dt);
    this.rage = Math.min(100, this.rage + 3.4 * dt * (this.stats.style?.rageRate ?? 1) * (gear?.rageRate ?? 1) * (this.boons.has('rage_overflow') ? 2 : 1));
    if (this.challenger.schoolRule === 'array_nodes' && this.arrayNodeCount === 0) {
      this.arrayRespawnIn -= dt;
      if (this.arrayRespawnIn <= 0) this.spawnArrayNodes();
    }
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.counterTimeLeft = Math.max(0, this.counterTimeLeft - dt);
    this.reflectTimeLeft = Math.max(0, this.reflectTimeLeft - dt);
    this.stunTimeLeft = Math.max(0, this.stunTimeLeft - dt);
    this.dialogueTimeLeft = Math.max(0, this.dialogueTimeLeft - dt);
    this.hitGrace = Math.max(0, this.hitGrace - dt);
    this.advanceTechniques(dt);
    if (this.result || this.sealShatterLeft) return;
    if (this.assisted) this.assistedActions(dt);
    if (this.result || this.sealShatterLeft) return;

    const sliding = this.dashTimeLeft > 0;
    const previous = { x: this.player.prevX, y: this.player.prevY };
    const manualMove = this.dashTimeLeft > 0 ? this.manualDash : !!this.manualTarget();
    this.movePlayer(dt);
    if (this.sealActive && this.challenger.schoolRule === 'thunder_pillar') {
      const nearRod = findGroundingRod(this.player, this.activeRods);
      if (manualMove || nearRod !== this.guidedRod) this.guidedRod = manualMove ? nearRod : undefined;
    }
    if (this.opponent.hp > 0) {
      this.moveOpponent(dt);
      this.updatePattern(dt);
    }
    if (this.result || this.sealShatterLeft) return;
    this.updateTurrets(dt);
    const spot = this.arena.advance(dt, this.player, !this.sealActive || manualMove);
    if (spot) this.claimArenaSpot(spot, manualMove);
    if (this.sealShatterLeft) return;
    this.advanceForm(dt, previous);
    if (this.result || this.sealShatterLeft) return;
    this.attackIn -= dt * (this.arena.swordEyeTime > 0 ? 1.60 : 1);
    if (this.attackIn <= 0) this.firePrimary();
    this.updateHazards(previous, dt, sliding);
    if (!this.result && !this.sealShatterLeft) this.updateShots(dt, sliding);
    if (sliding && this.dashTimeLeft === 0 && this.stats.style?.rebound && distance(this.player, this.opponent) < 145) {
      this.damageOpponent(this.stats.swordDamage * this.stats.style.rebound);
    }
  }

  private beginCombat() {
    if (this.started) return;
    this.started = true;
    this.bossIntentPending = this.options.bossInsight?.intentStacks ?? 0;
    this.formIntent += this.bossIntentPending;
    this.medicine = this.options.onStart?.() ?? NO_MEDICINE;
    if (this.medicine.focus) this.rage = 100;
    const initShield = Math.max(
      this.stats.singularities?.toxinShield ?? 0,
      this.stats.schoolPerks?.wanbaoStartShield ?? 0,
      this.stats.schoolPerks?.xuantianStartShield ?? 0,
      this.boons.has('iron_lotus') ? .35 : 0,
    );
    if (initShield > 0) this.grantShield(this.stats.maxHp * initShield, 'lotus');
  }

  private currentRuleBadge(): string | null {
    switch (this.challenger.schoolRule) {
      case 'sword_aura':
        return this.counterTimeLeft > 0 || this.staggerTimeLeft > 0 ? '剑罡已破 ×1.55' : '护身剑罡 -60%';
      case 'vajra_bell':
        return this.staggerTimeLeft > 0 ? '金身碎裂' : '不动金身 · 破定优先';
      case 'thunder_pillar':
        return '引雷渡劫 · 牵雷入柱';
      case 'venom_tide':
        return this.cleansingLeft > 0 ? '灵泉清毒中' : '毒潮考校 · 寻莲清毒';
      case 'array_nodes':
        return this.arrayNodeCount > 0 ? `周天护盾 -60%（阵眼×${this.arrayNodeCount}）` : '阵眼已碎 · 护盾破除';
      default:
        return this.options.twinPartner && this.turrets.some(({ kind }) => kind === 'twin') ? `双骄同台 · ${this.options.twinPartner.name}` : null;
    }
  }

  private get activeRods() {
    return this.rodsLeft > 0 ? DUEL_LIGHTNING_RODS : this.arena.rods;
  }

  private advanceTechniques(dt: number) {
    this.skillCooldown = Math.max(0, this.skillCooldown - STEP);
    this.parryCooldown = Math.max(0, this.parryCooldown - STEP);
    this.parryTimeLeft = Math.max(0, this.parryTimeLeft - STEP);
    if (this.staggerTimeLeft > 0) {
      this.staggerTimeLeft = Math.max(0, this.staggerTimeLeft - STEP);
      if (!this.staggerTimeLeft) this.poise = this.maxPoise;
    }
    if (this.bodyWardLeft > 0) {
      this.bodyWardLeft = Math.max(0, this.bodyWardLeft - dt);
      if (!this.bodyWardLeft) this.feedback.effect('ripple', this.player, 62, .24);
    }
    this.cleansingLeft = Math.max(0, this.cleansingLeft - dt);
    this.rodsLeft = Math.max(0, this.rodsLeft - dt);
    this.playerPoisonLeft = Math.max(0, this.playerPoisonLeft - dt);
    if (this.playerPoisonLeft > 0) {
      this.playerPoisonIn -= dt;
      if (this.playerPoisonIn <= 0) {
        this.playerPoisonIn += .65;
        if (!this.dashTimeLeft) {
          const damage = Math.min(this.player.hp, this.challenger.damage * .18 * (1 - this.stats.damageReduction));
          this.player.hp -= damage;
          if (damage > 0) this.showHit(this.player, damage, 'poison', this.opponent, 0);
          this.settlePlayerHealth();
          if (this.result) return;
        }
      }
    }
    if (this.thunderStrikes && (this.thunderIn -= dt) <= 0) {
      this.thunderStrikes--;
      this.thunderIn += .22;
      this.styleThunder();
      if (this.result) return;
    }
    const field = this.field;
    if (!field) return;
    field.timeLeft -= dt;
    if (field.timeLeft <= 0) {
      this.field = null;
    } else if ((field.pulseIn -= dt) <= 0) {
      if (field.kind === 'formation') {
        if (this.sealActive && field.manual) {
          const node = this.turrets.find((target) => target.kind === 'node' && distance(field, target) <= field.radius + TURRET_RADIUS);
          if (node) this.damageSummon(node, this.stats.swordDamage * this.damageBonus * .68, 'parry', true);
          if (this.sealShatterLeft) return;
        }
        const formScale = this.stats.techCombat?.apexStyle === 'formation' ? (this.stats.techCombat.apexFlags?.formationPulseScale ?? 1) : 1;
        field.pulseIn += formScale > 1 ? .45 : .60;
        this.feedback.effect('chain', field, 16, .19, this.opponent);
        this.landBeam(this.opponent, this.stats.swordDamage * .68 * formScale * (this.stats.singularities?.styleSkill ?? 1),
          { tone: 'parry', source: field, manual: field.manual, techniqueLink: field.manual, poise: .038 * formScale * (this.stats.schoolPerks?.xuantianFieldPoise ?? 1) * (this.stats.singularities?.styleSkill ?? 1) });
      } else {
        field.pulseIn += .50;
        if (distance(field, this.opponent) <= field.radius + ENEMY_RADIUS) {
          this.damageOpponent(this.stats.swordDamage * .42 * (this.stats.poisonPower ?? 1) * (this.stats.singularities?.styleSkill ?? 1),
            { tone: 'poison', manual: field.manual, techniqueLink: field.manual, poise: .025 * (this.stats.singularities?.styleSkill ?? 1) });
        }
      }
    }
  }

  private styleThunder() {
    const interrupted = this.cast?.plan.interruptible !== false && this.interruptCast(.64);
    this.feedback.effect('thunder', this.opponent, 61, .31);
    const skill = this.stats.singularities?.styleSkill ?? 1;
    this.damageOpponent(this.stats.swordDamage * 1.08 * (this.stats.thunderPower ?? 1) * skill,
      { tone: 'thunder', manual: this.manualThunder, techniqueLink: this.manualThunder, poise: (interrupted ? .24 : .095) * skill });
  }

  private interruptCast(stun: number) {
    if (!this.cast) return false;
    if (this.cast.id === 'thunder_pillars') this.rodsLeft = 0;
    this.cast = null;
    this.opponentGlide = null;
    this.stunTimeLeft = stun;
    this.patternIn = .65;
    return true;
  }

  private claimArenaSpot(spot: DuelArenaSpot, manual = false) {
    switch (spot.kind) {
      case 'sword_eye':
        this.arena.swordEyeTime = 5;
        this.feedback.number(this.player, '剑意 +60%', 'critical');
        break;
      case 'healing_crystal':
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * .18);
        this.rage = Math.min(100, this.rage + 35);
        this.feedback.number(this.player, '回元', 'parry');
        break;
      case 'ancient_sword':
        this.fire(spot, duelAngle(spot, this.opponent), 970, this.stats.swordDamage * 2.65, 'ancient_sword', 13, { tone: 'critical' });
        break;
      case 'cleansing_lotus':
        this.playerPoisonLeft = 0;
        this.cleansingLeft = 3;
        this.hazards = this.hazards.filter(({ shape }) => shape.kind !== 'tide');
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * .15);
        this.feedback.number(this.player, '清毒', 'parry');
        if (this.breakGrandmasterSeal('venom_tide', manual)) return;
        break;
      case 'astral_eye':
        this.rage = Math.min(100, this.rage + 45);
        this.feedback.number(this.player, '星力 +45', 'parry');
        break;
    }
    this.feedback.effect('ripple', spot, 58, .36);
  }

  private spiritPosition(player: DuelPoint, time: number) {
    return { x: player.x - 24, y: player.y - 22 + Math.sin(time * 4) * 5 };
  }

  private chiefPosition(player = this.player): DuelPoint {
    const side = Math.max(-1, Math.min(1, (92 - player.x) / 36));
    const vertical = Math.max(-1, Math.min(1, (DUEL_HEIGHT - 48 - player.y) / 24));
    return { x: player.x + side * 28 - player.vx * .015, y: player.y + vertical * 24 + Math.sin(this.elapsed * 3.2) * 5 };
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
    const strike = this.poJunStrike;
    if (strike) {
      strike.effect.x = this.opponent.x;
      strike.effect.y = this.opponent.y;
      strike.timeLeft -= dt;
      if (strike.timeLeft <= 0) {
        this.poJunStrike = null;
        this.damageOpponent(this.stats.swordDamage * 3.5, { tone: 'critical' });
        if (this.result) return;
      }
    }
    const seals = this.stats.singularities;
    const cycle = Math.floor(this.elapsed / 3);
    if (seals && cycle > Math.floor(previous / 3)) {
      const elder = seals.elders[(cycle - 1) % seals.elders.length];
      if (elder) {
        if (elder.style === 'ward') this.grantShield(this.stats.maxHp * elder.force * .14, 'lotus');
        else {
          this.feedback.effect(elder.style === 'thunder' ? 'thunder' : 'pojun', this.opponent, 50, .4);
          this.damageOpponent(this.stats.swordDamage * elder.force, { tone: 'critical', poise: .15 });
        }
      }
      if (seals.goldRain) {
        this.feedback.effect('pojun', this.opponent, 105, .45);
        this.damageOpponent(this.stats.swordDamage * seals.goldRain, { tone: 'critical', trueDamage: true });
      }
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
    const natal = this.stats.natalSpirit;
    if (natal && this.stats.combatForm.id !== 'orbit_array' && Math.floor(this.elapsed / natal.interval) > Math.floor(previous / natal.interval)) {
      const origin = this.spiritPosition(this.player, this.elapsed);
      const target = this.formTarget(origin);
      if (target) {
        this.formAttack(origin, target, natal.damageScale);
        this.masteryAcc += 1.5;
      }
      if (this.result) return;
    }
    const gear = this.stats.gear;
    const pulse = this.gearBattle.advance(dt, gear);
    if (pulse.shield) this.grantShield(pulse.shield * this.stats.maxHp, 'lotus');
    if (pulse.poison) {
      this.feedback.effect('poison', this.opponent, 78, 1.2);
      this.venomStacks = Math.min(6, this.venomStacks + 2);
      this.damageOpponent(this.stats.swordDamage * .8 * (this.stats.poisonPower ?? 1) *
        (Math.random() < (this.stats.critChance ?? 0) ? 2 : 1), { tone: 'poison' });
    }
    if (pulse.companion) {
      const origin = this.chiefPosition();
      this.feedback.effect('lotus', origin, 21, .30);
      this.fire(origin, duelAngle(origin, this.opponent), 730, this.stats.swordDamage * 1.35, 'sword', 7);
    }
    if (pulse.thunder) this.gearThunder(1);
    if (this.result) return;
    const oldShield = this.starBattle.shield;
    const oldFreeze = this.starBattle.frozen;
    const poJun = this.starBattle.advance(dt, this.stats.stars, this.stats.maxHp);
    if (this.starBattle.shield !== oldShield) {
      this.shieldArt = 'shell';
      this.feedback.effect('shell', this.player, 39, .4);
    }
    if (this.starBattle.shield > oldShield || this.starBattle.frozen > oldFreeze || poJun) this.witness('star');
    if (poJun) {
      this.poJunStrike = { effect: this.feedback.effect('pojun', this.opponent, 86, .62), timeLeft: POJUN_FALL_TIME };
    }
  }

  private get damageBonus() {
    const counterMult = this.counterTimeLeft > 0
      ? (this.boons.has('double_counter') ? 2.2 : COUNTER_DAMAGE) + (this.stats.schoolPerks?.qingyunCounterBonus ?? 0) : 1;
    const staggerMult = this.staggerTimeLeft > 0 ? (this.boons.has('stagger_execute') ? 3 : 2) : 1;
    const lowHpMult = this.stats.schoolPerks?.jiuyouLowHpBoost && this.player.hp < this.stats.maxHp * .4 ? 1.35 : 1;
    const oneSword = this.options.oneSwordDuel ? 2 : 1;
    return counterMult * staggerMult * lowHpMult * oneSword * this.arena.damageMultiplier(this.player);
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
    const target = manual ?? this.assistPoint;
    const range = target ? distance(player, target) : 0;
    let speed = 0;
    if (target && range > 2) {
      this.facing = duelAngle(player, target);
      speed = Math.min(manual ? 246 : this.stats.combatForm.id === 'heavy_melee' ? 205 : 176, range * 14);
    }
    let vx = Math.cos(this.facing) * speed;
    let vy = Math.sin(this.facing) * speed;
    for (const { shape, age, delay } of this.hazards) {
      if (shape.kind !== 'vortex' || age < delay || this.bodyWardLeft > 0) continue;
      const range = distance(player, shape.center);
      const pull = Math.max(0, 1 - range / (shape.radius * 2.8)) * 225 * Math.min(1, range / 26);
      const pullAngle = duelAngle(player, shape.center);
      vx += Math.cos(pullAngle) * pull;
      vy += Math.sin(pullAngle) * pull;
    }
    steer(player, vx, vy, dt, speed ? 21 : 24, 16);
    if (this.releasedTap && this.cursor && distance(player, this.cursor) < 3) this.setPointerTarget(null);
  }

  private assistedActions(dt: number) {
    this.assistIn -= dt;
    if (this.assistIn > 0) return;
    this.assistIn = .065;
    const hazards = this.hazardViews();
    const shots = this.shots.filter(isHostile);
    this.assistPoint = this.assistTarget(hazards, shots);
    const bulletThreat = shots.some((shot) =>
      segmentDistanceSquared(this.player.x, this.player.y, shot.x, shot.y,
        shot.x + shot.vx * .18, shot.y + shot.vy * .18) <= (PLAYER_RADIUS + shot.radius + 4) ** 2);
    const zoneThreat = hazards.find(({ shape, startsIn }) =>
      startsIn <= .16 && crossesDuelHazard(this.player, this.player, shape));
    const threatened = bulletThreat || !!zoneThreat;

    const style = this.stats.primaryStyle;
    const skillOpportunity = style === 'body' ? threatened : style === 'thunder'
      ? this.staggerTimeLeft > 0 || (this.cast && this.cast.plan.interruptible !== false) : true;
    if (skillOpportunity) {
      if (style !== 'sword' || !this.manualTarget() || distance(this.player, this.opponent) < 210) this.castStyleSkill(false);
    }
    if (this.result || this.sealShatterLeft) return;
    if (threatened && !this.bodyWardLeft && !this.parryTimeLeft && !this.dashTimeLeft) {
      const parryable = bulletThreat || (zoneThreat && parryableDuelHazard(zoneThreat.shape));
      if (!(parryable && this.triggerParry(false)) && !this.manualTarget()) this.triggerDash(false);
    }
    if (this.rage >= 100) this.castUltimate(false);
  }

  private assistTarget(hazards: DuelView['hazards'], shots: Shot[]) {
    for (const { shape } of hazards) {
      if (shape.kind === 'safe_eye') return shape.center;
    }
    const candidates = [this.player, ...Array.from({ length: 8 }, (_, i) =>
      confineDuelPoint(duelAlong(this.player, i * Math.PI / 4, 64)))];
    const form = this.stats.combatForm.id;
    const target = this.formTarget(this.player) ?? this.opponent;
    const goal = form === 'flying_sword' ? 223 : formDistance(form);
    const tangent = duelAngle(target, this.player) + Math.PI / 2;
    const score = (point: DuelPoint) => {
      const warning = hazards.some(({ shape }) => crossesDuelHazard(point, point, shape));
      const nearby = shots.some((shot) => segmentDistanceSquared(point.x, point.y, shot.x, shot.y,
        shot.x + shot.vx * .22, shot.y + shot.vy * .22) <= (PLAYER_RADIUS + shot.radius + 8) ** 2);
      const landmark = this.arena.spot;
      const rangeWeight = form === 'heavy_melee' || form === 'venom_aura' ? .52 : .20;
      const roaming = point !== this.player;
      const strafe = form === 'venom_aura' ? Math.cos(duelAngle(this.player, point) - tangent) * distance(point, this.player) * .27 : 0;
      const focusCost = form === 'orbit_array' && roaming ? 21 : 0;
      return 150 * Number(warning) + (form === 'heavy_melee' ? 53 : 85) * Number(nearby) +
        Math.abs(distance(point, target) - goal) * rangeWeight + distance(point, this.player) * .18 +
        (landmark ? distance(point, landmark) * .32 : 0) + focusCost - strafe;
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
    if (this.stunTimeLeft > 0 || this.staggerTimeLeft > 0) {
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
      this.queueGlide(confineDuelPoint(duelAlong(opponent, direction, 94), 25));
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
    if (this.staggerTimeLeft > 0) return;
    if (this.volleys.length) {
      this.volleys = this.volleys.filter((volley) => {
        volley.delay -= dt;
        if (volley.delay > 0) return true;
        this.fireVolley(volley.origin ?? this.opponent, volley);
        return false;
      });
    }
    const strikes = this.strikes;
    if (strikes && (strikes.nextIn -= dt) <= 0) {
      this.activateHazards(planDuelStrike(strikes.kind, position(this.player), strikes.warning));
      strikes.nextIn += strikes.gap;
      if (--strikes.remaining === 0) this.strikes = null;
    }

    if (this.stunTimeLeft > 0) return;
    if (this.cast) {
      this.cast.left -= dt;
      if (this.cast.left > 0) return;
      const { plan } = this.cast;
      this.cast = null;
      this.patternIn = this.phase === 1 ? 1.7 : 1.08;
      if (plan.hazards) {
        this.activateHazards(plan.hazards);
        const beam = plan.hazards[0].shape;
        if (beam.kind === 'star_beam' && this.challenger.arenaMechanic === 'star_eyes') {
          const angle = beam.angle + Math.PI / (2 * plan.hazards.length) + beam.spin * .5;
          this.arena.revealAstralEye(confineDuelPoint(duelAlong(beam.center, angle, 156), 37));
        }
      }
      if (plan.volleys) this.volleys.push(...plan.volleys);
      if (plan.reflectDuration) this.reflectTimeLeft = plan.reflectDuration;
      if (plan.turrets) this.summon(plan.turrets, 'turret');
      if (plan.clones) this.summon(plan.clones, 'clone');
      if (plan.strikes) {
        this.strikes = { ...plan.strikes, nextIn: .46 };
        this.patternIn = 1.9;
      }
      for (const apex of plan.bladeTargets ?? []) {
        const origin = position(this.opponent);
        this.fire(origin, duelAngle(origin, apex), distance(origin, apex) / ORBIT_OUT,
          this.challenger.damage * .91, 'orbit_blade', 10, { orbit: { origin, apex, age: 0 } });
      }
      return;
    }

    this.patternIn -= dt;
    if (this.patternIn > 0) return;
    const patterns = this.challenger.patterns;
    const id = patterns[this.turn % patterns.length];
    const plan = planDuelPattern(id, {
      opponent: position(this.opponent), player: position(this.player), phase: this.phase, turn: this.turn,
      cycle: Math.floor(this.turn / patterns.length), theme: this.challenger.arenaTheme,
    });
    this.turn++;
    if (plan.blinkTo) this.queueGlide(plan.blinkTo);
    if (id === 'thunder_pillars') this.rodsLeft = plan.windup + 2.35;
    this.cast = { id, plan, left: plan.windup + (this.options.bossInsight?.warning ?? 0) };
  }

  private activateHazards(hazards: NonNullable<DuelPatternPlan['hazards']>) {
    for (const hazard of hazards) this.hazards.push({ ...hazard, age: 0 });
  }

  private summon(points: DuelPoint[], kind: 'turret' | 'clone') {
    const hp = this.challenger.maxHp * (kind === 'clone' ? .036 : .065);
    this.turrets = this.turrets.filter((item) => item.kind === 'twin' || item.kind === 'node');
    this.turrets.push(...points.map((point) => ({
      ...point, kind, hp, maxHp: hp, timeLeft: kind === 'clone' ? 4.8 : 6.5, shotIn: .38,
    })));
  }

  private fireVolley(origin: DuelPoint, { angle, count, arc, speed, damageScale, curve, art }: Omit<DuelVolleyPlan, 'delay'>) {
    for (let i = 0; i < count; i++) {
      const aim = angle + (i - (count - 1) / 2) * arc / count;
      this.fire(origin, aim, speed, this.challenger.damage * damageScale, 'enemy', art === 'rain' ? 8 : 5, { art, curve });
    }
  }

  private updateTurrets(dt: number) {
    if (!this.turrets.length) return;
    let mirrorFired = false;
    this.turrets = this.turrets.filter((turret) => {
      if (turret.kind === 'twin') {
        const aim = duelAngle(turret, this.player);
        const radial = Math.max(-1, Math.min(1, (distance(turret, this.player) - 240) / 85));
        Object.assign(turret, confineDuelPoint(duelAlong(turret, aim, radial * 95 * dt), 28));
        turret.shotIn -= dt;
        if (turret.shotIn <= 0) {
          turret.shotIn += this.phase === 1 ? 1.35 : 1.06;
          for (const arc of [-.2, 0, .2]) {
            this.fire(turret, aim + arc, 310, this.options.twinPartner!.damage, 'enemy', 6);
          }
        }
        return true;
      }
      turret.timeLeft -= dt;
      if (turret.timeLeft <= 0) { this.formVenom.delete(turret); return false; }
      if (this.staggerTimeLeft > 0) return true;
      turret.shotIn -= dt;
      if (turret.shotIn <= 0) {
        turret.shotIn += this.phase === 1 ? .86 : .61;
        const volley = { angle: duelAngle(turret, this.player), count: this.phase === 1 ? 3 : 5, arc: .62, speed: 225, damageScale: .55 };
        this.fireVolley(turret, volley);
        if (turret.kind === 'clone' && !mirrorFired) {
          this.fireVolley(this.opponent, { ...volley, angle: duelAngle(this.opponent, this.player) });
          mirrorFired = true;
        }
      }
      return true;
    });
  }

  private get bloodRage() {
    return this.player.hp < this.stats.maxHp * .5 || this.elapsed < this.formWoundUntil;
  }

  private get arrayFocused() {
    return this.formStand >= ARRAY_FOCUS_TIME;
  }

  private get formAwakened() {
    return this.stats.combatForm.venom.awakened || this.stats.toxicity >= VENOM_AWAKEN_TOXICITY;
  }

  private formInk(ink: FormInk, life = .38) {
    if (this.formEffects.length >= 24) this.formEffects.shift();
    this.formEffects.push({ ink, left: life, life });
  }

  private formTargets(): (Actor | Turret)[] {
    return this.opponent.hp > 0 ? [this.opponent, ...this.turrets] : [...this.turrets];
  }

  private formTarget(origin: DuelPoint) {
    let nearest: Actor | Turret | null = this.opponent.hp > 0 ? this.opponent : null;
    let closest = nearest ? distance(origin, nearest) : Infinity;
    for (const turret of this.turrets) {
      const range = distance(origin, turret);
      if (range < closest) {
        closest = range;
        nearest = turret;
      }
    }
    return nearest;
  }

  private recordFormHit() {
    if (this.witnessedForm) return;
    this.witnessedForm = true;
    this.options.onDaoForm?.(this.stats.combatForm.id);
  }

  private landForm(target: Actor | Turret, damage: number, impact: BossImpact) {
    if (target.hp <= 0 || this.result) return;
    const before = target.hp;
    if ('kind' in target) this.damageSummon(target, damage * this.damageBonus, impact.tone ?? 'normal', impact.manual);
    else this.damageOpponent(damage, impact);
    if (target.hp < before) this.recordFormHit();
  }

  private landBeam(target: Actor | Turret, damage: number, impact: BossImpact) {
    const before = target.hp;
    this.landForm(target, damage, impact);
    if (target.hp >= before) return;
    this.witness('beam');
    const multiplier = this.stats.lawRules?.laserEcho;
    const echo = this.formTargets().find((actor) => actor !== target) ?? (target.hp > 0 ? target : null);
    if (!multiplier || !echo || this.result || this.sealShatterLeft) return;
    const hp = echo.hp;
    this.feedback.effect('chain', target, 22, .22, echo);
    this.landForm(echo, damage * multiplier, { tone: 'parry', source: target, trueDamage: true, manual: impact.manual });
    if (echo.hp < hp) this.options.onLawWitness?.('astral_echo');
  }

  private firePrimary() {
    const form = this.stats.combatForm.id;
    const speed = form === 'heavy_melee' && this.bloodRage ? .73 : form === 'orbit_array' ? 1.22 : 1;
    this.attackIn += this.stats.swordInterval * speed;
    const target = this.formTarget(this.player);
    if (target) this.formAttack(this.player, target);
  }

  private formAttack(origin: DuelPoint, target: Actor | Turret, scale = 1) {
    const form = this.stats.combatForm;
    const main = origin === this.player;
    const angle = duelAngle(origin, target);
    const range = distance(origin, target);
    const base = this.stats.swordDamage * scale;
    const color = COMBAT_FORMS[form.id].color;
    switch (form.id) {
      case 'flying_sword':
        if (main && range < SWORD_GUARD_DISTANCE && this.formGuardUntil <= this.elapsed) {
          this.formGuardUntil = this.elapsed + 1.25;
          this.formInk({ ...origin, art: 'sweep', color, radius: SWORD_GUARD_DISTANCE, arc: form.sword.guardArc, angle });
          for (const victim of this.formTargets()) {
            if (!insideSweep(origin, victim, angle, SWORD_GUARD_DISTANCE, form.sword.guardArc)) continue;
            const damage = base * form.sword.guardDamage * (this.stats.critMultiplier ?? 1.65);
            if (victim === this.opponent) {
              this.hitWithSword({ damage, tone: 'critical', dragon: false }, origin);
              if (!this.opponentGlide) {
                const away = duelAngle(origin, victim);
                this.opponent.vx += Math.cos(away) * 180;
                this.opponent.vy += Math.sin(away) * 180;
              }
            } else this.landForm(victim, damage, { tone: 'critical', source: origin });
          }
        }
        this.fireSword(origin, target, base, main);
        break;
      case 'heavy_melee': {
        const raging = this.bloodRage;
        const tone = raging ? 'red' : 'critical';
        const pigment = raging ? '#f17467' : color;
        const reach = form.melee.radius * (raging ? 1.35 : 1);
        const tip = duelAlong(origin, angle, 27);
        inkSynth.playSwordSwing();
        if (range > MELEE_WAVE_DISTANCE || range > reach + 27 + ENEMY_RADIUS) {
          this.fire(origin, angle, 645, base * .67, 'sword', 18, { tone, crescent: pigment, formPierce: 2 });
          break;
        }
        const quake = main && ++this.formSlashes % 3 === 0;
        this.formInk({ ...tip, art: 'sweep', color: pigment, radius: reach, arc: form.melee.arc, angle });
        if (quake) this.formInk({ ...tip, art: 'quake', color: pigment, radius: reach * 1.23 }, .45);
        let dealt = 0;
        for (const victim of this.formTargets()) {
          if (!insideSweep(tip, victim, angle, reach + ENEMY_RADIUS, form.melee.arc) &&
              !(quake && distance(tip, victim) < reach * 1.23)) continue;
          const before = victim.hp;
          const poise = .034 * form.melee.poise * (quake ? 1.5 * form.melee.quakePoise : 1);
          if (victim === this.opponent) this.hitWithSword({ damage: base * 1.08, tone, dragon: false }, origin, poise);
          else this.landForm(victim, base * 1.08, { tone, source: origin });
          if (quake) this.landForm(victim, base * .55, { tone, source: origin, trueDamage: true });
          dealt += before - Math.max(0, victim.hp);
        }
        if (main && dealt > 0) {
          this.hitstopTicks = quake ? 5 : 2;
          this.player.hp = Math.min(this.stats.maxHp, this.player.hp + Math.min(this.stats.maxHp, dealt) * form.melee.leech * (raging ? 2.1 : 1));
        }
        break;
      }
      case 'thunder_cast': {
        const power = base * (this.stats.thunderPower ?? 1) * .96;
        const struck = new Set([target]);
        this.formInk({ ...target, art: 'bolt', color, radius: 9 });
        if (main) this.formInk({ ...origin, art: 'chain', to: position(target), color, radius: 5 }, .28);
        this.formThunderHit(target, power, origin);
        let previous = target;
        for (let i = 0; i < form.thunder.jumps && !this.result; i++) {
          const next = this.formTargets().filter((item) => !struck.has(item))
            .sort((a, b) => distance(previous, a) - distance(previous, b))[0];
          if (!next || distance(previous, next) > 210) break;
          this.formInk({ ...previous, art: 'chain', to: position(next), color, radius: 3 });
          this.formThunderHit(next, power * .82 ** (i + 1));
          struck.add(next);
          previous = next;
        }
        if (struck.size === 1 && target === this.opponent) {
          for (let i = 0; i < form.thunder.returns && target.hp > 0; i++) {
            this.formInk({ x: target.x + (i ? 55 : -55), y: target.y - 35, art: 'chain', to: position(target), color, radius: 3 });
            this.formThunderHit(target, power * .43);
          }
        }
        if (main && range < 88 && this.formGuardUntil <= this.elapsed) {
          this.formGuardUntil = this.elapsed + 1.5;
          this.formInk({ ...origin, art: 'quake', radius: 96, color });
          for (const victim of this.formTargets()) {
            if (distance(origin, victim) > 96) continue;
            this.formThunderHit(victim, power * .42);
            if (victim === this.opponent && !this.opponentGlide) {
              const away = duelAngle(origin, victim);
              this.opponent.vx += Math.cos(away) * 115;
              this.opponent.vy += Math.sin(away) * 115;
            }
          }
        }
        inkSynth.playThunder();
        break;
      }
      case 'venom_aura': {
        const radius = form.venom.radius * (this.formAwakened ? 1.26 : 1) * (main ? 1 : .74);
        const pigment = this.formAwakened ? '#b276dd' : color;
        const art = this.formAwakened ? 'dark_venom' : 'venom';
        const distant = range > radius * 1.48 + 18;
        const ringRadius = radius * .48 * (distant ? .85 : 1);
        this.formInk({ ...origin, art, radius, color: pigment }, .58);
        this.formInk({ ...target, art, radius: ringRadius, color: pigment }, .53);
        for (const victim of this.formTargets()) {
          const withinAura = distance(origin, victim) <= radius;
          if (!withinAura && distance(target, victim) > ringRadius) continue;
          this.markFormVenom(victim, 1);
          this.formVenomHit(victim, base * (this.stats.poisonPower ?? 1) * .63 * (distant && !withinAura ? .72 : 1));
        }
        break;
      }
      case 'orbit_array': {
        if (!main) break;
        const focused = this.arrayFocused;
        const stars = this.formNodes;
        const lead = stars.reduce((nearest, node) => distance(node, target) < distance(nearest, target) ? node : nearest, stars[0]);
        const to = duelAlong(lead, duelAngle(lead, target), 975);
        this.formInk({ ...lead, art: 'beam', to, radius: focused ? 9 : 4, color });
        for (const victim of this.formTargets()) {
          if (!beamTouches(lead, to, victim, ENEMY_RADIUS + (focused ? 12 : 5))) continue;
          this.landBeam(victim, base * (focused ? form.orbit.focus : 1), { tone: 'critical', source: lead, poise: focused ? .065 : .019 });
        }
        break;
      }
    }
  }

  private formThunderHit(target: Actor | Turret, power: number, origin?: DuelPoint) {
    if (target.hp <= 0 || this.result) return;
    const stacks = (this.formShock.get(target) ?? 0) + 1;
    if (stacks < 5) this.formShock.set(target, stacks);
    else this.formShock.delete(target);
    const critical = Math.random() < (this.stats.critChance ?? 0);
    const damage = power * (critical ? this.stats.critMultiplier ?? 1.65 : 1);
    const tone = critical ? 'critical' : 'thunder';
    if (origin && target === this.opponent) {
      this.hitWithSword({ damage, tone, dragon: false }, origin, .022, true);
      this.recordFormHit();
    } else if (origin && 'kind' in target) {
      this.hitTurret(target, { damage, tone });
      this.recordFormHit();
    } else {
      this.landForm(target, damage, { tone, poise: .022 });
    }
    this.witness('thunder');
    if (stacks < 5 || target.hp <= 0 || this.result) return;
    const color = COMBAT_FORMS.thunder_cast.color;
    this.formInk({ ...target, art: 'bolt', color, radius: 13 }, .52);
    this.feedback.number(target, '九霄劫雷', 'thunder');
    if (target === this.opponent && this.cast?.plan.interruptible) this.interruptCast(.25);
    this.landForm(target, power * 2.4, { tone: 'thunder', poise: .13, trueDamage: true });
    if (this.elapsed - this.formTribulation < 6) this.formCloudUntil = this.elapsed + this.stats.combatForm.thunder.cloudSeconds;
    this.formTribulation = this.elapsed;
  }

  private markFormVenom(target: Actor | Turret, add: number) {
    const previous = this.formVenom.get(target);
    const stacks = previous && previous.until > this.elapsed ? previous.stacks : 0;
    this.formVenom.set(target, { stacks: Math.min(6, stacks + add), until: this.elapsed + 3 });
    if (target === this.opponent) this.venomStacks = Math.min(6, this.venomStacks + add);
  }

  private formVenomHit(target: Actor | Turret, damage: number) {
    const before = target.hp;
    this.landForm(target, damage, { tone: 'poison', poise: .017 });
    const cap = this.stats.maxHp * .28;
    if (this.formAwakened && before > target.hp && this.starBattle.shield < cap) {
      this.grantShield(Math.min(cap, this.starBattle.shield + (before - Math.max(0, target.hp)) * .09), 'shell');
    }
  }

  private burstFormVenom(target: Actor | Turret) {
    this.formShock.delete(target);
    const poison = this.formVenom.get(target);
    this.formVenom.delete(target);
    if (!poison || poison.until <= this.elapsed) return;
    const radius = this.stats.combatForm.venom.burstRadius * (this.formAwakened ? 1.26 : 1);
    const color = this.formAwakened ? '#b276dd' : COMBAT_FORMS.venom_aura.color;
    this.formInk({ ...target, art: this.formAwakened ? 'dark_venom' : 'venom', radius, color }, .54);
    const power = this.stats.swordDamage * (this.stats.poisonPower ?? 1) *
      (.38 + .24 * poison.stacks) * this.stats.combatForm.venom.burstScale;
    for (const victim of this.formTargets()) {
      if (victim.hp <= 0 || distance(target, victim) > radius) continue;
      this.markFormVenom(victim, Math.max(1, poison.stacks - 1));
      this.formVenomHit(victim, power);
    }
  }

  private advanceForm(dt: number, previous: DuelPoint) {
    this.formEffects = this.formEffects.filter((effect) => (effect.left -= dt) > 0);
    const { combatForm: form } = this.stats;
    if (form.id === 'orbit_array') {
      const threatened = this.hazards.some(({ shape }) => crossesDuelHazard(this.player, this.player, shape));
      const stationary = distance(previous, this.player) < .018 && !this.manualTarget() && !this.dashTimeLeft;
      this.formStand = !threatened && stationary ? this.formStand + dt : 0;
      this.formNodes = orbitNodes(this.player, this.elapsed, form.orbit.count + Number(!!this.stats.natalSpirit), this.arrayFocused);
      if ((this.formNodePulse -= dt) <= 0) {
        this.formNodePulse = .18;
        for (const victim of this.formTargets()) {
          if (this.formNodes.some((node) => distance(node, victim) <= 26)) {
            this.landForm(victim, this.stats.swordDamage * .24, { tone: 'normal', poise: .014 });
          }
        }
      }
    } else if (form.id === 'thunder_cast' && this.formCloudUntil > this.elapsed && (this.formCloudPulse -= dt) <= 0) {
      this.formCloudPulse = .55;
      const color = COMBAT_FORMS.thunder_cast.color;
      this.formInk({ x: this.player.x, y: this.player.y - 54, art: 'cloud', radius: 68, color }, .63);
      const target = this.formTarget(this.player);
      if (target && distance(this.player, target) < 300) {
        this.formInk({ ...target, art: 'bolt', radius: 7, color });
        this.formThunderHit(target, this.stats.swordDamage * (this.stats.thunderPower ?? 1) * .57);
      }
    } else if (form.id === 'venom_aura' && (this.formVenomPulse -= dt) <= 0) {
      this.formVenomPulse = .44;
      for (const [target, poison] of this.formVenom) {
        if (poison.until <= this.elapsed || target.hp <= 0) this.formVenom.delete(target);
        else this.formVenomHit(target, this.stats.swordDamage * (this.stats.poisonPower ?? 1) * .17 * poison.stacks);
      }
    }
  }

  private fireSword(origin: DuelPoint, target: DuelPoint, power: number, main: boolean) {
    inkSynth.playSwordSwing();
    const aim = duelAngle(origin, target);
    const { style, combatForm, primarySwords } = this.stats;
    const salvo = main && this.formSalvoUntil > this.elapsed;
    const count = salvo ? Math.min(7, primarySwords + 4) : main ? Math.max(primarySwords, 1 + (style?.extraSwords ?? 0)) : 3;
    const chance = this.stats.critChance ?? 0;
    const multiplier = this.stats.critMultiplier ?? 1.65;
    const critical = chance > 0 && Math.random() < chance;
    const critDamage = (critical ? multiplier : 1) / (1 + chance * (multiplier - 1));
    const fury = critical && (this.elapsed <= 35 || this.medicine.aura) ? this.medicine.fury : 0;
    const redDash = this.gearBattle.redDash;
    this.gearBattle.redDash = false;
    const tone = redDash || (critical && this.stats.stars?.redCrit) ? 'red' : critical ? 'critical' : 'normal';
    const dragon = this.gearBattle.dragon > 0;
    const damage = power * critDamage * (redDash ? 3.5 : 1) * (1 + fury) / count ** (salvo ? .63 : .8);
    const pierce = combatForm.sword.pierce + (salvo ? 3 : 0);
    for (let i = 0; i < count; i++) {
      const spread = i - (count - 1) / 2;
      this.fire(origin, aim + spread * (salvo ? .06 : .09), 680, damage, 'sword',
        (salvo ? 6 : dragon ? 9 : 4) + (this.arena.swordEyeTime > 0 ? 3 : 0),
        { tone, dragon, rolledCritical: critical, homing: !salvo, formPierce: pierce });
    }
  }

  private fire({ x, y }: DuelPoint, angle: number, speed: number, damage: number, kind: ShotKind, radius: number,
    appearance: ShotAppearance = {}) {
    const limit = kind === 'enemy' || kind === 'reflection' || kind === 'orbit_blade' ? MAX_ENEMY_SHOTS
      : kind === 'sword' || kind === 'skill' ? MAX_SHOTS - 4 : MAX_SHOTS;
    if (this.shots.length >= limit) return;
    this.shots.push({ x, y, prevX: x, prevY: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage, kind, radius, tone: 'normal', dragon: false, ...appearance });
  }

  private updateShots(dt: number, sliding: boolean) {
    const activeCount = this.shots.length;
    let kept = 0;
    for (let i = 0; i < activeCount; i++) {
      const shot = this.shots[i];
      const alive = this.advanceShot(shot, dt, sliding);
      if (this.sealShatterLeft) return;
      if (alive) this.shots[kept++] = shot;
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
    if (shot.homing) {
      const aim = duelAngle(shot, this.formTarget(shot) ?? this.opponent);
      const angle = Math.atan2(shot.vy, shot.vx);
      const delta = Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle));
      const turn = angle + delta * Math.min(1, dt * 8);
      const speed = Math.hypot(shot.vx, shot.vy);
      shot.vx = Math.cos(turn) * speed;
      shot.vy = Math.sin(turn) * speed;
    } else if (!hostile && shot.kind !== 'sword' && shot.kind !== 'skill') {
      const aim = duelAngle(shot, this.opponent);
      const speed = Math.hypot(shot.vx, shot.vy);
      shot.vx = Math.cos(aim) * speed;
      shot.vy = Math.sin(aim) * speed;
    }
    let returned = false;
    if (shot.orbit) returned = this.advanceOrbit(shot, shot.orbit, dt);
    else {
      if (shot.curve) {
        const aim = Math.atan2(shot.vy, shot.vx) + dt * shot.curve;
        const speed = Math.hypot(shot.vx, shot.vy);
        shot.vx = Math.cos(aim) * speed;
        shot.vy = Math.sin(aim) * speed;
      }
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
    }
    if (hostile) {
      if (shot.kind === 'enemy' && !shot.art && this.formNodes.some((node) => this.shotHitsSpot(shot, node, 10))) {
        this.rage = Math.min(100, this.rage + this.stats.combatForm.orbit.charge);
        this.formInk({ ...shot, art: 'quake', radius: 22, color: COMBAT_FORMS.orbit_array.color }, .23);
        return false;
      }
      if (shotContacts(shot, this.player, PLAYER_RADIUS)) {
        if (sliding) {
          this.perfectDodge();
          return !returned;
        }
        if (this.parryTimeLeft > 0) this.parryAttack(shot.damage, shot);
        else this.hitPlayer(shot.damage, shot);
        return false;
      }
    } else {
      const crystal = this.arena.spot;
      if (crystal?.kind === 'healing_crystal' && this.shotHitsSpot(shot, crystal, crystal.radius)) {
        this.arena.spot = null;
        this.claimArenaSpot(crystal);
      }
      const piercing = shot.dragon || shot.kind === 'skill' || (shot.formPierce ?? 0) > 0;
      if (this.turrets.length) {
        const turret = this.turrets.find((target) =>
          !shot.passedTurrets?.has(target) && this.shotHitsSpot(shot, target, TURRET_RADIUS));
        if (turret) {
          this.hitTurret(turret, shot);
          if (this.result || this.sealShatterLeft || !piercing) return false;
          (shot.passedTurrets ??= new Set()).add(turret);
          if (shot.formPierce) shot.formPierce--;
        }
      }
      if (this.opponent.hp > 0 && !shot.pastOpponent && shotContacts(shot, this.opponent, ENEMY_RADIUS)) {
        const source = { x: shot.prevX, y: shot.prevY };
        if (shot.kind === 'sword') {
          const before = this.opponent.hp;
          this.hitWithSword(shot, source, shot.crescent ? .026 : undefined);
          // An actual rolled sword projectile (not red paint, crescent or a derived bolt) pierced living flesh.
          if (!shot.crescent && shot.rolledCritical && this.opponent.hp > 0 && this.opponent.hp < before &&
              !this.result && this.elapsed >= this.etchReady && this.stats.activeTriggers?.some(t => t.effectKey === 'inscribed_thunder')) {
            this.etchReady = this.elapsed + 1;
            this.gearThunder(.32, false);
          }
        }
        else this.damageOpponent(shot.damage, {
          source, tone: shot.tone, manual: shot.manual, techniqueLink: shot.manual && shot.kind === 'skill',
          poise: shot.kind === 'parry' ? .30 : shot.kind === 'ancient_sword' ? .35 : shot.kind === 'counter' ? .24 :
            shot.kind === 'skill' ? .09 * (this.stats.singularities?.styleSkill ?? 1) : .09,
        });
        if (!piercing) return false;
        shot.pastOpponent = true;
        if (shot.formPierce) shot.formPierce--;
      }
    }
    return !returned && shot.x >= -30 && shot.x <= DUEL_WIDTH + 30 && shot.y >= -30 && shot.y <= DUEL_HEIGHT + 30;
  }

  private advanceOrbit(shot: Shot, flight: OrbitFlight, dt: number) {
    flight.age += dt;
    let target = flight.apex;
    let returned = false;
    if (flight.age < ORBIT_OUT) {
      const progress = 1 - (1 - flight.age / ORBIT_OUT) ** 1.7;
      target = { x: lerp(flight.origin.x, flight.apex.x, progress), y: lerp(flight.origin.y, flight.apex.y, progress) };
    } else if (flight.age > ORBIT_OUT + ORBIT_HOLD) {
      const range = distance(shot, this.opponent);
      const travel = (205 + (flight.age - ORBIT_OUT - ORBIT_HOLD) * 850) * dt;
      target = duelAlong(shot, duelAngle(shot, this.opponent), Math.min(range, travel));
      returned = range <= travel;
    }
    shot.vx = (target.x - shot.x) / dt;
    shot.vy = (target.y - shot.y) / dt;
    shot.x = target.x;
    shot.y = target.y;
    return returned;
  }

  private shotHitsSpot(shot: Shot, target: DuelPoint, radius: number) {
    return segmentDistanceSquared(target.x, target.y, shot.prevX, shot.prevY,
      shot.x, shot.y) <= (radius + shot.radius) ** 2;
  }

  private damageSummon(turret: Turret, damage: number, tone: DuelHitTone, manual = false) {
    if (this.sealShatterLeft) return;
    const target = this.manualTarget();
    const manualStrike = manual || !!target && distance(turret, target) < 85;
    const sealedNode = turret.kind === 'node' && this.sealActive;
    turret.hp = Math.max(sealedNode && !manualStrike ? 1 : 0, turret.hp - damage);
    if (damage > 0) {
      this.feedback.number(turret, damage, tone);
      this.feedback.scatter(turret, tone, 3);
    }
    if (turret.hp > 0) return;
    this.turrets = this.turrets.filter((item) => item !== turret);
    this.burstFormVenom(turret);
    if (turret.kind === 'clone') this.depletePoise(.17);
    if (turret.kind === 'twin' && this.opponent.hp === 0) this.finish('victory');
    if (turret.kind === 'node') {
      if (this.breakGrandmasterSeal('array_nodes', manualStrike)) return;
      this.depletePoise(.30);
      this.feedback.number(this.opponent, '破阵眼', 'parry');
    }
    if (this.stats.schoolPerks?.xuantianTurretRage) this.rage = Math.min(100, this.rage + this.stats.schoolPerks.xuantianTurretRage);
    if (this.stats.gear?.killShield) {
      this.grantShield(Math.min(this.stats.maxHp * .32, this.starBattle.shield + this.stats.maxHp * .05), 'lotus');
    }
  }

  private hitTurret(turret: Turret, shot: Pick<Shot, 'damage' | 'tone' | 'manual'>) {
    this.damageSummon(turret, shot.damage * this.damageBonus, shot.tone, shot.manual);
    if (this.stats.gear?.starChain) {
      this.feedback.effect('chain', this.player, 28, .28, this.opponent, turret);
      this.damageOpponent(shot.damage * .35);
    }
    this.rage = Math.min(100, this.rage + 2);
  }

  private hitWithSword(shot: Pick<Shot, 'damage' | 'tone' | 'dragon'>, from: DuelPoint, formPoise?: number, thunderStrike = false) {
    const form = this.stats.combatForm;
    const critical = shot.tone === 'critical' || shot.tone === 'red';
    if (form.id === 'flying_sword' && this.elapsed >= this.formSalvoUntil) {
      this.formIntent += critical ? 3 : 1;
      if (this.formIntent >= Math.max(3, 8 - (this.stats.techCombat?.swordIntentDrop ?? 0))) {
        this.formIntent = 0;
        this.formSalvoUntil = this.elapsed + form.sword.salvoSeconds;
        this.feedback.number(this.player, '万剑归宗', 'parry');
        this.formInk({ ...this.player, art: 'sweep', radius: 81, color: COMBAT_FORMS.flying_sword.color });
      }
    }
    const style = this.stats.style;
    const reflect = !thunderStrike && this.reflectTimeLeft > 0 && form.id !== 'heavy_melee' && !this.medicine.pierce;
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
    if (stars?.leech && this.player.hp < this.stats.maxHp) {
      this.player.hp = Math.min(this.stats.maxHp, this.player.hp + shot.damage * stars.leech);
      this.witness('star');
    }
    const gear = this.stats.gear;
    const gearCrit = thunderStrike ? critical : (gear?.echoCrit || gear?.fireLotus) && Math.random() < (this.stats.critChance ?? 0);
    const gearPoison = gear ? shot.damage * (gear.toxin + .15 * Number(gear.armorToxin)) * (this.stats.poisonPower ?? 1) : 0;
    const gearDamage = gear ? shot.damage * (gear.burn + (gearCrit && gear.fireLotus ? .48 : 0) +
      (gear.starChain ? .20 : 0) + (shot.dragon ? .5 : 0) +
      (this.gearBattle.firstEcho ? gear.openingEcho : 0)) + this.gearBattle.echo + gearPoison : 0;
    if (gear?.armorToxin) this.poisonExposure = 4;
    if (poison || gearPoison || this.stats.primaryStyle === 'poison') this.venomStacks = Math.min(6, this.venomStacks + 1);
    this.gearBattle.firstEcho = false;
    this.gearBattle.echo = gear?.echoCrit && gearCrit ? shot.damage * .35 : 0;
    if (gear?.siphon) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + shot.damage * gear.siphon);
    if (gear?.spiritOnHit || (gear?.toxinFocus && (gear.toxin || poison))) this.rage = Math.min(100, this.rage + 2);
    if (gear?.starChain) this.feedback.effect('chain', this.player, 28, .24, this.opponent, this.turrets[0] ?? this.chiefPosition());
    if (thunder || storm || (starCrit && stars?.lightning)) this.feedback.effect('thunder', this.opponent, 34, .28);
    if (thunder && gear?.thunderTribulation && this.gearBattle.tribulation()) this.gearThunder(1.8, false);
    const keystoneEcho = this.stats.swordApex && this.landedSwords % 5 === 0 ? this.stats.swordDamage * 1.5 : 0;
    const critStorm = this.boons.has('crit_storm') && (shot.tone === 'critical' || shot.tone === 'red') && Math.random() < .35;
    if (critStorm) { this.rage = Math.min(100, this.rage + 8); this.gearThunder(.9); }
    const wanbaoDrop = this.stats.schoolPerks?.wanbaoCritDrop && shot.tone !== 'normal' && Math.random() < .20 ? this.stats.swordDamage * 1.1 : 0;
    const pierce = Math.min(1, (style?.affixPierce ?? 0) + (this.stats.schoolPerks?.qingyunReflectPierce ?? 0));
    const before = this.opponent.hp;
    const totalDmg = keystoneEcho + wanbaoDrop + gearDamage + starDamage + shot.damage * (this.stats.swordTrueFraction ?? 0) +
      shot.damage * (reflect ? .24 + .76 * pierce : 1) + thunder + storm + poison;
    this.damageOpponent(totalDmg,
    {
      tone: starCrit && stars?.redCrit ? 'red' : shot.tone, source: from, poison: poison + gearPoison,
      poise: (reflect ? .004 : formPoise ?? (this.turrets.some(({ kind }) => kind === 'clone') ? .055 : .012)) *
        (this.stats.singularities?.swordExecution ? 2.5 : 1),
      execute: this.stats.singularities?.swordExecution,
    });
    if (this.opponent.hp < before) {
      this.witness('sword');
      if (starDamage > 0 || stars?.swordRhythm) this.witness('star');
      if (form.id === 'flying_sword') this.recordFormHit();
    }
    if (thunderStrike && critical) {
      this.formIntent += 1;
      const triggers = this.stats.activeTriggers;
      if (triggers?.some(({ effectKey }) => effectKey === 'crit_spawn_thunder')) this.gearThunder(1.5);
      if (triggers?.some(({ effectKey }) => effectKey === 'crit_void_sword') && ++this.thunderCrits % 5 === 0) {
        this.damageOpponent(this.stats.swordDamage * 3.3, { tone: 'critical', trueDamage: true });
      }
      if (this.formIntent >= Math.max(3, 8 - (this.stats.techCombat?.swordIntentDrop ?? 0)) && triggers?.some(({ effectKey }) => effectKey === 'intent_release_sword_rain')) {
        this.formIntent = 0;
        this.damageOpponent(this.stats.swordDamage * 2.8, { tone: 'critical', trueDamage: true });
      }
    }
    const vamp = (this.boons.has('vampiric_blade') ? .04 : 0) + (this.stats.schoolPerks?.jiuyouLeech ?? 0);
    if (vamp > 0) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + totalDmg * vamp);
    if (style?.leech) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * (style.frenzy ? .014 : .008));
  }

  private hazardViews(): DuelView['hazards'] {
    const active: { shape: DuelHazardShape; warning: boolean; startsIn: number }[] = [];
    for (const hazard of this.hazards) {
      if (hazard.age >= hazard.delay + hazard.duration) continue;
      active.push({ shape: duelHazardAt(hazard), warning: hazard.age < hazard.delay, startsIn: hazard.delay - hazard.age });
    }
    if (this.cast) {
      const { left, plan } = this.cast;
      for (const { shape, delay } of plan.hazards ?? []) active.push({ shape, warning: true, startsIn: left + delay });
      for (const shape of plan.telegraphs ?? []) active.push({ shape, warning: true, startsIn: Infinity });
    }
    return active;
  }

  private updateHazards(previous: DuelPoint, dt: number, sliding: boolean) {
    if (this.hazards.length) {
      this.hazards = this.hazards.filter((hazard) => {
        hazard.age += dt;
        return hazard.age < hazard.delay + hazard.duration;
      });
    }
    for (const hazard of this.hazards) {
      const untilActive = hazard.delay - hazard.age;
      const { shape } = hazard;
      if (shape.kind === 'zone' && shape.color === 'thunder' && untilActive <= 0 && !hazard.landed) {
        hazard.landed = true;
        if (this.groundThunder(shape.center, this.activeRods)) {
          hazard.age = hazard.delay + hazard.duration;
          if (this.result || this.sealShatterLeft) return;
          continue;
        }
        this.feedback.effect('thunder', shape.center, shape.radius, .32);
      }
      if (untilActive > (sliding ? .12 : 0) || !crossesDuelHazard(previous, this.player, duelHazardAt(hazard))) continue;
      const poison = poisonousDuelHazard(shape);
      if (poison && this.cleansingLeft > 0) continue;
      const source = 'center' in shape ? shape.center : this.opponent;
      const damage = this.challenger.damage * hazard.damageScale;
      if (sliding) this.perfectDodge();
      else if (parryableDuelHazard(shape) && this.parryTimeLeft > 0) {
        hazard.age = hazard.delay + hazard.duration;
        this.parryAttack(damage, this.player);
      } else this.hitPlayer(damage, source, poison);
      if (this.result || this.sealShatterLeft) return;
    }
    if (!sliding || !this.cast) return;
    for (const hazard of this.cast.plan.hazards ?? []) {
      if (this.cast.left + hazard.delay <= .12 && crossesDuelHazard(previous, this.player, hazard.shape)) this.perfectDodge();
    }
  }

  private perfectDodge() {
    if (this.perfectOnDash) return;
    this.perfectOnDash = true;
    if (this.breakGrandmasterSeal('sword_aura', this.manualDash)) return;
    inkSynth.playPerfectDodge();
    this.slowTimeLeft = Math.max(this.slowTimeLeft, DODGE_SLOW);
    this.perfectDodgeFlash = .32;
    this.counterTimeLeft = this.boons.has('double_counter') ? 4 : COUNTER_DURATION;
    const perks = this.stats.schoolPerks;
    this.rage = Math.min(100, this.rage + 22 + (perks?.xingqiongDodgeRage ?? 0));
    if (perks?.wanbaoDodgeParryHeal) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * perks.wanbaoDodgeParryHeal);
    if (perks?.jingangDodgePoise) this.depletePoise(.25, this.manualDash);
    this.feedback.effect('ripple', this.player, 100, DODGE_SLOW);
    this.feedback.number(this.player, '破绽', 'critical');
    const aim = duelAngle(this.player, this.opponent);
    this.fire(this.player, aim, 1050, this.stats.swordDamage * 1.65, 'counter', 15, { tone: 'critical' });
    if (perks?.qingyunDodgeBlade) {
      this.fire(this.player, aim + .16, 1020, this.stats.swordDamage * 1.15, 'counter', 11, { tone: 'critical' });
    }
  }

  private parryAttack(damage: number, origin: DuelPoint) {
    if (this.manualParry) this.manualCounters++;
    inkSynth.playParry();
    this.parryTimeLeft = 0;
    this.parryCooldown = (DUEL_PARRY_COOLDOWN * (this.stats.techCombat?.parryCdMult ?? 1) * (this.options.closedExam?.examCost ?? 1)) / 2;
    this.masteryAcc += 6;
    if (this.breakGrandmasterSeal('sword_aura', this.manualParry)) {
      this.options.onParry?.();
      return;
    }
    const perks = this.stats.schoolPerks;
    if (this.stats.techCombat?.poisonCounter || perks?.jiuyouParryVenom) {
      this.rage = Math.min(100, this.rage + 12);
      this.venomStacks = Math.min(6, this.venomStacks + 2);
      this.damageOpponent(this.stats.swordDamage * .95 * (this.stats.poisonPower ?? 1), { tone: 'poison', poise: .08 });
    }
    const parryHeal = (this.boons.has('parry_heal') ? .20 : 0) + (perks?.baicaoParryHeal ?? 0) + (perks?.wanbaoDodgeParryHeal ?? 0);
    if (parryHeal > 0) this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * parryHeal);
    if (perks?.jingangParryShield) this.grantShield(this.stats.maxHp * perks.jingangParryShield, 'shell');
    this.hitGrace = Math.max(this.hitGrace, .16);
    this.slowTimeLeft = Math.max(this.slowTimeLeft, PARRY_SLOW);
    this.rage = Math.min(100, this.rage + 35 + (this.boons.has('parry_heal') ? 20 : 0) + (perks?.xingqiongParryRage ?? 0));
    if (!this.motionQuery?.matches) this.hitstopTicks = Math.max(this.hitstopTicks, 5);
    this.feedback.effect('parry', this.player, 62, .28);
    this.feedback.scatter(this.player, 'parry', 11);
    this.feedback.number(this.player, '弹反', 'parry');
    const aim = duelAngle(origin, this.opponent);
    this.fire(origin, aim, 1120, Math.max(damage * 2.2, this.stats.swordDamage * 2.35), 'parry', 8, { tone: 'parry', manual: this.manualParry });
    if (perks?.qingyunParryBlades) {
      for (const offset of [-.24, 0, .24]) {
        this.fire(origin, aim + offset, 1040, this.stats.swordDamage * 1.15, 'parry', 7, { tone: 'critical' });
      }
    }
    if (perks?.taixuParryThunder) this.gearThunder(1.4);
    this.options.onParry?.();
  }

  private groundThunder(strike: DuelPoint, rods: readonly DuelPoint[]) {
    const rod = findGroundingRod(strike, rods);
    if (!rod) return false;
    this.feedback.effect('thunder', rod, 52, .38);
    this.feedback.effect('chain', rod, 34, .36, this.opponent);
    this.feedback.number(rod, '引雷反震', 'parry');
    if (this.breakGrandmasterSeal('thunder_pillar', this.guidedRod === rod)) return true;
    const poise = this.challenger.arenaMechanic === 'lightning_rods' ? .40 : .27;
    this.damageOpponent(this.stats.swordDamage * 2.6, { tone: 'thunder', source: rod, poise });
    return true;
  }

  private hitPlayer(damage: number, source: DuelPoint, poison = false) {
    if (this.hitGrace > 0 || this.sealShatterLeft || damage <= 0) return;
    const dr = Math.min(.78, this.stats.damageReduction + (this.boons.has('low_hp_poise') && this.player.hp < this.stats.maxHp * .6 ? .15 : 0));
    const melee = this.stats.combatForm;
    const near = melee.id === 'heavy_melee' ? this.formTarget(this.player) : null;
    const guarded = near && distance(this.player, near) <= MELEE_WAVE_DISTANCE;
    const reduced = damage * (1 - dr) * (guarded ? 1 - melee.melee.guard : 1);
    if (reduced >= this.stats.maxHp * .13) this.formWoundUntil = this.elapsed + 3;
    this.hitGrace = .34;
    if (this.bodyWardLeft > 0) {
      this.feedback.effect('ripple', this.player, 110, .36);
      this.damageOpponent(reduced * 2.2, { tone: 'critical', poise: .20 });
      return;
    }

    const hadShield = this.starBattle.shield > 0;
    const absorbed = this.starBattle.absorb(reduced);
    if (reduced > 0) this.witness('guard');
    const applied = Math.min(this.player.hp, reduced - absorbed);
    this.player.hp -= applied;
    if (absorbed) this.feedback.effect(this.shieldArt, this.player, 44, .23);
    if (hadShield && this.starBattle.shield <= 0 && this.boons.has('iron_lotus')) {
      this.feedback.effect('ripple', this.player, 130, .32);
      this.depletePoise(.20);
    }
    if (applied > 0) {
      this.showHit(this.player, applied, poison ? 'poison' : 'red', source, 95);
      if (poison) {
        if (!this.playerPoisonLeft) this.playerPoisonIn = .65;
        this.playerPoisonLeft = 2;
      }
    }

    this.settlePlayerHealth();
    if (this.result) return;
    const gear = this.stats.gear;
    const retaliation = (absorbed ? (gear?.shieldBurst ? 1.95 : this.stats.stars?.shieldFraction ? .65 : 0) : 0) +
      (gear?.retaliation ?? 0) + (this.stats.style?.rebound ?? 0) + (gear?.shieldBurst && absorbed && !this.starBattle.shield ? 2 : 0);
    if (retaliation) this.damageOpponent(this.stats.swordDamage * retaliation);
  }

  private settlePlayerHealth() {
    if (this.player.hp > 0) return;
    if (this.medicine.revive && !this.savedByPill) {
      this.savedByPill = true;
      this.player.hp = this.stats.maxHp * this.medicine.revive;
    } else if (this.stats.schoolPerks?.baicaoRevive && !this.baicaoReviveUsed) {
      this.baicaoReviveUsed = true;
      this.player.hp = this.stats.maxHp * .35;
      this.feedback.number(this.player, '九转续命', 'parry');
      this.feedback.effect('lotus', this.player, 72, .5);
    } else if (this.stats.bodyApex && !this.bodyApexUsed) {
      this.bodyApexUsed = true;
      this.player.hp = this.stats.maxHp * .30;
    } else this.finish('defeat');
  }

  private gearThunder(scale: number, count = true) {
    const tribulation = count && this.stats.gear?.thunderTribulation && this.gearBattle.tribulation();
    this.feedback.effect('thunder', this.opponent, tribulation || !count ? 74 : 41, .38);
    this.damageOpponent(this.stats.swordDamage * (scale + (tribulation ? 1.8 : 0)) * (this.stats.thunderPower ?? 1), { tone: 'thunder' });
  }

  private showHit(actor: Actor, damage: number, tone: DuelHitTone, source: DuelPoint, recoil: number) {
    actor.flash = this.quiet ? 0 : .08;
    const angle = duelAngle(source, actor);
    if (actor !== this.opponent || (this.challenger.speed > 0 && !this.opponentGlide)) {
      actor.vx += Math.cos(angle) * recoil;
      actor.vy += Math.sin(angle) * recoil;
    }
    this.feedback.number(actor, damage, tone);
    this.feedback.scatter(actor, tone, tone === 'normal' ? 3 : 6, angle);
    this.feedback.shake = Math.max(this.feedback.shake, tone === 'normal' ? .036 : .09);
  }

  private damageOpponent(damage: number, { tone = 'normal', source = this.player, poison = 0, poise = 0, execute = 0, trueDamage = false, manual = false, techniqueLink = false }: BossImpact = {}) {
    if (this.result || this.sealShatterLeft || this.elapsed < this.examPhaseGuardUntil || damage <= 0) return;
    if (this.opponent.hp === 0) {
      const twin = this.turrets.find(({ kind }) => kind === 'twin')!;
      this.damageSummon(twin, damage * this.damageBonus, tone);
      return;
    }
    const opening = this.firstStrike ? (this.stats.style?.openingStrike ?? 1) * (this.stats.stars?.firstStrike ?? 1) : 1;
    this.firstStrike = false;
    const wasSealed = this.sealActive;
    const sealFloor = this.challenger.grandmasterSeal ? this.challenger.maxHp * GRANDMASTER_SEAL_HP : 0;
    const exam = this.options.closedExam;
    if (exam && manual) this.examManualHit = true;
    const examUnproven = exam && (!this.examManualHit || this.manualCounters - this.examPhaseCounters < (this.phase === 2 ? exam.gap : 0));
    const floor = this.phase === 1 && this.challenger.forceAwakening ? this.challenger.maxHp / 2
      : Math.max(sealFloor, examUnproven ? 1 : 0);
    const field = this.field;
    const poisoned = field?.kind === 'poison' && distance(field, this.opponent) <= field.radius + ENEMY_RADIUS;
    const vulnerability = this.poisonExposure > 0 ? 1.35 : poisoned ? 1.25 : 1;
    // 八大门派考校门规伤害判定
    let ruleFactor = 1;
    if (this.challenger.schoolRule === 'sword_aura') {
      const broken = this.counterTimeLeft > 0 || this.staggerTimeLeft > 0 || tone === 'parry';
      ruleFactor = broken ? 1.55 : .40;
    } else if (this.challenger.schoolRule === 'array_nodes' && this.arrayNodeCount > 0) {
      ruleFactor = .40;
    }
    const wardBreak = this.elapsed < this.swordWardUntil && !exam?.peer ? this.stats.swordDao?.wardBreak ?? 0 : 0;
    const wardFactor = this.daoPressure.damageTaken + (1 - this.daoPressure.damageTaken) * wardBreak;
    const damageTaken = damage * this.damageBonus * opening * ruleFactor * (trueDamage ? 1 :
      wardFactor * vulnerability / (this.options.bossInsight?.resistance ?? 1)) *
      (1 + (this.stats.style?.affixHunter ?? 0) + (this.stats.gear?.spiritHunter ?? 0));
    const before = this.opponent.hp;
    const healthBand = this.challenger.daoPressureTier === 3 && this.challenger.forceAwakening
      ? this.challenger.maxHp * .14 : Infinity;
    this.opponent.hp = Math.max(floor, before - Math.min(healthBand, damageTaken));
    if (!floor && (!exam || this.phase === 2 && manual) && execute && this.opponent.hp < this.challenger.maxHp * execute) {
      this.opponent.hp = 0;
    } else if (!floor && (!exam || this.phase === 2 && manual) && this.opponent.hp < this.challenger.maxHp * (this.stats.gear?.execution ?? 0)) {
      this.opponent.hp *= 1 - this.daoPressure.damageTaken;
    }
    if (sealFloor && this.opponent.hp === sealFloor && !this.sealActive) {
      this.sealActive = true;
      if (this.challenger.schoolRule === 'array_nodes' && this.arrayNodeCount === 0) this.spawnArrayNodes();
      this.feedback.effect('lotus', this.opponent, 76, .42);
      this.options.onHud?.(this.getHud());
    }
    const applied = before - this.opponent.hp;
    if (applied > 0) {
      if (tone === 'thunder' || tone === 'poison') this.witness(tone);
      if (this.stats.stars?.formationPower || opening > 1 && (this.stats.stars?.firstStrike ?? 1) > 1) this.witness('star');
      const form = this.stats.combatForm?.id;
      if (techniqueLink && form) {
        const link = this.options.onDaoForm?.(form, true);
        if (link) this.feedback.number(this.player, link, 'parry');
      }
      if (tone === 'critical' || tone === 'red') inkSynth.playCrit();
      const poisonPart = applied * poison / damage;
      this.showHit(this.opponent, applied - poisonPart, tone, source, tone === 'normal' ? 38 : 58);
      if (poisonPart > 0) this.feedback.number({ x: this.opponent.x + 18, y: this.opponent.y + 12 }, poisonPart, 'poison');
    }
    if (this.opponent.hp <= 0) {
      this.burstFormVenom(this.opponent);
      if (this.result) return;
      if (!this.turrets.some(({ kind }) => kind === 'twin')) {
        this.finish('victory');
      } else {
        this.turrets = this.turrets.filter(({ kind }) => kind === 'twin');
        this.cast = null;
        this.volleys.length = 0;
        this.hazards.length = 0;
        this.strikes = null;
      }
    } else if (this.phase === 1 && this.opponent.hp <= this.challenger.maxHp / 2 && !examUnproven) {
      this.phase = 2;
      if (exam) {
        this.examManualHit = false;
        this.examPhaseCounters = this.manualCounters;
        this.examPhaseGuardUntil = this.elapsed + 1.75;
        this.swordWardUntil = 0;
      }
      this.dialogueTimeLeft = 2.6;
      this.patternIn = Math.min(this.patternIn, .7);
      this.blinkIn = Math.min(this.blinkIn, 1.4);
    }
    if (this.opponent.hp > 0 && this.elapsed >= this.examPhaseGuardUntil) {
      const sword = this.stats.swordDao;
      const pulse = manual && sword?.breaker && this.elapsed - this.lastSwordPulse >= .65;
      if (pulse) this.lastSwordPulse = this.elapsed;
      const apexPoise = manual && techniqueLink && this.stats.techCombat?.swordApexBranch === 'a' ? .10 * this.stats.techCombat.apexRelease : 0;
      const thunderPoise = manual && tone === 'thunder' && sword?.thunder ? .035 : 0;
      this.depletePoise(poise + apexPoise + thunderPoise + (pulse ? .18 : 0), manual && (!this.sealActive || wasSealed));
    }
  }

  private depletePoise(fraction: number, manual = false) {
    if (this.result || this.sealShatterLeft || !fraction || this.staggerTimeLeft) return;
    const lowHpPoise = this.boons.has('low_hp_poise') && this.player.hp < this.stats.maxHp * .6 ? 2 : 1;
    const vajraSkillBonus = this.challenger.schoolRule === 'vajra_bell' && fraction >= .08 ? 1.8 : 1;
    const schoolPoise = 1 + (this.stats.schoolPerks?.qingyunPoiseBonus ?? 0);
    const sword = this.stats.swordDao;
    const swordPoise = manual && sword ? sword.poiseRate * (1 + sword.poiseShare) : 1;
    const scaled = fraction * swordPoise * (this.stats.techCombat?.poiseMult ?? 1) * lowHpPoise * vajraSkillBonus * schoolPoise;
    const floor = this.sealActive && this.challenger.schoolRule === 'vajra_bell' && !manual ? 1 : 0;
    const insight = this.options.bossInsight;
    const bonus = insight && manual ? this.phase === 1 && !this.firstPoiseBroken ? insight.breakBonus : insight.insightBreakBonus : 0;
    this.poise = Math.max(floor, this.poise - MAX_POISE * scaled * (1 + bonus));
    if (this.poise <= 1e-8 && !this.breakGrandmasterSeal('vajra_bell', manual)) {
      if (manual) this.manualCounters++;
      if (manual && sword?.blood && !this.swordBloodHealed) {
        this.swordBloodHealed = true;
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.maxHp * .08);
      }
      this.breakPoise();
    }
  }

  private breakGrandmasterSeal(rule: SchoolExamRule, manual: boolean) {
    if (!manual || !this.sealActive || this.challenger.schoolRule !== rule) return false;
    this.sealActive = false;
    this.opponent.hp = 0;
    this.sealShatterLeft = .48;
    this.hazards.length = 0;
    this.shots.length = 0;
    this.cast = null;
    this.strikes = null;
    this.feedback.effect('break', this.opponent, 153, .60);
    this.feedback.scatter(this.opponent, 'red', 20);
    this.feedback.number(this.opponent, '碎印斩相', 'parry');
    if (!this.motionQuery?.matches) {
      this.hitstopTicks = 9;
      this.feedback.shake = .12;
    }
    inkSynth.playPoiseBreak();
    this.options.onHud?.(this.getHud());
    return true;
  }

  private witness(moment: DaoCombatMoment) {
    if (moment !== 'break' && this.daoMoments.has(moment)) return;
    this.daoMoments.add(moment);
    this.options.onDaoMoment?.(moment);
  }

  private breakPoise() {
    this.firstPoiseBroken = true;
    this.swordWardUntil = this.elapsed + 1.25;
    this.witness('break');
    inkSynth.playPoiseBreak();
    this.poise = 0;
    this.staggerTimeLeft = STAGGER_TIME + (this.boons.has('stagger_execute') ? 1 : 0);
    this.cast = null;
    this.opponentGlide = null;
    this.volleys.length = 0;
    this.hazards.length = 0;
    this.strikes = null;
    this.rodsLeft = 0;
    this.stunTimeLeft = 0;
    this.reflectTimeLeft = 0;
    this.patternIn = .48;
    if (!this.motionQuery?.matches) this.hitstopTicks = 6;
    this.feedback.effect('break', this.opponent, 124, .62);
    this.feedback.number(this.opponent, '气海失守', 'red');
    this.feedback.scatter(this.opponent, 'critical', 18);
    this.feedback.shake = .09;
  }

  private spendBossIntent() {
    const stacks = this.bossIntentPending;
    this.bossIntentPending = 0;
    if (stacks) this.options.onSpendBossIntent?.(stacks);
  }

  private finish(result: DuelResult) {
    if (result === 'victory') this.witness('kill');
    this.result = result;
    this.spendBossIntent();
    setBattleActive(this, false);
    const mastery = Math.floor(this.masteryAcc + (result === 'victory' ? 18 + Math.min(18, Math.floor(4 * Math.log2(1 + this.challenger.maxHp / 1800))) : 4));
    if (mastery > 0) this.options.onTechniqueMastery?.(mastery);
    this.options.onHud?.(this.getHud());
    this.options.onEnd?.(result, { hpFraction: this.player.hp / this.stats.maxHp, manualCounters: this.manualCounters });
  }

  private cancelFrame() {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  private schedule() {
    if (this.frameId === null && this.ctx && !this.paused && !this.result && !document.hidden) {
      this.frameId = requestAnimationFrame(this.animate);
    }
  }

  private visibility = () => {
    this.cancelFrame();
    // Keep the fractional 120 Hz remainder. Time spent away is not a duel turn.
    this.lastFrame = 0;
    if (!document.hidden && !this.paused) {
      this.refreshPaint();
      this.schedule();
    }
  };

  private refreshPaint = () => {
    this.cadence.reset();
    this.feedback.trim();
    if (this.quiet) {
      this.player.flash = this.opponent.flash = 0;
      this.feedback.shake = 0;
    }
    this.resizeCanvas(true);
  };

  private resizeCanvas = (force = false) => {
    if (!this.ctx || this.paused || document.hidden) return;
    const { canvas } = this.ctx;
    const cssWidth = canvas.getBoundingClientRect().width;
    if (cssWidth <= 0) return;
    const width = Math.max(5, Math.min(DUEL_WIDTH * 2, Math.floor(cssWidth * paintDpr() / 5) * 5));
    const height = width * DUEL_HEIGHT / DUEL_WIDTH;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    } else if (!force) return;
    this.render();
  };

  private render(alpha = 1) {
    if (!this.ctx || this.paused || document.hidden) return;
    const ctx = this.ctx;
    const scale = ctx.canvas.width / DUEL_WIDTH;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    (this.options.render ?? renderDuel)(ctx, this.getView(alpha));
  }

  private animate = (now: number) => {
    this.frameId = null;
    if (!this.ctx || document.hidden || this.paused) return;
    const elapsed = this.lastFrame ? Math.min(.1, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    this.accumulator += elapsed;
    while (this.accumulator >= STEP && this.ctx && !this.result) {
      this.accumulator -= STEP;
      this.step();
    }
    if (!this.ctx) return;
    if (this.result || this.cadence.due(now)) this.render(this.result ? 1 : this.accumulator / STEP);
    this.hudTime += elapsed;
    if (!this.result && this.hudTime >= 1 / 20) {
      this.hudTime = 0;
      this.options.onHud?.(this.getHud());
    }
    this.schedule();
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

  private pointerUp = (event: PointerEvent) => {
    if (event.pointerType === 'touch') this.releasedTap = true;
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
    } else if (event.key === 'Shift' || event.code === 'Space' || event.code === 'KeyQ' || event.code === 'KeyE') {
      if (event.code === 'Space' && target?.closest('button, a[href], [role="button"], summary')) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === 'Shift') this.triggerDash();
      else if (event.code === 'KeyQ') this.castStyleSkill();
      else if (event.code === 'KeyE') this.triggerParry();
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
