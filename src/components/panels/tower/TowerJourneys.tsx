import { lazy, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ChevronDown, ChevronLeft, ChevronRight, Gem, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../../data/herbs';
import { availableTargets, suppressionYield, towerRegion } from '../../../engine/towerFusion';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { formatDuration, formatNumber } from '../../../utils/format';
import { herbGlyph, InkGlyph } from '../../visuals/InkGlyph';
import './towerJourneys.css';

type JourneyProps = { onClimb: () => void };

function Gate({ onClimb, memory }: JourneyProps & { memory?: boolean }) {
  return <div className="tj-gate">
    <p>{memory ? '旧游仍在，须今生再破第五层，方能驻守。' : '第五层，玄鳞犹在。破关后再来。'}</p>
    <button type="button" className="ink-action tj-gold" onClick={onClimb}>前往登塔</button>
  </div>;
}

// 镇妖不必展开山水，也不取任何一卷的剧本。
function Veiled({ onClimb }: JourneyProps) {
  return <section className="tj-scene">
    <div className="tj-gate">
      <p>山雾太重，这一卷还展不开。</p>
      <button type="button" className="ink-action tj-gold" onClick={onClimb}>返回登塔</button>
    </div>
  </section>;
}
const InkScrolls = lazy(() => import('./exploration/InkScrolls').catch(() => ({ default: Veiled })));
export function TowerExplore(props: JourneyProps) {
  return <InkScrolls {...props} />;
}

function WardWheel({ progress, active }: { progress: number; active: boolean }) {
  return <div className="tj-wheel" aria-hidden="true" data-active={active}>
    <svg viewBox="0 0 300 300" fill="none" stroke="currentColor">
      <circle cx="150" cy="150" r="143" opacity=".5" />
      <circle cx="150" cy="150" r="134" strokeDasharray="1 7" strokeWidth="6" opacity=".58" />
      <circle cx="150" cy="150" r="125" strokeWidth=".6" />
      <g className="tj-orbit">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) =>
          <path key={angle} d="M150 2l6 14-6 9-6-9z M141 17h-6m30 0h-6" fill="#152621" transform={`rotate(${angle} 150 150)`} />)}
      </g>
      <circle cx="150" cy="150" r="143" stroke="#ffdc89" strokeWidth="4" strokeLinecap="round" pathLength={100}
        strokeDasharray={`${Math.max(0, progress * 100)} 100`} transform="rotate(-90 150 150)" />
    </svg>
    <img src="/art/summit/combat.webp" alt="" draggable={false}/>
  </div>;
}

export function TowerSuppress({ onClimb }: JourneyProps) {
  const { bestTowerWave, ascended, peak, active, elapsed, carry, setSuppression } = useGameStore(useShallow((s) => ({
    bestTowerWave: s.bestTowerWave, ascended: s.ascensionCount > 0, peak: s.towerPeakWave, active: s.towerInk.suppression,
    elapsed: Math.floor(s.towerInk.suppressionSeconds), carry: s.towerInk.suppressionCarry, setSuppression: s.setSuppression,
  })));
  const [choice, setChoice] = useState<number | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (restoreFocus.current) primary.current?.focus({ preventScroll: true });
    restoreFocus.current = false;
  }, [active, choice]);
  const targets = useMemo(() => {
    const rows = availableTargets({ bestTowerWave });
    // 已派驻的深渊旧关即使落在最近八处以外，仍能回去续守或收回。
    for (const floor of [active, ...Object.keys(carry).map(Number)]) {
      if (floor && floor <= bestTowerWave && !rows.includes(floor)) rows.push(floor);
    }
    return rows.filter((floor) => ascended || !HERB_MAP[suppressionYield(floor).material].upperRealm)
      .sort((a, b) => a - b);
  }, [bestTowerWave, ascended, active, carry]);
  const selected = choice && targets.includes(choice) ? choice : active ?? targets.at(-1);
  const index = selected ? targets.indexOf(selected) : -1;
  const options = useMemo(() => targets.map((floor) => {
    const supply = HERB_MAP[suppressionYield(floor).material];
    return <option key={floor} value={floor}>第 {floor} 层 · {towerRegion(floor).domain} · {supply.name}</option>;
  }), [targets]);

  if (!selected) return <section className="ink-enter tj-scene tj-ward" data-journey="suppress" aria-label="镇妖">
    <WardWheel active={false} progress={0} /><Gate onClimb={onClimb} memory={peak >= 5} />
  </section>;
  const here = selected === active;
  const region = towerRegion(selected);
  const loot = suppressionYield(selected);
  const herb = HERB_MAP[loot.material];
  const seconds = here ? elapsed : Math.floor(carry[selected] ?? 0);
  const remaining = Math.ceil(loot.seconds - seconds);
  const browse = (delta: number) => setChoice(targets[(index + delta + targets.length) % targets.length]);
  const dispatch = (floor: number | null) => {
    setChoice(selected);
    restoreFocus.current = setSuppression(floor);
  };

  return <section className="ink-enter tj-scene tj-ward" data-journey="suppress" aria-label="镇妖">
    <div className="tj-ward-title">
      <label className="tj-target">
        <span>第 {selected} 层 · {region.domain}</span>
        {targets.length > 1 && <ChevronDown size={17} aria-hidden="true"/>}
        <select data-ward-select aria-label="择一处旧关" value={selected} disabled={targets.length < 2}
          onChange={(e) => setChoice(Number(e.target.value))}>{options}</select>
      </label>
      <h3>{region.enemy}</h3>
    </div>
    <div className="tj-ring">
      {targets.length > 1 && <button type="button" className="tj-slide" aria-label="前一处旧关" onClick={() => browse(-1)}><ChevronLeft /></button>}
      <WardWheel active={here} progress={seconds / loot.seconds} />
      {targets.length > 1 && <button type="button" className="tj-slide" aria-label="后一处旧关" onClick={() => browse(1)}><ChevronRight /></button>}
    </div>
    <div className="tj-offering" data-local-scroll>
      <p className="tj-rewards">
        <span>每 {loot.seconds / 60} 分</span>
        <span><InkGlyph {...herbGlyph(herb)} />{herb.name} × {loot.count}</span>
        <span><Gem aria-hidden="true" size={15}/>{formatNumber(loot.stone)} 灵石</span>
        {loot.dao > 0 && <span><Sparkles aria-hidden="true" size={15}/>{formatNumber(loot.dao)} 道韵</span>}
      </p>
      <p className="tj-condition" data-ward-active={active ?? 'none'}>
        {here ? <>神识正守此地 · <span className="num-tabular" data-ward-remaining={remaining}>{formatDuration(remaining)}</span> 后带回</> :
          active ? `正守第 ${active} 层。改派后，旧处余时留待再来。` :
            seconds ? `续守 ${formatDuration(remaining)} 即有收获。` : '留一缕神识镇守，登塔、闭关时照常采集。'}
      </p>
      <div className="tj-actions">
        {here ? <>
          <button type="button" className="ink-action" onClick={() => dispatch(null)}>收回神识</button>
          <button ref={primary} type="button" className="ink-action tj-gold" onClick={onClimb}>继续登塔</button>
        </> : <>
          {active && <button type="button" className="ink-action"
            onClick={() => { restoreFocus.current = true; setChoice(active); }}>回到驻地</button>}
          <button ref={primary} type="button" data-ward-set className="ink-action tj-gold"
            onClick={() => dispatch(selected)}>{active ? '改守此地' : '镇守此地'}</button>
        </>}
      </div>
    </div>
  </section>;
}
