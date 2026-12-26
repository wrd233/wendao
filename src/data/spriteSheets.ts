export interface SpriteSheetSpec {
  cols: number;
  rows: number;
  footRatio?: number;
}

/**
 * 已落地并完成四格对齐裁切的 2×2 动作精灵表索引（按 public/art/ 下相对路径去后缀登记）。
 * 格子约定：[0,0] 待机 Idle · [1,0] 移动 Move · [0,1] 攻击 Attack · [1,1] 爆发/特技 Cast。
 * 未在此表登记的单张静态透明图（含 384×384 1×1 妖王与暴走差分、物件、VFX 特效、灵器）自动按 1×1 绘制。
 */
export const SPRITE_SHEET_SPECS: Record<string, SpriteSheetSpec> = {
  // 10 大锁妖塔怪物原型（512×512 · 2×2 动作图）
  'enemies/sprites/swarm_mite': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/wolf_stalker': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/bomber_spider': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/shield_guard': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/archer_spirit': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/shaman_lantern': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/blink_assassin': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/juggernaut_ram': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/brood_mother': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/sprites/laser_obelisk': { cols: 2, rows: 2, footRatio: 0.92 },

  // 主角五兵形（512×512 · 2×2 动作图）
  'hero/sword': { cols: 2, rows: 2, footRatio: 0.92 },
  'hero/blade': { cols: 2, rows: 2, footRatio: 0.92 },
  'hero/thunder': { cols: 2, rows: 2, footRatio: 0.92 },
  'hero/gu': { cols: 2, rows: 2, footRatio: 0.92 },
  'hero/star': { cols: 2, rows: 2, footRatio: 0.92 },

  // 15 位星道护道人战场小人（512×512 · 2×2 动作图）
  'guardians/sprites/long_gong': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/feng_jiuge': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/chen_yi': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/bo_qing': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/bai_ningbing': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/zi_shan': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/wu_yong': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/lu_weiyin': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/hei_loulan': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/dongfang_changfan': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/qihai_laozu': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/chu_du': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/xing_su': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/hong_lian': { cols: 2, rows: 2, footRatio: 0.92 },
  'guardians/sprites/you_hun': { cols: 2, rows: 2, footRatio: 0.92 },

  // 前 5 尊高频镇塔妖王（768×768 · 2×2 动作图；其余 10 尊及全部 -enraged 暴走态目前为 384×384 单图，走 1×1）
  'enemies/bosses/python_king': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/bosses/tiger_king': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/bosses/lantern_ape': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/bosses/iron_general': { cols: 2, rows: 2, footRatio: 0.92 },
  'enemies/bosses/iron_rhino': { cols: 2, rows: 2, footRatio: 0.92 },
};

const ART_PREFIX = ['', 'art', ''].join('/');

/**
 * 根据运行时资源 URL 与真实解码尺寸查找精灵表网格布局：
 * - 精准命中登记表的 2×2 精灵按 2×2 切帧；
 * - 若未来新增 512+ 像素的 `-awakened` 或 768+ 像素的 `-enraged` 2×2 动作图，自动识别升级为 2×2；
 * - 其余单图（如 384×384 妖王暴走态、256×256 物件、VFX 特效）严格按 1×1 绘制，绝不误切 1/4。
 */
export function resolveSpriteSheetSpec(url: string, naturalWidth?: number): SpriteSheetSpec {
  const clean = url.startsWith(ART_PREFIX) ? url.slice(ART_PREFIX.length) : url;
  const key = clean.replace(/\.(?:webp|png|jpe?g)$/i, '');
  if (SPRITE_SHEET_SPECS[key]) return SPRITE_SHEET_SPECS[key];
  if (key.endsWith('-awakened') && naturalWidth !== undefined && naturalWidth >= 512) {
    const baseKey = key.slice(0, -'-awakened'.length);
    if (SPRITE_SHEET_SPECS[baseKey]) return SPRITE_SHEET_SPECS[baseKey];
  }
  if (key.endsWith('-enraged') && naturalWidth !== undefined && naturalWidth >= 700) {
    const baseKey = key.slice(0, -'-enraged'.length);
    if (SPRITE_SHEET_SPECS[baseKey]) return SPRITE_SHEET_SPECS[baseKey];
  }
  return { cols: 1, rows: 1, footRatio: 0.92 };
}
