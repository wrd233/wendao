/**
 * V11 世界 BOSS 水墨巨兽与四大割草核弹 Canvas 2D 渲染器
 *
 * 严格遵循 STAR_DAO_GUARDIANS_AND_COMBAT_SPEC 6 层防糊眼视觉分层：
 *   Layer 1: 暖墨宣纸战场基底、阵法暗纹与实体投影阴影
 *   Layer 2: 地面领域、杀意气圈、火羽妖柱灵气锁链、星核轨环（低透明度 0.24~0.38）
 *   Layer 3: 五尊世界 BOSS 差异化水墨法相剪影、火羽妖柱、中央反噬星核与主角标记
 *   Layer 4: 友方与割草核弹反馈特效（噬主煞火拖尾、碧绿魂火/满怒球、≤ 96 墨粒预算）
 *   Layer 5: 敌方危险红圈预警与敌方弹幕（亮白内芯 + 高对比朱红/幽紫粗描边，永远置顶）
 *   Layer 6: 全屏事件爆闪（破壳青金冲击波、星核反噬吞噬环、碎管震屏与爆字横幅）
 *
 * 零 store 依赖，纯函数 / 轻量状态渲染器，便于 Codex B 战斗引擎与预览演播台共用。
 */

import { WORLD_BOSS_MAP, type WorldBossBattleMode, type WorldBossId, type WorldBossMechanicId } from '../../data/playerLoopContract';

const TAU = Math.PI * 2;

/** 严格墨粒上限，保证桌面与手机端稳定 60 FPS */
export const MAX_WORLD_BOSS_INK_PARTICLES = 96;

export interface WorldBossPillarVisual {
  id: string;
  x: number;
  y: number;
  radius: number;
  hpRatio: number;
  alive: boolean;
}

export interface WorldBossCurseFlameVisual {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  /** 0..1 飞行进度 */
  progress: number;
}

export interface WorldBossGroundOrbVisual {
  id: string;
  x: number;
  y: number;
  kind: 'soul_fire' | 'fury_orb' | 'spirit_drop';
  magnetized?: boolean;
}

export interface WorldBossStarCoreVisual {
  x: number;
  y: number;
  radius: number;
  /** 0..1 充能进度 */
  chargeRatio: number;
  /** >0 代表刚刚引爆反噬核爆的剩余视觉秒数 */
  blastingSec?: number;
}

export interface WorldBossDangerZoneVisual {
  x: number;
  y: number;
  radius: number;
  /** 0..1 读条进度 */
  progress: number;
  kind?: 'circle' | 'ring';
}

export interface WorldBossEnemyBulletVisual {
  x: number;
  y: number;
  radius: number;
  tone?: 'crimson' | 'violet' | 'gold';
}

export interface WorldBossMobVisual {
  id: string;
  x: number;
  y: number;
  radius: number;
  hpRatio: number;
  alive: boolean;
  kind?: string;
}

export interface WorldBossGuardianVisual {
  id: string;
  x: number;
  y: number;
  hp?: number;
  maxHp?: number;
  downed?: boolean;
  color?: string;
}

export interface WorldBossTetherVisual {
  color: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface WorldBossVisualFrame {
  /** 逻辑世界尺寸（默认 800×480，支持 1680×1050 大战场与相机视口） */
  worldWidth?: number;
  worldHeight?: number;
  camera?: { x: number; y: number; zoom: number };
  /** 当前全局秒数（用于平滑旋转与呼吸） */
  nowSec: number;
  /** 减少动态效果降级标志 */
  reducedMotion?: boolean;
  mode: WorldBossBattleMode;
  mechanic: WorldBossMechanicId;
  boss: {
    id: WorldBossId;
    x: number;
    y: number;
    radius: number;
    hpRatio: number;
    phase: 1 | 2 | 3;
    facingRad?: number;
    hitFlash?: number;
    shieldActive: boolean;
    shieldRatio: number;
    vulnerableSec: number;
    nirvanaCastRatio: number;
    enraged?: boolean;
  };
  player: {
    x: number;
    y: number;
    radius?: number;
    frenzyStacks: number;
    frenzyMax: number;
  };
  /** 实战小怪群（与 Codex B readWorldBossRenderSnapshot 直接对齐） */
  mobs?: readonly WorldBossMobVisual[];
  /** 实战实体 AI 护道人小队 */
  guardians?: readonly WorldBossGuardianVisual[];
  /** 阵线/灵链连接 */
  tethers?: readonly WorldBossTetherVisual[];
  pillars?: readonly WorldBossPillarVisual[];
  curseFlames?: readonly WorldBossCurseFlameVisual[];
  orbs?: readonly WorldBossGroundOrbVisual[];
  starCore?: WorldBossStarCoreVisual | null;
  dangerZones?: readonly WorldBossDangerZoneVisual[];
  enemyBullets?: readonly WorldBossEnemyBulletVisual[];
  /** 瞬时正反馈脉冲（秒，>0 播放并递减） */
  pulses?: {
    /** 碎管脉冲 0..1 */
    barBreak?: number;
    /** 破壳炸盾脉冲 0..1 */
    shieldShatter?: number;
    /** 星核反噬脉冲 0..1 */
    starBlast?: number;
    /** 真身斩杀爆墨脉冲 0..1 */
    trueKill?: number;
    /** 顶部大字印记（如「破壳 · 2.8× 易伤」） */
    calloutText?: string | null;
  };
}

export interface InkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface WorldBossRenderStats {
  activeParticles: number;
  maxParticles: number;
  bossId: WorldBossId;
  reducedMotion: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class WorldBossCanvasRenderer {
  private particles: InkParticle[] = [];
  private lastTimeSec: number | null = null;
  private rngState = 0x9e3779b9;

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  public get particleCount(): number {
    return this.particles.length;
  }

  public reset(): void {
    this.particles.length = 0;
    this.lastTimeSec = null;
  }

  /** 向粒子池发射一批墨粒，自动严控总数 ≤ MAX_WORLD_BOSS_INK_PARTICLES (96) */
  public spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 150,
    maxLife = 0.65,
  ): void {
    const safeCount = Math.max(0, Math.min(count, MAX_WORLD_BOSS_INK_PARTICLES));
    for (let i = 0; i < safeCount; i++) {
      if (this.particles.length >= MAX_WORLD_BOSS_INK_PARTICLES) {
        this.particles.shift();
      }
      const angle = (i / Math.max(1, safeCount)) * TAU + (this.nextRand() - 0.5) * 0.45;
      const spd = speed * (0.45 + this.nextRand() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 2 + this.nextRand() * 4.5,
        alpha: 0.78,
        color,
        life: maxLife * (0.7 + this.nextRand() * 0.4),
        maxLife,
      });
    }
  }

  private stepParticles(dt: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      if (this.particles.length > 0) this.particles.length = 0;
      return;
    }
    if (dt <= 0) return;
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
      p.alpha = clamp(p.life / Math.max(0.05, p.maxLife), 0, 1) * 0.85;
      this.particles[write++] = p;
    }
    this.particles.length = write;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    frame: WorldBossVisualFrame,
  ): WorldBossRenderStats {
    const reduced = Boolean(frame.reducedMotion);
    const dt =
      this.lastTimeSec == null ? 0 : clamp(frame.nowSec - this.lastTimeSec, 0, 0.08);
    this.lastTimeSec = frame.nowSec;

    const spec = WORLD_BOSS_MAP[frame.boss.id];
    const worldW = frame.worldWidth ?? viewportWidth;
    const worldH = frame.worldHeight ?? viewportHeight;
    const pulses = frame.pulses ?? {};

    // 根据事件脉冲按需补充墨粒（严控上限 96）
    if (!reduced) {
      if ((pulses.shieldShatter ?? 0) > 0.85 && this.particles.length < 48) {
        this.spawnBurst(frame.boss.x, frame.boss.y, 26, '#5ad6b0', 210, 0.75);
        this.spawnBurst(frame.boss.x, frame.boss.y, 16, '#f5c26b', 165, 0.65);
      } else if ((pulses.barBreak ?? 0) > 0.88 && this.particles.length < 64) {
        this.spawnBurst(frame.boss.x, frame.boss.y, 18, spec.accent, 180, 0.55);
      } else if ((pulses.starBlast ?? 0) > 0.85 && frame.starCore && this.particles.length < 48) {
        this.spawnBurst(frame.starCore.x, frame.starCore.y, 32, '#9ee6ff', 260, 0.8);
      } else if ((pulses.trueKill ?? 0) > 0.82 && this.particles.length < 32) {
        this.spawnBurst(frame.boss.x, frame.boss.y, 44, '#f5c26b', 250, 1.0);
        this.spawnBurst(frame.boss.x, frame.boss.y, 28, '#1a120c', 180, 0.9);
      }
    }
    this.stepParticles(dt, reduced);

    // 碎管/炸盾微震屏（reducedMotion 自动关闭）
    const shakeAmp = reduced
      ? 0
      : Math.max((pulses.barBreak ?? 0) * 5.5, (pulses.shieldShatter ?? 0) * 8, (pulses.starBlast ?? 0) * 9);
    const shakeX = shakeAmp > 0 ? Math.sin(frame.nowSec * 92) * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? Math.cos(frame.nowSec * 77) * shakeAmp : 0;

    ctx.save();
    // Layer 1 · 水墨域底（屏幕空间）
    drawBackdropLayer1(ctx, viewportWidth, viewportHeight, frame, spec.color, spec.accent);

    // 坐标系映射：支持直接 1:1 视口或大战场相机投影
    ctx.save();
    if (frame.camera) {
      const { x: cx, y: cy, zoom } = frame.camera;
      ctx.translate(viewportWidth * 0.5 + shakeX, viewportHeight * 0.5 + shakeY);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    } else {
      const sx = viewportWidth / Math.max(1, worldW);
      const sy = viewportHeight / Math.max(1, worldH);
      ctx.translate(shakeX, shakeY);
      ctx.scale(sx, sy);
    }

    // Layer 1B · 地面投影与中心法阵
    drawArenaGroundSeals(ctx, frame, spec.color, spec.accent);

    // Layer 2 · 低透明度地面领域、杀意气圈、妖柱锁链、星核轨环
    drawGroundAurasLayer2(ctx, frame, spec.color, spec.accent);

    // Layer 3 · 实景巨兽剪影、火羽妖柱、反噬星核与主角标记
    drawEntitiesLayer3(ctx, frame, spec.color, spec.accent);

    // Layer 4 · 友方与割草核弹拖尾特效（降饱和半透明）+ 严控 ≤96 墨粒
    drawMowingFeedbackLayer4(ctx, frame, this.particles, spec.accent);

    // Layer 5 · 敌方危险红圈预警与高对比敌弹（白心粗描边，永远在最顶层！）
    drawHazardsLayer5(ctx, frame);

    ctx.restore();

    // Layer 6 · 屏幕级破壳冲击波、星核吞噬环与爆字横幅
    drawScreenFeedbackLayer6(ctx, viewportWidth, viewportHeight, frame, spec.accent);
    ctx.restore();

    return {
      activeParticles: this.particles.length,
      maxParticles: MAX_WORLD_BOSS_INK_PARTICLES,
      bossId: frame.boss.id,
      reducedMotion: reduced,
    };
  }
}

/* ============================================================================
 * Layer 1 · 水墨域底与投影
 * ========================================================================== */

function drawBackdropLayer1(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: WorldBossVisualFrame,
  primary: string,
  accent: string,
): void {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  grad.addColorStop(0, '#2a2019');
  grad.addColorStop(0.55, '#1d1612');
  grad.addColorStop(1, '#120d0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 域色淡墨氤氲
  ctx.save();
  ctx.globalAlpha = frame.boss.vulnerableSec > 0 ? 0.2 : 0.12;
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.42, w * 0.46);
  wash.addColorStop(0, frame.boss.vulnerableSec > 0 ? '#5ad6b0' : primary);
  wash.addColorStop(1, 'transparent');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // 四角镇世框暗纹
  ctx.globalAlpha = 0.24;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.restore();
}

function drawArenaGroundSeals(
  ctx: CanvasRenderingContext2D,
  frame: WorldBossVisualFrame,
  primary: string,
  accent: string,
): void {
  const { boss } = frame;
  const rot = frame.reducedMotion ? 0 : frame.nowSec * 0.14;

  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.rotate(rot);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, boss.radius * 2.15, 0, TAU);
  ctx.stroke();

  // 八方刻度
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    ctx.moveTo(Math.cos(a) * boss.radius * 1.85, Math.sin(a) * boss.radius * 1.85);
    ctx.lineTo(Math.cos(a) * boss.radius * 2.35, Math.sin(a) * boss.radius * 2.35);
  }
  ctx.stroke();

  // 巨兽投影
  ctx.rotate(-rot);
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = '#090604';
  ctx.beginPath();
  ctx.ellipse(0, boss.radius * 0.72, boss.radius * 1.15, boss.radius * 0.42, 0, 0, TAU);
  ctx.fill();

  // 易伤光晕底圈
  if (boss.vulnerableSec > 0) {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#5ad6b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius * 1.55, 0, TAU);
    ctx.stroke();
  } else if (boss.enraged) {
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius * 1.48, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/* ============================================================================
 * Layer 2 · 低透明度机制领域、杀意气圈、妖柱灵气锁链与星核轨环
 * ========================================================================== */

function drawGroundAurasLayer2(
  ctx: CanvasRenderingContext2D,
  frame: WorldBossVisualFrame,
  _primary: string,
  accent: string,
): void {
  const { player, boss, nowSec, reducedMotion } = frame;

  // 1) 九幽万骨皇 · 杀意沸腾流金气圈（随层数逐级扩张）
  if (player.frenzyStacks > 0) {
    const ratio = clamp(player.frenzyStacks / Math.max(1, player.frenzyMax), 0, 1);
    const auraR = (player.radius ?? 16) + 22 + ratio * 54;
    const pulse = reducedMotion ? 1 : 1 + Math.sin(nowSec * 5.2) * 0.05;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.globalAlpha = 0.22 + ratio * 0.16;
    const grad = ctx.createRadialGradient(0, 0, auraR * 0.25, 0, 0, auraR * pulse);
    grad.addColorStop(0, '#5ce1b8');
    grad.addColorStop(0.65, '#f0be52');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR * pulse, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = '#f5d27b';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, auraR * pulse, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 2) 焚天朱雀残灵 · 火羽妖柱与空中的朱砂灵气锁链（引导玩家一眼先拆柱！）
  if (frame.pillars && frame.pillars.length > 0) {
    ctx.save();
    for (const pillar of frame.pillars) {
      if (!pillar.alive) continue;
      // 灵气锁链
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = '#ff6b4a';
      ctx.lineWidth = 3.2;
      ctx.setLineDash(reducedMotion ? [] : [12, 6]);
      ctx.lineDashOffset = reducedMotion ? 0 : -nowSec * 48;
      ctx.beginPath();
      ctx.moveTo(pillar.x, pillar.y);
      const mx = (pillar.x + boss.x) * 0.5;
      const my = (pillar.y + boss.y) * 0.5 - 24;
      ctx.quadraticCurveTo(mx, my, boss.x, boss.y);
      ctx.stroke();

      // 链上灵珠流点
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffe07a';
      const flowT = reducedMotion ? 0.5 : (nowSec * 0.9) % 1;
      const fx = (1 - flowT) * (1 - flowT) * pillar.x + 2 * (1 - flowT) * flowT * mx + flowT * flowT * boss.x;
      const fy = (1 - flowT) * (1 - flowT) * pillar.y + 2 * (1 - flowT) * flowT * my + flowT * flowT * boss.y;
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3) 太古噬界鲲 · 中央反噬星核引力环
  if (frame.starCore) {
    const core = frame.starCore;
    const ratio = clamp(core.chargeRatio, 0, 1);
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.globalAlpha = 0.24 + ratio * 0.16;
    ctx.strokeStyle = ratio >= 0.99 ? '#ffe58f' : '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, core.radius * (1.55 + ratio * 0.45), 0, TAU);
    ctx.stroke();

    // 进度弧
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 4;
    ctx.strokeStyle = ratio >= 0.99 ? '#f5c26b' : '#9ee6ff';
    ctx.beginPath();
    ctx.arc(0, 0, core.radius * 1.28, -Math.PI / 2, -Math.PI / 2 + TAU * ratio);
    ctx.stroke();
    ctx.restore();
  }

  // 4) 涅槃读条地面火环
  if (boss.nirvanaCastRatio > 0) {
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, boss.radius * (1.2 + boss.nirvanaCastRatio * 1.4), -Math.PI / 2, -Math.PI / 2 + TAU * boss.nirvanaCastRatio);
    ctx.stroke();
    ctx.restore();
  }

  // 5) 护道人阵线/灵链（低透明度铺底）
  if (frame.tethers && frame.tethers.length > 0) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2.4;
    for (const tether of frame.tethers) {
      ctx.strokeStyle = tether.color || '#5ad6b0';
      ctx.beginPath();
      ctx.moveTo(tether.from.x, tether.from.y);
      ctx.lineTo(tether.to.x, tether.to.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ============================================================================
 * Layer 3 · 五尊世界 BOSS 差异化水墨法相剪影、火羽妖柱、星核与主角标记
 * ========================================================================== */

function drawEntitiesLayer3(
  ctx: CanvasRenderingContext2D,
  frame: WorldBossVisualFrame,
  primary: string,
  accent: string,
): void {
  const { boss, player, nowSec, reducedMotion } = frame;

  // 火羽献祭柱
  if (frame.pillars) {
    for (const pillar of frame.pillars) {
      drawFirePillar(ctx, pillar, nowSec, Boolean(reducedMotion));
    }
  }

  // 反噬星核本体
  if (frame.starCore) {
    drawStarCoreOrb(ctx, frame.starCore, nowSec, Boolean(reducedMotion));
  }

  // 割草妖潮小怪（清晰暗墨剪影，与主角/护道人色系明显区分）
  if (frame.mobs && frame.mobs.length > 0) {
    ctx.save();
    for (const mob of frame.mobs) {
      if (!mob.alive) continue;
      const isGold = mob.kind === 'gold';
      const mr = Math.max(7, Math.min(20, mob.radius));
      ctx.fillStyle = isGold ? '#e5b95c' : '#3a221d';
      ctx.strokeStyle = isGold ? '#fff2b2' : primary;
      ctx.lineWidth = isGold ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(mob.x, mob.y, mr, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 实体 AI 护道人小队
  if (frame.guardians && frame.guardians.length > 0) {
    ctx.save();
    for (const g of frame.guardians) {
      const tone = g.color || '#f0be52';
      ctx.globalAlpha = g.downed ? 0.45 : 0.92;
      ctx.fillStyle = g.downed ? '#241b16' : '#1f2826';
      ctx.strokeStyle = tone;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 13, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 五尊差异化水墨巨兽
  drawWorldBossSilhouette(ctx, frame, primary, accent);

  // 冥渊厚壳护盾（赤炉冥渊主 / 混沌轮转）
  if (boss.shieldActive && boss.shieldRatio > 0) {
    drawNetherShieldShell(ctx, boss.x, boss.y, boss.radius * 1.32, boss.shieldRatio, nowSec, Boolean(reducedMotion));
  }

  // 主角水墨阵位标记
  const pr = player.radius ?? 14;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = '#e7f6f2';
  ctx.strokeStyle = '#4cd4be';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, pr, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#145c4c';
  ctx.beginPath();
  ctx.arc(0, 0, pr * 0.42, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawWorldBossSilhouette(
  ctx: CanvasRenderingContext2D,
  frame: WorldBossVisualFrame,
  primary: string,
  accent: string,
): void {
  const { boss, nowSec, reducedMotion } = frame;
  const r = boss.radius;
  const hover = reducedMotion ? 0 : Math.sin(nowSec * 2.6) * 4;
  const flash = (boss.hitFlash ?? 0) > 0;

  ctx.save();
  ctx.translate(boss.x, boss.y + hover);

  switch (boss.id) {
    case 'red_furnace_lord': {
      // 赤炉冥渊主：厚重赤金炼炉裂纹巨影 + 炉耳双角 + 熔岩核心
      ctx.fillStyle = flash ? '#fff4dc' : '#3a1a14';
      ctx.strokeStyle = boss.vulnerableSec > 0 ? '#5ad6b0' : primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.82);
      ctx.lineTo(r * 0.72, -r * 0.82);
      ctx.lineTo(r * 0.98, -r * 0.12);
      ctx.lineTo(r * 0.78, r * 0.76);
      ctx.lineTo(0, r * 0.95);
      ctx.lineTo(-r * 0.78, r * 0.76);
      ctx.lineTo(-r * 0.98, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 炉耳
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(-r * 0.84, -r * 0.56, r * 0.24, Math.PI * 0.65, Math.PI * 1.9);
      ctx.moveTo(r * 0.84 + r * 0.24, -r * 0.56);
      ctx.arc(r * 0.84, -r * 0.56, r * 0.24, -Math.PI * 0.9, Math.PI * 0.35);
      ctx.stroke();

      // 炉身赤金熔岩裂纹
      ctx.strokeStyle = '#ffbc5c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(-r * 0.22, -r * 0.05);
      ctx.lineTo(r * 0.16, r * 0.24);
      ctx.lineTo(-r * 0.08, r * 0.65);
      ctx.moveTo(-r * 0.22, -r * 0.05);
      ctx.lineTo(-r * 0.58, r * 0.18);
      ctx.moveTo(r * 0.16, r * 0.24);
      ctx.lineTo(r * 0.55, r * 0.06);
      ctx.stroke();

      // 熔炉凶目
      ctx.fillStyle = '#ffe594';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.24, r * 0.14, r * 0.07, 0.2, 0, TAU);
      ctx.ellipse(r * 0.28, -r * 0.24, r * 0.14, r * 0.07, -0.2, 0, TAU);
      ctx.fill();
      break;
    }

    case 'nether_bone_emperor': {
      // 九幽万骨皇：幽紫白骨王座虚影 + 肋骨拱门 + 碧绿鬼火冠
      ctx.strokeStyle = '#c8b8e8';
      ctx.lineWidth = 2.6;
      // 背后王座尖棘
      ctx.fillStyle = flash ? '#fff4dc' : '#251a38';
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.65);
      ctx.lineTo(-r * 0.68, -r * 1.05);
      ctx.lineTo(-r * 0.26, -r * 0.58);
      ctx.lineTo(0, -r * 1.2);
      ctx.lineTo(r * 0.26, -r * 0.58);
      ctx.lineTo(r * 0.68, -r * 1.05);
      ctx.lineTo(r * 0.95, r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 白骨冠与幽影躯
      ctx.fillStyle = '#e8e0cf';
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.42, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1b112b';
      ctx.beginPath();
      ctx.arc(-r * 0.15, -r * 0.14, r * 0.09, 0, TAU);
      ctx.arc(r * 0.15, -r * 0.14, r * 0.09, 0, TAU);
      ctx.fill();

      // 碧绿鬼火冠
      const flameBob = reducedMotion ? 0 : Math.sin(nowSec * 6) * 3;
      ctx.fillStyle = accent;
      for (const offset of [-0.42, 0, 0.42]) {
        ctx.beginPath();
        ctx.ellipse(r * offset, -r * 0.72 + flameBob * (offset === 0 ? -1 : 1), r * 0.1, r * 0.22, 0, 0, TAU);
        ctx.fill();
      }
      break;
    }

    case 'vermilion_phoenix': {
      // 焚天朱雀残灵：展开双翼的朱砂流火凤影 + 长尾翎羽
      const flap = reducedMotion ? 0 : Math.sin(nowSec * 5.4) * r * 0.14;
      ctx.fillStyle = flash ? '#fff4dc' : '#6c1f16';
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.6;
      // 展开双翼
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.bezierCurveTo(-r * 0.65, -r * 1.2 - flap, -r * 1.45, -r * 0.6 + flap, -r * 1.38, r * 0.18 + flap);
      ctx.bezierCurveTo(-r * 0.95, r * 0.05, -r * 0.48, r * 0.32, 0, r * 0.58);
      ctx.bezierCurveTo(r * 0.48, r * 0.32, r * 0.95, r * 0.05, r * 1.38, r * 0.18 + flap);
      ctx.bezierCurveTo(r * 1.45, -r * 0.6 + flap, r * 0.65, -r * 1.2 - flap, 0, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 金翎凤尾与凤冠
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.48);
      ctx.quadraticCurveTo(-r * 0.32, r * 1.05, -r * 0.45, r * 1.3);
      ctx.moveTo(0, r * 0.48);
      ctx.quadraticCurveTo(0, r * 1.15, 0, r * 1.42);
      ctx.moveTo(0, r * 0.48);
      ctx.quadraticCurveTo(r * 0.32, r * 1.05, r * 0.45, r * 1.3);
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -r * 0.25, r * 0.22, 0, TAU);
      ctx.fill();
      break;
    }

    case 'abyss_kun': {
      // 太古噬界鲲：星渊深蓝鲸影 + 周身倾斜星环
      const tilt = reducedMotion ? 0 : Math.sin(nowSec * 1.9) * 0.08;
      ctx.rotate(tilt);

      // 背后倾斜星环
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.48, r * 0.42, -0.35, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 巨鲲流线身躯
      ctx.fillStyle = flash ? '#e8f7ff' : '#183454';
      ctx.strokeStyle = '#6ec3ff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, 0);
      ctx.bezierCurveTo(-r * 0.9, -r * 0.78, r * 0.35, -r * 0.74, r * 0.88, -r * 0.14);
      ctx.lineTo(r * 1.32, -r * 0.48);
      ctx.lineTo(r * 1.08, 0);
      ctx.lineTo(r * 1.32, r * 0.48);
      ctx.lineTo(r * 0.88, r * 0.14);
      ctx.bezierCurveTo(r * 0.35, r * 0.74, -r * 0.9, r * 0.78, -r * 1.15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 星眸与腹纹
      ctx.fillStyle = '#c9f3ff';
      ctx.beginPath();
      ctx.arc(-r * 0.58, -r * 0.14, r * 0.11, 0, TAU);
      ctx.fill();
      break;
    }

    case 'chaos_sovereign': {
      // 混沌原初魔神：紫金双相轮盘法相
      const spin = reducedMotion ? 0 : nowSec * 0.9;
      ctx.save();
      ctx.rotate(spin);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, Math.PI, TAU);
      ctx.stroke();
      // 六芒混沌棘
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        ctx.fillStyle = i % 2 === 0 ? accent : primary;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 5.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 魔神中核法相
      ctx.fillStyle = flash ? '#fff6e0' : '#26143a';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, TAU);
      ctx.fill();
      ctx.stroke();

      // 双相阴阳光纹
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -r * 0.24, r * 0.14, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#180d26';
      ctx.beginPath();
      ctx.arc(0, r * 0.24, r * 0.14, 0, TAU);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawNetherShieldShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  shieldRatio: number,
  nowSec: number,
  reducedMotion: boolean,
): void {
  const rot = reducedMotion ? 0 : nowSec * 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // 六角冥火壳
  ctx.strokeStyle = '#ff9852';
  ctx.fillStyle = 'rgba(217, 87, 59, 0.16)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i * TAU) / 6;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.fill();
  ctx.stroke();

  // 随护盾消耗裂开金红裂纹
  if (shieldRatio < 0.75) {
    const cracks = shieldRatio < 0.35 ? 5 : 3;
    ctx.strokeStyle = '#ffe594';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < cracks; i++) {
      const a = (i * TAU) / cracks + 0.4;
      ctx.moveTo(Math.cos(a) * radius * 0.45, Math.sin(a) * radius * 0.45);
      ctx.lineTo(Math.cos(a + 0.14) * radius * 0.78, Math.sin(a + 0.14) * radius * 0.78);
      ctx.lineTo(Math.cos(a - 0.08) * radius, Math.sin(a - 0.08) * radius);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawFirePillar(
  ctx: CanvasRenderingContext2D,
  pillar: WorldBossPillarVisual,
  nowSec: number,
  reducedMotion: boolean,
): void {
  ctx.save();
  ctx.translate(pillar.x, pillar.y);
  if (!pillar.alive) {
    // 已拆柱残迹
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#8b7359';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, pillar.radius * 0.8, 0, TAU);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const r = pillar.radius;
  const glow = reducedMotion ? 1 : 0.92 + Math.sin(nowSec * 7) * 0.1;
  ctx.fillStyle = '#4c1f16';
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.rect(-r * 0.55, -r * 0.95, r * 1.1, r * 1.75);
  ctx.fill();
  ctx.stroke();

  // 柱顶朱砂火羽
  ctx.fillStyle = '#ffe07a';
  ctx.beginPath();
  ctx.ellipse(0, -r * 1.15, r * 0.34 * glow, r * 0.52 * glow, 0, 0, TAU);
  ctx.fill();

  // 血量环
  ctx.strokeStyle = '#ff5f43';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.25, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(pillar.hpRatio, 0, 1));
  ctx.stroke();
  ctx.restore();
}

function drawStarCoreOrb(
  ctx: CanvasRenderingContext2D,
  core: WorldBossStarCoreVisual,
  nowSec: number,
  reducedMotion: boolean,
): void {
  const ratio = clamp(core.chargeRatio, 0, 1);
  const pulse = reducedMotion ? 1 : 1 + Math.sin(nowSec * (4 + ratio * 6)) * (0.04 + ratio * 0.07);
  ctx.save();
  ctx.translate(core.x, core.y);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, core.radius * pulse);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, ratio >= 0.99 ? '#ffe58f' : '#9ee6ff');
  grad.addColorStop(1, '#2a5a92');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, core.radius * pulse, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = ratio >= 0.99 ? '#fff2b2' : '#7dd3fc';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

/* ============================================================================
 * Layer 4 · 割草正反馈拖尾特效（半透明降饱和）与 ≤ 96 墨粒
 * ========================================================================== */

function drawMowingFeedbackLayer4(
  ctx: CanvasRenderingContext2D,
  frame: WorldBossVisualFrame,
  particles: readonly InkParticle[],
  _accent: string,
): void {
  // 1) 噬主煞火（小怪死亡飞向 BOSS 炸盾的高亮拖尾）
  if (frame.curseFlames && frame.curseFlames.length > 0) {
    ctx.save();
    ctx.globalAlpha = 0.62;
    for (const flame of frame.curseFlames) {
      const dx = flame.targetX - flame.x;
      const dy = flame.targetY - flame.y;
      const len = Math.hypot(dx, dy) || 1;
      const tailX = flame.x - (dx / len) * 24;
      const tailY = flame.y - (dy / len) * 24;

      const grad = ctx.createLinearGradient(tailX, tailY, flame.x, flame.y);
      grad.addColorStop(0, 'rgba(217, 87, 59, 0)');
      grad.addColorStop(0.6, 'rgba(229, 77, 63, 0.72)');
      grad.addColorStop(1, '#ffe594');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(flame.x, flame.y);
      ctx.stroke();

      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(flame.x, flame.y, 4.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2) 地面魂火 / 满怒灵珠（磁吸连射轨）
  if (frame.orbs && frame.orbs.length > 0) {
    ctx.save();
    for (const orb of frame.orbs) {
      const color = orb.kind === 'soul_fire' ? '#5ce1b8' : orb.kind === 'fury_orb' ? '#ffd978' : '#7dd3fc';
      if (orb.magnetized) {
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(orb.x, orb.y);
        ctx.lineTo(frame.player.x, frame.player.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.64;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.kind === 'fury_orb' ? 6 : 4.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3) 墨粒渲染（严控 ≤ 96）
  if (particles.length > 0) {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = p.alpha * 0.65;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ============================================================================
 * Layer 5 · 敌方危险红圈预警与高对比敌弹（永远置顶防糊眼！）
 * ========================================================================== */

function drawHazardsLayer5(ctx: CanvasRenderingContext2D, frame: WorldBossVisualFrame): void {
  if (frame.dangerZones && frame.dangerZones.length > 0) {
    ctx.save();
    for (const z of frame.dangerZones) {
      const p = clamp(z.progress, 0, 1);
      ctx.strokeStyle = '#ff4b45';
      ctx.lineWidth = 2.6;
      ctx.fillStyle = 'rgba(229, 77, 63, 0.16)';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();

      // 扩张警示内圈
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * p, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (frame.enemyBullets && frame.enemyBullets.length > 0) {
    ctx.save();
    for (const b of frame.enemyBullets) {
      const stroke = b.tone === 'violet' ? '#c86cff' : b.tone === 'gold' ? '#ffb738' : '#ff4038';
      // 粗描边 + 亮白内芯
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ============================================================================
 * Layer 6 · 屏幕级破壳冲击波、星核反噬环与大字印记
 * ========================================================================== */

function drawScreenFeedbackLayer6(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: WorldBossVisualFrame,
  accent: string,
): void {
  const pulses = frame.pulses;
  if (!pulses) return;

  // 破壳青金冲击波
  if ((pulses.shieldShatter ?? 0) > 0) {
    const t = 1 - clamp(pulses.shieldShatter ?? 0, 0, 1);
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.72;
    ctx.strokeStyle = '#5ad6b0';
    ctx.lineWidth = 6 * (1 - t) + 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.46, 34 + t * Math.max(w, h) * 0.55, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 反噬星核吞噬水墨环
  if ((pulses.starBlast ?? 0) > 0) {
    const t = 1 - clamp(pulses.starBlast ?? 0, 0, 1);
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.75;
    ctx.strokeStyle = '#9ee6ff';
    ctx.lineWidth = 10 * (1 - t) + 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 28 + t * Math.max(w, h) * 0.6, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 碎管边缘鎏金闪光
  if ((pulses.barBreak ?? 0) > 0 && !frame.reducedMotion) {
    ctx.save();
    ctx.globalAlpha = clamp(pulses.barBreak ?? 0, 0, 1) * 0.24;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, w, h);
    ctx.restore();
  }

  // 居中巨字印记（如「破壳 · 2.8× 易伤」）
  if (pulses.calloutText) {
    ctx.save();
    ctx.font = '800 22px "WendaoDisplay", "Noto Serif SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cy = h * 0.22;
    ctx.fillStyle = 'rgba(20, 13, 8, 0.72)';
    const textW = Math.min(w - 40, Math.max(180, pulses.calloutText.length * 22 + 44));
    ctx.fillRect(w * 0.5 - textW * 0.5, cy - 20, textW, 40);
    ctx.strokeStyle = '#f0be52';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(w * 0.5 - textW * 0.5, cy - 20, textW, 40);
    ctx.fillStyle = '#fff2c2';
    ctx.fillText(pulses.calloutText, w * 0.5, cy + 1);
    ctx.restore();
  }
}

/* ============================================================================
 * 演播台与单测用的纯帧生成器（覆盖五尊巨兽与四大割草机制）
 * ========================================================================== */

export function createDemoWorldBossFrame(
  bossId: WorldBossId,
  nowSec: number,
  options?: {
    mode?: WorldBossBattleMode;
    reducedMotion?: boolean;
    pulseKind?: 'none' | 'shieldShatter' | 'barBreak' | 'starBlast' | 'trueKill';
  },
): WorldBossVisualFrame {
  const spec = WORLD_BOSS_MAP[bossId];
  const mode = options?.mode ?? 'daily_raid';
  const pulseKind = options?.pulseKind ?? 'none';
  const bx = 400;
  const by = 185;
  const px = 400 + Math.cos(nowSec * 1.1) * 95;
  const py = 355 + Math.sin(nowSec * 1.4) * 26;

  const isShieldBoss = spec.mechanic === 'horde_shield_shatter' || spec.mechanic === 'chaos_dual_rotation';
  const isBoneBoss = spec.mechanic === 'bone_tide_snowball';
  const isPillarBoss = spec.mechanic === 'fire_pillars_nirvana' || spec.mechanic === 'chaos_dual_rotation';
  const isStarBoss = spec.mechanic === 'bullet_star_core';

  const shieldCycle = (nowSec % 10) / 10;
  const shieldActive = isShieldBoss && pulseKind !== 'shieldShatter' && shieldCycle < 0.72;
  const vulnerableSec = pulseKind === 'shieldShatter' ? 7.6 : isShieldBoss && !shieldActive ? 5.2 : 0;

  const pillars: WorldBossPillarVisual[] = isPillarBoss
    ? [
        { id: 'p1', x: 175, y: 245, radius: 22, hpRatio: 0.72, alive: true },
        { id: 'p2', x: 625, y: 245, radius: 22, hpRatio: 0.45, alive: true },
        { id: 'p3', x: 400, y: 410, radius: 22, hpRatio: 0, alive: false },
      ]
    : [];

  const curseFlames: WorldBossCurseFlameVisual[] = isShieldBoss
    ? [0, 1, 2, 3].map((i) => {
        const t = ((nowSec * 0.9 + i * 0.25) % 1);
        const sx = i % 2 === 0 ? 140 + i * 45 : 640 - i * 30;
        const sy = 330 + (i % 2) * 40;
        return {
          id: `cf_${i}`,
          x: sx + (bx - sx) * t,
          y: sy + (by - sy) * t,
          targetX: bx,
          targetY: by,
          progress: t,
        };
      })
    : [];

  const orbs: WorldBossGroundOrbVisual[] = isBoneBoss
    ? [0, 1, 2, 3, 4].map((i) => ({
        id: `orb_${i}`,
        x: 240 + i * 78,
        y: 310 + ((i % 2) * 52 - 20),
        kind: 'soul_fire',
        magnetized: i >= 2,
      }))
    : isPillarBoss
      ? [0, 1, 2].map((i) => ({
          id: `fury_${i}`,
          x: 365 + i * 35,
          y: 392 - (i % 2) * 16,
          kind: 'fury_orb',
          magnetized: true,
        }))
      : [];

  const starCore: WorldBossStarCoreVisual | null = isStarBoss
    ? {
        x: 400,
        y: 280,
        radius: 24,
        chargeRatio: pulseKind === 'starBlast' ? 1 : 0.35 + ((nowSec * 0.14) % 0.65),
        blastingSec: pulseKind === 'starBlast' ? 0.6 : 0,
      }
    : null;

  const enemyBullets: WorldBossEnemyBulletVisual[] = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i * TAU) / 6 + nowSec * 0.7;
    const dist = 78 + ((nowSec * 65 + i * 24) % 165);
    return {
      x: bx + Math.cos(a) * dist,
      y: by + Math.sin(a) * dist,
      radius: 6,
      tone: bossId === 'nether_bone_emperor' || bossId === 'chaos_sovereign' ? 'violet' : 'crimson',
    };
  });

  const dangerZones: WorldBossDangerZoneVisual[] = [
    { x: 260, y: 295, radius: 48, progress: (nowSec * 0.55) % 1, kind: 'circle' },
  ];

  return {
    worldWidth: 800,
    worldHeight: 480,
    nowSec,
    reducedMotion: Boolean(options?.reducedMotion),
    mode,
    mechanic: spec.mechanic,
    boss: {
      id: bossId,
      x: bx,
      y: by,
      radius: 52,
      hpRatio: 0.64,
      phase: mode === 'true_kill' ? 2 : 1,
      hitFlash: pulseKind === 'barBreak' ? 0.4 : 0,
      shieldActive,
      shieldRatio: shieldActive ? clamp(1 - shieldCycle * 1.2, 0.12, 1) : 0,
      vulnerableSec,
      nirvanaCastRatio: isPillarBoss ? (nowSec * 0.18) % 1 : 0,
      enraged: mode === 'true_kill',
    },
    player: {
      x: px,
      y: py,
      radius: 14,
      frenzyStacks: isBoneBoss ? 14 : 0,
      frenzyMax: 20,
    },
    pillars,
    curseFlames,
    orbs,
    starCore,
    dangerZones,
    enemyBullets,
    pulses: {
      shieldShatter: pulseKind === 'shieldShatter' ? 0.92 : 0,
      barBreak: pulseKind === 'barBreak' ? 0.92 : 0,
      starBlast: pulseKind === 'starBlast' ? 0.92 : 0,
      trueKill: pulseKind === 'trueKill' ? 0.9 : 0,
      calloutText:
        pulseKind === 'shieldShatter'
          ? '破壳 · 2.8× 易伤！'
          : pulseKind === 'starBlast'
            ? '星核反噬 · 清屏真伤！'
            : pulseKind === 'barBreak'
              ? '碎管破阵 · 灵珠雨！'
              : pulseKind === 'trueKill'
                ? '镇世碑刻名 · 真身伏诛！'
                : null,
    },
  };
}
