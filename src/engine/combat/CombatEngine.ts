import { inkSynth } from '../../audio/inkSynth';
import { towerHerbs } from '../../data/herbs';
import { ABYSS_START } from '../../data/abyss';
import { SOFT_CAPS } from '../../data/balance';
import { BOON_MAP, getTowerSegment } from '../../data/roguelike';
import type { CombatControlMode, CombatEncounter, CombatHudSnapshot, CombatLoot, CombatProfile, RoguelikeBoon, Vec2 } from '../../types/combat';
import type { DerivedStats } from '../../types/modifiers';
import { towerEssence } from '../lawEngine';
import { effectiveDropRate, effectiveToxicity, softcap } from '../mathCurves';
import {
  BOSS_PATTERN, BOSS_SKILLS, hazardClearance, hazardHits, LIGHTNING_LOCK, RING_DURATION,
} from './bossHazards';
import type { BossHazard } from './bossHazards';
import { drawHazard, drawInkParticle, drawSword, drawWanderer, paintArena } from './InkRenderer';
import type { InkParticle } from './InkRenderer';
import { encounterLock, resolveEncounter, rollBoonChoices, rollEncounter, towerDamage } from './runRules';
import type { DamageKind } from './runRules';

interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  isBoss: boolean;
  hitFlash: number;
  telegraphCooldown: number;
  casts: number;
}

interface SwordProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: Vec2[];
  life: number;
  damage: number;
  isCrit: boolean;
  targetId: number | null;
}

interface VisualEffect {
  kind: 'thunder' | 'poison_nova' | 'laser_beam' | 'sword_rain' | 'ultimate_ring';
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
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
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
  onEnemyDamage?: (appliedDamage: number, isBoss: boolean) => void;
  getToxicity: () => number;
  screenShakeEnabled: () => boolean;
  getProfile: () => CombatProfile;
  spendEncounterStones: (cost: number) => boolean;
  onWaveClear: (wave: number, loot: CombatHudSnapshot['runLoot']) => void;
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onRunEnd: (maxWave: number, loot: CombatHudSnapshot['runLoot']) => void;
}

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 480;
const AUTO_CHOICE_SECONDS = 8;
const MAX_CHAIN_DEPTH = 6;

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
  private backdrop: HTMLCanvasElement;
  private pixelScale: number;
  private reducedMotion: MediaQueryList;
  private shake = 0;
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
  private playerHp = 120;
  private playerMaxHp = 120;
  private invulnTimer = 0;
  private lifeGuardUsed = false;

  private wave = 1;
  private maxWaveReached = 0;
  private enemiesRemainingToSpawn = 0;
  private spawnTimer = 0;
  private attackTimer = 0;
  private laserTimer = 0;
  private sectTimer = 0;
  private ultimateCharge = 35;
  private swordIntentStacks = 0;
  private kills = 0;
  private damageRolling = 0;
  private dpsEstimate = 0;
  private dpsWindowTimer = 0;

  private nextEnemyId = 1;
  private enemies: Enemy[] = [];
  private projectiles: SwordProj[] = [];
  private telegraphs: BossHazard[] = [];
  private effects: VisualEffect[] = [];
  private floatingNums: FloatingNum[] = [];
  private orbs: DropOrb[] = [];

  private activeBoons: RoguelikeBoon[] = [];
  private pendingBoonChoices: RoguelikeBoon[] = [];
  private runLoot = emptyLoot();

  constructor(canvas: HTMLCanvasElement, callbacks: CombatCallbacks) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.backdrop = paintArena(ARENA_WIDTH, ARENA_HEIGHT);
    this.pixelScale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = ARENA_WIDTH * this.pixelScale;
    canvas.height = ARENA_HEIGHT * this.pixelScale;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.render(0);
  }

  public startRun(startWave = 1): void {
    if (this.running) return;
    this.running = true;
    this.encounter = null;
    this.encounterOutcome = null;
    this.seenEncounters.clear();
    this.critStreak = 0;
    this.laserShots = 0;
    this.pausedForBoon = false;
    this.wave = startWave;
    this.maxWaveReached = 0;
    this.player = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    this.playerTrail = [];
    this.velocity = { x: 0, y: 0 };
    this.attackTimer = 0;
    this.laserTimer = 0;
    this.sectTimer = 1.8;
    this.invulnTimer = 0;
    this.shake = 0;
    this.soundCooldown = 0;
    this.hudSyncTimer = 0;
    this.dpsWindowTimer = 0;
    this.damageRolling = 0;
    this.dpsEstimate = 0;
    this.particles = [];
    const profile = this.callbacks.getProfile();
    this.playerMaxHp = Math.round((150 + profile.realmIndex * 33) * (profile.immortalHpMultiplier ?? 1));
    this.playerHp = this.playerMaxHp;
    this.ultimateCharge = 50;
    this.swordIntentStacks = 0;
    this.kills = 0;
    this.enemies = [];
    this.projectiles = [];
    this.telegraphs = [];
    this.effects = [];
    this.floatingNums = [];
    this.orbs = [];
    this.activeBoons = [];
    this.pendingBoonChoices = [];
    this.runLoot = emptyLoot();

    this.setupWave(this.wave);
    inkSynth.playChime(0);
    this.lastTime = performance.now();
    this.emitHud();
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public stopRun(emit = true): void {
    if (this.running) {
      this.running = false;
      this.pausedForBoon = false;
      this.encounter = null;
      this.pendingBoonChoices = [];
      const loot = this.runLoot;
      this.runLoot = emptyLoot();
      this.callbacks.onRunEnd(this.maxWaveReached, loot);
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (emit) this.emitHud();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.running = false;
  }

  public isFighting(): boolean {
    return this.running && !this.pausedForBoon && !this.suspended;
  }

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) this.cursorTarget = null;
  }

  public setControlMode(mode: CombatControlMode): void {
    this.controlMode = mode;
    this.cursorTarget = null;
    this.autoChoiceTimeLeft = AUTO_CHOICE_SECONDS;
    this.emitHud();
  }

  public setCursorTarget(pos: Vec2 | null): void {
    this.cursorTarget = pos;
  }

  public pickBoon(boonId: string): void {
    if (!this.isChoosing() || this.encounter) return;
    const chosen = this.pendingBoonChoices.find((boon) => boon.id === boonId);
    if (!chosen) return;
    this.activeBoons.push(chosen);
    this.resumeAfterChoice();
  }

  public pickEncounter(choiceId: string): void {
    const event = this.encounter;
    const choice = event?.choices.find((option) => option.id === choiceId);
    if (!event || !choice || !this.isChoosing() || encounterLock(choice, this.callbacks.getProfile())) return;
    if (choice.costStones && !this.callbacks.spendEncounterStones(choice.costStones)) return;
    const { succeeded, reward } = resolveEncounter(choice);
    const boon = reward.boonId ? BOON_MAP[reward.boonId] : undefined;
    if (boon && !this.activeBoons.some(({ id }) => id === boon.id)) this.activeBoons.push(boon);
    if (reward.herb) {
      const [id, count] = reward.herb;
      this.runLoot.herbs[id] = (this.runLoot.herbs[id] ?? 0) + count;
    }
    this.runLoot.spiritStones += reward.stones ?? 0;
    this.runLoot.newCodexIds.push(event.codexId);
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (reward.charge ?? 0));
    this.playerHp = Math.max(1, Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * (reward.heal ?? 0)));
    this.encounterOutcome = `${event.name} · ${choice.name}${choice.chance !== undefined ? (succeeded ? '成功' : '失利') : ''}`;
    this.settleWaveLoot();
    this.resumeAfterChoice();
  }

  private isChoosing(): boolean {
    return this.running && this.pausedForBoon;
  }

  private resumeAfterChoice(): void {
    this.pendingBoonChoices = [];
    this.encounter = null;
    this.pausedForBoon = false;
    inkSynth.playChime(4);
    this.wave += 1;
    this.setupWave(this.wave);
    this.emitHud();
  }

  private settleWaveLoot(essence = 0): void {
    const loot = this.runLoot;
    if (essence > 0) loot.daoEssence = essence;
    this.runLoot = emptyLoot();
    this.callbacks.onWaveClear(this.wave, loot);
  }

  public castUltimate(): void {
    if (!this.isFighting() || this.ultimateCharge < 100) return;
    this.ultimateCharge = 0;
    this.addShake(6);
    const stats = this.getEffectiveCombatStats();
    const ultDmg = (stats.swordDamage * 6.5 + stats.caveLaserDps * 2.5) * stats.ultimateMult;
    this.effects.push({
      kind: 'ultimate_ring',
      x: this.player.x,
      y: this.player.y,
      radius: 260,
      life: 0.45,
      maxLife: 0.45,
    });
    inkSynth.playBreakthrough();
    const targets = [...this.enemies];
    for (const enemy of targets) this.damageEnemy(enemy, ultDmg, true, 'true', '#e5b95c');
    const refund = stats.laws.ultimateRefund;
    if (refund && targets.length) {
      this.ultimateCharge = Math.min(100, this.ultimateCharge + Math.min(refund.max, targets.length * refund.perTarget));
      this.announceLaw(this.player, '雷池返照', '#cddffd');
    }
    if (stats.triggers.has('ultimate_thunderstorm')) {
      for (const target of targets.filter((enemy) => enemy.hp > 0).slice(0, 6)) {
        this.spawnThunder(target, ultDmg * .65, stats);
      }
    }
    this.emitHud();
  }

  private setupWave(waveNum: number): void {
    this.lifeGuardUsed = false;
    this.projectiles = [];
    this.telegraphs = [];
    const isBossWave = waveNum % 5 === 0;
    this.enemiesRemainingToSpawn = isBossWave ? 5 + Math.min(7, waveNum) : 5 + Math.min(16, waveNum * 2);
    this.spawnTimer = 0.2;
    // 每波小幅回血维持节奏
    const heal = .12 + this.activeBoons.reduce((sum, boon) => sum + (boon.effect.waveHeal ?? 0), 0);
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * heal);
  }

  private getEffectiveCombatStats() {
    const base = this.callbacks.getStats();
    let swordDamage = base.swordDamage;
    let swordCount = base.swordCount;
    const swordSpeed = base.swordAttackSpeed;
    let critChance = base.critChance;
    let critMult = base.critMultiplier;
    let poisonMult = base.poisonDamageMultiplier;
    let laserFlat = base.caveLaserDps;
    let laserMore = 1;
    let thunderMult = base.thunderDamageMultiplier;
    let ultimateMult = base.ultimateDamageMultiplier;
    let dropRate = base.dropRateMultiplier;
    let toxicity = this.callbacks.getToxicity();
    let swordSpeedAdditive = 0;
    const triggers = new Set(base.activeTriggers.map((t) => t.effectKey));

    for (const b of this.activeBoons) {
      if (b.effect.swordDamageMore) swordDamage *= b.effect.swordDamageMore;
      if (b.effect.swordCountFlat) swordCount += b.effect.swordCountFlat;
      swordSpeedAdditive += b.effect.swordSpeedAdditive ?? 0;
      if (b.effect.critChanceFlat) critChance = Math.min(0.95, critChance + b.effect.critChanceFlat);
      if (b.effect.critMultFlat) critMult += b.effect.critMultFlat;
      if (b.effect.poisonMultMore) poisonMult *= b.effect.poisonMultMore;
      toxicity = Math.max(toxicity, b.effect.poisonPrimer ?? 0);
      laserFlat += b.effect.caveLaserFlat ?? 0;
      laserMore *= b.effect.caveLaserMore ?? 1;
      thunderMult *= b.effect.thunderMore ?? 1;
      ultimateMult *= b.effect.ultimateMore ?? 1;
      dropRate *= b.effect.dropRateMore ?? 1;
      for (const key of b.effect.triggers ?? []) triggers.add(key);
    }

    return {
      swordDamage,
      swordCount: Math.min(16, Math.floor(swordCount)),
      swordSpeed: Math.min(12, swordSpeed * (1 + swordSpeedAdditive)),
      critChance,
      critMult,
      poisonMult,
      toxicity,
      caveLaserDps: laserFlat * laserMore,
      sectFormationDps: base.sectFormationDps,
      swordTrueFraction: base.swordTrueFraction,
      thunderMult,
      ultimateMult,
      dropRate: effectiveDropRate(dropRate),
      triggers,
      laws: base.lawRules ?? {},
    };
  }

  private loop = (now: number): void => {
    this.rafId = null;
    const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.isFighting()) {
      this.update(dt);
    } else if (!this.suspended && this.isChoosing() && this.controlMode === 'auto_pilot') {
      const before = Math.ceil(this.autoChoiceTimeLeft);
      this.autoChoiceTimeLeft = Math.max(0, this.autoChoiceTimeLeft - dt);
      if (this.autoChoiceTimeLeft === 0) {
        if (this.encounter) this.pickEncounter(this.encounter.choices[0].id);
        else if (this.pendingBoonChoices[0]) this.pickBoon(this.pendingBoonChoices[0].id);
      } else if (Math.ceil(this.autoChoiceTimeLeft) !== before) {
        this.emitHud();
      }
    }
    this.render(now / 1000);

    if (this.running) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    const stats = this.getEffectiveCombatStats();
    const toxicity = stats.toxicity;
    this.shake *= Math.exp(-17 * dt);
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);
    if (this.controlMode === 'auto_pilot' && this.enemies.length > 0 && this.ultimateCharge === 100) this.castUltimate();

    // 1. 主角移动（轻鼠标走位 或 一键自动托管）
    this.updatePlayerMovement(dt);
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    // 2. 刷怪逻辑
    if (this.enemiesRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawnBoss = this.wave % 5 === 0 && this.enemiesRemainingToSpawn === 1;
        this.spawnEnemy(spawnBoss);
        this.enemiesRemainingToSpawn -= 1;
        this.spawnTimer = Math.max(0.22, 0.72 - this.wave * 0.02);
      }
    }

    // 3. 自动御剑发射
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && this.enemies.length > 0) {
      this.fireSwords(stats);
      this.attackTimer = 1 / Math.max(0.4, stats.swordSpeed);
    }

    // 4. 黑科技：洞府灵脉星轨光束自动扫射
    if (stats.caveLaserDps > 1 && this.enemies.length > 0) {
      this.laserTimer -= dt;
      if (this.laserTimer <= 0) {
        this.laserTimer = 0.45;
        const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
        const beamDmg = stats.caveLaserDps * 0.45;
        const echoScale = stats.laws.laserEcho;
        const echo = echoScale ? this.enemies.find((enemy) => enemy !== target) : undefined;
        this.castBeam(target, beamDmg);
        if (echo && echoScale) {
          this.castBeam(echo, beamDmg * echoScale, target, '#8ce8bf');
          this.announceLaw(echo, '星轨回响', '#8ce8bf');
        }
        if (stats.triggers.has('cave_overload') && ++this.laserShots % 3 === 0) {
          this.effects.push({ kind: 'ultimate_ring', x: target.x, y: target.y, radius: 110, life: .36, maxLife: .36 });
          this.addShake(4);
          for (const enemy of [...this.enemies]) {
            if (Math.hypot(enemy.x - target.x, enemy.y - target.y) <= 110) {
              this.damageEnemy(enemy, beamDmg * 3.1, true, 'true', '#f3d480');
            }
          }
        }
      }
    }

    if (stats.sectFormationDps > 0 && this.enemies.length > 0) {
      this.sectTimer -= dt;
      if (this.sectTimer <= 0) {
        this.sectTimer = 1.8;
        const target = this.findNearestEnemy(this.player.x, this.player.y)!;
        this.effects.push({ kind: 'ultimate_ring', x: target.x, y: target.y, radius: 135, life: .42, maxLife: .42 });
        const group = this.enemies.filter((enemy) => Math.hypot(enemy.x - target.x, enemy.y - target.y) <= 135).slice(0, 5);
        const mandate = stats.laws.incenseCrit;
        const critical = mandate && Math.random() < mandate.chance ? mandate : undefined;
        const pulse = stats.sectFormationDps * 1.8;
        for (const enemy of group) this.damageEnemy(enemy, pulse * (critical?.damage ?? 1), !!critical, 'true', '#f2cf86');
        if (critical) {
          this.announceLaw(target, '香火天威', '#ffe3a5');
          const echo = target.hp > 0 ? target : this.findNearestEnemy(target.x, target.y);
          if (echo) {
            this.castBeam(echo, Math.max(pulse * .25, stats.caveLaserDps * .45) * critical.laser, this.player, '#ffdda6');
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
      const target = this.enemies.find((enemy) => enemy.id === p.targetId) ?? this.findNearestEnemy(p.x, p.y);
      if (target) {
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
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.shift();

      // 碰撞检测
      let hit = false;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 9) {
          this.damageEnemy(e, p.damage, p.isCrit, 'sword', p.isCrit ? '#e5b95c' : '#4fd1c5');
          const redCrit = stats.laws.redCrit;
          if (p.isCrit && redCrit && Math.random() < redCrit.chance) {
            const echo = e.hp > 0 ? e : this.findNearestEnemy(e.x, e.y);
            if (echo) {
              this.announceLaw(echo, '天道红暴', '#ff9069');
              this.damageEnemy(echo, p.damage * redCrit.damage, true, 'sword', '#ff9069');
            }
          }
          if (stats.swordTrueFraction > 0) this.damageEnemy(e, p.damage * stats.swordTrueFraction, false, 'true', '#f4deaf');
          // 丹毒流附加毒伤
          if (toxicity > 5 && stats.poisonMult > 1.05) {
            const pDmg = p.damage * 0.25 * (stats.poisonMult - 1);
            this.damageEnemy(e, pDmg, false, 'poison', '#c084fc');
          }
          // 触发器：暴击引雷
          if (p.isCrit && stats.triggers.has('crit_spawn_thunder')) {
            this.spawnThunder(e, stats.swordDamage * 1.5, stats);
          }
          if (p.isCrit && stats.triggers.has('inscribed_thunder')) {
            this.spawnThunder(e, stats.swordDamage * .85, stats);
          }
          if (p.isCrit && stats.triggers.has('crit_void_sword') && ++this.critStreak % 5 === 0) {
            const target = e.hp > 0 ? e : this.findNearestEnemy(e.x, e.y);
            if (target) {
              this.effects.push({ kind: 'sword_rain', x: target.x, y: target.y, radius: 80, life: .28, maxLife: .28 });
              this.damageEnemy(target, stats.swordDamage * 3.3, true, 'true', '#bff9dd');
              if (redCrit) this.spawnThunder(target, stats.swordDamage * redCrit.shadowThunder, stats);
            }
          }
          hit = true;
          break;
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }

    // 6. 更新敌人移动、撞击与红圈预警
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const windup = e.isBoss && this.telegraphs.some((hazard) => hazard.timer < hazard.windup);
      const speed = e.speed * (windup ? 0.3 : 1);
      e.x += (dx / dist) * speed * dt;
      e.y += (dy / dist) * speed * dt;

      if (dist < e.radius + 14 && this.invulnTimer <= 0) {
        this.damagePlayer(e.isBoss ? 18 : 9);
        if (!this.running) return;
      }

      if (e.isBoss) {
        e.telegraphCooldown -= dt;
        if (e.telegraphCooldown <= 0) {
          const kind = BOSS_PATTERN[e.casts++ % BOSS_PATTERN.length];
          const skill = BOSS_SKILLS[kind];
          e.telegraphCooldown = this.wave < 15 ? 3.5 : 2.95;
          this.telegraphs.push({
            kind,
            origin: kind === 'lightning' ? { ...this.player } : { x: e.x, y: e.y },
            angle: Math.atan2(dy, dx),
            timer: 0,
            radius: skill.radius,
            windup: skill.windup,
            damage: skill.damage * (1 + Math.min(1.3, this.wave * 0.018)),
            hit: false,
            rewardGiven: false,
          });
        }
      }
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const hazard = this.telegraphs[i];
      const previousTimer = hazard.timer;
      hazard.timer += dt;
      if (hazard.kind === 'lightning' && previousTimer < hazard.windup * LIGHTNING_LOCK) {
        hazard.origin = { ...this.player };
      }
      if (!hazard.hit && hazardHits(hazard, this.player, previousTimer, 10)) {
        hazard.hit = true;
        if (this.invulnTimer <= 0) {
          this.damagePlayer(hazard.damage);
          if (!this.running) return;
        }
      }

      if (previousTimer < hazard.windup && hazard.timer >= hazard.windup) {
        if (hazard.kind === 'lightning') this.thunderFeedback(hazard.origin, 3.5);
        else this.addShake(2);
      }
      const finishTime = hazard.windup + (hazard.kind === 'ring' ? RING_DURATION : 0);
      if (hazard.timer >= finishTime && !hazard.rewardGiven) {
        hazard.rewardGiven = true;
        if (!hazard.hit) {
          this.ultimateCharge = Math.min(100, this.ultimateCharge + 9);
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 6);
        }
      }
      if (hazard.timer >= finishTime + (hazard.kind === 'ring' ? 0 : 0.11)) {
        this.telegraphs.splice(i, 1);
      }
    }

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
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      const f = this.floatingNums[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) this.floatingNums.splice(i, 1);
    }

    // 10. DPS 统计 & 波次过关检测
    this.dpsWindowTimer += dt;
    if (this.dpsWindowTimer >= 1) {
      this.dpsEstimate = Math.round(this.damageRolling / this.dpsWindowTimer);
      this.damageRolling = 0;
      this.dpsWindowTimer = 0;
    }

    if (this.enemiesRemainingToSpawn === 0 && this.enemies.length === 0) {
      this.maxWaveReached = Math.max(this.maxWaveReached, this.wave);
      for (const orb of this.orbs) {
        const nearby = Math.hypot(orb.x - this.player.x, orb.y - this.player.y) < 130;
        this.collectOrb(orb, nearby);
      }
      this.orbs = [];
      this.settleWaveLoot(towerEssence(this.wave));
      if (this.wave % 4 === 0) {
        this.encounter = rollEncounter(this.wave, this.seenEncounters);
        if (this.encounter) this.seenEncounters.add(this.encounter.id);
      }
      if (this.wave % 2 === 0 && !this.encounter) {
        this.pendingBoonChoices = rollBoonChoices(this.wave, this.callbacks.getProfile(), this.activeBoons);
      }
      if (this.encounter || this.pendingBoonChoices.length > 0) {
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

  private updatePlayerMovement(dt: number): void {
    const moveSpeed = this.controlMode === 'auto_pilot' ? 193 : 228;
    const target = this.controlMode === 'auto_pilot' ? this.autoKiteTarget(moveSpeed) : this.cursorTarget;
    const dx = (target?.x ?? this.player.x) - this.player.x;
    const dy = (target?.y ?? this.player.y) - this.player.y;
    const scale = Math.min(moveSpeed / (Math.hypot(dx, dy) || 1), 12);
    const damping = 1 - Math.exp(-15 * dt);
    this.velocity.x += (dx * scale - this.velocity.x) * damping;
    this.velocity.y += (dy * scale - this.velocity.y) * damping;
    this.playerTrail = this.playerTrail.flatMap((point) =>
      point.life > dt ? [{ ...point, life: point.life - dt }] : []);
    if (Math.hypot(this.velocity.x, this.velocity.y) < 12) return;
    const last = this.playerTrail.at(-1);
    if (!this.reducedMotion.matches && (!last || Math.hypot(last.x - this.player.x, last.y - this.player.y) > 7)) {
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

  private autoKiteTarget(moveSpeed: number): Vec2 {
    const orbit = this.orbs.reduce<DropOrb | null>((closest, orb) =>
      !closest || Math.hypot(orb.x - this.player.x, orb.y - this.player.y) <
        Math.hypot(closest.x - this.player.x, closest.y - this.player.y) ? orb : closest, null);
    const center = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    const preferred = orbit ?? center;
    const distanceTo = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

    const safety = (point: Vec2, future: number) => {
      let score = 0;
      for (const hazard of this.telegraphs) {
        const untilStrike = hazard.windup - hazard.timer;
        if (untilStrike < -0.12 && hazard.kind !== 'ring') continue;
        const clearance = hazardClearance(hazard, point, Math.max(future, untilStrike));
        const urgency = Math.max(0, 1 - Math.max(0, untilStrike - future) / 0.9);
        score += Math.min(0, clearance - 24) * 6 * urgency;
      }
      const enemy = this.findNearestEnemy(point.x, point.y);
      if (enemy) score += Math.min(0, distanceTo(point, enemy) - 105) * 2.4;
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
      const score = safety(endpoint, 0.29) + safety(midpoint, 0.145) * 0.7
        - distanceTo(endpoint, preferred) * 0.25 - distanceTo(endpoint, center) * 0.09;
      if (score > bestScore) {
        best = endpoint;
        bestScore = score;
      }
    }
    return best;
  }

  private spawnEnemy(isBoss: boolean): void {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = Math.random() * ARENA_WIDTH;
      y = -20;
    } else if (edge === 1) {
      x = ARENA_WIDTH + 20;
      y = Math.random() * ARENA_HEIGHT;
    } else if (edge === 2) {
      x = Math.random() * ARENA_WIDTH;
      y = ARENA_HEIGHT + 20;
    } else {
      x = -20;
      y = Math.random() * ARENA_HEIGHT;
    }

    const abyss = getTowerSegment(this.wave).abyss;
    const { threshold, exponent } = SOFT_CAPS.abyssDepth;
    const depth = abyss
      ? (1 + .32 * softcap(abyss.band, threshold, exponent)) * (1 + (this.wave - abyss.minWave) * .019) * abyss.threat.vitality
      : 1;
    const hpScale = 28 * Math.pow(1.17, Math.min(ABYSS_START - 1, this.wave - 1)) * depth;
    const maxHp = isBoss ? hpScale * 6.5 : hpScale;
    this.enemies.push({
      id: this.nextEnemyId++,
      x,
      y,
      hp: maxHp,
      maxHp,
      radius: isBoss ? 24 : 13,
      speed: (isBoss ? 48 : 58 + Math.min(55, this.wave * 2)) * (abyss?.threat.speed ?? 1),
      isBoss,
      hitFlash: 0,
      telegraphCooldown: 0.85,
      casts: (Math.floor(this.wave / 5) + BOSS_PATTERN.length - 1) % BOSS_PATTERN.length,
    });
  }

  private fireSwords(stats: ReturnType<CombatEngine['getEffectiveCombatStats']>): void {
    const count = stats.swordCount;
    for (let i = 0; i < count; i++) {
      const target = this.enemies[i % this.enemies.length];
      if (!target) continue;
      const spread = (i - (count - 1) / 2) * 0.14;
      const angle = Math.atan2(target.y - this.player.y, target.x - this.player.x) + spread;
      const isCrit = Math.random() < stats.critChance;
      const damage = stats.swordDamage * (isCrit ? stats.critMult : 1);
      this.projectiles.push({
        x: this.player.x + Math.cos(angle) * 18,
        y: this.player.y + Math.sin(angle) * 18,
        vx: Math.cos(angle) * 460,
        vy: Math.sin(angle) * 460,
        trail: [],
        life: 1.6,
        damage,
        isCrit,
        targetId: target.id,
      });
    }
  }

  private spawnThunder(
    target: Enemy,
    damage: number,
    stats: ReturnType<CombatEngine['getEffectiveCombatStats']>,
  ): void {
    this.thunderFeedback(target, 2.8);
    const struck = target.hp > 0 ? target : this.findNearestEnemy(target.x, target.y);
    if (struck) this.damageEnemy(struck, damage * stats.thunderMult, false, 'true', '#93c5fd');

    if (stats.triggers.has('thunder_gain_sword_intent')) {
      this.swordIntentStacks += 1;
      if (this.swordIntentStacks >= 8 && stats.triggers.has('intent_release_sword_rain')) {
        this.swordIntentStacks = 0;
        this.effects.push({
          kind: 'sword_rain', x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2, life: 0.46, maxLife: 0.46,
        });
        this.addShake(4);
        inkSynth.playThunder();
        for (const e of [...this.enemies]) this.damageEnemy(e, stats.swordDamage * 2.8, true, 'true', '#4fd1c5');
      }
    }
  }

  private addShake(strength: number): void {
    this.shake = Math.max(this.shake, strength);
  }

  private castBeam(target: Enemy, damage: number, source = this.player, color = '#e5b95c'): void {
    this.effects.push({ kind: 'laser_beam', x: source.x, y: source.y, tx: target.x, ty: target.y, tone: color, life: .18, maxLife: .18 });
    this.damageEnemy(target, damage, false, 'true', color);
  }

  private announceLaw(point: Vec2, text: string, color: string): void {
    if (this.floatingNums.some((value) => value.text === text) || this.floatingNums.length >= 48) return;
    this.floatingNums.push({ x: point.x, y: point.y - 30, vy: -28, text, color, scale: 1.22, life: .8 });
  }

  private thunderFeedback(point: Vec2, strength: number): void {
    this.effects.push({ kind: 'thunder', ...point, life: 0.26, maxLife: 0.26 });
    this.addShake(strength);
    if (this.soundCooldown === 0) {
      inkSynth.playThunder();
      this.soundCooldown = 0.2;
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDmg: number,
    isCrit: boolean,
    kind: DamageKind,
    color: string,
    chainDepth = 0,
  ): void {
    if (enemy.hp <= 0) return;
    const wardBreak = this.callbacks.getStats().lawRules?.towerWardBreak;
    const finalDmg = towerDamage(this.wave, rawDmg, enemy.maxHp, kind, wardBreak);
    if (wardBreak && finalDmg > towerDamage(this.wave, rawDmg, enemy.maxHp, kind)) this.announceLaw(enemy, '破壁真言', '#e9c1fe');

    if (isCrit) {
      this.addShake(1.9);
      if (kind === 'sword' && this.soundCooldown === 0) {
        inkSynth.playClash();
        this.soundCooldown = 0.14;
      }
    }
    const appliedDamage = Math.min(enemy.hp, finalDmg);
    this.damageRolling += appliedDamage;
    this.callbacks.onEnemyDamage?.(appliedDamage, enemy.isBoss);
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.09;

    if (this.floatingNums.length < 48) {
      this.floatingNums.push({
        x: enemy.x + (Math.random() - 0.5) * 16,
        y: enemy.y - enemy.radius,
        vy: -36,
        text: `${isCrit ? '暴 ' : ''}${Math.floor(finalDmg)}`,
        color,
        scale: isCrit ? 1.25 : 0.95,
        life: 0.55,
      });
    }

    if (enemy.hp <= 0) {
      this.handleEnemyKilled(enemy, chainDepth);
    }
  }

  private handleEnemyKilled(enemy: Enemy, chainDepth: number): void {
    const idx = this.enemies.findIndex((e) => e.id === enemy.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.kills += 1;
    const burstCount = this.reducedMotion.matches ? 4 : enemy.isBoss ? 24 : 14;
    for (let i = 0; i < burstCount && this.particles.length < 240; i++) {
      const angle = (i * 2.39996 + enemy.id) % (Math.PI * 2);
      const speed = 31 + (i % 5) * 19;
      const life = 0.42 + (i % 7) * 0.052;
      const tone = i % 4 ? '#0a0e17' : enemy.isBoss ? '#e08565' : '#9e93a5';
      this.particles.push({
        x: enemy.x, y: enemy.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: 2 + i % 6, growth: 5 + i % 4, life, maxLife: life, tone,
      });
    }
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (enemy.isBoss ? 30 : 6));

    const stats = this.getEffectiveCombatStats();
    const stoneDrop = Math.floor((enemy.isBoss ? 35 + this.wave * 10 : 5 + this.wave * 2) * stats.dropRate);
    this.orbs.push({ x: enemy.x, y: enemy.y, kind: 'stone', value: stoneDrop });
    if (enemy.isBoss || Math.random() < Math.min(.75, .24 * stats.dropRate)) {
      const herbs = towerHerbs(this.wave, this.callbacks.getProfile().ascended === true);
      const herb = herbs[Math.floor(Math.random() * herbs.length)];
      this.orbs.push({ x: enemy.x + 8, y: enemy.y - 6, kind: 'herb', value: 1, herbId: herb.id });
    }
    if (stats.triggers.has('combat_leech')) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + (enemy.isBoss ? 9 : 1.5));
    }

    // 触发器：击杀毒爆传染！
    const toxicity = stats.toxicity;
    if (toxicity > 10 && chainDepth < MAX_CHAIN_DEPTH && stats.triggers.has('poison_explode_spread')) {
      const mastery = stats.triggers.has('poison_chain_mastery');
      const radius = mastery ? 132 : 96;
      const novaDmg = (stats.swordDamage + effectiveToxicity(toxicity, stats.laws.toxinThreshold) * .7)
        * stats.poisonMult * Math.pow(.81, chainDepth);
      this.addShake(3.2);
      this.effects.push({
        kind: 'poison_nova',
        x: enemy.x,
        y: enemy.y,
        radius,
        life: 0.32,
        maxLife: 0.32,
      });
      const channel = stats.laws.novaCharge;
      if (channel && Math.random() < channel.chance) {
        this.ultimateCharge = Math.min(100, this.ultimateCharge + channel.amount);
        this.announceLaw(enemy, '逆毒化道', '#d9affb');
      }
      const nearby = this.enemies.filter((other) => Math.hypot(other.x - enemy.x, other.y - enemy.y) <= radius);
      for (const other of nearby.slice(0, mastery ? 4 : 2)) {
        this.damageEnemy(other, novaDmg, false, 'poison', '#c084fc', chainDepth + 1);
      }
    }
  }

  private damagePlayer(amount: number): void {
    const danger = getTowerSegment(this.wave).abyss?.threat.danger ?? 1;
    this.playerHp = Math.max(0, this.playerHp - amount * danger);
    this.invulnTimer = 0.45;
    this.addShake(2.8);
    if (this.playerHp <= 0) {
      const cost = this.callbacks.getStats().lawRules?.lifeGuardCharge;
      if (cost && !this.lifeGuardUsed && this.ultimateCharge >= cost) {
        this.lifeGuardUsed = true;
        this.ultimateCharge -= cost;
        this.playerHp = 1;
        this.effects.push({ kind: 'ultimate_ring', ...this.player, radius: 55, life: .45, maxLife: .45 });
        this.announceLaw(this.player, '玄都护命', '#b3e8d5');
      } else this.stopRun();
    }
  }

  private findNearestEnemy(x: number, y: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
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
    this.callbacks.onHudUpdate({
      running: this.running,
      pausedForBoon: this.pausedForBoon,
      realmId: 'tower',
      wave: this.wave,
      maxWaveReachedInRun: this.maxWaveReached,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: Math.ceil(this.playerMaxHp),
      ultimateCharge: Math.floor(this.ultimateCharge),
      swordIntentStacks: this.swordIntentStacks,
      kills: this.kills,
      dpsEstimate: this.dpsEstimate,
      controlMode: this.controlMode,
      activeBoons: [...this.activeBoons],
      pendingBoonChoices: [...this.pendingBoonChoices],
      encounter: this.encounter,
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
    const ctx = this.ctx;
    ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    ctx.drawImage(this.backdrop, 0, 0);
    ctx.save();
    if (this.callbacks.screenShakeEnabled() && !this.reducedMotion.matches) {
      ctx.translate(Math.sin(timeSec * 94) * this.shake, Math.cos(timeSec * 81) * this.shake * 0.62);
    }
    for (const hazard of this.telegraphs) drawHazard(ctx, hazard);
    for (const particle of this.particles) drawInkParticle(ctx, particle);

    // 3. 掉落灵珠
    for (const o of this.orbs) {
      ctx.fillStyle = o.kind === 'stone' ? '#e5b95c' : '#4ade80';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. 妖兽敌人
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(Math.atan2(this.player.y - e.y, this.player.x - e.x));
      const r = e.radius;
      ctx.fillStyle = e.hitFlash > 0 ? '#fff5e1' : e.isBoss ? '#462127' : '#252232';
      ctx.strokeStyle = e.isBoss ? '#ee8070' : '#9b839f';
      ctx.lineWidth = e.isBoss ? 2.25 : 1.25;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.quadraticCurveTo(r * .6, r * .62, -r * .48, r);
      ctx.lineTo(-r * .26, r * .48);
      ctx.lineTo(-r, r * .52);
      ctx.quadraticCurveTo(-r * .55, 0, -r, -r * .52);
      ctx.lineTo(-r * .26, -r * .48);
      ctx.lineTo(-r * .48, -r);
      ctx.quadraticCurveTo(r * .6, -r * .62, r, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eac9ad';
      ctx.fillRect(r * .26, -r * .27, r * .27, 2);
      ctx.fillRect(r * .26, r * .27, r * .27, 2);
      ctx.restore();

      // 血条
      const bw = e.radius * 2.2;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw, 4);
      ctx.fillStyle = e.isBoss ? '#e5534b' : '#c084fc';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw * ratio, 4);
    }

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
    for (const trail of this.playerTrail) drawWanderer(ctx, trail, trail.facing, trail.life * 0.88);
    drawWanderer(ctx, this.player, this.facing, 1, this.invulnTimer > 0);
    for (const projectile of this.projectiles) drawSword(ctx, projectile);

    // 7. 流派连锁特效（雷劫、毒爆、灵脉激光、万剑归宗、老祖大招）
    for (const ef of this.effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      if (ef.kind === 'thunder') {
        ctx.strokeStyle = `rgba(147, 197, 253, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ef.x + 32, Math.max(0, ef.y - 200));
        ctx.lineTo(ef.x - 20, ef.y * 0.62);
        ctx.lineTo(ef.x + 11, ef.y * 0.72);
        ctx.lineTo(ef.x - 8, ef.y * 0.89);
        ctx.lineTo(ef.x, ef.y);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(255,243,218,${alpha})`;
        ctx.stroke();
      } else if (ef.kind === 'poison_nova') {
        ctx.fillStyle = `rgba(168, 85, 247, ${alpha * 0.25})`;
        ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.radius ?? 90) * (1.15 - alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ef.kind === 'laser_beam' && ef.tx !== undefined && ef.ty !== undefined) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ef.tone ?? '#e5b95c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.tx, ef.ty);
        ctx.stroke();
        ctx.restore();
      } else if (ef.kind === 'ultimate_ring') {
        ctx.strokeStyle = `rgba(229, 185, 92, ${alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.radius ?? 100) * (1 - alpha * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'sword_rain') {
        ctx.strokeStyle = `rgba(178, 242, 222, ${alpha})`;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 18; i++) {
          const x = ef.radius ? ef.x + (i * 29 % 90) - 45 : (i * 137) % ARENA_WIDTH;
          const y = ef.radius ? ef.y + (i * 19 % 80) - 52 * alpha : (i * 211 + (1 - alpha) * 310) % ARENA_HEIGHT;
          ctx.beginPath();
          ctx.moveTo(x + (ef.radius ? 18 : 52), y - (ef.radius ? 36 : 114));
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 8. 分级伤害飘字
    for (const f of this.floatingNums) {
      ctx.save();
      ctx.font = `600 ${Math.round(13 * f.scale)}px serif`;
      ctx.fillStyle = f.color;
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
    ctx.restore();
  }
}
