import { convertBlockedLootToStones, towerHerbDropUnlocked } from '../resourceDisclosure';
import type { GameState } from '../../types/game';
import { getPowerMode, PaintCadence, paintDpr, powerProfile, subscribePower } from '../../utils/powerProfile';
import { arenaView, ARENA_WIDTH, ARENA_HEIGHT } from './arenaView';
import { isFirstTowerBoss } from './runRules';
import { hyperbolic } from '../mathCurves';
import { bossInsightBonuses } from '../sinkEngine';
import type { DaoCombatMoment } from '../daoLadderEngine';
import { applyFormBoons, COMBAT_FORMS, ARRAY_FOCUS_TIME, beamTouches, combatAngle, formDistance, insideSweep, MELEE_WAVE_DISTANCE, orbitNodes, SWORD_GUARD_DISTANCE, VENOM_AWAKEN_TOXICITY } from './combatForm';
import { rollTowerEvent, type TowerEventOffer, type TowerEventReward } from '../../data/towerEvents';
import { TOWER_BOSS_INTERVAL } from '../../data/gacha';
import { specialTowerFloor, SPECIAL_TOWER_FLOORS, type SpecialTowerFloor } from '../../data/roguelike';
import { GearBattle } from './gearBattle';
import { StarBattle } from './starBattle';
import { setBattleActive } from './battleActivity';
import { NO_MEDICINE, type BattleMedicine } from '../../data/alchemyDepth';
import { inkSynth } from '../../audio/inkSynth';
import { towerHerbs } from '../../data/herbs';
import { towerWaveVitality, towerBossWeight } from '../towerProgress';
import { BOON_MAP, getTowerSegment } from '../../data/roguelike';
import { TOWER_BEASTS, towerBeastAt, towerKingAt } from '../../data/towerBestiary';
import type { TowerBeast, TowerBiome } from '../../data/towerBestiary';
import type { CombatControlMode, CombatEncounter, CombatHudSnapshot, CombatLoot, CombatProfile, RoguelikeBoon, Vec2 } from '../../types/combat';
import type { DerivedStats, TriggerRule } from '../../types/modifiers';
import { towerEssence } from '../lawEngine';
import { effectiveDropRate, effectiveToxicity } from '../mathCurves';
import { calamityModifiers } from '../karmaEngine';
import {
  BOSS_PATTERN, BOSS_SKILLS, ENRAGED_PATTERN, chargeDistance, hazardActiveDuration, hazardClearance, hazardHits, LIGHTNING_LOCK,
} from './bossHazards';
import type { BossHazard } from './bossHazards';
import { clampCanvasText, drawArenaDrift, drawEnemy, drawEnemyShots, drawFormInk, drawOrbitArray, drawHazard, drawHazardLabel, drawInkParticles, drawSword, drawWanderer, paintArena } from './InkRenderer';
import type { EnemyShot, FormInk, InkParticle } from './InkRenderer';
import { AUTO_REROLL_BELOW, chooseEncounterForAuto, chooseTowerEventForAuto, scoreBoonForAuto, damageInSegment, encounterLock, hasRerollChoice, openingBoonCount, resolveEncounter, rollBoonChoices, rollEncounter } from './runRules';
import type { DamageKind } from './runRules';

interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  kind: TowerBeast | 'boss';
  summoned: boolean;
  hitFlash: number;
  erosion?: number;
  shock?: number;
  venom?: { stacks: number; until: number };
  telegraphCooldown: number;
}

interface TowerBoss {
  enemy: Enemy;
  identity: ReturnType<typeof towerKingAt>;
  introLeft: number;
  enraged: boolean;
  phaseGuard: number;
  stagger: number;
  formPoise?: number;
  swordPulseAt?: number;
  swordWardUntil?: number;
  swordBloodHealed?: boolean;
  activeAfterPhase?: boolean;
  casts: number;
  firstHit: boolean;
}

interface SwordProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tailX: number;
  tailY: number;
  bendX: number;
  bendY: number;
  life: number;
  damage: number;
  critCount: number;
  critDamage: number;
  count: number;
  targetId: number;
  pierced?: number[];
  pierceLimit?: number;
  crescent?: string;
  straight?: boolean;
}

interface VisualEffect {
  ink?: FormInk;
  kind: 'form' | 'thunder' | 'poison_nova' | 'laser_beam' | 'sword_rain' | 'ultimate_ring';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  radius?: number;
  tone?: string;
  life: number;
  maxLife: number;
}

interface FloatingNum {
  metrics?: TextMetrics;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  font: string;
  life: number;
  enemyId?: number;
  damage?: number;
  critical?: boolean;
}

interface DropOrb {
  x: number;
  y: number;
  kind: 'stone' | 'herb';
  value: number;
  herbId?: string;
}

export interface CombatCallbacks {
  getStats: () => DerivedStats;
  consumeBattlePills?: () => BattleMedicine;
  onEnemyDamage?: (appliedDamage: number, isBoss: boolean, kind: DamageKind) => void;
  onBossDefeat?: (wave: number, manual: boolean, doubleBreak: boolean) => void;
  onSpendBossIntent?: (stacks: number) => void;
  onTalentSwordRain?: (qi: number, spirit: number) => void;
  onDaoMoment?: (moment: DaoCombatMoment) => void;
  onLawWitness?: (id: string) => void;
  onDaoForm?: (form: DerivedStats['combatForm']['id'], combo?: boolean) => string | undefined;
  onDaoPoisonBurst?: () => void;
  onTechniqueMastery?: (exp: number) => void;
  onTowerEventReward?: (reward: TowerEventReward, outcome: string, event: string) => void;
  getToxicity: () => number;
  screenShakeEnabled: () => boolean;
  getProfile: () => CombatProfile & Partial<Pick<GameState, 'unlockedSystems'>>;
  spendEncounterStones: (cost: number) => boolean;
  onWaveClear: (wave: number, loot: CombatHudSnapshot['runLoot'], manual: boolean) => void;
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onReport?: (report: TowerReport) => void;
  onRunEnd: (maxWave: number, loot: CombatHudSnapshot['runLoot']) => void;
}

export { ARENA_WIDTH, ARENA_HEIGHT } from './arenaView';

export interface TowerReport {
  reason: 'retreat' | 'defeat' | 'victory';
  start: number;
  wave: number;
  cleared: number;
  kills: number;
  casts: number;
  breaks: number;
  cause: string;
  bosses: { name: string; health: number }[];
  lastEvent: string | null;
}
const AUTO_CHOICE_SECONDS = 4;
const AUTO_EVENT_SECONDS = 5;
const MANUAL_EVENT_SECONDS = 18;
const MAX_CHAIN_DEPTH = 6;
const MAX_SWORDS = 112;
const MAX_EFFECTS = 40;
const MAX_DAMAGE_NUMBERS = 32;
const MAX_INK_PARTICLES = 96;
const MAX_ENEMY_SHOTS = 64;
const MAX_ENEMIES = 42;
const BOSS_INTRO_SECONDS = 1.5;
const BOSS_PHASE_GUARD = .68;
const DAMAGE_NUMBER_LIFE = .55;
const DAMAGE_MERGE_WINDOW = .16;

interface CombatStats {
  form: DerivedStats['combatForm'];
  swordDamage: number;
  swordCount: number;
  swordSpeed: number;
  critChance: number;
  critMult: number;
  poisonMult: number;
  damageReduction: number;
  toxicity: number;
  caveLaserDps: number;
  sectFormationDps: number;
  swordTrueFraction: number;
  thunderMult: number;
  ultimateMult: number;
  dropRate: number;
  triggers: ReadonlySet<TriggerRule['effectKey']>;
  laws: NonNullable<DerivedStats['lawRules']>;
  stars: DerivedStats['stars'];
  gear: DerivedStats['gear'];
  natalSpirit: DerivedStats['natalSpirit'];
  techCombat: DerivedStats['techCombat'];
  chief: DerivedStats['chief'];
  singularities: DerivedStats['singularities'];
  swordDao: DerivedStats['swordDao'];
  talents: DerivedStats['talentCombat'];
  style: DerivedStats['style'];
}

function distanceSquared(x: number, y: number, tx: number, ty: number): number {
  return (x - tx) ** 2 + (y - ty) ** 2;
}

function prune<T>(items: T[], keep: (item: T) => boolean): void {
  let active = 0;
  for (const item of items) {
    if (keep(item)) items[active++] = item;
  }
  items.length = active;
}

function emptyLoot(): CombatLoot {
  return { spiritStones: 0, herbs: {}, newCodexIds: [] };
}

/**
 * 独立 60FPS 暗黑水墨 Canvas 2D 肉鸽战斗引擎
 * - 默认全自动御剑 + 支持鼠标轻度走位躲红圈 / 拾取灵珠
 * - 一键切换全自动托管（auto_pilot）
 * - 支持暴击引雷、剑意剑雨、丹毒爆裂、洞府灵脉激光四大实时流派特效
 */
export class CombatEngine {
  private ctx: CanvasRenderingContext2D;
  private callbacks: CombatCallbacks;
  private cadence = new PaintCadence();
  private unsubscribe: () => void;
  private destroyed = false;

  // The historical motion flag also affects hit-stop and a familiar's attack
  // origin. Never use a visual quality setting for either simulation branch.
  private get quiet() { return this.reducedMotion || getPowerMode() === 'still'; }
  private get labelLimit() { return MAX_DAMAGE_NUMBERS * powerProfile().labels; }

  private arenaImages = new Map<TowerBiome, HTMLCanvasElement>();
  private view = arenaView(false);
  private entry = 1;
  private casts = 0;
  private breaks = 0;
  private cause = '';
  private pixelScale = 1;
  private resizeObserver: ResizeObserver | undefined;
  private motionPreference: MediaQueryList;
  private reducedMotion: boolean;
  private screenShake: boolean;
  private statsCache: { base: DerivedStats; boons: number; primer: number; stats: CombatStats } | undefined;
  private shake = 0;
  private robeStyle: Parameters<typeof drawWanderer>[5] = 'body';
  private soundCooldown = 0;
  private facing = -Math.PI / 2;
  private velocity: Vec2 = { x: 0, y: 0 };
  private particles: InkParticle[] = [];
  private critStreak = 0;
  private laserShots = 0;
  private encounter: CombatEncounter | null = null;
  private encounterOutcome: string | null = null;
  private seenEncounters = new Set<string>();
  private autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
  private openingPicksLeft = 0;
  private rerollsUsed = 0;
  private rerollsAllowed = 0;
  private hasRerollChoice = false;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudSyncTimer = 0;

  private running = false;
  private suspended = false;
  private pausedForBoon = false;
  private controlMode: CombatControlMode = 'manual_kite';

  private player: Vec2 = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  private playerTrail: (Vec2 & { facing: number; life: number })[] = [];
  private cursorTarget: Vec2 | null = null;
  private analog: Vec2 | null = null;
  private autoTarget: Vec2 | null = null;
  private autoPlanTimer = 0;
  private playerHp = 120;
  private playerMaxHp = 120;
  private invulnTimer = 0;
  private lifeGuardUsed = false;

  private wave = 1;
  private segment = getTowerSegment(1);
  private allowHerbs = false;
  private herbDrops = towerHerbs(1, false);
  private ascended = false;
  private waveVitality = 28;
  private waveSpawns = 0;
  private maxWaveReached = 0;
  private firstBoss = false;
  private reachedWorldLimit = false;
  private bossBreaks = 0;
  private bossInput = false;
  private bossInsight = bossInsightBonuses(0, 0);
  private bossIntentPending = 0;
  private enemiesRemainingToSpawn = 0;
  private spawnTimer = 0;
  private attackTimer = 0;
  private formTime = 0;
  private meleeSwings = 0;
  private woundedUntil = 0;
  private guardUntil = 0;
  private salvoUntil = 0;
  private lastTribulation = -Infinity;
  private thunderCloudUntil = 0;
  private cloudPulse = 0;
  private venomPulse = 0;
  private orbitPulse = 0;
  private standTime = 0;
  private starsInOrbit: Vec2[] = [];
  private strikePause = 0;
  private medicine = NO_MEDICINE;
  private furyLeft = 0;
  private savedByPill = false;
  private laserTimer = 0;
  private sectTimer = 0;
  private ultimateCharge = 35;
  private swordIntentStacks = 0;
  private swordUltimateAt = -Infinity;
  private lastManualSteer = -Infinity;
  private swordThunderCharges = 0;
  private gearBattle = new GearBattle();
  private starBattle = new StarBattle();
  private constellationFirstStrike = true;
  private bodyApexUsed = false;
  private talentKillStreak = 0;
  private talentKillTimer = 0;
  private kills = 0;
  private damageRolling = 0;
  private readonly daoMoments = new Set<DaoCombatMoment>();
  private readonly lawWitnesses = new Set<string>();
  private dpsEstimate = 0;
  private dpsWindowTimer = 0;

  private nextEnemyId = 1;
  private enemies = new Map<number, Enemy>();
  private readonly witnessedForms = new Set<DerivedStats['combatForm']['id']>();
  private readonly bosses = new Map<number, TowerBoss>();
  private get boss() { return this.bosses.values().next().value; }
  private enemyAttack = 1;
  private specialFloor: SpecialTowerFloor | null = null;
  private chiefTimer = 0;
  private natalSpiritTimer = 0;
  private masteryAcc = 0;
  private elderIndex = 0;
  private sealPulseTimer = 0;
  private enemyShots: EnemyShot[] = [];
  private areaTargets: Enemy[][] = Array.from({ length: MAX_CHAIN_DEPTH + 1 }, () => []);
  private projectiles: SwordProj[] = [];
  private telegraphs: BossHazard[] = [];
  private effects: VisualEffect[] = [];
  private floatingNums: FloatingNum[] = [];
  private orbs: DropOrb[] = [];

  private towerEvent: TowerEventOffer | null = null;
  private towerEventAge = 0;
  private autoRerolled = false;
  private nextEventWave = 0;
  private lastTowerEventId: string | null = null;
  private activeBoons: RoguelikeBoon[] = [];
  private pendingBoonChoices: RoguelikeBoon[] = [];
  private runLoot = emptyLoot();

  constructor(canvas: HTMLCanvasElement, callbacks: CombatCallbacks) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.motionPreference.matches;
    this.motionPreference.addEventListener('change', this.updateMotionPreference);
    this.screenShake = callbacks.screenShakeEnabled();
    this.unsubscribe = subscribePower(this.refreshPaint);
    document.addEventListener?.('visibilitychange', this.visibility);
    this.resizeCanvas(canvas, true);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas(canvas));
      this.resizeObserver.observe(canvas);
    }
  }

  private resizeCanvas(canvas: HTMLCanvasElement, force = false): void {
    if (document.hidden || this.destroyed || this.suspended) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    this.view = arenaView(rect.height > rect.width);
    const long = this.view.portrait ? rect.height : rect.width;
    this.pixelScale = Math.max(1, Math.min(320, Math.floor(long * paintDpr() / 5))) / 160;
    const width = Math.round(this.view.width * this.pixelScale);
    const height = Math.round(this.view.height * this.pixelScale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    } else if (!force) return;
    this.render(this.lastTime / 1000);
  }

  private updateMotionPreference = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    this.refreshPaint();
  };

  private refreshPaint = () => {
    this.cadence.reset();
    this.floatingNums.splice(0, Math.max(0, this.floatingNums.length - this.labelLimit));
    this.particles.splice(MAX_INK_PARTICLES * powerProfile().ink);
    if (this.quiet) {
      this.playerTrail.length = 0;
      this.shake = 0;
      for (const enemy of this.enemies.values()) enemy.hitFlash = 0;
    }
    this.resizeCanvas(this.ctx.canvas, true);
  };

  private cancelFrame() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  private schedule() {
    if (this.rafId === null && this.running && !this.suspended && !document.hidden &&
        (!this.pausedForBoon || this.controlMode === 'auto_pilot')) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private visibility = () => {
    this.cancelFrame();
    if (!document.hidden && !this.suspended && !this.destroyed) {
      this.lastTime = performance.now();
      this.refreshPaint();
      this.schedule();
    }
  };

  public setScreenShakeEnabled(enabled: boolean): void {
    this.screenShake = enabled;
    if (!enabled) this.shake = 0;
  }

  private arenaImage(biome: TowerBiome): HTMLCanvasElement {
    const cached = this.arenaImages.get(biome);
    if (cached) return cached;
    const image = paintArena(ARENA_WIDTH, ARENA_HEIGHT, biome);
    this.arenaImages.set(biome, image);
    return image;
  }

  public setPreviewWave(wave: number): void {
    if (this.running) return;
    this.segment = getTowerSegment(wave);
    this.render(0);
  }

  public startRun(startWave = 1, mode: 'classic' | 'dream' = 'classic'): void {
    if (this.running || !Number.isSafeInteger(startWave) || startWave < 1 ||
      startWave > (this.callbacks.getProfile().maxWave ?? Infinity)) return;
    this.reachedWorldLimit = false;
    this.running = true;
    setBattleActive(this, true);
    this.starBattle = new StarBattle();
    this.gearBattle = new GearBattle();
    this.chiefTimer = 0;
    this.natalSpiritTimer = 0;
    this.masteryAcc = 0;
    this.elderIndex = 0;
    this.sealPulseTimer = 3;
    this.constellationFirstStrike = true;
    this.bodyApexUsed = false;
    this.medicine = this.callbacks.consumeBattlePills?.() ?? NO_MEDICINE;
    this.furyLeft = this.medicine.fury ? 35 : 0;
    this.savedByPill = false;
    this.encounter = null;
    this.encounterOutcome = null;
    this.towerEvent = null;
    this.nextEventWave = startWave + 3;
    this.lastTowerEventId = null;
    this.seenEncounters.clear();
    this.critStreak = 0;
    this.laserShots = 0;
    this.pausedForBoon = false;
    this.entry = startWave;
    this.casts = this.breaks = 0;
    this.cause = '';
    this.wave = startWave;
    this.maxWaveReached = 0;
    this.player = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    this.playerTrail = [];
    this.velocity = { x: 0, y: 0 };
    this.attackTimer = 0;
    this.formTime = this.meleeSwings = this.woundedUntil = this.guardUntil = this.salvoUntil = 0;
    this.thunderCloudUntil = this.cloudPulse = this.venomPulse = this.orbitPulse = this.standTime = this.strikePause = 0;
    this.lastTribulation = -Infinity;
    this.starsInOrbit = [];
    this.laserTimer = 0;
    this.sectTimer = 1.8;
    this.invulnTimer = 0;
    this.shake = 0;
    this.soundCooldown = 0;
    this.hudSyncTimer = 0;
    this.dpsWindowTimer = 0;
    this.damageRolling = 0;
    this.daoMoments.clear();
    this.lawWitnesses.clear();
    this.dpsEstimate = 0;
    this.particles = [];
    const stats = this.callbacks.getStats();
    this.swordThunderCharges = stats.swordDao?.thunderCharges ?? 0;
    const profile = this.runProfile(stats.combatForm.id);
    const styles = profile.archetypes.filter((style) => style !== 'universal');
    this.ascended = profile.ascended === true;
    this.robeStyle = stats.talentCombat.bodyApex ? 'body' :
      styles.reduce<NonNullable<typeof this.robeStyle>>((best, style) =>
        styles.filter((tag) => tag === style).length > styles.filter((tag) => tag === best).length ? style : best, 'body');
    this.playerMaxHp = Math.round((150 + profile.realmIndex * 33) * (profile.immortalHpMultiplier ?? 1)
      * stats.playerHealthMultiplier);
    this.playerHp = this.playerMaxHp;
    this.starBattle.shield = this.playerMaxHp * (stats.singularities?.toxinShield ?? 0);
    this.ultimateCharge = this.medicine.focus ? 100 : 50;
    this.swordIntentStacks = stats.talentCombat.openingSwordIntent;
    this.swordUltimateAt = -Infinity;
    this.lastManualSteer = -Infinity;
    this.talentKillStreak = 0;
    this.talentKillTimer = 0;
    this.kills = 0;
    this.enemies.clear();
    this.bosses.clear();
    this.enemyShots.length = 0;
    this.autoTarget = null;
    this.autoPlanTimer = 0;
    this.setCursorTarget(null);
    this.projectiles = [];
    this.telegraphs = [];
    this.effects = [];
    this.floatingNums = [];
    this.orbs = [];
    this.activeBoons = [];
    this.rerollsUsed = 0;
    this.rerollsAllowed = profile.boonRerolls ?? 0;
    this.statsCache = undefined;
    this.pendingBoonChoices = [];
    this.runLoot = emptyLoot();

    this.setupWave(this.wave);
    // 幻境第一层就能试签；原有段首补签不叠加，仍至多三次。
    this.openingPicksLeft = Math.max(openingBoonCount(startWave), mode === 'dream' ? 1 : 0);
    if (this.openingPicksLeft > 0) this.openBoonChoices();
    inkSynth.playChime(0);
    this.lastTime = performance.now();
    this.emitHud();
    this.cadence.reset();
    this.schedule();
  }

  public stopRun(emit = true): void {
    if (this.running) {
      this.running = false;
      setBattleActive(this, false);
      this.pausedForBoon = false;
      this.encounter = null;
      this.towerEvent = null;
      this.pendingBoonChoices = [];
      this.openingPicksLeft = 0;
      this.spendBossIntent();
      const bosses = Array.from(this.bosses.values(), ({ identity, enemy }) => ({
        name: identity.name, health: Math.ceil(enemy.hp / enemy.maxHp * 100),
      }));
      this.bosses.clear();
      const loot = this.runLoot;
      this.runLoot = emptyLoot();
      if (this.masteryAcc >= 1) {
        this.callbacks.onTechniqueMastery?.(Math.floor(this.masteryAcc));
        this.masteryAcc = 0;
      }
      this.callbacks.onRunEnd(this.maxWaveReached, loot);
      if (emit) this.callbacks.onReport?.({
        reason: this.reachedWorldLimit ? 'victory' : this.playerHp <= 0 ? 'defeat' : 'retreat',
        start: this.entry, wave: this.wave, cleared: this.maxWaveReached, kills: this.kills, bosses,
        casts: this.casts, breaks: this.breaks, cause: this.cause, lastEvent: this.encounterOutcome,
      });
    }
    this.cancelFrame();
    if (emit) {
      this.render(0);
      this.emitHud();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.unsubscribe();
    document.removeEventListener?.('visibilitychange', this.visibility);
    this.resizeObserver?.disconnect();
    this.motionPreference.removeEventListener('change', this.updateMotionPreference);
    this.cancelFrame();
    this.running = false;
    setBattleActive(this, false);
  }

  public isFighting(): boolean {
    return this.running && !this.pausedForBoon && !this.suspended;
  }

  public setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) this.setCursorTarget(null);
    this.visibility();
  }

  public setControlMode(mode: CombatControlMode): void {
    this.controlMode = mode;
    if (this.pausedForBoon) {
      this.cancelFrame();
      this.lastTime = performance.now();
      this.schedule();
    }
    this.setCursorTarget(null);
    this.autoPlanTimer = 0;
    this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
    this.emitHud();
  }

  /** The projected body, normalized to the current canvas, never a mutable reference. */
  public get playerInView(): Vec2 {
    const { x, y } = this.view.project(this.player);
    return { x: x / this.view.width, y: y / this.view.height };
  }

  public setCursorTarget(pos: Vec2 | null): void {
    this.analog = null;
    if (pos && this.controlMode === 'manual_kite') this.lastManualSteer = this.formTime;
    this.cursorTarget = pos;
  }

  /** Unlike a mouse target, a held thumb is a direction with variable throw.
   * Keep the original combat speed, acceleration, limits and keyboard steering. */
  public steerStick(horizontal: number, vertical: number): void {
    const length = Math.hypot(horizontal, vertical);
    this.setCursorTarget(null);
    if (!Number.isFinite(length) || !length || this.controlMode !== 'manual_kite' || !this.isFighting()) return;
    const norm = Math.max(1, length);
    this.analog = this.view.portrait
      ? { x: vertical / norm, y: -horizontal / norm }
      : { x: horizontal / norm, y: vertical / norm };
    this.lastManualSteer = this.formTime;
  }

  public steerFromView(horizontal: number, vertical: number): void {
    const [dx, dy] = this.view.portrait ? [vertical, -horizontal] : [horizontal, vertical];
    const length = Math.hypot(dx, dy);
    this.setCursorTarget(length && Number.isFinite(length)
      ? { x: this.player.x + 1000 * dx / length, y: this.player.y + 1000 * dy / length } : null);
  }

  public pickBoon(boonId: string): void {
    if (!this.isChoosing() || this.encounter) return;
    const chosen = this.pendingBoonChoices.find((boon) => boon.id === boonId);
    if (!chosen) return;
    this.activeBoons.push(chosen);
    if (!this.openingPicksLeft && this.wave % 20 === 0) {
      this.encounter = rollEncounter(this.wave, this.seenEncounters, Math.random, this.callbacks.getProfile().wishArchetype);
      if (this.encounter) {
        this.seenEncounters.add(this.encounter.id);
        this.pendingBoonChoices = [];
        this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
        this.emitHud();
        return;
      }
    }
    this.resumeAfterChoice();
  }

  public rerollBoons(): void {
    if (!this.isChoosing() || this.encounter || this.rerollsUsed >= this.rerollsAllowed || !this.hasRerollChoice) return;
    const fresh = rollBoonChoices(this.wave, this.runProfile(), [...this.activeBoons, ...this.pendingBoonChoices]);
    if (!fresh.length) return;
    this.pendingBoonChoices = [...fresh, ...this.pendingBoonChoices.slice(0, 3 - fresh.length)];
    this.rerollsUsed += 1;
    this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
    this.emitHud();
  }

  public pickEncounter(choiceId: string): boolean {
    const event = this.encounter;
    const choice = event?.choices.find((option) => option.id === choiceId);
    if (!event || !choice || !this.isChoosing() || encounterLock(choice, this.callbacks.getProfile())) return false;
    if (choice.costStones && !this.callbacks.spendEncounterStones(choice.costStones)) return false;
    const { succeeded, reward } = resolveEncounter(choice);
    const boon = reward.boonId ? BOON_MAP[reward.boonId] : undefined;
    if (boon && !this.activeBoons.some(({ id }) => id === boon.id)) this.activeBoons.push(boon);
    if (reward.herb) {
      const [id, count] = reward.herb;
      if (!this.allowHerbs) this.runLoot.spiritStones += convertBlockedLootToStones('herb', count, this.wave);
      else this.runLoot.herbs[id] = (this.runLoot.herbs[id] ?? 0) + count;
    }
    this.runLoot.spiritStones += reward.stones ?? 0;
    this.runLoot.newCodexIds.push(event.codexId);
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (reward.charge ?? 0));
    this.playerHp = Math.max(1, Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * (reward.heal ?? 0)));
    this.encounterOutcome = `${event.name} · ${choice.name}${choice.chance !== undefined ? (succeeded ? '成功' : '失利') : ''}`;
    this.settleWaveLoot();
    this.resumeAfterChoice();
    return true;
  }

  private runProfile(form = this.statsCache?.stats.form.id ?? this.callbacks.getStats().combatForm.id): CombatProfile {
    return { ...this.callbacks.getProfile(), combatForm: form };
  }

  private autoChoiceContext() {
    return {
      profile: this.runProfile(),
      boons: this.activeBoons,
      health: this.playerHp / this.playerMaxHp,
    };
  }

  private bestAutoBoon() {
    const context = this.autoChoiceContext();
    return this.pendingBoonChoices.map((boon) => ({ boon, score: scoreBoonForAuto(boon, context) }))
      .sort((a, b) => b.score - a.score)[0];
  }

  private takeAutoChoice(): void {
    if (this.encounter) {
      const choice = chooseEncounterForAuto(this.encounter.choices, this.autoChoiceContext());
      if (!choice || !this.pickEncounter(choice.id)) this.resumeAfterChoice();
      return;
    }
    const best = this.bestAutoBoon();
    if (!best) return;
    if (!this.autoRerolled && this.pendingBoonChoices.length === 3 && best.score < AUTO_REROLL_BELOW &&
        this.hasRerollChoice && this.rerollsUsed < this.rerollsAllowed) {
      this.autoRerolled = true;
      this.rerollBoons();
    } else {
      this.pickBoon(best.boon.id);
    }
  }

  public pickTowerEvent(wave: number, choiceIndex: 0 | 1 | null): void {
    const offer = this.towerEvent;
    if (!offer || offer.wave !== wave || !this.running || this.suspended) return;
    this.towerEvent = null;
    if (choiceIndex !== null) {
      const choice = offer.event.choices[choiceIndex];
      const risk = choice.risk;
      const won = !risk || Math.random() < risk.chance;
      const reward = won ? choice.reward : { heal: -risk.hurt };
      if (reward.boon) this.activeBoons.push(reward.boon);
      if (reward.heal) {
        this.playerHp = Math.min(this.playerMaxHp, Math.max(1, this.playerHp + this.playerMaxHp * reward.heal));
      }
      const outcome = `${offer.event.name} · ${won ? choice.result : `失利，损失 ${Math.round(risk.hurt * 100)}% 气血`}`;
      this.encounterOutcome = outcome;
      this.callbacks.onTowerEventReward?.(reward, outcome, offer.event.id);
      inkSynth.playEventCard();
    }
    this.emitHud();
  }

  private offerTowerEvent(): void {
    if (!this.callbacks.onTowerEventReward || this.wave < this.nextEventWave ||
      this.wave % TOWER_BOSS_INTERVAL === 0 || this.towerEvent) return;
    this.nextEventWave = this.wave + 4;
    this.towerEvent = rollTowerEvent(this.wave, this.lastTowerEventId, this.activeBoons);
    this.lastTowerEventId = this.towerEvent.event.id;
    this.towerEventAge = 0;
    inkSynth.playEventCard();
  }

  private isChoosing(): boolean {
    return this.running && this.pausedForBoon;
  }

  private openBoonChoices(): void {
    this.autoRerolled = false;
    const profile = this.runProfile();
    this.rerollsAllowed = profile.boonRerolls ?? 0;
    this.pendingBoonChoices = rollBoonChoices(this.wave, profile, this.activeBoons);
    if (this.maxWaveReached === this.wave && this.specialFloor === 'altar') {
      const exalted = ['boon_ascendant', 'boon_heavenly_might', 'boon_ink_pact'].map((id) => BOON_MAP[id])
        .filter(({ id }) => !this.activeBoons.some((boon) => boon.id === id));
      this.pendingBoonChoices = [...new Map([...exalted, ...this.pendingBoonChoices].map((boon) => [boon.id, boon])).values()].slice(0, 3);
    }
    this.hasRerollChoice = this.rerollsAllowed > this.rerollsUsed &&
      hasRerollChoice(this.wave, profile, this.activeBoons, this.pendingBoonChoices);
    this.pausedForBoon = this.pendingBoonChoices.length > 0;
    this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
  }

  private resumeAfterChoice(): void {
    this.pendingBoonChoices = [];
    this.encounter = null;
    this.pausedForBoon = false;
    if (this.controlMode !== 'auto_pilot') {
      this.lastTime = performance.now();
      this.schedule();
    }
    inkSynth.playChime(4);
    if (this.openingPicksLeft > 0) {
      this.openingPicksLeft -= 1;
      if (this.openingPicksLeft > 0) this.openBoonChoices();
      this.emitHud();
      return;
    }
    this.wave += 1;
    this.setupWave(this.wave);
    this.emitHud();
  }

  private settleWaveLoot(essence = 0, completed = false): void {
    const loot = this.runLoot;
    if (essence > 0) loot.daoEssence = essence;
    const special = this.specialFloor;
    if (completed && special) {
      const floor = SPECIAL_TOWER_FLOORS[special];
      loot.specialFloor = special;
      loot.spiritStones = Math.floor(loot.spiritStones * floor.stonesMultiplier) + (special === 'treasure' ? this.wave * 18 : 0);
      const earned = (loot.daoEssence ?? (special === 'twin_kings' ? 1 : 0)) * floor.essenceMultiplier;
      if (earned > 0) loot.daoEssence = earned;
    }
    this.runLoot = emptyLoot();
    if (completed) this.masteryAcc += 6 + Math.min(10, Math.floor(this.wave / 5));
    if (this.masteryAcc >= 1) {
      this.callbacks.onTechniqueMastery?.(Math.floor(this.masteryAcc));
      this.masteryAcc = 0;
    }
    this.callbacks.onWaveClear(this.wave, loot, this.controlMode === 'manual_kite');
  }

  public castUltimate(): void {
    if (this.isFighting() && this.ultimateCharge >= 100) {
      this.markBossInput();
      this.releaseUltimate(this.getEffectiveCombatStats(), true);
    }
  }

  private releaseUltimate(stats: CombatStats, manual = false): void {
    this.casts++;
    this.ultimateCharge = this.medicine.focusReserve ?? 0;
    if (this.medicine.focusReserve) this.medicine = { ...this.medicine, focusReserve: 0 };
    if (stats.gear?.freeze) this.starBattle.frozen = Math.max(2, this.starBattle.frozen);
    if (stats.gear?.swordDragon) this.gearBattle.dragon = 8;
    if (stats.gear?.executeUltimate) for (const enemy of this.enemies.values()) {
      if ((!this.firstBoss || !this.bosses.has(enemy.id) || this.bosses.get(enemy.id)?.activeAfterPhase) &&
        enemy.hp < enemy.maxHp * stats.gear.executeUltimate) this.damageEnemy(enemy, enemy.maxHp, false, 'true', '#edbd73', stats);
    }
    this.addShake(6);
    const ultDmg = (stats.swordDamage * 6.5 + stats.caveLaserDps * 2.5) * stats.ultimateMult;
    this.addEffect({
      kind: 'ultimate_ring',
      x: this.player.x,
      y: this.player.y,
      radius: 260,
      life: 0.45,
      maxLife: 0.45,
    });
    inkSynth.playBreakthrough();
    const interrupted = this.telegraphs.filter((hazard) => hazard.timer < hazard.windup);
    if (interrupted.length > 0) inkSynth.playPoiseBreak();
    prune(this.telegraphs, (hazard) => hazard.timer >= hazard.windup);
    for (const id of new Set(interrupted.map(({ owner }) => owner))) {
      const boss = id === undefined ? undefined : this.bosses.get(id);
      if (!boss) continue;
      boss.stagger = .7;
      boss.enemy.telegraphCooldown = Math.max(boss.enemy.telegraphCooldown, 1.4);
      this.announceLaw(boss.enemy, '神通断法', '#f5d599');
    }
    prune(this.enemyShots, (shot) => distanceSquared(shot.x, shot.y, this.player.x, this.player.y) > 260 ** 2);
    const targetCount = this.enemies.size;
    const priorDamage = this.damageRolling;
    this.damageArea(this.player, Infinity, Infinity, ultDmg, true, 'true', '#e5b95c', stats, 0, manual);
    const hit = this.damageRolling > priorDamage;
    if (hit) {
      if (manual && this.swordThunderCharges > 0) {
        this.swordThunderCharges--;
        this.ultimateCharge = Math.min(100, this.ultimateCharge + 15);
      }
      if (manual && stats.techCombat?.swordApexBranch === 'b') this.swordIntentStacks += 2 * stats.techCombat.apexRelease;
      const refund = stats.swordDao?.ultimateReturn ?? 0;
      if (manual && refund && this.formTime - this.swordUltimateAt >= 4) {
        this.swordUltimateAt = this.formTime;
        this.swordIntentStacks += Math.ceil(3 * refund);
      }
      this.witness('ultimate');
      if (stats.stars?.ultimatePower) this.witness('star');
    }
    if (manual && this.damageRolling > priorDamage) {
      const link = this.callbacks.onDaoForm?.(stats.form.id, true);
      if (link) this.announceLaw(this.player, link, '#edc988');
    }
    const refund = stats.laws.ultimateRefund;
    if (refund && hit) {
      this.ultimateCharge = Math.min(100, this.ultimateCharge + Math.min(refund.max, targetCount * refund.perTarget));
      this.announceLaw(this.player, '雷池返照', '#cddffd');
      this.witnessLaw('thunder_reprise');
    }
    if (stats.style?.thunderCombo || stats.triggers.has('ultimate_thunderstorm')) {
      let count = 0;
      for (const target of this.enemies.values()) {
        this.spawnThunder(target, ultDmg * .65, stats);
        if (++count === 6) break;
      }
    }
    this.emitHud();
  }

  private setupWave(waveNum: number): void {
    this.segment = getTowerSegment(waveNum);
    const profile = this.callbacks.getProfile();
    this.firstBoss = profile.manualFirstClears !== undefined && isFirstTowerBoss(waveNum, profile.manualFirstClears);
    this.bossBreaks = 0;
    this.bossInput = false;
    const stacks = profile.intentWave === waveNum ? profile.bossBreakStacks ?? 0 : 0;
    this.bossInsight = bossInsightBonuses(profile.bossInsightLevels?.['tower:' + waveNum] ?? 0, stacks);
    this.bossIntentPending = stacks;
    const karma = profile.karma;
    const calamity = calamityModifiers(karma?.calamityLevel ?? 0);
    this.enemyAttack = calamity.enemyAttack;
    this.specialFloor = specialTowerFloor(waveNum);
    this.allowHerbs = towerHerbDropUnlocked({
      realmIndex: profile.realmIndex, unlockedSystems: profile.unlockedSystems ?? [], ascensionCount: Number(this.ascended),
    }, waveNum);
    this.herbDrops = towerHerbs(waveNum, this.ascended);
    this.waveVitality = towerWaveVitality(waveNum, this.segment, this.specialFloor) * calamity.enemyHp;
    this.lifeGuardUsed = false;
    this.projectiles = [];
    this.telegraphs = [];
    this.enemyShots.length = 0;
    this.autoPlanTimer = 0;
    this.waveSpawns = 0;
    const isBossWave = waveNum % 5 === 0;
    this.enemiesRemainingToSpawn = isBossWave ? 5 + Math.min(7, waveNum) : 5 + Math.min(16, waveNum * 2);
    this.spawnTimer = 0.2;
    const heal = .07 + this.activeBoons.reduce((sum, boon) => sum + (boon.effect.waveHeal ?? 0), 0);
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * heal);
  }

  private getEffectiveCombatStats(): CombatStats {
    const base = this.callbacks.getStats();
    const toxicity = this.callbacks.getToxicity();
    const cache = this.statsCache;
    if (cache && cache.base === base && cache.boons === this.activeBoons.length) {
      cache.stats.toxicity = Math.max(toxicity, cache.primer);
      return cache.stats;
    }
    let swordDamage = base.swordDamage;
    let swordCount = base.swordCount;
    const swordSpeed = base.swordAttackSpeed;
    let critChance = base.critChance;
    let critMult = base.critMultiplier * (this.furyLeft > 0 || this.medicine.aura ? 1 + this.medicine.fury : 1);
    let poisonMult = base.poisonDamageMultiplier;
    let laserFlat = base.caveLaserDps;
    let laserMore = 1;
    let thunderMult = base.thunderDamageMultiplier;
    let ultimateMult = base.ultimateDamageMultiplier;
    let dropRate = base.dropRateMultiplier;
    let primer = base.talentCombat.heartDemonPrimer;
    let swordSpeedAdditive = 0;
    const triggers = new Set(base.activeTriggers.map((t) => t.effectKey));

    if (base.talentCombat.infiniteSword) {
      triggers.add('crit_spawn_thunder');
      triggers.add('thunder_gain_sword_intent');
      triggers.add('intent_release_sword_rain');
    }
    if (base.talentCombat.baneTalent) triggers.add('poison_explode_spread');

    for (const b of this.activeBoons) {
      if (b.effect.swordDamageMore) swordDamage *= b.effect.swordDamageMore;
      if (b.effect.swordCountFlat) swordCount += b.effect.swordCountFlat;
      swordSpeedAdditive += b.effect.swordSpeedAdditive ?? 0;
      if (b.effect.critChanceFlat) critChance = Math.min(0.95, critChance + b.effect.critChanceFlat);
      if (b.effect.critMultFlat) critMult += b.effect.critMultFlat;
      if (b.effect.poisonMultMore) poisonMult *= b.effect.poisonMultMore;
      primer = Math.max(primer, b.effect.poisonPrimer ?? 0);
      laserFlat += b.effect.caveLaserFlat ?? 0;
      laserMore *= b.effect.caveLaserMore ?? 1;
      thunderMult *= b.effect.thunderMore ?? 1;
      ultimateMult *= b.effect.ultimateMore ?? 1;
      dropRate *= b.effect.dropRateMore ?? 1;
      for (const key of b.effect.triggers ?? []) triggers.add(key);
    }

    const stats = {
      form: applyFormBoons(base.combatForm, this.activeBoons),
      swordDamage,
      swordCount: base.style?.heavySword ? 1 : Math.min(16, Math.floor(swordCount)),
      swordSpeed: Math.min(12, swordSpeed * (1 + swordSpeedAdditive)),
      critChance,
      critMult,
      poisonMult,
      damageReduction: base.playerDamageReduction,
      toxicity: Math.max(toxicity, primer),
      caveLaserDps: laserFlat * laserMore,
      sectFormationDps: base.sectFormationDps,
      swordTrueFraction: base.swordTrueFraction,
      thunderMult,
      ultimateMult,
      dropRate: effectiveDropRate(dropRate),
      triggers,
      laws: base.lawRules ?? {},
      talents: base.talentCombat,
      stars: base.stars,
      gear: base.gear,
      natalSpirit: base.natalSpirit,
      techCombat: base.techCombat,
      chief: base.chief,
      singularities: base.singularities, swordDao: base.swordDao,
      style: base.style,
    };
    this.statsCache = { base, boons: this.activeBoons.length, primer, stats };
    return stats;
  }

  private loop = (now: number): void => {
    this.rafId = null;
    if (document.hidden || this.suspended || !this.running) return;
    const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const offer = this.towerEvent;
    if (offer && !this.suspended) {
      this.towerEventAge += dt;
      if (this.controlMode === 'auto_pilot' && this.towerEventAge >= AUTO_EVENT_SECONDS) {
        this.pickTowerEvent(offer.wave, chooseTowerEventForAuto(offer, this.autoChoiceContext()));
      } else if (this.controlMode === 'manual_kite' && this.isFighting() && this.towerEventAge >= MANUAL_EVENT_SECONDS) {
        this.pickTowerEvent(offer.wave, null);
      }
    }

    const fighting = this.isFighting();
    if (fighting) {
      if (this.strikePause > 0) this.strikePause -= dt;
      else this.update(dt);
    } else if (!this.suspended && this.isChoosing() && this.controlMode === 'auto_pilot') {
      const before = Math.ceil(this.autoChoiceTimeLeft);
      this.autoChoiceTimeLeft = Math.max(0, this.autoChoiceTimeLeft - dt);
      if (this.autoChoiceTimeLeft === 0) {
        this.takeAutoChoice();
      } else if (Math.ceil(this.autoChoiceTimeLeft) !== before) {
        this.emitHud();
      }
    }
    if (fighting && this.running && this.cadence.due(now)) this.render(now / 1000);
    this.schedule();
  };

  private courtAvatar(elder: NonNullable<CombatStats['singularities']>['elders'][number], target: Enemy | null, stats: CombatStats) {
    if (elder.style === 'ward') {
      this.starBattle.shield = Math.max(this.starBattle.shield, this.playerMaxHp * elder.force * .14);
      this.addEffect({ kind: 'ultimate_ring', ...this.player, radius: 55, life: .4, maxLife: .4 });
    } else if (target) {
      if (elder.style === 'thunder') this.spawnThunder(target, stats.swordDamage * elder.force, stats);
      else this.damageEnemy(target, stats.swordDamage * elder.force, false, 'true', '#edbd73', stats);
      this.announceLaw(target, elder.name + ' · 法相', '#edbd73');
    }
  }

  private update(dt: number): void {
    if (!this.isFighting()) return;
    if (this.cursorTarget || this.analog) this.markBossInput();
    const stats = this.getEffectiveCombatStats();
    const seals = stats.singularities;
    if (seals && (seals.goldRain || seals.elders.length) && (this.sealPulseTimer -= dt) <= 0) {
      this.sealPulseTimer += 3;
      const target = this.findNearestEnemy(this.player.x, this.player.y);
      const elder = seals.elders[this.elderIndex % seals.elders.length];
      if (elder) {
        this.elderIndex++;
        this.courtAvatar(elder, target, stats);
      }
      if (target && seals.goldRain) {
        this.addEffect({ kind: 'sword_rain', x: target.x, y: target.y, radius: 140, life: .42, maxLife: .42 });
        this.damageArea(target, 140, 8, stats.swordDamage * seals.goldRain, false, 'true', '#ffd374', stats);
      }
    }
    const oldShield = this.starBattle.shield;
    const oldFreeze = this.starBattle.frozen;
    if (this.starBattle.advance(dt, stats.stars, this.playerMaxHp)) {
      const target = this.findNearestEnemy(this.player.x, this.player.y);
      if (target) {
        this.addEffect({ kind: 'sword_rain', x: target.x, y: target.y, radius: 110, life: .4, maxLife: .4 });
        const before = this.damageRolling;
        this.damageArea(target, 110, 6, stats.swordDamage * 3.5, false, 'true', '#bff9dd', stats);
        if (this.damageRolling > before) this.witness('star');
      }
    }
    if (this.starBattle.shield > oldShield || this.starBattle.frozen > oldFreeze) this.witness('star');
    const chief = stats.chief;
    if (chief && (this.chiefTimer += dt) >= chief.interval) {
      this.chiefTimer -= chief.interval;
      const target = this.findNearestEnemy(this.player.x, this.player.y);
      if (chief.style === 'ward') {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * chief.force * .035);
        this.starBattle.shield = Math.max(this.starBattle.shield, this.playerMaxHp * chief.force * .10);
        this.addEffect({ kind: 'ultimate_ring', ...this.player, radius: 36, life: .35, maxLife: .35 });
      } else if (target && chief.style === 'thunder') this.spawnThunder(target, stats.swordDamage * chief.force, stats);
      else if (target) {
        this.addEffect({ kind: 'sword_rain', x: target.x, y: target.y, radius: 34, life: .30, maxLife: .30 });
        this.damageEnemy(target, stats.swordDamage * chief.force, false, 'sword', '#a1e5de', stats);
      }
    }
    const natalSpirit = stats.natalSpirit;
    if (natalSpirit && (this.natalSpiritTimer += dt) >= natalSpirit.interval) {
      this.natalSpiritTimer -= natalSpirit.interval;
      const origin = this.spiritPosition();
      const target = this.findNearestEnemy(origin.x, origin.y);
      if (target) {
        this.formAttack(stats, origin, target, natalSpirit.damageScale);
        this.masteryAcc += 1.5;
      }
    }
    const pulse = this.gearBattle.advance(dt, stats.gear);
    if (pulse.shield) this.starBattle.shield = Math.max(this.starBattle.shield, pulse.shield * this.playerMaxHp);
    if (pulse.poison || pulse.companion || pulse.thunder) {
      const target = this.findNearestEnemy(this.player.x, this.player.y);
      if (target) {
        if (pulse.poison) {
          const crit = Math.random() < stats.critChance;
          this.damageArea(target, 95, 5, stats.swordDamage * .8 * stats.poisonMult * (crit ? stats.critMult : 1),
            crit, 'poison', '#c084fc', stats);
        }
        if (pulse.companion) {
          this.addEffect({ kind: 'sword_rain', x: target.x, y: target.y, radius: 38, life: .3, maxLife: .3 });
          this.damageEnemy(target, stats.swordDamage * 1.35, false, 'sword', '#a1e5de', stats);
        }
        if (pulse.thunder) this.spawnThunder(target, stats.swordDamage, stats);
      }
    }
    this.shake = this.shake > .05 ? this.shake * Math.exp(-17 * dt) : 0;
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);
    this.talentKillTimer = Math.max(0, this.talentKillTimer - dt);
    if (this.talentKillTimer === 0) this.talentKillStreak = 0;
    if (this.controlMode === 'auto_pilot' && this.ultimateCharge === 100 && this.shouldAutoCast()) {
      this.releaseUltimate(stats);
    }

    // 1. 主角移动（轻鼠标走位 或 一键自动托管）
    if (this.furyLeft > 0) {
      this.furyLeft = Math.max(0, this.furyLeft - dt);
      if (!this.furyLeft) this.statsCache = undefined;
    }
    this.formTime += dt;
    const previous = this.player;
    this.updatePlayerMovement(dt, stats);
    this.standTime = stats.form.id === 'orbit_array' && previous === this.player && this.telegraphs.every((hazard) =>
      hazardClearance(hazard, this.player, Math.max(0, hazard.windup - hazard.timer)) > 12) ? this.standTime + dt : 0;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    // 2. 刷怪逻辑
    if (this.enemiesRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const kind = this.wave % 5 === 0 && this.enemiesRemainingToSpawn === 1
          ? 'boss' : towerBeastAt(this.wave, this.waveSpawns, this.segment.biome);
        this.spawnEnemy(kind);
        if (kind === 'boss' && this.specialFloor === 'twin_kings') {
          const primary = this.boss!.enemy;
          this.spawnEnemy('boss', { x: ARENA_WIDTH - primary.x, y: ARENA_HEIGHT - primary.y });
        }
        this.waveSpawns += 1;
        this.enemiesRemainingToSpawn -= 1;
        this.spawnTimer = this.wave <= 30 ? .32 : .22;
      }
    }

    this.advanceForm(dt, stats);
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && this.enemies.size > 0) {
      const target = this.findNearestEnemy(this.player.x, this.player.y)!;
      this.formAttack(stats, this.player, target);
      const cadence = stats.form.id === 'heavy_melee' ? (this.bloodRage ? .72 : .94) :
        stats.form.id === 'orbit_array' ? 1.10 : stats.form.id === 'venom_aura' ? 1.12 : 1;
      this.attackTimer = Math.max(.16, cadence / Math.max(.4, stats.swordSpeed));
    }

    // 周天星轨主动射束复用灵脉附效，其他兵形仍由洞府定时协战。
    this.laserTimer -= dt;
    if (stats.form.id !== 'orbit_array' && stats.caveLaserDps > 1 && this.enemies.size > 0 && this.laserTimer <= 0) {
      const target = this.enemyAt(Math.floor(Math.random() * this.enemies.size))!;
      const damage = stats.caveLaserDps * .45;
      this.castBeam(target, damage, stats);
      this.applyLeylineEchoes(target, damage, stats);
    }

    if (stats.sectFormationDps > 0 && this.enemies.size > 0) {
      this.sectTimer -= dt;
      if (this.sectTimer <= 0) {
        this.sectTimer = 1.8;
        const target = this.findNearestEnemy(this.player.x, this.player.y)!;
        this.addEffect({ kind: 'ultimate_ring', x: target.x, y: target.y, radius: 135, life: .42, maxLife: .42 });
        const mandate = stats.laws.incenseCrit;
        const critical = mandate && Math.random() < mandate.chance ? mandate : undefined;
        const pulse = stats.sectFormationDps * 1.8;
        const before = this.damageRolling;
        this.damageArea(target, 135, 5, pulse * (critical?.damage ?? 1), !!critical, 'true', '#f2cf86', stats);
        if (critical) {
          this.announceLaw(target, '香火天威', '#ffe3a5');
          if (this.damageRolling > before) this.witnessLaw('incense_mandate');
          const echo = target.hp > 0 ? target : this.findNearestEnemy(target.x, target.y);
          if (echo) {
            this.castBeam(echo, Math.max(pulse * .25, stats.caveLaserDps * .45) * critical.laser, stats, this.player, '#ffdda6');
            this.spawnThunder(echo, pulse * critical.thunder, stats);
          }
        }
      }
    }

    // 5. 更新飞剑弹道
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      // 轻度追踪最近敌人
      const target = this.enemies.get(p.targetId) ?? this.findNearestEnemy(p.x, p.y, p.pierced);
      if (target && !p.straight) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredVx = (dx / dist) * 520;
        const desiredVy = (dy / dist) * 520;
        p.vx += (desiredVx - p.vx) * Math.min(1, dt * 8);
        p.vy += (desiredVy - p.vy) * Math.min(1, dt * 8);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const trailFollow = Math.min(1, dt * 25);
      p.bendX += (p.x - p.bendX) * trailFollow;
      p.bendY += (p.y - p.bendY) * trailFollow;
      p.tailX += (p.bendX - p.tailX) * trailFollow * .55;
      p.tailY += (p.bendY - p.tailY) * trailFollow * .55;

      // 碰撞检测
      for (const enemy of this.enemies.values()) {
        if (p.pierced?.includes(enemy.id) || distanceSquared(p.x, p.y, enemy.x, enemy.y) > (enemy.radius + (p.crescent ? 23 : 9)) ** 2) continue;
        this.hitWithSword(enemy, p, stats);
        if (p.crescent) this.strikePoise(enemy, 1);
        if (p.pierced && p.pierced.length < (p.pierceLimit ?? 3)) {
          p.pierced.push(enemy.id);
          p.targetId = 0;
        } else this.projectiles.splice(i, 1);
        break;
      }
    }

    this.updateEnemies(dt, stats);
    if (!this.running) return;
    this.updateHazards(dt, stats);
    if (!this.running) return;
    if (!this.starBattle.frozen) this.updateEnemyShots(dt, stats);
    if (!this.running) return;

    // 8. 拾取灵珠磁吸
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      const dx = this.player.x - o.x;
      const dy = this.player.y - o.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 130) {
        o.x += (dx / dist) * 320 * dt;
        o.y += (dy / dist) * 320 * dt;
      }
      if (dist < 18) {
        this.collectOrb(o);
        this.orbs.splice(i, 1);
      }
    }

    // 9. 特效与飘字衰减
    prune(this.particles, (particle) => {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      return particle.life > 0;
    });
    prune(this.effects, (effect) => (effect.life -= dt) > 0);
    prune(this.floatingNums, (f) => {
      if (!this.quiet) f.y += f.vy * dt;
      return (f.life -= dt) > 0;
    });

    // 10. DPS 统计 & 波次过关检测
    this.dpsWindowTimer += dt;
    if (this.dpsWindowTimer >= 1) {
      this.dpsEstimate = Math.round(this.damageRolling / this.dpsWindowTimer);
      this.damageRolling = 0;
      this.dpsWindowTimer = 0;
    }

    if (this.enemiesRemainingToSpawn === 0 && this.enemies.size === 0) {
      this.maxWaveReached = Math.max(this.maxWaveReached, this.wave);
      for (const orb of this.orbs) {
        const nearby = Math.hypot(orb.x - this.player.x, orb.y - this.player.y) < 130;
        this.collectOrb(orb, nearby);
      }
      this.orbs = [];
      this.settleWaveLoot(towerEssence(this.wave), true);
      if (this.wave >= (this.callbacks.getProfile().maxWave ?? Infinity)) {
        this.reachedWorldLimit = true;
        this.stopRun();
        return;
      }
      this.offerTowerEvent();
      if (this.wave % TOWER_BOSS_INTERVAL === 0 || this.specialFloor === 'altar') this.openBoonChoices();
      if (this.pendingBoonChoices.length > 0) {
        this.pausedForBoon = true;
        this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
        this.emitHud();
      } else {
        this.wave += 1;
        this.setupWave(this.wave);
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.16) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private shouldAutoCast(): boolean {
    if (!this.enemies.size) return false;
    if (!this.boss) return this.wave % 5 !== 0 || this.enemiesRemainingToSpawn !== 1 || this.enemies.size >= 4;
    if (this.boss.phaseGuard > 0 || this.boss.introLeft > 0) return this.enemyShots.length >= 7 && this.playerHp < this.playerMaxHp * .24;
    return this.telegraphs.some((hazard) => hazard.timer < hazard.windup)
      || this.enemyShots.length >= 7 || this.playerHp < this.playerMaxHp * .24;
  }

  private updateEnemies(dt: number, stats: CombatStats): void {
    for (const enemy of this.enemies.values()) {
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.erosion) enemy.erosion = Math.max(0, enemy.erosion - dt);
      const dx = this.player.x - enemy.x;
      const dy = this.player.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      const boss = this.bosses.get(enemy.id);
      if (enemy.kind === 'boss') {
        if (boss) this.updateBoss(boss, dx, dy, distance, dt, stats);
      } else {
        let forward = 1;
        let flank = 0;
        if (enemy.kind === 'wolf' && distance > 34) {
          flank = (enemy.id % 2 ? 1 : -1) * Math.min(.9, (distance - 34) / 130);
          forward = .8;
        } else if (enemy.kind === 'archer') {
          forward = distance > 238 ? 1 : distance < 126 ? -.65 : 0;
          enemy.telegraphCooldown -= dt;
          if (distance <= 320 && enemy.telegraphCooldown <= 0) {
            this.fireEnemyShot(enemy.x, enemy.y, Math.atan2(dy, dx), 124, 6, 12);
            enemy.telegraphCooldown = 2.25 + .15 * (enemy.id % 4);
          }
        }
        const step = enemy.speed * dt / distance;
        enemy.x += (dx * forward - dy * flank) * step;
        enemy.y += (dy * forward + dx * flank) * step;
        if (enemy.kind === 'archer' && forward < 0) {
          enemy.x = Math.max(12, Math.min(ARENA_WIDTH - 12, enemy.x));
          enemy.y = Math.max(12, Math.min(ARENA_HEIGHT - 12, enemy.y));
        }
      }
      if (distanceSquared(this.player.x, this.player.y, enemy.x, enemy.y) < (enemy.radius + 11) ** 2
        && this.invulnTimer <= 0 && !boss?.stagger) {
        this.damagePlayer(enemy.kind === 'boss' ? (boss?.enraged ? 24 : 18) : TOWER_BEASTS[enemy.kind].touch, stats);
        if (!this.running) return;
      }
    }
  }

  private updateBoss(boss: TowerBoss, dx: number, dy: number, distance: number, dt: number, stats: CombatStats): void {
    const enemy = boss.enemy;
    const wasIntro = boss.introLeft > 0;
    boss.introLeft = Math.max(0, boss.introLeft - dt);
    boss.phaseGuard = Math.max(0, boss.phaseGuard - dt);
    this.ultimateCharge = Math.min(100, this.ultimateCharge + dt * 2.2 * (stats.style?.rageRate ?? 1) * (stats.gear?.rageRate ?? 1));
    boss.stagger = Math.max(0, boss.stagger - dt);
    if (wasIntro && boss.introLeft === 0) this.emitHud();
    if (boss.stagger > 0 || boss.introLeft > 0) return;
    const charging = this.telegraphs.some((hazard) => hazard.owner === enemy.id && hazard.kind === 'charge');
    const windingUp = this.telegraphs.some((hazard) => hazard.owner === enemy.id && hazard.timer < hazard.windup);
    if (!charging) {
      const step = enemy.speed * dt / distance * (windingUp ? .24 : boss.enraged ? 1.48 : 1);
      enemy.x += dx * step;
      enemy.y += dy * step;
    }
    enemy.telegraphCooldown -= dt;
    if (enemy.telegraphCooldown > 0) return;
    const pattern = boss.enraged ? ENRAGED_PATTERN : BOSS_PATTERN;
    const kind = pattern[boss.casts++ % pattern.length];
    const skill = BOSS_SKILLS[kind];
    const angle = Math.atan2(dy, dx);
    const origin = kind === 'lightning' ? { ...this.player } : { x: enemy.x, y: enemy.y };
    let radius = skill.radius;
    if (kind === 'charge') {
      const vx = Math.cos(angle);
      const vy = Math.sin(angle);
      const xWall = vx > 0 ? ARENA_WIDTH - 26 - origin.x : 26 - origin.x;
      const yWall = vy > 0 ? ARENA_HEIGHT - 26 - origin.y : 26 - origin.y;
      radius = Math.max(0, Math.min(skill.radius, vx === 0 ? Infinity : xWall / vx, vy === 0 ? Infinity : yWall / vy));
    }
    const weight = towerBossWeight(this.wave);
    enemy.telegraphCooldown = (boss.enraged ? 2.02 : this.wave < 15 ? 3.5 : 2.95) / weight;
    this.telegraphs.push({
      kind, origin, angle, timer: 0, radius, owner: enemy.id,
      windup: skill.windup + (this.controlMode === 'manual_kite' ? this.bossInsight.warning : 0),
      damage: skill.damage * (1 + Math.min(1.15, this.wave * .016)) * weight,
      hit: false, rewardGiven: false,
    });
    this.autoPlanTimer = 0;
  }

  private updateHazards(dt: number, stats: CombatStats): void {
    for (const hazard of this.telegraphs.slice().reverse()) {
      if (!this.telegraphs.includes(hazard)) continue;
      const previousTimer = hazard.timer;
      hazard.timer += dt;
      if (hazard.kind === 'lightning' && previousTimer < hazard.windup * LIGHTNING_LOCK) {
        hazard.origin.x = this.player.x;
        hazard.origin.y = this.player.y;
      }
      const owner = hazard.owner === undefined ? undefined : this.bosses.get(hazard.owner);
      if (hazard.kind === 'charge' && owner && hazard.timer >= hazard.windup) {
        const distance = chargeDistance(hazard);
        owner.enemy.x = hazard.origin.x + Math.cos(hazard.angle) * distance;
        owner.enemy.y = hazard.origin.y + Math.sin(hazard.angle) * distance;
      }
      if (!hazard.hit && hazardHits(hazard, this.player, previousTimer, 10)) {
        hazard.hit = true;
        if (this.invulnTimer <= 0) {
          this.damagePlayer(hazard.damage, stats, BOSS_SKILLS[hazard.kind].title);
          if (!this.running) return;
        }
      }
      if (previousTimer < hazard.windup && hazard.timer >= hazard.windup) this.releaseHazard(hazard);
      const duration = hazardActiveDuration(hazard.kind);
      const finishTime = hazard.windup + duration;
      if (hazard.timer >= finishTime && !hazard.rewardGiven) {
        hazard.rewardGiven = true;
        if (!hazard.hit && hazard.kind !== 'summon' && hazard.kind !== 'barrage') {
          this.ultimateCharge = Math.min(100, this.ultimateCharge + 9);
          this.gearBattle.redDash = !!stats.gear?.redDash;
          if (stats.gear?.dashThunder) {
            const target = this.findNearestEnemy(hazard.origin.x, hazard.origin.y);
            if (target) this.spawnThunder(target, stats.swordDamage * 1.15, stats);
          }
          if (stats.style?.rebound) this.damageArea(this.player, 160, 4, stats.swordDamage * stats.style.rebound, false, 'true', '#e5b95c', stats);
        }
      }
      if (hazard.timer >= finishTime + (duration > 0 ? 0 : .11)) {
        const index = this.telegraphs.indexOf(hazard);
        if (index >= 0) this.telegraphs.splice(index, 1);
      }
    }
  }

  private releaseHazard(hazard: BossHazard): void {
    const { x, y } = hazard.origin;
    if (hazard.kind === 'lightning') {
      this.thunderFeedback(hazard.origin, 3.5);
    } else if (hazard.kind === 'barrage') {
      const count = this.wave < 30 ? 10 : 14;
      const overflow = this.enemyShots.length + count - MAX_ENEMY_SHOTS;
      if (overflow > 0) this.enemyShots.splice(0, overflow);
      for (let i = 0; i < count; i++) {
        const angle = hazard.angle + (i + .5) * Math.PI * 2 / count;
        this.fireEnemyShot(x + Math.cos(angle) * 27, y + Math.sin(angle) * 27, angle, 192, 8, hazard.damage);
      }
    } else if (hazard.kind === 'summon') {
      let guards = 0;
      for (const enemy of this.enemies.values()) if (enemy.kind === 'shield' && enemy.summoned) guards++;
      for (let i = guards; i < 2; i++) {
        this.spawnEnemy('shield', { x: Math.max(24, Math.min(ARENA_WIDTH - 24, x + (i ? 48 : -48))),
          y: Math.max(24, Math.min(ARENA_HEIGHT - 24, y)) }, true);
      }
    } else {
      this.addShake(2);
    }
  }

  private fireEnemyShot(x: number, y: number, angle: number, speed: number, radius: number, damage: number): void {
    if (this.enemyShots.length >= MAX_ENEMY_SHOTS) return;
    this.enemyShots.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius, damage, life: 4 });
  }

  private updateEnemyShots(dt: number, stats: CombatStats): void {
    prune(this.enemyShots, (shot) => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      if (this.starsInOrbit.some((node) => distanceSquared(node.x, node.y, shot.x, shot.y) <= (shot.radius + 10) ** 2)) {
        this.ultimateCharge = Math.min(100, this.ultimateCharge + stats.form.orbit.charge);
        this.formInk({ art: 'quake', ...shot, radius: 24, color: COMBAT_FORMS.orbit_array.color }, .24);
        return false;
      }
      if (distanceSquared(this.player.x, this.player.y, shot.x, shot.y) <= (shot.radius + 10) ** 2) {
        if (this.invulnTimer <= 0 && this.running) this.damagePlayer(shot.damage, stats, '远程妖弹');
        return false;
      }
      return shot.life > 0 && shot.x > -20 && shot.y > -20 && shot.x < ARENA_WIDTH + 20 && shot.y < ARENA_HEIGHT + 20;
    });
  }

  private updatePlayerMovement(dt: number, stats: CombatStats): void {
    const moveSpeed = (this.controlMode === 'auto_pilot' ? 193 : 228) * (this.controlMode === 'auto_pilot' && stats.form.id === 'heavy_melee' ? 1.18 : 1) * (1 + .45 * this.medicine.wind + (stats.style?.affixWind ?? 0));
    let target = this.cursorTarget;
    if (this.controlMode === 'auto_pilot') {
      this.autoPlanTimer -= dt;
      if (this.autoPlanTimer <= 0) {
        this.autoTarget = this.autoKiteTarget(moveSpeed, stats.form.id);
        this.autoPlanTimer = .065;
      }
      target = this.autoTarget;
    }
    const dx = (target?.x ?? this.player.x) - this.player.x;
    const dy = (target?.y ?? this.player.y) - this.player.y;
    const scale = Math.min(moveSpeed / (Math.hypot(dx, dy) || 1), 12);
    const damping = 1 - Math.exp(-15 * dt);
    const vx = this.analog ? this.analog.x * moveSpeed : dx * scale;
    const vy = this.analog ? this.analog.y * moveSpeed : dy * scale;
    this.velocity.x += (vx - this.velocity.x) * damping;
    this.velocity.y += (vy - this.velocity.y) * damping;
    prune(this.playerTrail, (point) => (point.life -= dt) > 0);
    if (!this.analog && Math.hypot(this.velocity.x, this.velocity.y) < 12) return;
    const last = this.playerTrail.at(-1);
    if (!this.quiet && (!last || distanceSquared(last.x, last.y, this.player.x, this.player.y) > 49)) {
      this.playerTrail.push({ ...this.player, facing: this.facing, life: 0.28 });
    }
    this.facing = Math.atan2(this.velocity.y, this.velocity.x);
    this.player = this.clampToArena({ x: this.player.x + this.velocity.x * dt, y: this.player.y + this.velocity.y * dt });
  }

  private clampToArena(point: Vec2): Vec2 {
    return {
      x: Math.max(22, Math.min(ARENA_WIDTH - 22, point.x)),
      y: Math.max(22, Math.min(ARENA_HEIGHT - 22, point.y)),
    };
  }

  private autoKiteTarget(moveSpeed: number, form: CombatStats['form']['id']): Vec2 {
    let orbit: DropOrb | null = null;
    let orbDistance = Infinity;
    for (const orb of this.orbs) {
      const distance = distanceSquared(this.player.x, this.player.y, orb.x, orb.y);
      if (distance < orbDistance) {
        orbDistance = distance;
        orbit = orb;
      }
    }
    const center = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    const preferred = orbit ?? center;
    const focus = this.findNearestEnemy(this.player.x, this.player.y);
    const distanceGoal = formDistance(form);
    const tangent = focus ? combatAngle(focus, this.player) + Math.PI / 2 : 0;
    const distanceTo = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

    const safety = (point: Vec2, future: number) => {
      let score = 0;
      for (const hazard of this.telegraphs) {
        const untilStrike = hazard.windup - hazard.timer;
        if (untilStrike < -0.12 && hazardActiveDuration(hazard.kind) === 0) continue;
        const clearance = hazardClearance(hazard, point, Math.max(future, untilStrike));
        const urgency = Math.max(0, 1 - Math.max(0, untilStrike - future) / 0.9);
        score += Math.min(0, clearance - 24) * 6 * urgency;
      }
      const enemy = this.findNearestEnemy(point.x, point.y);
      if (enemy && form !== 'heavy_melee') {
        const safeDistance = form === 'venom_aura' ? 79 : form === 'orbit_array' ? 92 : 105;
        score += Math.min(0, distanceTo(point, enemy) - safeDistance) * 2.4;
      }
      for (const shot of this.enemyShots) {
        const distance = Math.sqrt(distanceSquared(point.x, point.y, shot.x + shot.vx * future, shot.y + shot.vy * future));
        score += Math.min(0, distance - shot.radius - 25) * (form === 'heavy_melee' ? 1.7 : 5);
      }
      return score;
    };
    let best = this.player;
    let bestScore = -Infinity;
    for (let i = 0; i <= 12; i++) {
      const angle = i / 12 * Math.PI * 2;
      const stride = i === 12 ? 0 : moveSpeed * 0.29;
      const endpoint = this.clampToArena({
        x: this.player.x + Math.cos(angle) * stride,
        y: this.player.y + Math.sin(angle) * stride,
      });
      const midpoint = { x: (endpoint.x + this.player.x) / 2, y: (endpoint.y + this.player.y) / 2 };
      let score = safety(endpoint, .29) + safety(midpoint, .145) * .7
        - distanceTo(endpoint, preferred) * .25 - distanceTo(endpoint, center) * .09;
      if (focus && form !== 'flying_sword') {
        const weight = form === 'heavy_melee' ? 1.55 : form === 'venom_aura' ? 1.05 : .38;
        score -= Math.abs(distanceTo(endpoint, focus) - distanceGoal) * weight;
        if (form === 'venom_aura') score += Math.cos(angle - tangent) * stride * .37;
        if (form === 'orbit_array' && stride === 0) score += 24;
      } else if (focus && form === 'flying_sword') {
        score -= Math.max(0, distanceGoal - distanceTo(endpoint, focus)) * .19;
      }
      if (score > bestScore) {
        best = endpoint;
        bestScore = score;
      }
    }
    return best;
  }

  private spawnEnemy(kind: Enemy['kind'], at?: Vec2, summoned = false): void {
    if (this.enemies.size >= MAX_ENEMIES - (kind === 'boss' ? 0 : 1)) return;
    const beast = kind === 'boss' ? null : TOWER_BEASTS[kind];
    const point = at ?? this.spawnPoint(kind === 'boss' ? 44 : -20);
    const extra = summoned && kind === 'shield' ? .38 : 1;
    const bossVitality = this.wave <= 15 ? 8 : this.wave <= 50 ? 9.5 : 11;
    const maxHp = this.waveVitality * (beast ? beast.vitality * extra : bossVitality * towerBossWeight(this.wave));
    const id = this.nextEnemyId++;
    const enemy: Enemy = {
      id, ...point, kind, summoned,
      hp: maxHp,
      maxHp,
      radius: beast?.radius ?? 29,
      speed: (beast ? (58 + Math.min(55, this.wave * 2)) * beast.speed : 51) * (this.segment.abyss?.threat.speed ?? 1),
      hitFlash: 0,
      telegraphCooldown: beast ? .9 : .24,
    };
    this.enemies.set(id, enemy);
    if (kind === 'boss') {
      const twin = this.bosses.size > 0;
      this.bosses.set(id, {
        enemy, identity: towerKingAt(twin ? this.wave + 5 : this.wave), firstHit: true, introLeft: BOSS_INTRO_SECONDS,
        enraged: false, phaseGuard: 0, stagger: 0, casts: (Math.floor(this.wave / 5) - 1 + Number(twin)) % BOSS_PATTERN.length,
      });
      this.emitHud();
    }
  }

  private spawnPoint(margin: number): Vec2 {
    const edge = Math.floor(Math.random() * 4);
    const offset = Math.random();
    const inset = Math.max(0, margin);
    const x = inset + offset * (ARENA_WIDTH - inset * 2);
    const y = inset + offset * (ARENA_HEIGHT - inset * 2);
    if (edge === 0) return { x, y: margin };
    if (edge === 1) return { x: ARENA_WIDTH - margin, y };
    if (edge === 2) return { x, y: ARENA_HEIGHT - margin };
    return { x: margin, y };
  }

  private enemyAt(index: number): Enemy | undefined {
    for (const enemy of this.enemies.values()) {
      if (index-- === 0) return enemy;
    }
  }

  private get bloodRage() {
    return this.playerHp < this.playerMaxHp * .5 || this.formTime < this.woundedUntil;
  }

  private get arrayFocused() {
    return this.standTime >= ARRAY_FOCUS_TIME;
  }

  private spiritPosition(): Vec2 {
    return { x: this.player.x - 25, y: this.player.y - 22 +
      (this.reducedMotion ? 0 : Math.sin(this.formTime * 4) * 5) };
  }

  private formInk(ink: FormInk, life = .36) {
    this.addEffect({ kind: 'form', ink, x: ink.x, y: ink.y, life, maxLife: life });
  }

  private strikePoise(enemy: Enemy, mult: number, stats = this.statsCache?.stats, active = false) {
    const boss = this.bosses.get(enemy.id);
    if (!boss || boss.phaseGuard > 0 || boss.introLeft > 0 || boss.stagger > 0) return;
    const firstBreak = this.bossInput && !boss.enraged && !(this.bossBreaks & 1);
    const bonus = this.controlMode === 'manual_kite'
      ? firstBreak ? this.bossInsight.breakBonus : this.bossInsight.insightBreakBonus
      : 0;
    const sword = stats?.swordDao;
    const pressure = active && sword ? sword.poiseRate * (1 + sword.poiseShare) : 1;
    boss.formPoise = (boss.formPoise ?? 0) + mult * (1 + bonus) * pressure;
    if (boss.formPoise < 10) return;
    boss.formPoise = 0;
    if (this.controlMode === 'manual_kite' && this.bossInput) this.bossBreaks |= boss.enraged ? 2 : 1;
    this.breaks++;
    boss.stagger = .8;
    boss.swordWardUntil = this.formTime + 1.25;
    if (active && sword?.blood && !boss.swordBloodHealed) {
      boss.swordBloodHealed = true;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * .08);
    }
    this.telegraphs = this.telegraphs.filter((hazard) => hazard.owner !== enemy.id || hazard.timer >= hazard.windup);
    this.announceLaw(enemy, '破定', '#ffe9b0');
    this.witness('break');
    inkSynth.playClash();
  }

  private activateSalvo(stats: CombatStats) {
    if (this.salvoUntil > this.formTime) return;
    this.swordIntentStacks = 0;
    this.salvoUntil = this.formTime + stats.form.sword.salvoSeconds;
    this.announceLaw(this.player, '万剑归宗', COMBAT_FORMS.flying_sword.color);
    this.formInk({ ...this.player, art: 'sweep', radius: 82, color: COMBAT_FORMS.flying_sword.color });
  }

  private pushEnemy(enemy: Enemy, origin: Vec2, force: number) {
    if (enemy.kind === 'boss') {
      this.strikePoise(enemy, 1);
      return;
    }
    const angle = combatAngle(origin, enemy);
    Object.assign(enemy, this.clampToArena({ x: enemy.x + Math.cos(angle) * force, y: enemy.y + Math.sin(angle) * force }));
  }

  private formAttack(stats: CombatStats, origin: Vec2, target: Enemy, scale = 1) {
    const { form } = stats;
    const beforeDamage = this.damageRolling;
    const main = origin === this.player;
    const angle = combatAngle(origin, target);
    const distance = Math.hypot(target.x - origin.x, target.y - origin.y);
    const power = stats.swordDamage * scale;
    const color = COMBAT_FORMS[form.id].color;
    switch (form.id) {
      case 'flying_sword': {
        if (!stats.swordCount && main) break;
        if (main && distance < SWORD_GUARD_DISTANCE && this.guardUntil <= this.formTime) {
          this.guardUntil = this.formTime + 1.25;
          this.formInk({ ...origin, art: 'sweep', color, radius: SWORD_GUARD_DISTANCE, arc: form.sword.guardArc, angle });
          for (const enemy of [...this.enemies.values()]) {
            if (!insideSweep(origin, enemy, angle, SWORD_GUARD_DISTANCE, form.sword.guardArc)) continue;
            const damage = power * form.sword.guardDamage * stats.critMult;
            this.hitWithSword(enemy, { damage, critDamage: damage, critCount: 1 }, stats);
            if (enemy.hp > 0) this.pushEnemy(enemy, origin, 40);
          }
        }
        if (this.enemies.size) this.fireSwords(stats, origin, target.hp > 0 ? target : this.findNearestEnemy(origin.x, origin.y)!, power, main && this.salvoUntil > this.formTime);
        break;
      }
      case 'heavy_melee': {
        const raging = this.bloodRage;
        const tone = raging ? '#f17467' : color;
        const radius = form.melee.radius * (raging ? 1.35 : 1);
        const crit = Math.random() < stats.critChance;
        const damage = power * Math.max(1, stats.swordCount ** .74) * (crit ? stats.critMult : 1);
        inkSynth.playSwordSwing();
        if (distance > MELEE_WAVE_DISTANCE || distance > radius + 27 + target.radius) {
          const { x, y } = origin;
          if (this.projectiles.length < MAX_SWORDS) this.projectiles.push({
            x, y, tailX: x, tailY: y, bendX: x, bendY: y, vx: Math.cos(angle) * 550, vy: Math.sin(angle) * 550,
            life: 1.65, damage: damage * .68, count: 1, critCount: Number(crit), critDamage: crit ? damage * .68 : 0,
            targetId: target.id, straight: true, crescent: tone, pierced: [], pierceLimit: 3,
          });
          break;
        }
        const quake = main && ++this.meleeSwings % 3 === 0;
        // Keep the sweep's actual reach consistent with the ink edge. The blade's tip reaches a retreating target.
        const tip = { x: origin.x + Math.cos(angle) * 27, y: origin.y + Math.sin(angle) * 27 };
        this.formInk({ ...tip, art: 'sweep', color: tone, radius, arc: form.melee.arc, angle });
        if (quake) this.formInk({ ...tip, art: 'quake', color: tone, radius: radius * 1.23 }, .43);
        let dealt = 0;
        for (const enemy of [...this.enemies.values()]) {
          if (!insideSweep(tip, enemy, angle, radius + enemy.radius, form.melee.arc) &&
              !(quake && distanceSquared(tip.x, tip.y, enemy.x, enemy.y) <= (radius * 1.23) ** 2)) continue;
          const before = enemy.hp;
          this.strikePoise(enemy, form.melee.poise * (quake ? 1.5 * form.melee.quakePoise : 1));
          this.hitWithSword(enemy, { damage, critCount: Number(crit), critDamage: crit ? damage : 0 }, stats);
          if (quake) this.damageEnemy(enemy, damage * .65, crit, 'true', tone, stats);
          dealt += before - enemy.hp;
        }
        if (dealt > 0 && main) {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp +
            Math.min(3 * this.playerMaxHp, dealt) * form.melee.leech * (raging ? 2.1 : 1));
          this.strikePause = this.reducedMotion ? 0 : quake ? .035 : .018;
          this.addShake(quake ? 5.6 : 2.6);
        }
        break;
      }
      case 'thunder_cast': {
        const strike = power * Math.max(1, stats.swordCount ** .72) * stats.thunderMult * .96;
        const struck = [target.id];
        this.formInk({ ...target, art: 'bolt', color, radius: 9 });
        if (main) this.formInk({ ...origin, art: 'chain', to: { x: target.x, y: target.y }, color, radius: 5 }, .28);
        this.formThunderHit(target, strike, stats, true);
        let previous = target;
        for (let hop = 0; hop < form.thunder.jumps; hop++) {
          const next = this.findNearestEnemy(previous.x, previous.y, struck);
          if (!next || distanceSquared(previous.x, previous.y, next.x, next.y) > 215 ** 2) break;
          this.formInk({ ...previous, art: 'chain', to: { x: next.x, y: next.y }, color, radius: 3 }, .29);
          this.formThunderHit(next, strike * .83 ** (hop + 1), stats);
          struck.push(next.id);
          previous = next;
        }
        if (struck.length === 1 && target.kind === 'boss') {
          for (let bounce = 0; bounce < form.thunder.returns && target.hp > 0; bounce++) {
            this.formInk({ x: target.x + (bounce ? 59 : -50), y: target.y - 36, art: 'chain', to: { ...target }, color, radius: 3 });
            this.formThunderHit(target, strike * .46, stats);
          }
        }
        if (main && distance < 88 && this.guardUntil <= this.formTime) {
          this.guardUntil = this.formTime + 1.5;
          this.formInk({ ...origin, art: 'quake', color, radius: 93 });
          for (const enemy of [...this.enemies.values()]) {
            if (distanceSquared(origin.x, origin.y, enemy.x, enemy.y) > 93 ** 2) continue;
            this.formThunderHit(enemy, strike * .44, stats);
            if (enemy.hp > 0) this.pushEnemy(enemy, origin, 34);
          }
        }
        this.playBattleThunder();
        break;
      }
      case 'venom_aura': {
        const awakened = this.venomAwakened(stats);
        const radius = form.venom.radius * (awakened ? 1.26 : 1);
        const tone = awakened ? '#b276dd' : color;
        const art = awakened ? 'dark_venom' : 'venom';
        const cloudRadius = radius * (main ? 1 : .73);
        const targetRadius = cloudRadius * .48;
        const distant = distance > cloudRadius + targetRadius + 18;
        const ringRadius = targetRadius * (distant ? .85 : 1);
        this.formInk({ ...origin, art, color: tone, radius: cloudRadius }, .58);
        this.formInk({ ...target, art, color: tone, radius: ringRadius }, .52);
        const toxin = this.venomPower(stats) * scale;
        for (const enemy of [...this.enemies.values()]) {
          const withinAura = distanceSquared(origin.x, origin.y, enemy.x, enemy.y) <= cloudRadius ** 2;
          if (!withinAura && distanceSquared(target.x, target.y, enemy.x, enemy.y) > ringRadius ** 2) continue;
          this.infect(enemy, 1);
          this.venomHit(enemy, toxin * .64 * (distant && !withinAura ? .72 : 1), stats, tone);
        }
        break;
      }
      case 'orbit_array': {
        // The natal weapon contributes a live, gilded hub to the same array.
        if (!main) break;
        const focused = this.arrayFocused;
        const beams = focused ? form.orbit.beams : 1;
        const damage = Math.max(power * Math.max(1, stats.swordCount ** .66) * .94, stats.caveLaserDps * .38);
        const lead = this.starsInOrbit.reduce((nearest, node) =>
          distanceSquared(node.x, node.y, target.x, target.y) < distanceSquared(nearest.x, nearest.y, target.x, target.y)
            ? node : nearest, this.starsInOrbit[0]);
        for (let i = 0; i < beams; i++) {
          const from = i ? this.starsInOrbit.find((node) => node !== lead)! : lead;
          const direction = combatAngle(from, target);
          const to = { x: from.x + 960 * Math.cos(direction), y: from.y + 960 * Math.sin(direction) };
          this.formInk({ ...from, art: 'beam', to, radius: focused ? 8 : 4, color }, .34);
          for (const enemy of [...this.enemies.values()]) {
            if (!beamTouches(from, to, enemy, enemy.radius + (focused ? 12 : 5))) continue;
            this.damageEnemy(enemy, damage * (focused ? form.orbit.focus : 1) * (i ? .72 : 1), false, 'true', color, stats);
          }
        }
        if (stats.caveLaserDps > 1 && this.laserTimer <= 0) {
          this.applyLeylineEchoes(target, stats.caveLaserDps * .45, stats);
        }
        break;
      }
    }
    if (this.damageRolling > beforeDamage) this.recordFormHit(form.id);
  }

  private formThunderHit(enemy: Enemy, damage: number, stats: CombatStats, primary = false) {
    const color = COMBAT_FORMS.thunder_cast.color;
    if (enemy.hp <= 0) return;
    enemy.shock = (enemy.shock ?? 0) + 1;
    const critical = Math.random() < stats.critChance;
    const impact = damage * (critical ? stats.critMult : 1);
    if (primary) this.hitWithSword(enemy, { damage: impact, critCount: Number(critical), critDamage: critical ? impact : 0 }, stats, 'true');
    else this.damageEnemy(enemy, impact, critical, 'true', color, stats);
    if (enemy.hp <= 0 || enemy.shock < 5) return;
    enemy.shock = 0;
    this.formInk({ ...enemy, art: 'bolt', color, radius: 13 }, .49);
    this.announceLaw(enemy, '九霄劫雷', color);
    this.strikePoise(enemy, 4.5);
    this.damageEnemy(enemy, damage * 2.6, true, 'true', '#f5dcff', stats);
    if (this.formTime - this.lastTribulation < 6) this.thunderCloudUntil = this.formTime + stats.form.thunder.cloudSeconds;
    this.lastTribulation = this.formTime;
  }

  private venomAwakened(stats: CombatStats) {
    return stats.form.venom.awakened || stats.toxicity >= VENOM_AWAKEN_TOXICITY;
  }

  private venomPower(stats: CombatStats, burst = false) {
    return (stats.swordDamage * Math.max(1, stats.swordCount ** .65) +
      (burst ? .38 : .32) * stats.swordDamage * hyperbolic(stats.toxicity, 220)) * stats.poisonMult;
  }

  private infect(enemy: Enemy, stacks: number, refresh = false) {
    const existing = enemy.venom && enemy.venom.until > this.formTime ? enemy.venom.stacks : 0;
    enemy.venom = { stacks: Math.min(6, refresh ? Math.max(3, existing, stacks) : existing + stacks), until: this.formTime + 3 };
  }

  private venomHit(enemy: Enemy, damage: number, stats: CombatStats, tone: string, depth = 0) {
    const before = enemy.hp;
    const crit = !!stats.gear?.poisonNest && Math.random() < stats.critChance;
    this.damageEnemy(enemy, damage * (crit ? stats.critMult : 1), crit, 'poison', tone, stats, depth);
    const conversion = stats.form.venom.shield + (this.venomAwakened(stats) ? .09 : 0);
    const cap = this.playerMaxHp * (stats.form.venom.shield ? .55 : .28);
    if (conversion && before > enemy.hp && this.starBattle.shield < cap) {
      this.starBattle.shield = Math.min(cap, this.starBattle.shield + (before - enemy.hp) * conversion);
    }
  }

  private burstVenom(enemy: Enemy, stats: CombatStats, depth: number) {
    this.callbacks.onDaoPoisonBurst?.();
    const toxin = enemy.venom!;
    const { venom } = stats.form;
    const awakened = this.venomAwakened(stats);
    const radius = venom.burstRadius * (awakened ? 1.26 : 1);
    const color = awakened ? '#b276dd' : COMBAT_FORMS.venom_aura.color;
    const damage = this.venomPower(stats, true) * (.38 + .24 * toxin.stacks) * venom.burstScale * .78 ** depth;
    this.formInk({ ...enemy, art: awakened ? 'dark_venom' : 'venom', color, radius }, .46);
    this.addShake(2.4);
    for (const other of [...this.enemies.values()]) {
      if (other.hp <= 0 || distanceSquared(other.x, other.y, enemy.x, enemy.y) > radius ** 2) continue;
      this.infect(other, Math.max(1, toxin.stacks - 1), venom.refresh);
      this.venomHit(other, damage, stats, color, depth + 1);
    }
  }

  private advanceForm(dt: number, stats: CombatStats) {
    const { form } = stats;
    if (form.id === 'orbit_array') {
      this.starsInOrbit = orbitNodes(this.player, this.formTime, form.orbit.count + Number(!!stats.natalSpirit), this.arrayFocused);
      if ((this.orbitPulse -= dt) <= 0) {
        this.orbitPulse = .18;
        for (const enemy of [...this.enemies.values()]) {
          if (this.starsInOrbit.some((node) => distanceSquared(node.x, node.y, enemy.x, enemy.y) <= (16 + enemy.radius) ** 2)) {
            this.damageEnemy(enemy, stats.swordDamage * .33, false, 'true', COMBAT_FORMS.orbit_array.color, stats);
          }
        }
      }
    } else if (this.starsInOrbit.length) this.starsInOrbit = [];
    if (form.id === 'thunder_cast' && this.thunderCloudUntil > this.formTime && (this.cloudPulse -= dt) <= 0) {
      this.cloudPulse = .55;
      const color = COMBAT_FORMS.thunder_cast.color;
      this.formInk({ x: this.player.x, y: this.player.y - 54, art: 'cloud', radius: 67, color }, .62);
      const target = this.findNearestEnemy(this.player.x, this.player.y);
      if (target && distanceSquared(target.x, target.y, this.player.x, this.player.y) < 290 ** 2) {
        this.formInk({ ...target, art: 'bolt', color, radius: 7 });
        this.formThunderHit(target, stats.swordDamage * stats.thunderMult * .85, stats);
      }
    }
    if (form.id === 'venom_aura' && (this.venomPulse -= dt) <= 0) {
      this.venomPulse = .44;
      const color = this.venomAwakened(stats) ? '#b276dd' : COMBAT_FORMS.venom_aura.color;
      const tick = this.venomPower(stats) * .18;
      for (const enemy of [...this.enemies.values()]) {
        if (enemy.venom && enemy.venom.until > this.formTime) this.venomHit(enemy, tick * enemy.venom.stacks, stats, color);
      }
    }
  }

  private fireSwords(stats: CombatStats, origin: Vec2, primary: Enemy, power: number, salvo: boolean): void {
    const count = salvo ? Math.min(16, stats.swordCount + 4) : origin === this.player ? stats.swordCount : 3;
    const pierce = Math.max(stats.form.sword.pierce + (salvo ? 3 : 0), this.gearBattle.dragon > 0 ? 3 : 0);
    inkSynth.playSwordSwing();
    for (let i = 0; i < count; i++) {
      const target = salvo || origin !== this.player ? primary : this.enemyAt(i % this.enemies.size)!;
      const red = this.gearBattle.redDash;
      this.gearBattle.redDash = false;
      const isCrit = red || Math.random() < stats.critChance;
      const damage = power * (salvo ? .50 : 1) * (red ? Math.max(3.5, stats.critMult) : isCrit ? stats.critMult : 1) * (1 + .32 * hyperbolic(this.talentKillStreak, 8));
      if (this.projectiles.length === MAX_SWORDS) {
        const index = this.projectiles.length - 1 - i;
        let existing = this.projectiles[index];
        for (let j = MAX_SWORDS - 1; j >= 0; j--) {
          const candidate = this.projectiles[j];
          if (candidate.targetId === target.id && candidate.life > .4) {
            existing = candidate;
            break;
          }
        }
        existing.damage += damage;
        existing.count += 1;
        if (isCrit) {
          existing.critCount += 1;
          existing.critDamage += damage;
        }
        continue;
      }
      const spread = (i - (count - 1) / 2) * (salvo ? .09 : .14);
      const angle = combatAngle(origin, target) + spread;
      const curvedAngle = angle + (salvo ? 0 : i % 2 ? .25 : -.25);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x = origin.x + cos * 18;
      const y = origin.y + sin * 18;
      this.projectiles.push({
        x, y, vx: Math.cos(curvedAngle) * 460, vy: Math.sin(curvedAngle) * 460, tailX: x, tailY: y, bendX: x, bendY: y,
        life: 1.6,
        damage, count: 1, critCount: isCrit ? 1 : 0, critDamage: isCrit ? damage : 0,
        targetId: target.id, pierced: pierce ? [] : undefined, pierceLimit: pierce, straight: salvo,
      });
    }
  }

  private hitWithSword(enemy: Enemy, sword: Pick<SwordProj, 'damage' | 'critCount' | 'critDamage'>, stats: CombatStats, kind: DamageKind = 'sword'): void {
    const hpBefore = enemy.hp;
    const critical = sword.critCount > 0;
    if (critical && kind === 'true') this.gainThunderIntent(enemy, Math.min(2, sword.critCount), stats);
    if (critical && stats.form.id === 'flying_sword' && this.salvoUntil <= this.formTime) {
      const threshold = Math.max(3, 8 - (stats.techCombat?.swordIntentDrop ?? 0));
      this.swordIntentStacks += Math.min(2, sword.critCount);
      if (this.swordIntentStacks >= threshold) this.activateSalvo(stats);
    }
    if (stats.style?.stormChance && Math.random() < stats.style.stormChance) {
      this.spawnThunder(enemy, sword.damage * .52, stats);
      this.spawnThunder(enemy, sword.damage * .52, stats);
    }
    if (stats.style?.plague || stats.style?.duskPoison) this.damageEnemy(enemy, sword.damage * .32 * stats.poisonMult, false, 'poison', '#a855f7', stats);
    this.damageEnemy(enemy, sword.damage, critical, kind, kind === 'true' ? COMBAT_FORMS.thunder_cast.color : critical ? '#e5b95c' : '#4fd1c5',
      stats, 0, this.controlMode === 'manual_kite' && this.formTime - this.lastManualSteer <= .8);
    const redCrit = stats.laws.redCrit;
    if (redCrit) {
      for (let i = 0; i < Math.min(2, sword.critCount); i++) {
        if (Math.random() >= redCrit.chance) continue;
        const echo = enemy.hp > 0 ? enemy : this.findNearestEnemy(enemy.x, enemy.y);
        if (echo) {
          this.announceLaw(echo, '天道红暴', '#ff9069');
          const before = this.damageRolling;
          this.damageEnemy(echo, sword.critDamage / sword.critCount * redCrit.damage, true, 'sword', '#ff9069', stats);
          if (this.damageRolling > before) this.witnessLaw('double_pupil');
        }
      }
    }
    const gear = stats.gear;
    if (gear) {

      if (this.gearBattle.echo > 0) {
        this.damageEnemy(enemy, this.gearBattle.echo, false, 'true', '#a0eadf', stats);
        this.gearBattle.echo = 0;
      }
      if (gear.echoCrit && sword.critCount) this.gearBattle.echo = sword.critDamage * .35;
      if (gear.openingEcho && this.gearBattle.firstEcho) {
        this.gearBattle.firstEcho = false;
        this.damageEnemy(enemy, sword.damage * gear.openingEcho, false, 'true', '#edbd73', stats);
      }
      const burn = gear.burn + (gear.fireLotus && sword.critCount ? .48 : 0);
      if (burn) this.damageEnemy(enemy, sword.damage * burn, false, 'true', '#f17842', stats);
      if (gear.toxin || gear.armorToxin) {
        if (gear.armorToxin) enemy.erosion = 4;
        this.damageEnemy(enemy, sword.damage * (gear.toxin + .15 * Number(gear.armorToxin)) * stats.poisonMult, false, 'poison', '#c084fc', stats);
      }
      if (gear.siphon) this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.min(sword.damage, this.playerMaxHp) * gear.siphon);
      if (gear.spiritOnHit || (gear.toxinFocus && (gear.toxin || stats.toxicity > 0))) this.ultimateCharge = Math.min(100, this.ultimateCharge + 2);
      const execution = Math.max(gear.execution, stats.singularities?.swordExecution ?? 0);
      const boss = this.bosses.get(enemy.id);
      if (execution && (!boss || boss.enraged && (!this.firstBoss || boss.activeAfterPhase)) &&
        enemy.hp < enemy.maxHp * execution) this.damageEnemy(enemy, enemy.maxHp, false, 'true', '#edbd73', stats);
    }
    const stars = stats.stars;
    if (stars?.firstStrike && stars.firstStrike > 1 && this.constellationFirstStrike && enemy.hp > 0) {
      const before = this.damageRolling;
      this.damageEnemy(enemy, sword.damage * (stars.firstStrike - 1), false, 'true', '#ff9069', stats);
      if (this.damageRolling > before) {
        this.constellationFirstStrike = false;
        this.witness('star');
      }
    }
    if (stars?.burn && enemy.hp > 0) {
      const before = this.damageRolling;
      this.damageEnemy(enemy, sword.damage * stars.burn, false, 'true', '#f17842', stats);
      if (this.damageRolling > before) this.witness('star');
    }
    if (stars?.leech && this.playerHp < this.playerMaxHp) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.min(sword.damage, this.playerMaxHp) * stars.leech);
      this.witness('star');
    }
    if (sword.critCount && stars?.lightning) {
      const before = this.damageRolling;
      const nearby = this.findNearestEnemy(enemy.x, enemy.y);
      this.spawnThunder(enemy, stats.swordDamage * .7, stats);
      if (nearby && nearby !== enemy) this.spawnThunder(nearby, stats.swordDamage * .7, stats);
      if (this.damageRolling > before) this.witness('star');
    }
    if (sword.critCount && stars?.redCrit) this.damageEnemy(enemy, sword.critDamage * .48, true, 'true', '#ff9069', stats);
    if (stats.swordTrueFraction > 0) this.damageEnemy(enemy, sword.damage * stats.swordTrueFraction, false, 'true', '#f4deaf', stats);
    if (stats.toxicity > 5 && stats.poisonMult > 1.05) {
      this.damageEnemy(enemy, sword.damage * .25 * (stats.poisonMult - 1), false, 'poison', '#c084fc', stats);
    }
    for (let i = 0; i < Math.min(2, sword.critCount); i++) {
      if (stats.talents.redCrit && Math.random() < .22) {
        const target = enemy.hp > 0 ? enemy : this.findNearestEnemy(enemy.x, enemy.y);
        if (target) {
          this.announceLaw(target, '赤锋红暴', '#ff9069');
          this.damageEnemy(target, sword.critDamage / sword.critCount * .85, true, 'sword', '#ff9069', stats);
        }
      }
      if (stats.talents.infiniteSword && Math.random() < .30) {
        const target = enemy.hp > 0 ? enemy : this.findNearestEnemy(enemy.x, enemy.y);
        if (target) {
          this.announceLaw(target, '双剑齐鸣', '#bff9dd');
          this.damageEnemy(target, sword.critDamage / sword.critCount * .75, true, 'sword', '#bff9dd', stats);
        }
      }
      if (stats.triggers.has('crit_spawn_thunder')) this.spawnThunder(enemy, stats.swordDamage * 1.5, stats);
      for (let strike = 0; strike < (stats.style?.thunderChains ?? 0); strike++) this.spawnThunder(enemy, stats.swordDamage, stats);
      if (stats.triggers.has('inscribed_thunder')) this.spawnThunder(enemy, stats.swordDamage * .85, stats);
      if (stats.triggers.has('crit_void_sword') && ++this.critStreak % 5 === 0) {
        const target = enemy.hp > 0 ? enemy : this.findNearestEnemy(enemy.x, enemy.y);
        if (target) {
          this.addEffect({ kind: 'sword_rain', x: target.x, y: target.y, radius: 80, life: .28, maxLife: .28 });
          this.damageEnemy(target, stats.swordDamage * 3.3, true, 'true', '#bff9dd', stats);
          if (redCrit) this.spawnThunder(target, stats.swordDamage * redCrit.shadowThunder, stats);
        }
      }
    }
    if (enemy.hp < hpBefore && stats.form.id === 'flying_sword') this.recordFormHit(stats.form.id);
  }

  private spawnThunder(target: Enemy, damage: number, stats: CombatStats): void {
    this.thunderFeedback(target, 2.8);
    const struck = target.hp > 0 ? target : this.findNearestEnemy(target.x, target.y);
    if (struck) {
      const before = this.damageRolling;
      this.damageEnemy(struck, damage * stats.thunderMult, false, 'true', '#93c5fd', stats);
      if (this.damageRolling > before) this.witness('thunder');
    }
    if (stats.gear?.thunderTribulation && this.gearBattle.tribulation()) {
      this.damageArea(target, 170, 8, stats.swordDamage * stats.thunderMult * 1.8, false, 'true', '#c4b5fd', stats);
    }

    if (stats.triggers.has('thunder_gain_sword_intent')) {
      this.masteryAcc += .4;
      this.gainThunderIntent(target, 1, stats);
    }
  }

  private gainThunderIntent(target: Enemy, amount: number, stats: CombatStats) {
    this.swordIntentStacks += amount;
    const threshold = Math.max(3, (stats.talents.swordApex ? 5 : 8) - (stats.techCombat?.swordIntentDrop ?? 0));
    if (this.swordIntentStacks < threshold || !stats.triggers.has('intent_release_sword_rain')) return;
    if (stats.form.id === 'flying_sword') this.activateSalvo(stats);
    this.swordIntentStacks = 0;
    this.masteryAcc += 2.5;
    this.addEffect({ kind: 'sword_rain', x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, life: .46, maxLife: .46 });
    this.addShake(4);
    this.playBattleThunder();
    this.damageArea(target, Infinity, Infinity, stats.swordDamage * 2.8 * (1 + .32 * hyperbolic(this.talentKillStreak, 8)), true, 'true', '#4fd1c5', stats);
    if (stats.talents.infiniteSword) this.callbacks.onTalentSwordRain?.(30 + 6 * this.wave, 5 + Math.floor(this.wave / 5));
  }

  private addShake(strength: number): void {
    if (this.screenShake && !this.quiet) this.shake = Math.max(this.shake, strength);
  }

  private addEffect(effect: VisualEffect): void {
    if (this.effects.length >= MAX_EFFECTS) {
      const index = this.effects.findIndex((other) => other.kind === effect.kind
        && distanceSquared(other.x, other.y, effect.x, effect.y) < 24 ** 2);
      this.effects.splice(Math.max(0, index), 1);
    }
    this.effects.push(effect);
  }

  private applyLeylineEchoes(target: Enemy, damage: number, stats: CombatStats): void {
    this.laserTimer = .45;
    if (stats.gear?.starChain) {
      let links = 0;
      for (const enemy of this.enemies.values()) {
        if (target === enemy || distanceSquared(target.x, target.y, enemy.x, enemy.y) > 170 ** 2) continue;
        this.damageEnemy(enemy, damage * .7, false, 'true', '#d5b0ff', stats);
        if (++links === 3) break;
      }
    }
    const echoScale = stats.laws.laserEcho;
    if (echoScale) {
      const echo = this.findNearestEnemy(target.x, target.y, [target.id]);
      if (echo) {
        const before = this.damageRolling;
        this.castBeam(echo, damage * echoScale, stats, target, '#8ce8bf');
        if (this.damageRolling > before) {
          this.announceLaw(echo, '星轨回响', '#8ce8bf');
          this.witnessLaw('astral_echo');
        }
      }
    }
    if (stats.triggers.has('cave_overload') && ++this.laserShots % (stats.style?.earthStars ? 2 : 3) === 0) {
      this.addEffect({ kind: 'ultimate_ring', x: target.x, y: target.y, radius: 110, life: .36, maxLife: .36 });
      this.addShake(4);
      this.damageArea(target, 110, Infinity, damage * 3.1, true, 'true', '#f3d480', stats);
    }
  }

  private castBeam(target: Enemy, damage: number, stats: CombatStats, source = this.player, color = '#e5b95c'): void {
    const before = this.damageRolling;
    this.addEffect({ kind: 'laser_beam', x: source.x, y: source.y, tx: target.x, ty: target.y, tone: color, life: .18, maxLife: .18 });
    this.damageEnemy(target, damage, false, 'true', color, stats);
    if (this.damageRolling > before) this.witness('beam');
  }

  private announceLaw(point: Vec2, text: string, color: string): void {
    if (this.floatingNums.some((value) => value.text === text)) return;
    if (this.floatingNums.length >= this.labelLimit) this.floatingNums.shift();
    this.floatingNums.push({ x: point.x, y: point.y - 30, vy: -28, text, color, font: '600 16px serif', life: .8 });
  }

  private thunderFeedback(point: Vec2, strength: number): void {
    this.addEffect({ kind: 'thunder', x: point.x, y: point.y, life: 0.26, maxLife: 0.26 });
    this.addShake(strength);
    this.playBattleThunder();
  }

  private playBattleThunder(): void {
    if (this.soundCooldown === 0) {
      inkSynth.playThunder();
      this.soundCooldown = 0.2;
    }
  }

  private witness(moment: DaoCombatMoment) {
    if (moment !== 'break' && this.daoMoments.has(moment)) return;
    this.daoMoments.add(moment);
    this.callbacks.onDaoMoment?.(moment);
  }

  private witnessLaw(id: string) {
    if (this.lawWitnesses.has(id)) return;
    this.lawWitnesses.add(id);
    this.callbacks.onLawWitness?.(id);
  }

  private recordFormHit(form: DerivedStats['combatForm']['id']) {
    if (this.witnessedForms.has(form)) return;
    this.witnessedForms.add(form);
    this.callbacks.onDaoForm?.(form);
  }

  private damageEnemy(
    enemy: Enemy,
    rawDmg: number,
    isCrit: boolean,
    kind: DamageKind,
    color: string,
    stats: CombatStats,
    chainDepth = 0,
    active = false,
  ): void {
    if (enemy.hp <= 0) return;
    const boss = this.bosses.get(enemy.id);
    if (boss && boss.phaseGuard > 0) return;
    const basePierce = (1 - (stats.style?.affixPierce ?? 0)) * (1 - this.medicine.pierce);
    const lawWardBreak = 1 - (1 - (stats.laws.towerWardBreak ?? 0)) * basePierce;
    const existingWardBreak = kind === 'sword' && stats.form.id === 'heavy_melee' && stats.style?.heavySword
      ? 1 : 1 - (1 - lawWardBreak) * (kind === 'sword' && stats.talents.redCrit ? .70 : 1);
    const swordWard = boss && this.formTime < (boss.swordWardUntil ?? 0) ? stats.swordDao?.wardBreak ?? 0 : 0;
    const wardBreak = Math.max(existingWardBreak, swordWard);
    const localDamage = kind === 'sword' && enemy.kind !== 'boss' ? rawDmg * TOWER_BEASTS[enemy.kind].swordFactor : rawDmg;
    const firstHit = boss?.firstHit ? stats.style?.openingStrike ?? 1 : 1;
    const erosion = enemy.erosion ? 1.35 : 1;
    const hunter = boss ? 1 + (stats.style?.affixHunter ?? 0) + (stats.gear?.spiritHunter ?? 0) : 1;
    const wardedDamage = damageInSegment(this.segment, localDamage * firstHit * erosion * hunter, enemy.maxHp, kind, boss && this.controlMode === 'manual_kite' ? 1 - (1 - wardBreak) * this.bossInsight.resistance : wardBreak);
    const floor = boss && !boss.enraged ? enemy.maxHp * (boss.introLeft > 0 ? .51 : .5)
      : boss && this.firstBoss && this.controlMode === 'manual_kite' && !this.bossInput ? 1 : 0;
    const appliedDamage = Math.min(enemy.hp - floor, wardedDamage);
    if (appliedDamage <= 0) return;
    if (boss) {
      boss.firstHit = false;
      if (active && boss.enraged) boss.activeAfterPhase = true;
      if (active && stats.techCombat?.swordApexBranch === 'a' && color === '#e5b95c' && kind === 'true')
        this.strikePoise(enemy, 2 * stats.techCombat.apexRelease, stats, true);
      if (active && stats.swordDao && this.formTime - (boss.swordPulseAt ?? -Infinity) >= .65 &&
        (stats.swordDao.breaker || stats.swordDao.poiseShare > 0 || stats.swordDao.blood)) {
        boss.swordPulseAt = this.formTime;
        this.strikePoise(enemy, stats.swordDao.breaker ? 3 : 1, stats, true);
      }
    }
    const baseWard = kind === 'sword' && stats.form.id === 'heavy_melee' && stats.style?.heavySword
      ? 1 : 1 - basePierce * (kind === 'sword' && stats.talents.redCrit ? .70 : 1);
    if (stats.laws.towerWardBreak && wardedDamage >
      damageInSegment(this.segment, localDamage * firstHit * erosion * hunter, enemy.maxHp, kind, baseWard)) {
      this.announceLaw(enemy, '破壁真言', '#e9c1fe');
      this.witnessLaw('wall_word');
    }

    if (isCrit) {
      this.addShake(1.9);
      if (kind === 'sword' && this.soundCooldown === 0) {
        inkSynth.playCrit();
        this.soundCooldown = 0.14;
      }
    }
    this.damageRolling += appliedDamage;
    this.callbacks.onEnemyDamage?.(appliedDamage, !!boss, kind);
    enemy.hp -= appliedDamage;
    if (stats.stars?.formationPower || kind === 'sword' && stats.stars?.swordRhythm) this.witness('star');
    if (kind === 'sword' || kind === 'poison') this.witness(kind);
    if (stats.form.id === 'thunder_cast' && kind === 'true' && color === COMBAT_FORMS.thunder_cast.color) this.witness('thunder');
    enemy.hitFlash = this.quiet ? 0 : 0.09;

    this.showDamage(enemy, appliedDamage, isCrit, color);
    if (boss && !boss.enraged && boss.introLeft === 0 && enemy.hp <= enemy.maxHp * .5) this.enrageBoss(boss);
    if (enemy.hp <= 0) this.handleEnemyKilled(enemy, stats, chainDepth);
  }

  private markBossInput() {
    if (this.controlMode !== 'manual_kite' || this.bossInput) return;
    this.bossInput = true;
    this.swordIntentStacks += this.bossIntentPending;
  }

  private spendBossIntent() {
    if (!this.bossIntentPending || !this.bossInput) return;
    const stacks = this.bossIntentPending;
    this.bossIntentPending = 0;
    this.callbacks.onSpendBossIntent?.(stacks);
  }

  private enrageBoss(boss: TowerBoss): void {
    boss.enraged = true;
    boss.swordWardUntil = 0;
    boss.phaseGuard = this.firstBoss ? 1.75 : BOSS_PHASE_GUARD;
    boss.casts = 0;
    boss.enemy.telegraphCooldown = .28;
    prune(this.telegraphs, (hazard) => hazard.owner !== boss.enemy.id || (hazard.timer >= hazard.windup && hazard.kind !== 'charge'));
    this.announceLaw(boss.enemy, '妖相暴走', '#ffad78');
    this.addShake(4);
    this.emitHud();
  }

  private showDamage(enemy: Enemy, damage: number, critical: boolean, color: string): void {
    const recent = this.floatingNums.find((number) => number.enemyId === enemy.id
      && number.life >= DAMAGE_NUMBER_LIFE - DAMAGE_MERGE_WINDOW);
    if (recent) {
      recent.damage = (recent.damage ?? 0) + damage;
      if (critical) {
        recent.font = '600 16px serif';
        recent.color = color;
        recent.critical = true;
      }
      recent.metrics = undefined;
      recent.text = `${recent.critical ? '暴 ' : ''}${Math.floor(recent.damage)}`;
      return;
    }
    if (this.floatingNums.length >= this.labelLimit) return;
    this.floatingNums.push({
      x: enemy.x + (enemy.id % 3 - 1) * 6,
      y: enemy.y - enemy.radius, vy: -36, color, damage, critical,
      text: `${critical ? '暴 ' : ''}${Math.floor(damage)}`,
      font: critical ? '600 16px serif' : '600 12px serif',
      life: DAMAGE_NUMBER_LIFE, enemyId: enemy.id,
    });
  }

  private damageArea(
    point: Vec2, radius: number, limit: number, damage: number, critical: boolean,
    kind: DamageKind, color: string, stats: CombatStats, chainDepth = 0, active = false,
  ): void {
    const reach = radius ** 2;
    // Each chain keeps its own target snapshot so a nested nova cannot extend the parent hit limit.
    const targets = this.areaTargets[chainDepth];
    for (const enemy of this.enemies.values()) {
      if (distanceSquared(point.x, point.y, enemy.x, enemy.y) > reach) continue;
      targets.push(enemy);
      if (--limit === 0) break;
    }
    for (const enemy of targets) this.damageEnemy(enemy, damage, critical, kind, color, stats, chainDepth, active);
    targets.length = 0;
  }

  private handleEnemyKilled(enemy: Enemy, stats: CombatStats, chainDepth: number): void {
    if (!this.enemies.delete(enemy.id)) return;
    const isBoss = enemy.kind === 'boss';
    if (!enemy.summoned) { this.witness('kill'); this.witness('loot'); }
    if (isBoss) {
      this.bosses.delete(enemy.id);
      prune(this.telegraphs, (hazard) => hazard.owner !== enemy.id);
      if (this.bosses.size === 0) {
        // Retaliation can defeat the boss while the current shot list is being compacted.
        this.enemyShots = [];
        this.spendBossIntent();
        this.callbacks.onBossDefeat?.(this.wave, this.controlMode === 'manual_kite', this.bossBreaks === 3);
      }
    }
    if (enemy.kind === 'brood') {
      const count = 2 + enemy.id % 2;
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count;
        this.spawnEnemy('mite', { x: enemy.x + 16 * Math.cos(angle), y: enemy.y + 16 * Math.sin(angle) }, true);
      }
    }
    this.kills += 1;
    if (!enemy.summoned && stats.gear?.stoneRain) this.runLoot.spiritStones += 2 + Math.floor(this.wave / 4);
    if (!enemy.summoned && stats.gear?.killShield) this.starBattle.shield = Math.min(this.playerMaxHp * .32, this.starBattle.shield + this.playerMaxHp * .025);
    if (stats.talents.killStreak && !enemy.summoned) {
      this.talentKillStreak = Math.min(12, this.talentKillStreak + 1);
      this.talentKillTimer = 5;
    }
    const ink = this.quiet ? 0 : powerProfile().ink;
    const burstCount = Math.floor(ink * (isBoss ? 18 : enemy.kind === 'mite' ? 4 : 9));
    for (let i = 0; i < burstCount && this.particles.length < MAX_INK_PARTICLES * ink; i++) {
      const angle = (i * 2.39996 + enemy.id) % (Math.PI * 2);
      const speed = 31 + (i % 5) * 19;
      const life = 0.42 + (i % 7) * 0.052;
      const tone = i % 4 ? 'ink' : isBoss ? 'ember' : 'ash';
      this.particles.push({
        x: enemy.x, y: enemy.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: 2 + i % 6, growth: 5 + i % 4, life, maxLife: life, tone,
      });
    }
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (isBoss ? 30 : enemy.summoned ? 2 : 6));

    if (!enemy.summoned) {
      const stoneDrop = Math.floor((isBoss ? 35 + this.wave * 9 : 5 + this.wave * 1.8) * stats.dropRate);
      this.orbs.push({ x: enemy.x, y: enemy.y, kind: 'stone', value: stoneDrop });
      if (isBoss || Math.random() < Math.min(.75, .24 * stats.dropRate)) {
        const herb = this.herbDrops[Math.floor(Math.random() * this.herbDrops.length)];
        const position = { x: enemy.x + 8, y: enemy.y - 6 };
        this.orbs.push(this.allowHerbs ? { ...position, kind: 'herb', value: 1, herbId: herb.id }
          : { ...position, kind: 'stone', value: convertBlockedLootToStones('herb', 1, this.wave) });
      }
    }
    if (!stats.swordDao?.blood && stats.style?.leech) this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * (stats.style.frenzy ? .025 : .013));
    if (!stats.swordDao?.blood && stats.triggers.has('combat_leech')) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + (isBoss ? 6 : enemy.summoned ? .5 : 1.5));
    }

    if (stats.form.id === 'venom_aura' && enemy.venom && enemy.venom.until > this.formTime && chainDepth < MAX_CHAIN_DEPTH) {
      this.burstVenom(enemy, stats, chainDepth);
    }

    // 触发器：击杀毒爆传染！
    const toxicity = stats.toxicity;
    if ((!enemy.venom || stats.form.id !== 'venom_aura') && (stats.style?.plague || (toxicity > 10 && stats.triggers.has('poison_explode_spread'))) && chainDepth < MAX_CHAIN_DEPTH) {
      const mastery = stats.style?.plague || stats.triggers.has('poison_chain_mastery');
      const radius = mastery ? 132 : 96;
      const novaDmg = (stats.swordDamage + effectiveToxicity(toxicity, stats.laws.toxinThreshold) * .7 * stats.talents.spiritOutputMultiplier)
        * stats.poisonMult * Math.pow(.81, chainDepth);
      this.addShake(3.2);
      this.addEffect({
        kind: 'poison_nova',
        x: enemy.x,
        y: enemy.y,
        radius,
        life: 0.32,
        maxLife: 0.32,
      });
      const channel = stats.laws.novaCharge;
      if (channel && Math.random() < channel.chance && this.ultimateCharge < 100) {
        this.ultimateCharge = Math.min(100, this.ultimateCharge + channel.amount);
        this.announceLaw(enemy, '逆毒化道', '#d9affb');
        this.witnessLaw('reverse_venom');
      }
      this.damageArea(enemy, radius, mastery ? 4 : 2, novaDmg, false, 'poison', '#c084fc', stats, chainDepth + 1);
      if (stats.talents.baneTalent) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * .025);
        const target = chainDepth === 0 ? this.findNearestEnemy(enemy.x, enemy.y) : null;
        if (target) {
          this.thunderFeedback(target, 2);
          this.damageEnemy(target, (novaDmg * .32) * stats.thunderMult, false, 'true', '#c084fc', stats, chainDepth + 1);
        }
      }
    }
    if (isBoss) this.emitHud();
  }

  private damagePlayer(amount: number, stats: CombatStats, cause = '近身碰撞'): void {
    this.cause = cause;
    const danger = this.segment.abyss?.threat.danger ?? 1;
    const nearest = stats.form.id === 'heavy_melee' ? this.findNearestEnemy(this.player.x, this.player.y) : null;
    const near = nearest && distanceSquared(nearest.x, nearest.y, this.player.x, this.player.y) <= MELEE_WAVE_DISTANCE ** 2;
    const orbitWard = stats.form.id === 'orbit_array' ? this.arrayFocused ? .73 : .88 : 1;
    const damage = amount * this.enemyAttack * danger * (1 + .55 * hyperbolic(Math.max(0, this.wave - 12), 70)) * orbitWard *
      (1 - stats.damageReduction) * (near ? 1 - stats.form.melee.guard : 1);
    if (damage >= this.playerMaxHp * .13) this.woundedUntil = this.formTime + 3;
    const absorbed = this.starBattle.absorb(damage);
    if (damage > 0) this.witness('guard');
    if (absorbed) inkSynth.playClash();
    this.playerHp = Math.max(0, this.playerHp - damage + absorbed);
    const retaliation = (absorbed ? (stats.gear?.shieldBurst ? 1.95 : stats.stars?.shieldFraction ? .65 : 0) : 0) + (stats.gear?.retaliation ?? 0);
    if (absorbed && stats.stars?.shieldFraction) {
      for (const enemy of this.enemies.values()) {
        const dx = enemy.x - this.player.x;
        const dy = enemy.y - this.player.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > 155) continue;
        Object.assign(enemy, this.clampToArena({ x: enemy.x + 20 * dx / distance, y: enemy.y + 20 * dy / distance }));
      }
    }
    if (retaliation) this.damageArea(this.player, 155, 5, stats.swordDamage * retaliation, false, 'true', '#4fd1c5', stats);
    if (stats.gear?.shieldBurst && absorbed && !this.starBattle.shield) this.damageArea(this.player, Infinity, Infinity, stats.swordDamage * 2, false, 'true', '#e5b95c', stats);
    this.invulnTimer = 0.45;
    this.addShake(2.8);
    if (this.playerHp > 0 && stats.style?.rebound) {
      this.damageArea(this.player, 145, 4, stats.swordDamage * stats.style.rebound, false, 'true', '#e5b95c', stats);
    }
    if (this.playerHp <= 0 && this.medicine.revive && !this.savedByPill) {
      this.savedByPill = true;
      this.playerHp = this.playerMaxHp * this.medicine.revive;
      this.announceLaw(this.player, '替死玉露', '#4fd1c5');
    }
    if (this.playerHp <= 0 && stats.talents.bodyApex && !this.bodyApexUsed) {
      this.bodyApexUsed = true;
      this.playerHp = this.playerMaxHp * .30;
      this.announceLaw(this.player, '龙象护命', '#e5b95c');
    }
    if (this.playerHp <= 0) {
      const cost = stats.laws.lifeGuardCharge;
      if (cost && !this.lifeGuardUsed && this.ultimateCharge >= cost) {
        this.lifeGuardUsed = true;
        this.ultimateCharge -= cost;
        this.playerHp = 1;
        this.addEffect({ kind: 'ultimate_ring', ...this.player, radius: 55, life: .45, maxLife: .45 });
        this.announceLaw(this.player, '玄都护命', '#b3e8d5');
        this.witnessLaw('life_guard');
      } else this.stopRun();
    }
  }

  private findNearestEnemy(x: number, y: number, excluded?: readonly number[]): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies.values()) {
      if (excluded?.includes(e.id)) continue;
      const d = distanceSquared(e.x, e.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private collectOrb(orb: DropOrb, nearby = true): void {
    if (orb.kind === 'stone') this.runLoot.spiritStones += nearby ? orb.value : Math.ceil(orb.value * .65);
    if (orb.herbId) this.runLoot.herbs[orb.herbId] = (this.runLoot.herbs[orb.herbId] ?? 0) + orb.value;
    if (nearby) this.ultimateCharge = Math.min(100, this.ultimateCharge + 4);
  }

  private emitHud(): void {
    const bosses = [...this.bosses.values()].map((boss) => ({
      ...boss.identity, health: Math.ceil(boss.enemy.hp / boss.enemy.maxHp * 100),
      enraged: boss.enraged, entering: boss.introLeft > 0,
    }));
    this.callbacks.onHudUpdate({
      running: this.running,
      pausedForBoon: this.pausedForBoon,
      realmId: 'tower',
      wave: this.wave,
      maxWaveReachedInRun: this.maxWaveReached,
      reachedWorldLimit: this.reachedWorldLimit,
      specialFloor: this.specialFloor,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: Math.ceil(this.playerMaxHp),
      ultimateCharge: Math.floor(this.ultimateCharge),
      swordIntentStacks: this.swordIntentStacks,
      kills: this.kills,
      dpsEstimate: this.dpsEstimate,
      controlMode: this.controlMode,
      activeBoons: [...this.activeBoons],
      pendingBoonChoices: [...this.pendingBoonChoices],
      openingPicksLeft: this.openingPicksLeft,
      autoBoonId: this.isChoosing() && this.controlMode === 'auto_pilot' ? this.bestAutoBoon()?.boon.id : undefined,
      boonRerollsLeft: !this.pausedForBoon || this.encounter || !this.hasRerollChoice
        ? 0 : Math.max(0, this.rerollsAllowed - this.rerollsUsed),
      boss: bosses[0] ?? null, bosses,
      encounter: this.encounter,
      towerEvent: this.towerEvent,
      encounterOutcome: this.encounterOutcome,
      autoChoiceTimeLeft: this.isChoosing() && this.controlMode === 'auto_pilot' ? this.autoChoiceTimeLeft : null,
      runLoot: {
        spiritStones: this.runLoot.spiritStones,
        herbs: { ...this.runLoot.herbs },
        newCodexIds: [...this.runLoot.newCodexIds],
      },
    });
  }

  private render(timeSec: number): void {
    if (document.hidden || this.suspended || this.destroyed) return;
    const ctx = this.ctx;
    const { view, pixelScale: scale } = this;
    view.transform(ctx, scale);
    ctx.drawImage(this.arenaImage(this.segment.biome), 0, 0);
    if (!this.running) return;
    if (getPowerMode() === 'rich' && !this.reducedMotion) drawArenaDrift(ctx, this.segment.biome, timeSec, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.save();
    if (this.shake > 0 && this.screenShake && !this.quiet) {
      ctx.translate(Math.sin(timeSec * 94) * this.shake, Math.cos(timeSec * 81) * this.shake * 0.62);
    }
    for (const hazard of this.telegraphs) drawHazard(ctx, hazard);
    drawInkParticles(ctx, this.particles);

    // 3. 掉落灵珠
    for (const o of this.orbs) {
      ctx.fillStyle = o.kind === 'stone' ? '#e5b95c' : '#4ade80';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const enemy of this.enemies.values()) {
      const facing = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
      drawEnemy(ctx, enemy, facing, this.bosses.get(enemy.id)?.enraged ?? false, view.portrait);
    }
    drawEnemyShots(ctx, this.enemyShots);

    if (this.cursorTarget && this.controlMode === 'manual_kite' && this.running) {
      const { x, y } = this.clampToArena(this.cursorTarget);
      ctx.strokeStyle = '#8ee5cd90';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#dcfff0';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.save();
    if (view.portrait) { ctx.translate(0, ARENA_HEIGHT); ctx.rotate(-Math.PI / 2); }
    const turn = view.portrait ? Math.PI / 2 : 0;
    for (const trail of this.playerTrail) drawWanderer(ctx, view.project(trail), trail.facing + turn, trail.life * 0.64, false, this.robeStyle, .8, timeSec);
    drawWanderer(ctx, view.project(this.player), this.facing + turn, 1, !this.quiet && this.invulnTimer > 0, this.robeStyle, this.quiet ? 0 : .65, this.quiet ? 0 : timeSec);
    const chief = this.statsCache?.stats.chief;
    if (chief) {
      drawWanderer(ctx, view.project({ x: this.player.x - 25, y: this.player.y + 21 }), this.facing + turn, .62, false,
        chief.style === 'thunder' ? 'thunder' : 'sword', 0, 0, .86);
    }
    if (this.statsCache?.stats.natalSpirit && this.statsCache.stats.form.id !== 'orbit_array') {
      drawWanderer(ctx, view.project(this.spiritPosition()), this.facing + turn,
        .66, false, 'spirit', 0, 0, .85);
    }
    ctx.restore();
    if (this.starsInOrbit.length) drawOrbitArray(ctx, this.player, this.starsInOrbit, this.arrayFocused, !!this.statsCache?.stats.natalSpirit);
    for (const projectile of this.projectiles) {
      if (projectile.crescent) drawFormInk(ctx, { ...projectile, art: 'crescent', radius: 31,
        color: projectile.crescent, angle: Math.atan2(projectile.vy, projectile.vx), arc: 2.3 }, .94);
      else drawSword(ctx, projectile);
    }

    // 7. 流派连锁特效（雷劫、毒爆、灵脉激光、万剑归宗、老祖大招）
    for (const ef of this.effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.globalAlpha = alpha;
      if (ef.ink) {
        ctx.globalAlpha = 1;
        drawFormInk(ctx, ef.ink, alpha);
      } else if (ef.kind === 'thunder') {
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ef.x + 32, Math.max(0, ef.y - 200));
        ctx.lineTo(ef.x - 20, ef.y * 0.62);
        ctx.lineTo(ef.x + 11, ef.y * 0.72);
        ctx.lineTo(ef.x - 8, ef.y * 0.89);
        ctx.lineTo(ef.x, ef.y);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#fff3da';
        ctx.stroke();
      } else if (ef.kind === 'poison_nova') {
        ctx.fillStyle = '#a855f740';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.radius ?? 90) * (1.15 - alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ef.kind === 'laser_beam' && ef.tx !== undefined && ef.ty !== undefined) {
        ctx.strokeStyle = ef.tone ?? '#e5b95c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.tx, ef.ty);
        ctx.stroke();
      } else if (ef.kind === 'ultimate_ring') {
        ctx.strokeStyle = '#e5b95c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.radius ?? 100) * (1 - alpha * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'sword_rain') {
        ctx.strokeStyle = '#b2f2de';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 18; i++) {
          const x = ef.radius ? ef.x + (i * 29 % 90) - 45 : (i * 137) % ARENA_WIDTH;
          const y = ef.radius ? ef.y + (i * 19 % 80) - 52 * alpha : (i * 211 + (1 - alpha) * 310) % ARENA_HEIGHT;
          ctx.moveTo(x + (ef.radius ? 18 : 52), y - (ef.radius ? 36 : 114));
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const hazard of this.telegraphs) drawHazardLabel(ctx, hazard, view.width, view.height, view.project(hazard.origin));
    ctx.textAlign = 'center';
    // 8. 分级伤害飘字
    for (const f of this.floatingNums) {
      ctx.font = f.font;
      ctx.fillStyle = f.color;
      ctx.globalAlpha = Math.min(1, f.life * 2);
      const point = view.project(f);
      f.metrics ??= ctx.measureText(f.text);
      const { x, y } = clampCanvasText(f.metrics, point.x, point.y, view.width, view.height);
      ctx.fillText(f.text, x, y);
    }
    ctx.restore();
  }
}
