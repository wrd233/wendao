import { memo } from 'react';

// 暖青金绘本风洞府器物雕刻：统一深暖棕粗描边 (#2c1a0e) + 温润青玉/鎏金/暖石/灵水/丹焰色盘。
// 后续合流 Codex A 的 unifiedArtManifest 后，可直接按 buildingId 叠加精绘贴图。
const OUTLINE = '#2c1a0e';
const jade = 'url(#vein-jade)';
const brass = 'url(#vein-brass)';
const stone = 'url(#vein-stone)';
const water = 'url(#vein-water)';
const flame = 'url(#vein-flame)';

function Carving({ id, stage }: { id: string; stage: number }) {
  switch (id) {
    case 'spirit_spring':
    case 'jade_temper_pool':
    case 'taiyin_pool':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* 暖石假山底座与泉池 */}
          <ellipse cx="50" cy="79" rx="39" ry="12" fill={water} />
          <path fill={stone} d="M12 75 24 48 33 24 46 11 56 26 67 19 82 54 88 73Q50 84 12 75Z" />
          <path fill={jade} d="M22 72 34 34 45 21 53 42 40 73Z" opacity=".9" />
          {/* 灵泉瀑布与波纹 */}
          <path fill={water} d="M40 35Q50 40 60 35Q55 53 60 72Q50 78 36 73Q44 55 40 35Z" />
          <path d="M46 42Q50 58 43 72M54 42Q52 58 58 71M24 81Q48 89 76 80" stroke="#e9fffc" strokeWidth="2" fill="none" />
          {id !== 'spirit_spring' && (
            <circle cx="74" cy="24" r="12" fill={id === 'taiyin_pool' ? brass : jade} />
          )}
        </g>
      );
    case 'herb_plot':
      return (
        <g stroke={OUTLINE} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
          {/* 暖木围栏灵田土墩 */}
          <ellipse cx="50" cy="78" rx="38" ry="11" fill={stone} />
          <path d="M18 78Q50 88 82 78" stroke={brass} strokeWidth="3.2" fill="none" />
          {stage >= 0 && (
            <g transform={`translate(50 76) scale(${0.48 + stage * 0.14})`}>
              {[-1, 1].map((k) => (
                <g key={k} transform={`scale(${k} 1)`}>
                  <path fill={jade} d="M0 0Q5-36 34-49Q19-34 15-16L33-31 20-12Q33-20 42-18Q12 1 0 0Z" />
                  <path d="M2 -3Q16-14 26-30" stroke="#efffd8" strokeWidth="1.8" fill="none" />
                </g>
              ))}
              <path d="M0 0 Q-10-32 3-58" stroke="#c8f29e" strokeWidth="3.2" fill="none" />
              {stage >= 2 && (
                <path
                  fill={stage >= 3 ? '#fff3a8' : brass}
                  d="M0-42Q-20-45-23-68L-6-58 2-82 10-59 24-69Q20-45 0-42Z"
                />
              )}
            </g>
          )}
        </g>
      );
    case 'sword_pool':
    case 'sword_tomb':
    case 'sword_corridor':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="50" cy="79" rx="40" ry="12" fill={water} />
          <ellipse cx="50" cy="78" rx="28" ry="7" fill={jade} opacity=".6" />
          {(id === 'sword_pool' ? [0] : [-26, 26, 0]).map((a) => (
            <g key={a} transform={`rotate(${a} 50 78) translate(0 ${a ? 12 : 0})`}>
              <path fill={brass} d="M44 10 50 4 56 10 53 24 72 19 60 30H40L28 19 47 24Z" />
              <path fill="#e7f7f4" d="M43 30H57L54 68 50 79 46 68Z" />
              <path fill={jade} d="M50 31 55 31 50 74Z" stroke="none" />
            </g>
          ))}
        </g>
      );
    case 'meditation_mat':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="50" cy="80" rx="38" ry="10" fill={stone} />
          {[-60, 60, -32, 32, 0].map((a) => (
            <path
              key={a}
              transform={`rotate(${a} 50 74)`}
              fill={a ? brass : jade}
              d="M50 76Q25 54 50 24Q75 54 50 76Z"
            />
          ))}
          <ellipse cx="50" cy="77" rx="26" ry="6" fill={brass} />
        </g>
      );
    case 'bagua_furnace':
    case 'pill_furnace_node':
    case 'treasure_basin':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="50" cy="84" rx="33" ry="8" fill={stone} opacity=".7" />
          <path d="M26 44Q6 27 16 56L31 61M74 44Q94 27 84 56L69 61M36 69 29 85M64 69 71 85" stroke={brass} strokeWidth="5.5" fill="none" />
          <path fill={stone} d="M18 37H82L75 61Q50 91 25 61Z" />
          <path fill={brass} d="M18 39H82L75 49H25ZM31 59Q50 72 69 59Q50 79 31 59Z" />
          {id === 'treasure_basin' ? (
            <path d="M22 34 34 18 46 24 57 12 77 34Z" fill={brass} />
          ) : (
            <path fill={flame} d="M47 36Q29 30 50 5Q46 23 63 16Q68 29 54 36L52 24Z" />
          )}
          {id === 'bagua_furnace' && (
            <circle cx="50" cy="50" r="43" stroke={brass} strokeDasharray="9 4" strokeWidth="2.8" fill="none" />
          )}
        </g>
      );
    case 'thunder_hall':
    case 'wind_bell_pavilion':
    case 'thunder_pavilion':
      return (
        <g stroke={OUTLINE} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="50" cy="84" rx="38" ry="8" fill={stone} opacity=".75" />
          {[58, 38, 19].slice(0, id === 'thunder_hall' ? 3 : 2).map((y) => (
            <g key={y} transform={`translate(50 ${y}) scale(${0.66 + y / 160} 1)`}>
              <path fill={stone} d="M-23 0H23V24H-23Z" />
              <path fill={id === 'wind_bell_pavilion' ? jade : flame} d="M-16 6H16V21H-16Z" />
              <path stroke={OUTLINE} strokeWidth="3.2" d="M-9 6V21M0 6V21M9 6V21" />
              <path fill={brass} d="M-38-4Q-16 2 0-18Q16 2 38-4L27 5H-27Z" />
            </g>
          ))}
        </g>
      );
    case 'taiji_pool':
      return (
        <g transform="translate(50 50)" stroke={OUTLINE} strokeWidth="2.4">
          <circle r="41" fill={brass} />
          <circle r="34" fill={stone} />
          <path d="M0-34a34 34 0 0 0 0 68A17 17 0 0 0 0 0A17 17 0 0 1 0-34" fill={jade} />
          <circle cy="-17" r="5.5" fill={jade} />
          <circle cy="17" r="5.5" fill={stone} />
        </g>
      );
    case 'celestial_observatory':
    case 'pocket_core':
      return (
        <g transform="translate(50 50)" stroke={OUTLINE} strokeWidth="2.2">
          <circle r="31" fill={stone} />
          {[-28, 48].map((a) => (
            <ellipse key={a} transform={`rotate(${a})`} rx="44" ry="15" fill="none" stroke={brass} strokeWidth="3.2" />
          ))}
          {id === 'pocket_core' ? (
            <path fill={jade} d="M0-24 16 0 0 24-16 0Z" />
          ) : (
            <path d="M-19-10 20 11 0-20-19 14 21-7" stroke="#fff3c8" strokeWidth="2.2" fill="none" />
          )}
        </g>
      );
    case 'bane_banner':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M24 88V10H30V16L80 26 62 40 78 62 30 50V88Z" fill={flame} />
          <path d="M24 10H30V88H24Z" fill={brass} />
        </g>
      );
    case 'aura_monolith':
    case 'soul_stele':
      return (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round">
          <ellipse cx="50" cy="84" rx="35" ry="7" fill={stone} />
          <path fill={stone} d="M22 82 32 22 50 8 68 23 78 82Z" />
          <path stroke={id === 'soul_stele' ? brass : jade} strokeWidth="4.2" strokeLinecap="round" d="M50 20V71M37 33H63L43 51H61L37 68" fill="none" />
        </g>
      );
    default:
      /* 温暖雕石空地地砖，替换原先冷青空心菱形 ◇ */
      return (
        <g>
          <rect x="18" y="18" width="64" height="64" rx="14" fill="rgba(245, 226, 186, 0.08)" stroke="rgba(229, 190, 118, 0.34)" strokeWidth="1.8" />
          <circle cx="50" cy="50" r="11" fill="rgba(229, 190, 118, 0.1)" stroke="rgba(229, 190, 118, 0.32)" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="3" fill="rgba(245, 214, 148, 0.45)" />
        </g>
      );
  }
}

export const Garden = memo(function Garden({ id, stage, level = 1 }: { id: string; stage: number; level?: number }) {
  return (
    <svg className="garden-plot" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <Carving id={id} stage={stage} />
      {Array.from({ length: Math.floor((level - 1) / 3) }, (_, i) => (
        <path key={i} d={`M${36 + i * 10} 94l4-4 4 4-4 4Z`} fill={brass} stroke={OUTLINE} strokeWidth="1.2" />
      ))}
    </svg>
  );
});

export const Courtyard = memo(function Courtyard() {
  return (
    <svg className="garden-edge" aria-hidden="true" viewBox="0 0 500 500" fill="none">
      <defs>
        {Object.entries({
          jade: ['#d4f7dc', '#69c29c', '#3c9675', '#216351', '#16453a'],
          brass: ['#fff4c4', '#f4c868', '#d39337', '#a6641d', '#6e3b11'],
          stone: ['#e0c69f', '#b2885c', '#825937', '#5a3a22', '#3a2313'],
          water: ['#dffcff', '#75d8ea', '#3aa4bf', '#1f6f8a', '#134459'],
          flame: ['#fff4b8', '#ffb347', '#ec692c', '#bd2f1c', '#731710'],
        }).map(([id, colors]) => (
          <linearGradient key={id} id={'vein-' + id} x1=".15" y1=".08" x2=".86" y2=".92">
            {colors.map((c, i) => (
              <stop key={i} offset={i / 4} stopColor={c} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g stroke={brass} opacity=".62">
        {[114, 170, 224, 232, 245].map((r) => (
          <circle key={r} cx="250" cy="250" r={r} opacity={r < 220 ? 0.24 : 0.72} strokeWidth={r === 245 ? 2.4 : 1.3} />
        ))}
        <circle cx="250" cy="250" r="238" strokeDasharray="2 7.5" strokeWidth="5" />
      </g>
    </svg>
  );
});
