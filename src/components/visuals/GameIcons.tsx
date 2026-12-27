import type { CSSProperties } from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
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
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-bag" x1="4" y1="5" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f5d996" />
          <stop offset=".45" stopColor="#b57d3e" />
          <stop offset="1" stopColor="#5e3a1c" />
        </linearGradient>
      </defs>
      <path d="M10 4.5 12 8h4l2-3.5-4 1.2Z" fill="#e9c16c" stroke="#18120c" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9.5 8.5C5.2 11.4 4.2 17.8 6.4 21.8c1.6 2.8 4.4 3.7 7.6 3.7s6-.9 7.6-3.7c2.2-4 1.2-10.4-3.1-13.3Z" fill="url(#gi-bag)" stroke="#1a120a" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M9 9.5h10" stroke="#ffe4a3" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="14" cy="16.5" r="3.4" fill="#2a5a52" stroke="#f7d88b" strokeWidth="1.25" />
      <path d="M14 14.4v4.2M12 16.5h4" stroke="#b9f5e2" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

/** 飞剑玉匣 · 藏剑阁 */
export function SwordIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-blade" x1="5" y1="3" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#eefcf8" />
          <stop offset=".45" stopColor="#86d7cb" />
          <stop offset="1" stopColor="#356e6d" />
        </linearGradient>
      </defs>
      <path d="M22.5 4.2 21.8 10 12 19.8 8.2 16 18 6.2Z" fill="url(#gi-blade)" stroke="#102022" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M20.8 5.8 11.2 15.4" stroke="#ffffff" strokeOpacity=".65" strokeWidth="1" strokeLinecap="round" />
      <path d="M6.4 13.8 14.2 21.6 12.6 23.2 4.8 15.4Z" fill="#eab959" stroke="#1b1309" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8.6 19.4 5 23" stroke="#b5513d" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="4.6" cy="23.4" r="1.7" fill="#f7d788" stroke="#1c140b" strokeWidth="1" />
    </svg>
  );
}

/** 镇妖古塔 · 锁妖塔 */
export function TowerIcon({ size = 24, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-tower" x1="14" y1="2" x2="14" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffe5a3" />
          <stop offset=".45" stopColor="#d89d45" />
          <stop offset="1" stopColor="#693c1c" />
        </linearGradient>
      </defs>
      <path d="M14 2.2 15.6 5.8H12.4Z" fill="#fff0be" stroke="#1a120a" strokeWidth="1" />
      <path d="M7.5 9.2 14 5.5 20.5 9.2 18.8 10.6H9.2Z" fill="url(#gi-tower)" stroke="#19120b" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M5.4 15.2 14 11.4 22.6 15.2 20.5 16.8H7.5Z" fill="url(#gi-tower)" stroke="#19120b" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M3.8 21.2 14 17.4 24.2 21.2 22.2 23.2H5.8Z" fill="url(#gi-tower)" stroke="#19120b" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="10.4" y="10.6" width="7.2" height="3.2" fill="#2c2420" stroke="#19120b" strokeWidth="1" />
      <rect x="8.8" y="16.8" width="10.4" height="3.2" fill="#2c2420" stroke="#19120b" strokeWidth="1" />
      <path d="M7.4 23.2h13.2v2.4H7.4Z" fill="#4f2c1b" stroke="#19120b" strokeWidth="1.15" />
      <path d="M13 18.2h2v4.6h-2Z" fill="#63e2c7" />
    </svg>
  );
}

/** 洞天灵府 · 洞府 */
export function CaveIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-cave" x1="14" y1="4" x2="14" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8ce4ce" />
          <stop offset=".55" stopColor="#3c8a7b" />
          <stop offset="1" stopColor="#1b4342" />
        </linearGradient>
      </defs>
      <path d="M4.2 23.5 9.2 9.5 14 4.5 19.5 10 23.8 23.5Z" fill="url(#gi-cave)" stroke="#0f1f21" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M10.4 23.5v-6.2a3.6 3.6 0 0 1 7.2 0v6.2Z" fill="#131c23" stroke="#f0c770" strokeWidth="1.3" />
      <circle cx="14" cy="17.8" r="1.7" fill="#ffe194" />
      <path d="M3 23.8h22" stroke="#d8b062" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 山河长卷 · 山河图 */
export function ScrollMapIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-scroll" x1="5" y1="6" x2="23" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f4e6c3" />
          <stop offset=".6" stopColor="#cdb07b" />
          <stop offset="1" stopColor="#8d6b3b" />
        </linearGradient>
      </defs>
      <rect x="6" y="6.5" width="16" height="15" rx="1.6" fill="url(#gi-scroll)" stroke="#1b140d" strokeWidth="1.25" />
      <rect x="3.5" y="4.8" width="3.2" height="18.4" rx="1.4" fill="#d9a54a" stroke="#1b140d" strokeWidth="1.2" />
      <rect x="21.3" y="4.8" width="3.2" height="18.4" rx="1.4" fill="#d9a54a" stroke="#1b140d" strokeWidth="1.2" />
      <path d="M8.5 17.5 12 12.2 14.8 15 17.6 10.8 19.8 17.5Z" fill="#2e6b62" stroke="#163532" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="17.2" cy="9.5" r="1.35" fill="#d95244" />
    </svg>
  );
}

/** 仙途玉册 · 仙途录 */
export function ChronicleBookIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-book" x1="6" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#375d66" />
          <stop offset="1" stopColor="#172c34" />
        </linearGradient>
      </defs>
      <rect x="5.5" y="4" width="17" height="20" rx="2.4" fill="url(#gi-book)" stroke="#e9c16c" strokeWidth="1.35" />
      <path d="M9 4.5v19" stroke="#e9c16c" strokeWidth="1.2" strokeOpacity=".75" />
      <rect x="11.8" y="8" width="7.2" height="9.2" rx="1" fill="#f3e2bb" stroke="#1b140d" strokeWidth="1" />
      <path d="M15.4 9.8v5.6" stroke="#8e2c22" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M7.2 8.5H8.8M7.2 14H8.8M7.2 19.5H8.8" stroke="#f6d68c" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** 游历山门 · 牌坊 */
export function MountainGateIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M3.5 9.2Q14 4.4 24.5 9.2L22.6 11.4H5.4Z" fill="#e7ba5d" stroke="#1a120a" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M7 11.4h14v2.6H7Z" fill="#9a372a" stroke="#1a120a" strokeWidth="1.1" />
      <path d="M7.5 14v9.5M20.5 14v9.5M11.5 14v9.5M16.5 14v9.5" stroke="#d9bc84" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M4.5 23.5h19" stroke="#f0ca75" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** 聚灵宝匣 · 挂机宝箱 */
export function CofferChestIcon({ size = 22, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-chest" x1="4" y1="6" x2="24" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f6d486" />
          <stop offset=".48" stopColor="#b87631" />
          <stop offset="1" stopColor="#5c3016" />
        </linearGradient>
      </defs>
      <path d="M4.5 11.5 6.8 6.5h14.4l2.3 5Z" fill="#e9b959" stroke="#1c130a" strokeWidth="1.25" strokeLinejoin="round" />
      <rect x="4.5" y="11.5" width="19" height="11.5" rx="2" fill="url(#gi-chest)" stroke="#1c130a" strokeWidth="1.3" />
      <path d="M4.5 14.5h19" stroke="#ffe5a3" strokeWidth="1.5" />
      <rect x="11.6" y="12.5" width="4.8" height="5.4" rx="1.2" fill="#2c7369" stroke="#ffe49e" strokeWidth="1.2" />
      <circle cx="14" cy="15.2" r="1.15" fill="#fff0be" />
    </svg>
  );
}

/** 玉简传书 */
export function DispatchSlipIcon({ size = 20, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <rect x="6.5" y="4" width="15" height="20" rx="2" fill="#264b4a" stroke="#e9c16c" strokeWidth="1.35" />
      <path d="M10.5 8.5h7M10.5 13h7M10.5 17.5h4.5" stroke="#d9f6ea" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="18.2" cy="18.5" r="2.1" fill="#d94f43" stroke="#ffe2c8" strokeWidth=".9" />
    </svg>
  );
}

/** 古铜罗盘 · 存档与设置 */
export function CompassSealIcon({ size = 20, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <circle cx="14" cy="14" r="9.5" fill="#242c33" stroke="#e5b95c" strokeWidth="1.5" />
      <circle cx="14" cy="14" r="6" fill="#131c22" stroke="#85b5a8" strokeWidth="1" strokeDasharray="2 2" />
      <path d="M14 6.8 16.2 14 14 21.2 11.8 14Z" fill="#f3cd78" stroke="#18120a" strokeWidth=".9" />
      <path d="M14 6.8 16.2 14H11.8Z" fill="#d95446" />
      <circle cx="14" cy="14" r="1.6" fill="#fff1c4" />
    </svg>
  );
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
  return (
    <svg {...base(size, className, style)}>
      <path d="M12.5 6.2 4.8 14l7.7 7.8v-4.6h10.5v-6.4H12.5Z" fill="#f1cc79" stroke="#1a120a" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M12.5 12.2h8.5" stroke="#fff4ce" strokeWidth="1.1" strokeOpacity=".6" strokeLinecap="round" />
    </svg>
  );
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
  return (
    <svg {...base(size, className, style)}>
      <path d="M14.6 3.5c1.8 4.4 6.6 6.4 6.6 12.2a7.2 7.2 0 1 1-14.4 0c0-3.2 1.8-5.7 3.7-7.7.1 2.2 1.1 3.3 2.3 3.7-.3-3 .2-5.7 1.8-8.2Z" fill="#f29b4b" stroke="#1f1108" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M14.2 12.2c1.2 2.2 3.1 3.3 3.1 5.7a3.3 3.3 0 1 1-6.6 0c0-1.9 1.3-3.5 3.5-5.7Z" fill="#fff0b3" />
    </svg>
  );
}

/** 灵石晶矿 */
export function SpiritStoneIcon({ size = 16, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-stone" x1="4" y1="3" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff3cd" />
          <stop offset=".45" stopColor="#f5c96e" />
          <stop offset="1" stopColor="#a8682c" />
        </linearGradient>
      </defs>
      <path d="M14 2.8 23 11 14 25.2 5 11Z" fill="url(#gi-stone)" stroke="#1a120a" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M5.6 11h16.8M14 2.8 10.6 11 14 25.2 17.4 11Z" stroke="#6c421b" strokeWidth="1.05" strokeLinejoin="round" />
    </svg>
  );
}

/** 岁月凝露 */
export function TimeDewIcon({ size = 16, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M14 3.5C14 3.5 7 12.3 7 17.2a7 7 0 1 0 14 0C21 12.3 14 3.5 14 3.5Z" fill="#6fdcc8" stroke="#102122" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M11.2 15.8c0 2.1 1.4 3.7 3.2 4" stroke="#ecfff8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 灵气丹元 */
export function QiOrbIcon({ size = 16, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <radialGradient id="gi-qi" cx="38%" cy="34%" r="64%">
          <stop offset="0" stopColor="#ebfff8" />
          <stop offset=".5" stopColor="#72dfca" />
          <stop offset="1" stopColor="#266d66" />
        </radialGradient>
      </defs>
      <circle cx="14" cy="14" r="9.2" fill="url(#gi-qi)" stroke="#0f2224" strokeWidth="1.35" />
      <path d="M9.5 11.2c1.5-2.6 5.2-3.4 7.7-1.6" stroke="#ffffff" strokeOpacity=".72" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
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
  return (
    <svg {...base(size, className, style)}>
      <defs>
        <linearGradient id="gi-fist" x1="6" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset=".48" stopColor="#f5be41" />
          <stop offset="1" stopColor="#c47412" />
        </linearGradient>
      </defs>
      <path
        d="M8.5 11.5V7.8a1.7 1.7 0 0 1 3.4 0v3.2m0-3.8a1.7 1.7 0 0 1 3.4 0v3.8m0-3.2a1.7 1.7 0 0 1 3.4 0v3.7m0-2.1a1.6 1.6 0 0 1 3.2 0v5.6c0 4.5-3.1 7.6-7.6 7.6h-1.8c-4.2 0-7.2-2.6-7.6-6.9l-.4-3.7a1.8 1.8 0 0 1 3.6-.3l.4 2.4"
        fill="url(#gi-fist)"
        stroke="#2b1606"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.6 15.2h7.6" stroke="#fff7d1" strokeWidth="1.35" strokeLinecap="round" strokeOpacity=".78" />
    </svg>
  );
}

/** 故事书卷 · 独立剧情与传记入口 */
export function StoryBookIcon({ size = 20, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M4.5 7.5c2.8-1.4 6.6-1.2 9.5 1 2.9-2.2 6.7-2.4 9.5-1v13.6c-2.8-1.3-6.6-1.1-9.5 1.1-2.9-2.2-6.7-2.4-9.5-1.1Z" fill="#f7ebd0" stroke="#362212" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14 8.5v13.6" stroke="#9e6d36" strokeWidth="1.4" />
      <path d="M7.2 11.5h4.2M7.2 14.8h4.2M16.6 11.5h4.2M16.6 14.8h3.5" stroke="#8a5a2b" strokeWidth="1.35" strokeLinecap="round" />
      <path d="M18.6 6.2v4.6l1.6-1.2 1.6 1.2V6.2Z" fill="#d94235" stroke="#361410" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** 封印金锁 · 未解锁槽位标识 */
export function LockBadgeIcon({ size = 20, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M9.5 12.2V9.4a4.5 4.5 0 0 1 9 0v2.8" stroke="#d8b67b" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="6.5" y="12" width="15" height="11.5" rx="2.6" fill="#7d5830" stroke="#241509" strokeWidth="1.45" />
      <circle cx="14" cy="17" r="1.8" fill="#ffe7a8" />
      <path d="M14 18.6v2.1" stroke="#ffe7a8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 详情感叹印 · 复杂数据折叠入口 */
export function InfoExclaimIcon({ size = 18, className, style }: IconProps) {
  return (
    <svg {...base(size, className, style)}>
      <path d="M14 2.8 24.8 14 14 25.2 3.2 14Z" fill="#6d4723" stroke="#f2c873" strokeWidth="1.55" strokeLinejoin="round" />
      <path d="M14 8.4v6.8" stroke="#fff3cf" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="14" cy="19.1" r="1.45" fill="#fff3cf" />
    </svg>
  );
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

const DAO_EMBLEM_PALETTE: Record<string, { bg1: string; bg2: string; rim: string; hi: string }> = {
  alchemy_sage:     { bg1: '#f07148', bg2: '#7a1f16', rim: '#f5c96d', hi: '#ffe7b3' },
  market_tycoon:    { bg1: '#f2c14e', bg2: '#7d4910', rim: '#ffe399', hi: '#fff4cb' },
  gear_soul:        { bg1: '#53b7a5', bg2: '#154745', rim: '#f3ca72', hi: '#e6fff8' },
  cave_world:       { bg1: '#5ba86e', bg2: '#1d4d2c', rim: '#ecc36c', hi: '#e6ffde' },
  meridian_innate:  { bg1: '#58a4d4', bg2: '#1a3f68', rim: '#f0c772', hi: '#e3f5ff' },
  talent_sovereign: { bg1: '#9d72d6', bg2: '#3f2269', rim: '#f5cf7d', hi: '#f2e5ff' },
  sect_court:       { bg1: '#d98842', bg2: '#5c2d12', rim: '#f5cc74', hi: '#ffedd1' },
};

/** 七大道途专属雕金绘本圆章（暖棕粗描边，统一大道阶途与阶碑视觉） */
export function DaoEmblemIcon({ daoId, size = 34, className, style }: IconProps & { daoId: string }) {
  const p = DAO_EMBLEM_PALETTE[daoId] ?? DAO_EMBLEM_PALETTE.gear_soul;
  const gid = `dao-emb-${daoId}`;
  return (
    <svg {...base(size, className, style)} viewBox="0 0 36 36">
      <defs>
        <radialGradient id={gid} cx="35%" cy="28%" r="72%">
          <stop offset="0" stopColor={p.bg1} />
          <stop offset="1" stopColor={p.bg2} />
        </radialGradient>
      </defs>
      {/* 外圈暖棕描边 + 雕金圆环 */}
      <circle cx="18" cy="18" r="15.8" fill={p.rim} stroke="#2c1a0e" strokeWidth="2.1" />
      <circle cx="18" cy="18" r="12.6" fill={`url(#${gid})`} stroke="#2c1a0e" strokeWidth="1.4" />
      <path d="M9.5 11.2A11 11 0 0 1 23 8.5" stroke="#ffffff" strokeOpacity=".34" strokeWidth="1.4" strokeLinecap="round" />
      {/* 丹道 · 丹炉火焰 */}
      {daoId === 'alchemy_sage' && (
        <g stroke="#2c1a0e" strokeWidth="1.25" strokeLinejoin="round">
          <path d="M18 8.8c2 3.1 4.6 4.4 4.6 7.4a4.6 4.6 0 0 1-9.2 0c0-2 1.2-3.7 2.4-5 .2 1.4.8 2 1.5 2.2-.2-1.8.1-3.3.7-4.6Z" fill={p.hi} />
          <path d="M11.6 19.4h12.8l-1.5 5.4c-.4 1.3-1.6 2-3 2h-3.8c-1.4 0-2.6-.7-3-2Z" fill={p.rim} />
          <path d="M14 22h8" stroke="#6c3a10" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {/* 商道 · 元宝通宝 */}
      {daoId === 'market_tycoon' && (
        <g stroke="#2c1a0e" strokeWidth="1.25" strokeLinejoin="round">
          <circle cx="18" cy="18" r="7.5" fill={p.rim} />
          <rect x="15.2" y="15.2" width="5.6" height="5.6" rx=".8" fill={p.bg2} />
          <path d="M13 13.5c1.6-1.6 4.2-2.2 6.8-1.5" stroke={p.hi} strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </g>
      )}
      {/* 剑道 · 青锋双翼 */}
      {daoId === 'gear_soul' && (
        <g stroke="#2c1a0e" strokeWidth="1.25" strokeLinejoin="round">
          <path d="M24.8 10.6 23.6 15.8 15.8 23.6 12.6 20.4 20.4 12.6Z" fill={p.hi} />
          <path d="M10.4 18.2 18 25.8 16.4 27.2 8.8 19.6Z" fill={p.rim} />
          <path d="M12.5 23.6 9.6 26.5" stroke={p.rim} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {/* 阵道 · 八卦阵盘 */}
      {daoId === 'cave_world' && (
        <g stroke="#2c1a0e" strokeWidth="1.25" strokeLinejoin="round">
          <polygon points="18,9.2 25.4,13.5 25.4,22.5 18,26.8 10.6,22.5 10.6,13.5" fill={p.rim} fillOpacity=".28" stroke={p.hi} strokeWidth="1.4" />
          <path d="M18 11.6 22.8 18 18 24.4 13.2 18Z" fill={p.hi} />
          <circle cx="18" cy="18" r="2.2" fill={p.bg2} />
        </g>
      )}
      {/* 脉道 · 经络灵珠 */}
      {daoId === 'meridian_innate' && (
        <g stroke="#2c1a0e" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M18 10.2v15.6M11.6 15.2l6.4-2.2 6.4 2.2M12.4 21.8l5.6-2 5.6 2" stroke={p.hi} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="18" cy="11.2" r="2.5" fill={p.hi} />
          <circle cx="18" cy="18" r="3" fill={p.rim} />
          <circle cx="18" cy="24.8" r="2.2" fill={p.hi} />
        </g>
      )}
      {/* 星道 · 北斗星芒 */}
      {daoId === 'talent_sovereign' && (
        <g stroke="#2c1a0e" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M18 8.8 20.4 15.4 27 18 20.4 20.6 18 27.2 15.6 20.6 9 18 15.6 15.4Z" fill={p.hi} />
          <circle cx="18" cy="18" r="2.4" fill={p.rim} />
        </g>
      )}
      {/* 宗道 · 宗门宝殿 */}
      {daoId === 'sect_court' && (
        <g stroke="#2c1a0e" strokeWidth="1.25" strokeLinejoin="round">
          <path d="M9.6 17.6 18 10.6l8.4 7H9.6Z" fill={p.hi} />
          <rect x="12.2" y="17.6" width="11.6" height="7.6" rx="1" fill={p.rim} />
          <rect x="16.2" y="20" width="3.6" height="5.2" fill={p.bg2} />
        </g>
      )}
    </svg>
  );
}
