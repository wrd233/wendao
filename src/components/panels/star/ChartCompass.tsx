import { memo, useState, type CSSProperties } from 'react';
import { LAWS } from '../../../data/laws';
import { TALENT_BRANCHES } from '../../../data/talents';
import { STAR_CORE_REALMS } from '../../../data/starCores';
import { chosenStarPalaces, palaceInvestment } from '../../../engine/constellationEngine';
import { activeLaws } from '../../../engine/lawEngine';
import { sovereignPalace } from '../../../engine/singularityEngine';
import { starExtensionsUnlocked, starFusionUnlocked } from '../../../engine/progressionUnlocks';
import type { starDisclosure } from '../../../engine/cultivationDisclosure';
import type { GameState } from '../../../types/game';
import { orbit } from './skyOrbit';
import { BRANCH_STYLE, compass, type CompassId, type StarView } from './chartGeometry';
import { useTurningSky } from './useTurningSky';

export type DialAction = 'omens' | 'journal' | 'laws' | 'cores';

const engraved: Record<CompassId, string> = {
  path: 'M3 26L12 16 17 17 23 12 31 7 40 12 34 22 23 12M7 33Q17 23 34 30T44 32M7 37L27 35',
  cave: 'M4 34L17 14 22 22 29 8 45 32 34 28 28 36 23 31 9 36M10 31L15 27 17 17M24 20L28 16 32 25M8 40Q23 36 40 39',
  sword: 'M5 42L19 26 20 20 43 5 27 28 20 29M12 21Q27 28 28 37M18 14Q3 18 9 25M32 18Q45 16 38 32L30 34',
  alchemy: 'M8 13Q25 16 39 13M12 14Q14 20 10 25Q5 37 24 37Q43 37 37 25L35 14M12 20Q25 23 36 20M10 26Q25 30 38 26M16 36L14 41M32 36L34 41M22 12Q16 8 26 3Q20 8 29 10',
  fortune: 'M23 3L41 23 23 42 5 23ZM23 8V37M10 23H37M14 17L31 32M30 16L15 31M2 11Q12 2 16 7M33 39Q43 41 45 30',
  spirit: 'M24 39Q11 21 24 7Q37 21 24 39ZM21 35Q21 24 6 16Q5 35 22 38M28 35Q28 24 42 16Q43 35 26 38M12 37H36',
  body: 'M8 9Q20 12 24 5Q30 12 40 9V23Q39 32 24 42Q9 32 8 23ZM24 10V37M10 21Q24 15 38 21M13 26L24 30 35 26',
  thunder: 'M18 5L7 22 22 20 16 42 41 16 27 19 33 5ZM8 8L3 15M32 35L42 24',
};

const scaleMarks = Array.from({ length: 120 }, (_, i) => {
  const mark = i % 10 === 0 ? 12 : i % 5 === 0 ? 8 : 3;
  return <path key={i} d={'M240 13v' + mark} transform={'rotate(' + (3 * i) + ' 240 240)'} />;
});

// Eight carved runes and a stationary scale. The outer jewels report
// actually woven laws and slotted cores, never just ownership.
const Brass = memo(function Brass({ woven, socket, read }: { woven: number; socket: number; read: number }) {
  return <svg viewBox="0 0 480 480" className="sky-brass" aria-hidden="true">
    <g className="sky-engraved">{scaleMarks}
      <circle cx="240" cy="240" r="230" />
      <circle cx="240" cy="240" r="216" />
      <circle cx="240" cy="240" r="208" strokeDasharray="1 7" />
      <circle cx="240" cy="240" r="176" />
      <circle cx="240" cy="240" r="172" strokeDasharray="85 5" />
    </g>
    <g className="sky-equator">
      <ellipse cx="240" cy="240" rx="229" ry="84" transform="rotate(-35 240 240)" />
      <ellipse cx="240" cy="240" rx="229" ry="84" transform="rotate(35 240 240)" />
      <circle cx="240" cy="240" r="95" />
      <circle cx="240" cy="240" r="98" strokeDasharray="1 6" />
    </g>
    {LAWS.map(({ id }, i) => (
      <g key={id} transform={'rotate(' + (15 + i * 30) + ' 240 240)'} className="sky-law-jewel"
        data-state={woven & (1 << i) ? 'woven' : read & (1 << i) ? 'known' : 'veiled'}>
        <path d="M240 4l6 9-6 9-6-9Z" />
        <circle cx="240" cy="13" r="2.6" />
      </g>
    ))}
    {STAR_CORE_REALMS.map((r, i) => (
      <g key={r} transform={'rotate(' + (i * 60 + 30) + ' 240 240)'} data-socketed={!!(socket & (1 << i))}>
        <circle cx="240" cy="65" r="6" />
        <path d="M240 54l2.5 9 7 2-7 2-2.5 9-2.5-9-7-2 7-2Z" />
      </g>
    ))}
    <path className="sky-north" d="M233 71H247L240 80ZM240 65V57" />
  </svg>;
});

const Moon = memo(function Moon() {
  return <svg viewBox="0 0 150 150" aria-hidden="true" className="sky-moon">
    <defs>
      <radialGradient id="well-moon" cx=".33" cy=".23" r=".77">
        <stop offset="0" stopColor="#f9ecbd" />
        <stop offset=".72" stopColor="#dbbd7e" />
        <stop offset="1" stopColor="#887154" />
      </radialGradient>
    </defs>
    <circle cx="75" cy="75" r="73" fill="#0a1a24" stroke="#e7ce913b" />
    <circle cx="75" cy="75" r="69" fill="none" stroke="#e7ce917f" strokeDasharray="110 15 2 31" />
    <circle cx="75" cy="75" r="61" fill="url(#well-moon)" />
    <circle cx="80" cy="81" r="60" fill="#102935" />
    <path fill="#0c202c" d="M20 82L42 59L54 73L65 54L99 97L109 79L131 100Q114 152 50 132Z" />
    <path fill="none" stroke="#a7e5d5" strokeOpacity=".5"
      d="M23 101l24-2 16 2 22-2 42 3M49 104l31-1 17 2M39 108l62-1M56 112l32 1M59 121l25-2" />
    <ellipse cx="76" cy="108" rx="23" ry="7" stroke="#e6d1a5" fill="none" className="sky-ripple" />
  </svg>;
});

export function ChartCompass({ state, view, onChoose, onOpen, omen, lawEcho, visible, guide }: {
  state: GameState;
  view: StarView;
  onChoose: (id: StarView) => void;
  onOpen: (id: DialAction) => void;
  omen: string;
  lawEcho?: string;
  visible: ReturnType<typeof starDisclosure>;
  guide?: string;
}) {
  const extensions = starExtensionsUnlocked(state);
  // 一阶已能用星宿来升二阶：无星核时收在「更多星路」，引路仍可直接命中。
  const [open, unfold] = useState(false);
  const foldable = extensions && !visible.extensions;
  const extra = visible.extensions || foldable && (open || view === 'outer' || view === 'constellations');
  const fusion = starFusionUnlocked(state);
  const entered = chosenStarPalaces(state);
  const chief = sovereignPalace(state);
  const lead = chief ?? entered.sort((a, b) => palaceInvestment(state, b) - palaceInvestment(state, a))[0];
  const seat = compass.findIndex(id => id === view);
  const ring = useTurningSky(compass.length, Math.max(0, seat), i => onChoose(compass[i]));
  const laws = activeLaws(state);
  const masks = (ids: readonly string[]) => LAWS.reduce((bits, law, i) => ids.includes(law.id) ? bits | (1 << i) : bits, 0);
  const cores = state.starCoreSockets.reduce((bits, id, i) => id ? bits | (1 << i) : bits, 0);
  const lawsOpen = state.unlockedSystems.includes('laws');
  return <div className="armillary-frame">
    <div className="armillary-dial" aria-label="浑天星盘，轻拨转宫，或用左右方向键切换" role="group" {...ring}>
      <Brass woven={masks(laws.map(law => law.id))} socket={cores} read={masks(state.learnedLaws)} />
      <div className="sky-rotor">
        <svg viewBox="0 0 480 480" aria-hidden="true" className="sky-threads">
          <circle cx="240" cy="240" r="134.4" />
          <circle cx="240" cy="240" r="162" strokeDasharray="1 6" />
          {compass.map((id, i) => <g key={id} transform={'rotate(' + i * 45 + ' 240 240)'}>
            <path d="M240 68v66l95 11M240 105v74M193 127L174 81" />
          </g>)}
        </svg>
        {compass.map((id, i) => {
          const { x, y } = orbit(i, compass.length, 28);
          const amount = palaceInvestment(state, id);
          const primary = chief === id;
          return <button key={id} type="button" className="sky-seat" data-palace={id} data-seat={i}
            data-chief={primary} data-entered={entered.some(p => p === id)}
            data-guide={id === (lead ?? 'cave') ? 'talents-palace' : undefined}
            aria-label={TALENT_BRANCHES[id].name + (primary ? '，主宫' : '') + '，已入' + amount + '重'}
            aria-pressed={view === id} onClick={() => onChoose(id)}
            style={{ left: x + '%', top: y + '%', '--pigment': BRANCH_STYLE[id].pigment } as CSSProperties}>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d={engraved[id]} /></svg>
            <span>{BRANCH_STYLE[id].short}</span>
            {amount > 0 && <small>{amount}</small>}
          </button>;
        })}
      </div>
      <button className="sky-observe" type="button" data-star-action="omens" aria-label={'观兆推演台' + (omen === '推演台' ? '' : '，' + omen)}
        onClick={() => onOpen('omens')}>
        <Moon />
        <strong>观兆</strong><span>{omen}</span>
      </button>
      {(visible.fusion || guide === 'talents-hybrid') && <button className="sky-gate sky-east" type="button" data-palace="hybrid"
        aria-pressed={view === 'hybrid'} data-veiled={!fusion} data-guide={!fusion ? 'talents-hybrid' : undefined}
        onClick={() => onChoose('hybrid')}><span>跨系</span>融合</button>}
      {extra && <button className="sky-gate sky-west" type="button" data-palace="outer" aria-pressed={view === 'outer'}
        data-veiled={!extensions} onClick={() => onChoose('outer')}><span>外垣</span>辅星</button>}
      {(extra || guide === 'talents-constellations') && <button className="sky-gate sky-dipper" type="button" data-palace="constellations"
        aria-pressed={view === 'constellations'} data-veiled={!extensions}
        data-guide={!extensions ? 'talents-constellations' : undefined}
        onClick={() => onChoose('constellations')}>十二星宿</button>}
      {extra && <button className="sky-gate sky-cores" type="button" data-star-action="cores" data-veiled={!extensions}
        onClick={() => onOpen('cores')}>虚空星孔{extensions && <small>{state.starCoreSockets.filter(Boolean).length} / {STAR_CORE_REALMS.length}</small>}</button>}
    </div>
    <div className="sky-margins">
      <button type="button" data-star-action="journal" onClick={() => onOpen('journal')}>
        观星手记
      </button>
      {foldable ? <button type="button" data-star-action="more" aria-expanded={extra} onClick={() => {
        if (extra && view !== 'path') onChoose('path');
        unfold(!extra);
      }}>{extra ? '收起星路' : '更多星路'}</button> : <span>轻拨换宫</span>}
      {visible.laws && <button type="button" data-star-action="laws" aria-label={lawsOpen ? '法则星穹' : '法则星穹，合体初开'}
        onClick={() => onOpen('laws')}>
        法则星穹
        {(!lawsOpen || lawEcho) && <small>{lawsOpen ? lawEcho : '合体初开'}</small>}
      </button>}
    </div>
  </div>;
}
