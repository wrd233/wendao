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
