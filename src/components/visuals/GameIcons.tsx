import type { CSSProperties } from 'react';
import {
  resolveUnifiedAsset,
  UNIFIED_BUILDING_ART,
  UNIFIED_DAO_EMBLEMS,
  UNIFIED_HUD_ICONS,
  UNIFIED_RESOURCE_ART,
} from '../../data/unifiedArtManifest';

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

function unifiedImg(
  src: string,
  size: number,
  className?: string,
  style?: CSSProperties,
  extra?: Record<string, string>,
) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}${src.replace(/^\//, '')}`}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={className ? `game-icon ${className}` : 'game-icon'}
      style={{ display: 'inline-block', verticalAlign: 'middle', objectFit: 'contain', ...style }}
      {...extra}
    />
  );
}

const base = (size: number, className?: string, style?: CSSProperties) => ({
  width: size,
  height: size,
  viewBox: '0 0 28 28',
  fill: 'none',
  'aria-hidden': true as const,
  className: className ? `game-icon ${className}` : 'game-icon',
  style,
});

/** 乾坤玉囊 · 行囊 */
export function BagIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.bag.src, size, className, style);
}

/** 飞剑玉匣 · 藏剑阁 */
export function SwordIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.armory.src, size, className, style);
}

/** 镇妖古塔 · 锁妖塔 */
export function TowerIcon({ size = 24, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.tower.src, size, className, style);
}

/** 洞天灵府 · 洞府 */
export function CaveIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_BUILDING_ART.spirit_spring.src, size, className, style);
}

/** 山河长卷 · 山河图 */
export function ScrollMapIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.map.src, size, className, style);
}

/** 仙途玉册 · 仙途录 */
export function ChronicleBookIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.story.src, size, className, style);
}

/** 游历山门 · 牌坊 */
export function MountainGateIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_DAO_EMBLEMS.sect_court.src, size, className, style);
}

/** 聚灵宝匣 · 挂机宝箱 */
export function CofferChestIcon({ size = 22, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.chest_full.src, size, className, style);
}

/** 玉简传书 */
export function DispatchSlipIcon({ size = 20, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.mail.src, size, className, style);
}

/** 古铜罗盘 · 存档与设置 */
export function CompassSealIcon({ size = 20, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.settings.src, size, className, style);
}

/** 天机择宝星匣 */
export function CuratedStarIcon({ size = 20, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M14 3.2 16.9 10.6 24.5 13.5 16.9 16.4 14 24.2 11.1 16.4 3.5 13.5 11.1 10.6Z" fill="#f6d07a" stroke="#1d140a" strokeWidth="1.25" strokeLinejoin="round" />
      <circle cx="14" cy="13.5" r="2.6" fill="#fff7da" />
    </svg>
  );
}

/** 归山玉牌返回 */
export function ReturnMountainIcon({ size = 18, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.back.src, size, className, style);
}

/** 破境天雷印 */
export function BreakthroughBoltIcon({ size = 18, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M15.8 3.2 6.8 15h6.1l-1.4 9.8L21.2 12h-6.1Z" fill="#ffe08c" stroke="#1c1208" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

/** 淬体灵焰 */
export function TemperFlameIcon({ size = 18, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.golden.src, size, className, style);
}

/** 灵石晶矿 */
export function SpiritStoneIcon({ size = 16, className, style }: IconProps) {
  return unifiedImg(UNIFIED_RESOURCE_ART.spiritStones.src, size, className, style);
}

/** 岁月凝露 */
export function TimeDewIcon({ size = 16, className, style }: IconProps) {
  return unifiedImg(UNIFIED_RESOURCE_ART.timeDew.src, size, className, style);
}

/** 灵气丹元 */
export function QiOrbIcon({ size = 16, className, style }: IconProps) {
  return unifiedImg(UNIFIED_RESOURCE_ART.qi.src, size, className, style);
}

/** 闭关玉印 */
export function RetreatSealIcon({ size = 18, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <rect x="6" y="13" width="16" height="10" rx="1.6" fill="#2c6f65" stroke="#e9c16c" strokeWidth="1.3" />
      <path d="M10.5 13V8.6a3.5 3.5 0 0 1 7 0V13" fill="#469688" stroke="#e9c16c" strokeWidth="1.3" />
      <path d="M9.5 18h9" stroke="#f7e2aa" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** 天机刷新 */
export function RefreshWheelIcon({ size = 17, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M21 11.5A7.5 7.5 0 0 0 7.6 8.8M7 16.5A7.5 7.5 0 0 0 20.4 19.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M21.5 6.6v5.2h-5.2M6.5 21.4v-5.2h5.2" fill="currentColor" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}

/** 战力铁拳 · 全局战力锚点 */
export function PowerFistIcon({ size = 18, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.power.src, size, className, style);
}

/** 故事书卷 · 独立剧情与传记入口 */
export function StoryBookIcon({ size = 20, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.story.src, size, className, style);
}

/** 封印金锁 · 未解锁槽位标识 */
export function LockBadgeIcon({ size = 20, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.lock.src, size, className, style);
}

/** 详情感叹印 · 复杂数据折叠入口 */
export function InfoExclaimIcon({ size = 18, className, style }: IconProps) {
  return unifiedImg(UNIFIED_HUD_ICONS.info.src, size, className, style);
}

/** 战利品与器物兜底精绘图标（彻底消除单字黑框） */
export function CategoryArtworkIcon({
  kind,
  tone = 'gold',
  size = 38,
  className,
}: {
  kind: 'starCore' | 'curio' | 'spiritFire' | 'blueprint' | 'technique' | 'herb' | 'pill' | 'relic' | 'resource';
  tone?: 'gold' | 'jade' | 'violet' | 'crimson' | 'cyan';
  size?: number;
  className?: string;
}) {
  const palette = {
    gold: { hi: '#fff4be', mid: '#f3be48', lo: '#9e5d14', stroke: '#2c1806' },
    jade: { hi: '#dffef4', mid: '#4ed7bd', lo: '#1d7569', stroke: '#0c2925' },
    violet: { hi: '#f4e3ff', mid: '#b67ef7', lo: '#61329e', stroke: '#1f0d36' },
    crimson: { hi: '#ffe0d4', mid: '#ef6b55', lo: '#9e261b', stroke: '#330c09' },
    cyan: { hi: '#e0fbff', mid: '#48d3f2', lo: '#146f94', stroke: '#082536' },
  }[tone];

  return (
    <svg {...base(size, className)}>
      {kind === 'starCore' && (
        <>
          <circle cx="14" cy="14" r="9.8" fill={palette.lo} stroke={palette.stroke} strokeWidth="1.5" />
          <path d="M14 4.2 16.8 11.2 23.8 14 16.8 16.8 14 23.8 11.2 16.8 4.2 14 11.2 11.2Z" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.25" strokeLinejoin="round" />
          <circle cx="14" cy="14" r="3" fill={palette.hi} />
        </>
      )}
      {kind === 'curio' && (
        <>
          <rect x="6" y="4.5" width="16" height="19" rx="2.8" fill={palette.lo} stroke={palette.stroke} strokeWidth="1.5" />
          <rect x="8.5" y="7" width="11" height="14" rx="1.6" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.15" />
          <path d="M11 10.5h6M11 14h6M11 17.5h4" stroke={palette.hi} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="18.5" cy="7.5" r="2.2" fill="#f7d374" stroke={palette.stroke} strokeWidth="1" />
        </>
      )}
      {kind === 'spiritFire' && (
        <>
          <path d="M14.5 3.2c2.2 4.3 7.3 6.8 7.3 12.6a7.8 7.8 0 1 1-15.6 0c0-3.4 2-6.1 4.1-8.2.2 2.3 1.2 3.5 2.5 3.9-.3-3.1.2-6 1.7-8.3Z" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.45" strokeLinejoin="round" />
          <path d="M14.2 11.4c1.4 2.3 3.6 3.7 3.6 6.4a3.8 3.8 0 1 1-7.6 0c0-2.1 1.5-3.9 4-6.4Z" fill={palette.hi} />
        </>
      )}
      {kind === 'blueprint' && (
        <>
          <rect x="5" y="6.2" width="18" height="15.6" rx="2.2" fill={palette.lo} stroke={palette.stroke} strokeWidth="1.45" />
          <path d="M8.5 18.2 14 9.5l5.5 8.7Z" fill="none" stroke={palette.hi} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="14" cy="15.2" r="2.1" fill={palette.mid} />
        </>
      )}
      {kind === 'technique' && (
        <>
          <rect x="6" y="4" width="16" height="20" rx="2.6" fill={palette.lo} stroke={palette.stroke} strokeWidth="1.5" />
          <path d="M10 4.5v19" stroke={palette.hi} strokeWidth="1.3" strokeOpacity=".75" />
          <path d="M13 9.5h6M13 14h6M13 18.5h4.5" stroke={palette.mid} strokeWidth="1.65" strokeLinecap="round" />
        </>
      )}
      {kind === 'herb' && (
        <>
          <path d="M14 24V12" stroke={palette.stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14 17c-5.5-.3-8.5-3.5-8.5-8.5 5 0 8.2 2.9 8.5 8.5Z" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M14 14.5c5.2-.3 8.2-3.4 8.2-8.2-4.8 0-7.9 2.8-8.2 8.2Z" fill={palette.hi} stroke={palette.stroke} strokeWidth="1.35" strokeLinejoin="round" />
        </>
      )}
      {kind === 'pill' && (
        <>
          <circle cx="14" cy="14" r="8.8" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.5" />
          <path d="M9.6 11.4c1.4-2.5 4.8-3.4 7.3-1.8" stroke={palette.hi} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="17.8" cy="17.6" r="1.5" fill={palette.lo} />
        </>
      )}
      {kind === 'relic' && (
        <>
          <path d="M22 4.5 21 10.2 12 19.2 8.8 16 17.8 7Z" fill={palette.hi} stroke={palette.stroke} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M6.5 13.8 14.2 21.5 12.6 23.1 4.9 15.4Z" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M8.6 19.4 5.2 22.8" stroke={palette.lo} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {kind === 'resource' && (
        <>
          <path d="M14 3.4 23 11.2 14 24.6 5 11.2Z" fill={palette.mid} stroke={palette.stroke} strokeWidth="1.45" strokeLinejoin="round" />
          <path d="M14 3.4 10.6 11.2 14 24.6 17.4 11.2Z" fill={palette.hi} fillOpacity=".5" />
        </>
      )}
    </svg>
  );
}

/** 七大道途专属雕金绘本圆章（直接调用 V8-41A 统一厚涂绘本圆章资产） */
export function DaoEmblemIcon({ daoId, size = 34, className, style }: IconProps & { daoId: string }) {
  const asset = resolveUnifiedAsset('dao', daoId);
  return unifiedImg(asset.src, size, className, style, { 'data-dao-emblem': `dao-emb-${daoId}` });
}
