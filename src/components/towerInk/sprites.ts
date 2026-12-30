import type { GuardianId } from '../../data/starGuardians';
import { resolveSpriteSheetSpec, type SpriteSheetSpec } from '../../data/spriteSheets';
import {
  bossSpriteAsset, enemySpriteAsset, guardianSpriteAsset, guardianUltAsset, heroSpriteAsset, propSpriteAsset,
  vfxImpactAsset, vfxProjectileAsset, vfxSlashAsset, vfxZoneAsset, weaponSpriteAsset,
  type EnemyArchetypeId, type PropSpriteId, type TowerBossId, type VfxImpactId, type VfxProjectileId, type VfxSlashId, type VfxZoneId,
} from '../../data/towerEcology';
import type { TowerPlan } from '../../engine/towerFusion';
import type { Pen } from './figures';

export type SpriteAction = 'idle' | 'move' | 'attack' | 'cast';

export interface LoadedSprite {
  img: HTMLImageElement;
  spec: SpriteSheetSpec;
}

type SpriteEntry = LoadedSprite | 'loading' | 'error';

const cache = new Map<string, SpriteEntry>();
let tintCanvas: HTMLCanvasElement | null = null;
let tintCtx: CanvasRenderingContext2D | null = null;

function getTintSurface(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!tintCanvas) {
    tintCanvas = document.createElement('canvas');
    tintCtx = tintCanvas.getContext('2d');
  }
  if (!tintCtx) return null;
  const target = Math.max(64, Math.min(512, Math.ceil(size)));
  if (tintCanvas.width !== target || tintCanvas.height !== target) {
    tintCanvas.width = target;
    tintCanvas.height = target;
  }
  return { canvas: tintCanvas, ctx: tintCtx };
}

/** 异步无阻塞按需加载透明底 WebP 精灵（自动绑定 2×2 精灵表或 1×1 单图规格）；缺图立刻回退，零重复请求 */
export function getCachedSprite(url: string): LoadedSprite | null {
  if (typeof Image === 'undefined') return null;
  const hit = cache.get(url);
  if (hit) return hit === 'loading' || hit === 'error' ? null : hit;
  cache.set(url, 'loading');
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      cache.set(url, { img, spec: resolveSpriteSheetSpec(url, img.naturalWidth) });
    } else {
      cache.set(url, 'error');
    }
  };
  img.onerror = () => { cache.set(url, 'error'); };
  img.src = url;
  return null;
}

export function resolveGuardianSprite(id: GuardianId, awakened: boolean): LoadedSprite | null {
  if (awakened) {
    const awakeImg = getCachedSprite(guardianSpriteAsset(id, true));
    if (awakeImg) return awakeImg;
  }
  return getCachedSprite(guardianSpriteAsset(id, false));
}

export function resolveGuardianUltBanner(id: GuardianId): HTMLImageElement | null {
  return getCachedSprite(guardianUltAsset(id))?.img ?? null;
}

export function resolveEnemySprite(archetype: EnemyArchetypeId): LoadedSprite | null {
  return getCachedSprite(enemySpriteAsset(archetype));
}

export function resolveBossSprite(bossId: TowerBossId, enraged: boolean): LoadedSprite | null {
  if (enraged) {
    const rageImg = getCachedSprite(bossSpriteAsset(bossId, true));
    if (rageImg) return rageImg;
  }
  return getCachedSprite(bossSpriteAsset(bossId, false));
}

export function resolvePropSprite(propId: PropSpriteId): LoadedSprite | null {
  return getCachedSprite(propSpriteAsset(propId));
}

export function resolveHeroSprite(form: TowerPlan['form']): LoadedSprite | null {
  return getCachedSprite(heroSpriteAsset(form));
}

export function resolveWeaponSprite(form: TowerPlan['form']): HTMLImageElement | null {
  return getCachedSprite(weaponSpriteAsset(form))?.img ?? null;
}

export function resolveVfxSlash(id: VfxSlashId): HTMLImageElement | null {
  return getCachedSprite(vfxSlashAsset(id))?.img ?? null;
}

export function resolveVfxProjectile(id: VfxProjectileId): HTMLImageElement | null {
  return getCachedSprite(vfxProjectileAsset(id))?.img ?? null;
}

export function resolveVfxImpact(id: VfxImpactId): HTMLImageElement | null {
  return getCachedSprite(vfxImpactAsset(id))?.img ?? null;
}

export function resolveVfxZone(id: VfxZoneId): HTMLImageElement | null {
  return getCachedSprite(vfxZoneAsset(id))?.img ?? null;
}

export interface CenteredSpriteOptions {
  angle?: number;
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
}

/** 绘制中心锚定的旋转/缩放透明贴图（适用于斩击弧光、飞行弹幕、受击爆发、地面旋转法阵与悬空灵器） */
export function drawCenteredSprite(
  c: Pen,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  opts: CenteredSpriteOptions = {},
): void {
  const { angle = 0, alpha = 1, scaleX = 1, scaleY = 1 } = opts;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawH = size;
  const drawW = drawH * aspect;
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) c.scale(scaleX, scaleY);
  if (alpha < 1) c.globalAlpha *= alpha;
  c.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  c.restore();
}

export interface SpriteTransform {
  frameIndex: 0 | 1 | 2 | 3;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotate: number;
}

export interface SpriteMotionOptions {
  size: number;
  facing: number;
  action?: SpriteAction;
  /** 当前攻击/施法动作进度 0..1 */
  actionProgress?: number;
  /** 呼吸/奔跑相位 */
  bobPhase?: number;
  /** 额外倾身角度（如冲锋/错肩） */
  lean?: number;
  /** 受击瞬白闪光与挤压回弹 */
  flash?: boolean;
  /** 是否处于减少动态效果模式 */
  quiet?: boolean;
}

/**
 * 纯函数计算 2×2 动作帧索引 + 元气骑士式程序动效变换：
 * - 待机：柔和呼吸压缩拉伸
 * - 移动：0/1 步态切换 + |sin| 蹦跶跳步 + 左右摇摆 + 落地微压扁
 * - 攻击：切至第 3 帧（攻）+ 朝向突进前扑 + 爆发拉伸
 * - 爆发/特技：切至第 4 帧（技）+ 悬空膨胀蓄势
 * - 受击：瞬时受击后仰挤压
 */
export function computeSpriteTransform(opts: SpriteMotionOptions): SpriteTransform {
  const {
    size,
    facing,
    action = 'idle',
    actionProgress = 0,
    bobPhase = 0,
    lean = 0,
    flash = false,
    quiet = false,
  } = opts;
  const dir = facing < 0 ? -1 : 1;
  const p = Math.max(0, Math.min(1, actionProgress));

  let frameIndex: 0 | 1 | 2 | 3 = 0;
  if (action === 'cast') frameIndex = 3;
  else if (action === 'attack') frameIndex = 2;
  else if (action === 'move') frameIndex = Math.floor(bobPhase / 2.2) % 2 === 0 ? 1 : 0;

  if (quiet) {
    return { frameIndex, offsetX: 0, offsetY: 0, scaleX: dir, scaleY: 1, rotate: 0 };
  }

  let offsetX = 0;
  let offsetY = 0;
  let sx = 1;
  let sy = 1;
  let rotate = lean;

  if (action === 'idle') {
    const breath = Math.sin(bobPhase);
    sy = 1 + breath * 0.032;
    sx = 1 - breath * 0.018;
    rotate += Math.sin(bobPhase * 0.5) * 0.016;
  } else if (action === 'move') {
    // 元气骑士式灵动跳步：绝对值正弦弹跳 + 左右轻快摇摆 + 落地微压扁
    const stride = bobPhase * 1.45;
    const hopSin = Math.abs(Math.sin(stride));
    offsetY = -hopSin * Math.min(11, size * 0.1);
    rotate += Math.sin(stride) * 0.105;
    if (hopSin < 0.24) {
      sy = 0.925;
      sx = 1.075;
    } else {
      sy = 1 + hopSin * 0.045;
      sx = 1 - hopSin * 0.025;
    }
  } else if (action === 'attack') {
    // 出手瞬间前冲拉伸，后半段迅捷回弹
    const burst = Math.sin(p * Math.PI);
    offsetX = dir * burst * Math.min(14, size * 0.14);
    offsetY = -burst * Math.min(6, size * 0.06);
    sx = 1 + burst * 0.13;
    sy = 1 - burst * 0.085;
    rotate += dir * burst * 0.13;
  } else if (action === 'cast') {
    // 大招/蓄力轻微浮空膨胀
    const swell = Math.sin(p * Math.PI);
    offsetY = -swell * Math.min(10, size * 0.11);
    sx = 1 + swell * 0.11;
    sy = 1 + swell * 0.11;
  }

  if (flash) {
    sx *= 0.91;
    sy *= 1.09;
    offsetX -= dir * Math.min(4, size * 0.04);
  }

  return {
    frameIndex,
    offsetX,
    offsetY,
    scaleX: dir * sx,
    scaleY: sy,
    rotate,
  };
}

export interface DrawSpriteOptions extends SpriteMotionOptions {
  /** 残影/特效单色染印（如 '#93e5ff'） */
  tintColor?: string;
  alpha?: number;
  /** 强制指定 2×2 帧号（残影复刻瞬间姿势时使用） */
  forceFrame?: 0 | 1 | 2 | 3;
}

/**
 * 将透明底水墨立绘小人（单图或 2×2 四格动作精灵表）直接绘制到 Canvas：
 * - 自动按 2×2 网格切帧（待机 / 移动 / 攻击 / 爆发）并叠加元气骑士程序动效
 * - 自动对齐 y = 92% 脚底锚点与朝向水平镜像翻转
 * - 支持真实透明通道受击闪白（source-atop）与残影染色
 */
export function drawTransparentSprite(
  c: Pen,
  sprite: LoadedSprite | HTMLImageElement,
  x: number,
  y: number,
  opts: DrawSpriteOptions,
): void {
  const loaded: LoadedSprite = sprite instanceof HTMLImageElement
    ? { img: sprite, spec: { cols: 1, rows: 1, footRatio: 0.92 } }
    : sprite;
  const { img, spec } = loaded;
  const { size, flash = false, tintColor, alpha = 1, forceFrame } = opts;
  const cols = Math.max(1, spec.cols);
  const rows = Math.max(1, spec.rows);
  const footRatio = spec.footRatio ?? 0.92;

  const transform = computeSpriteTransform(opts);
  const totalFrames = cols * rows;
  const idx = Math.min(totalFrames - 1, forceFrame ?? transform.frameIndex);
  const col = idx % cols;
  const row = Math.floor(idx / cols);

  const cellW = img.naturalWidth / cols;
  const cellH = img.naturalHeight / rows;
  const sx = col * cellW;
  const sy = row * cellH;
  const aspect = cellW / Math.max(1, cellH);
  const drawH = size;
  const drawW = drawH * aspect;
  const footOffset = drawH * footRatio;

  c.save();
  c.translate(x + transform.offsetX, y + transform.offsetY);
  if (transform.rotate) c.rotate(transform.rotate);
  c.scale(transform.scaleX, transform.scaleY);
  if (alpha < 1) c.globalAlpha *= alpha;

  if (flash || tintColor) {
    const surface = getTintSurface(Math.max(drawW, drawH));
    if (surface) {
      const { canvas: sc, ctx: sctx } = surface;
      const cw = sc.width;
      const ch = sc.height;
      sctx.clearRect(0, 0, cw, ch);
      sctx.globalCompositeOperation = 'source-over';
      sctx.drawImage(img, sx, sy, cellW, cellH, 0, 0, cw, ch);
      sctx.globalCompositeOperation = 'source-atop';
      sctx.fillStyle = tintColor ?? 'rgba(255, 250, 236, 0.88)';
      sctx.fillRect(0, 0, cw, ch);
      sctx.globalCompositeOperation = 'source-over';
      c.drawImage(sc, -drawW / 2, -footOffset, drawW, drawH);
      c.restore();
      return;
    }
  }

  c.drawImage(img, sx, sy, cellW, cellH, -drawW / 2, -footOffset, drawW, drawH);
  c.restore();
}
