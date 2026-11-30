import { inkSynth } from '../../audio/inkSynth';
import { getTowerSegment, ROGUELIKE_BOONS } from '../../data/roguelike';
import type { CombatControlMode, CombatHudSnapshot, RoguelikeBoon, Vec2 } from '../../types/combat';
import type { DerivedStats } from '../../types/modifiers';

interface Enemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  isBoss: boolean;
  hitFlash: number;
  telegraphCooldown: number;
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

interface TelegraphZone {
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
}

interface VisualEffect {
  kind: 'thunder' | 'poison_nova' | 'laser_beam' | 'sword_rain' | 'ink_burst' | 'ultimate_ring';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  radius?: number;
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
}

export interface CombatCallbacks {
  getStats: () => DerivedStats;
  getToxicity: () => number;
  onWaveClear: (wave: number, loot: CombatHudSnapshot['runLoot']) => void;
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onRunEnd: (maxWave: number, loot: CombatHudSnapshot['runLoot']) => void;
}

export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 480;

/**
 * 独立 60FPS 暗黑水墨 Canvas 2D 肉鸽战斗引擎
 * - 默认全自动御剑 + 支持鼠标轻度走位躲红圈 / 拾取灵珠
 * - 一键切换全自动托管（auto_pilot）
 * - 支持暴击引雷、剑意剑雨、丹毒爆裂、洞府灵脉激光四大实时流派特效
 */
export class CombatEngine {
  private ctx: CanvasRenderingContext2D;
  private callbacks: CombatCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudSyncTimer = 0;

  private running = false;
  private pausedForBoon = false;
  private controlMode: CombatControlMode = 'manual_kite';

  private player: Vec2 = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  private playerTrail: Vec2[] = [];
  private cursorTarget: Vec2 | null = null;
  private playerHp = 120;
  private playerMaxHp = 120;
  private invulnTimer = 0;

  private wave = 1;
  private maxWaveReached = 0;
  private enemiesRemainingToSpawn = 0;
  private spawnTimer = 0;
  private attackTimer = 0;
  private laserTimer = 0;
  private ultimateCharge = 35;
  private swordIntentStacks = 0;
  private kills = 0;
  private damageRolling = 0;
  private dpsEstimate = 0;
  private dpsWindowTimer = 0;

  private nextEnemyId = 1;
  private enemies: Enemy[] = [];
  private projectiles: SwordProj[] = [];
  private telegraphs: TelegraphZone[] = [];
  private effects: VisualEffect[] = [];
  private floatingNums: FloatingNum[] = [];
  private orbs: DropOrb[] = [];

  private activeBoons: RoguelikeBoon[] = [];
  private pendingBoonChoices: RoguelikeBoon[] = [];
  private runLoot: CombatHudSnapshot['runLoot'] = {
    spiritStones: 0,
    herbs: {},
    newCodexIds: [],
  };

  constructor(canvas: HTMLCanvasElement, callbacks: CombatCallbacks) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
  }

  public startRun(startWave = 1): void {
    this.running = true;
    this.pausedForBoon = false;
    this.wave = startWave;
    this.maxWaveReached = Math.max(0, startWave - 1);
    this.player = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    this.playerTrail = [];
    this.playerMaxHp = 140 + startWave * 10;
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
    this.runLoot = { spiritStones: 0, herbs: {}, newCodexIds: [] };

    this.setupWave(this.wave);
    this.lastTime = performance.now();
    this.emitHud();
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public stopRun(): void {
    if (this.running) {
      this.running = false;
      this.callbacks.onRunEnd(this.maxWaveReached, this.runLoot);
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitHud();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.running = false;
  }

  public setControlMode(mode: CombatControlMode): void {
    this.controlMode = mode;
    this.emitHud();
  }

  public setCursorTarget(pos: Vec2 | null): void {
    this.cursorTarget = pos;
  }

  public pickBoon(boonId: string): void {
    const chosen = this.pendingBoonChoices.find((b) => b.id === boonId);
    if (!chosen) return;
    this.activeBoons.push(chosen);
    this.pendingBoonChoices = [];
    this.pausedForBoon = false;
    inkSynth.playChime(4);
    this.wave += 1;
    this.setupWave(this.wave);
    this.emitHud();
  }

  public castUltimate(): void {
    if (!this.running || this.pausedForBoon || this.ultimateCharge < 100) return;
    this.ultimateCharge = 0;
    const stats = this.getEffectiveCombatStats();
    const ultDmg = stats.swordDamage * 6.5 + stats.caveLaserDps * 2.5;
    this.effects.push({
      kind: 'ultimate_ring',
      x: this.player.x,
      y: this.player.y,
      radius: 260,
      life: 0.45,
      maxLife: 0.45,
    });
    inkSynth.playBreakthrough();
    for (const enemy of [...this.enemies]) {
      this.damageEnemy(enemy, ultDmg, true, 'true', '#e5b95c');
    }
    this.emitHud();
  }

  private setupWave(waveNum: number): void {
    const isBossWave = waveNum % 5 === 0;
    this.enemiesRemainingToSpawn = isBossWave ? 4 + Math.min(8, waveNum) : 6 + Math.min(18, waveNum * 2);
    this.spawnTimer = 0.2;
    // 每波小幅回血维持节奏
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * 0.12);
  }

  private getEffectiveCombatStats() {
    const base = this.callbacks.getStats();
    let swordDamage = base.swordDamage;
    let swordCount = base.swordCount;
    let swordSpeed = base.swordAttackSpeed;
    let critChance = base.critChance;
    let critMult = base.critMultiplier;
    let poisonMult = base.poisonDamageMultiplier;
    let caveLaserDps = base.caveLaserDps;
    const triggers = new Set(base.activeTriggers.map((t) => t.effectKey));

    for (const b of this.activeBoons) {
      if (b.effect.swordDamageMore) swordDamage *= b.effect.swordDamageMore;
      if (b.effect.swordCountFlat) swordCount += b.effect.swordCountFlat;
      if (b.effect.swordSpeedAdditive) swordSpeed *= 1 + b.effect.swordSpeedAdditive;
      if (b.effect.critChanceFlat) critChance = Math.min(0.95, critChance + b.effect.critChanceFlat);
      if (b.effect.critMultFlat) critMult += b.effect.critMultFlat;
      if (b.effect.poisonMultMore) poisonMult *= b.effect.poisonMultMore;
      if (b.effect.caveLaserMore) caveLaserDps *= b.effect.caveLaserMore;
      if (b.effect.triggerKey) triggers.add(b.effect.triggerKey);
    }

    return {
      swordDamage,
      swordCount: Math.min(16, Math.floor(swordCount)),
      swordSpeed,
      critChance,
      critMult,
      poisonMult,
      caveLaserDps,
      dropRate: base.dropRateMultiplier,
      triggers,
    };
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running && !this.pausedForBoon) {
      this.update(dt);
    }
    this.render(now / 1000);

    if (this.running) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number): void {
    const stats = this.getEffectiveCombatStats();
    const toxicity = this.callbacks.getToxicity();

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
        this.effects.push({
          kind: 'laser_beam',
          x: this.player.x,
          y: this.player.y,
          tx: target.x,
          ty: target.y,
          life: 0.18,
          maxLife: 0.18,
        });
        this.damageEnemy(target, beamDmg, false, 'true', '#e5b95c');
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
      const target = this.findNearestEnemy(p.x, p.y);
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
      if (p.trail.length > 7) p.trail.shift();

      // 碰撞检测
      let hit = false;
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 9) {
          this.damageEnemy(e, p.damage, p.isCrit, 'sword', p.isCrit ? '#e5b95c' : '#4fd1c5');
          // 丹毒流附加毒伤
          if (toxicity > 5 && stats.poisonMult > 1.05) {
            const pDmg = p.damage * 0.25 * (stats.poisonMult - 1);
            this.damageEnemy(e, pDmg, false, 'poison', '#c084fc');
          }
          // 触发器：暴击引雷
          if (p.isCrit && stats.triggers.has('crit_spawn_thunder')) {
            this.spawnThunder(e, stats.swordDamage * 1.5, stats);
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
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;

      if (dist < e.radius + 14 && this.invulnTimer <= 0) {
        this.damagePlayer(e.isBoss ? 18 : 9);
      }

      // Boss / 精英定时释放朱砂红圈预警（奖励玩家轻鼠标走位躲避！）
      if (e.isBoss) {
        e.telegraphCooldown -= dt;
        if (e.telegraphCooldown <= 0) {
          e.telegraphCooldown = 3.2;
          this.telegraphs.push({
            x: this.player.x,
            y: this.player.y,
            radius: 56,
            timer: 0,
            duration: 1.15,
            damage: 26,
          });
        }
      }
    }

    // 7. 红圈预警结算
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const z = this.telegraphs[i];
      z.timer += dt;
      if (z.timer >= z.duration) {
        if (Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.radius + 10) {
          this.damagePlayer(z.damage);
        }
        this.effects.push({
          kind: 'ink_burst',
          x: z.x,
          y: z.y,
          radius: z.radius,
          life: 0.25,
          maxLife: 0.25,
        });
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
        if (o.kind === 'stone') {
          this.runLoot.spiritStones += o.value;
        } else {
          const herbId = this.wave >= 8 && Math.random() < 0.45 ? 'corrosive_vine' : 'green_spirit_grass';
          this.runLoot.herbs[herbId] = (this.runLoot.herbs[herbId] ?? 0) + 1;
        }
        this.ultimateCharge = Math.min(100, this.ultimateCharge + 4);
        this.orbs.splice(i, 1);
      }
    }

    // 9. 特效与飘字衰减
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
      this.callbacks.onWaveClear(this.wave, this.runLoot);

      // 每 2 波弹出 3 选 1 肉鸽机缘签！
      if (this.wave % 2 === 0) {
        this.pausedForBoon = true;
        this.pendingBoonChoices = this.rollBoonChoices(3);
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
    const moveSpeed = 210;
    let targetX = this.player.x;
    let targetY = this.player.y;

    if (this.controlMode === 'manual_kite' && this.cursorTarget) {
      targetX = this.cursorTarget.x;
      targetY = this.cursorTarget.y;
    } else if (this.controlMode === 'auto_pilot') {
      // 自动托管：优先远离红圈与最近敌人，顺路吸珠
      let vx = 0;
      let vy = 0;
      for (const z of this.telegraphs) {
        const dx = this.player.x - z.x;
        const dy = this.player.y - z.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < z.radius + 35) {
          vx += (dx / d) * 240;
          vy += (dy / d) * 240;
        }
      }
      const nearest = this.findNearestEnemy(this.player.x, this.player.y);
      if (nearest) {
        const dx = this.player.x - nearest.x;
        const dy = this.player.y - nearest.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 140) {
          vx += (dx / d) * 160;
          vy += (dy / d) * 160;
        }
      }
      // 温和拉回场地中心，避免卡死墙角
      vx += (ARENA_WIDTH / 2 - this.player.x) * 0.4;
      vy += (ARENA_HEIGHT / 2 - this.player.y) * 0.4;
      targetX = this.player.x + vx;
      targetY = this.player.y + vy;
    }

    const dx = targetX - this.player.x;
    const dy = targetY - this.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const step = Math.min(dist, moveSpeed * dt);
      this.player.x = Math.max(24, Math.min(ARENA_WIDTH - 24, this.player.x + (dx / dist) * step));
      this.player.y = Math.max(24, Math.min(ARENA_HEIGHT - 24, this.player.y + (dy / dist) * step));
      this.playerTrail.push({ x: this.player.x, y: this.player.y });
      if (this.playerTrail.length > 10) this.playerTrail.shift();
    }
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

    const hpScale = 28 * Math.pow(1.26, this.wave - 1);
    const maxHp = isBoss ? hpScale * 6.5 : hpScale;
    this.enemies.push({
      id: this.nextEnemyId++,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      radius: isBoss ? 24 : 13,
      speed: isBoss ? 48 : 58 + Math.min(55, this.wave * 2),
      isBoss,
      hitFlash: 0,
      telegraphCooldown: 2.0,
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
    this.effects.push({
      kind: 'thunder',
      x: target.x,
      y: target.y,
      life: 0.22,
      maxLife: 0.22,
    });
    this.damageEnemy(target, damage, false, 'true', '#93c5fd');

    if (stats.triggers.has('thunder_gain_sword_intent')) {
      this.swordIntentStacks += 1;
      if (this.swordIntentStacks >= 8 && stats.triggers.has('intent_release_sword_rain')) {
        this.swordIntentStacks = 0;
        this.effects.push({
          kind: 'sword_rain',
          x: ARENA_WIDTH / 2,
          y: ARENA_HEIGHT / 2,
          life: 0.35,
          maxLife: 0.35,
        });
        inkSynth.playThunder();
        for (const e of [...this.enemies]) {
          this.damageEnemy(e, stats.swordDamage * 2.8, true, 'true', '#4fd1c5');
        }
      }
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDmg: number,
    isCrit: boolean,
    kind: 'sword' | 'poison' | 'true',
    color: string,
  ): void {
    if (enemy.hp <= 0) return;
    const seg = getTowerSegment(this.wave);
    let finalDmg = rawDmg;
    if (kind === 'sword') finalDmg *= 1 - seg.armorReduction;
    if (kind === 'poison') finalDmg *= 1 - seg.poisonResist;
    finalDmg = Math.max(1, finalDmg);

    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.09;
    this.damageRolling += finalDmg;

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
      this.handleEnemyKilled(enemy);
    }
  }

  private handleEnemyKilled(enemy: Enemy): void {
    const idx = this.enemies.findIndex((e) => e.id === enemy.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.kills += 1;
    this.ultimateCharge = Math.min(100, this.ultimateCharge + (enemy.isBoss ? 30 : 6));

    const stats = this.getEffectiveCombatStats();
    const stoneDrop = Math.floor((enemy.isBoss ? 35 + this.wave * 10 : 5 + this.wave * 2) * stats.dropRate);
    this.orbs.push({ x: enemy.x, y: enemy.y, kind: 'stone', value: stoneDrop });
    if (enemy.isBoss || Math.random() < 0.22 * stats.dropRate) {
      this.orbs.push({ x: enemy.x + 8, y: enemy.y - 6, kind: 'herb', value: 1 });
    }

    // 触发器：击杀毒爆传染！
    const toxicity = this.callbacks.getToxicity();
    if (toxicity > 10 && stats.triggers.has('poison_explode_spread')) {
      const novaDmg = (stats.swordDamage + toxicity * 1.4) * stats.poisonMult;
      this.effects.push({
        kind: 'poison_nova',
        x: enemy.x,
        y: enemy.y,
        radius: 95,
        life: 0.32,
        maxLife: 0.32,
      });
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 95) {
          this.damageEnemy(other, novaDmg, false, 'poison', '#c084fc');
        }
      }
    }
  }

  private damagePlayer(amount: number): void {
    this.playerHp = Math.max(0, this.playerHp - amount);
    this.invulnTimer = 0.45;
    if (this.playerHp <= 0) {
      this.stopRun();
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

  private rollBoonChoices(count: number): RoguelikeBoon[] {
    const pool = [...ROGUELIKE_BOONS];
    const picked: RoguelikeBoon[] = [];
    while (picked.length < count && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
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
      runLoot: {
        spiritStones: this.runLoot.spiritStones,
        herbs: { ...this.runLoot.herbs },
        newCodexIds: [...this.runLoot.newCodexIds],
      },
    });
  }

  private render(timeSec: number): void {
    const ctx = this.ctx;
    // 1. 暗黑水墨宣纸底色 + 八卦淡金阵纹
    const bgGrad = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      40,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      ARENA_WIDTH * 0.7,
    );
    bgGrad.addColorStop(0, '#181c24');
    bgGrad.addColorStop(1, '#0b0d12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // 淡墨演武阵环
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 185, 92, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 165, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 90, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Boss 朱砂预警红圈
    for (const z of this.telegraphs) {
      const ratio = z.timer / z.duration;
      ctx.save();
      ctx.fillStyle = `rgba(229, 83, 75, ${0.12 + ratio * 0.25})`;
      ctx.strokeStyle = 'rgba(229, 83, 75, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * ratio, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 220, 200, 0.6)';
      ctx.stroke();
      ctx.restore();
    }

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
      ctx.fillStyle = e.hitFlash > 0 ? '#fff5e1' : e.isBoss ? '#7f1d1d' : '#2d1b2e';
      ctx.strokeStyle = e.isBoss ? '#e5534b' : '#a855f7';
      ctx.lineWidth = e.isBoss ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 血条
      const bw = e.radius * 2.2;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw, 4);
      ctx.fillStyle = e.isBoss ? '#e5534b' : '#c084fc';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 9, bw * ratio, 4);
      ctx.restore();
    }

    // 5. 主角水墨残影 + 本体 + 环绕本命剑光
    for (let i = 0; i < this.playerTrail.length; i++) {
      const pt = this.playerTrail[i];
      ctx.fillStyle = `rgba(79, 209, 197, ${(i / this.playerTrail.length) * 0.2})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.fillStyle = this.invulnTimer > 0 ? '#fca5a5' : '#eae3d2';
    ctx.strokeStyle = '#e5b95c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 护体环绕光环
    ctx.strokeStyle = 'rgba(79, 209, 197, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, 23 + Math.sin(timeSec * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 6. 飞剑拖尾与剑身
    for (const p of this.projectiles) {
      if (p.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = p.isCrit ? 'rgba(229, 185, 92, 0.65)' : 'rgba(79, 209, 197, 0.55)';
        ctx.lineWidth = p.isCrit ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) {
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = p.isCrit ? '#fef08a' : '#a7f3d0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.isCrit ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. 流派连锁特效（雷劫、毒爆、灵脉激光、万剑归宗、老祖大招）
    for (const ef of this.effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      if (ef.kind === 'thunder') {
        ctx.strokeStyle = `rgba(147, 197, 253, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ef.x + (Math.random() - 0.5) * 18, 0);
        ctx.lineTo(ef.x - 10, ef.y * 0.5);
        ctx.lineTo(ef.x, ef.y);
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
        ctx.strokeStyle = `rgba(229, 185, 92, ${alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.tx, ef.ty);
        ctx.stroke();
      } else if (ef.kind === 'ultimate_ring' || ef.kind === 'ink_burst') {
        ctx.strokeStyle =
          ef.kind === 'ultimate_ring'
            ? `rgba(229, 185, 92, ${alpha})`
            : `rgba(229, 83, 75, ${alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.radius ?? 100) * (1 - alpha * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'sword_rain') {
        ctx.fillStyle = `rgba(79, 209, 197, ${alpha * 0.14})`;
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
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
  }
}
