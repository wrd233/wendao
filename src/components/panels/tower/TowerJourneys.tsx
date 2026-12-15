import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, Gem, Sparkles } from 'lucide-react';
import { HERB_MAP } from '../../../data/herbs';
import { POOL_READINGS, earlierReading, poolReading, poolWitness, type PoolSpot, type TowerClue } from '../../../engine/towerClues';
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

const SPOTS: readonly [PoolSpot, string][] = [['plum', '寒梅'], ['stele', '北崖碑'], ['pool', '潭心']];
const CRAG = towerRegion(5);
const FOCUS = { plum: '28% 38%', stele: '75% 43%', pool: '50% 74%' };

function whisper(witness: ReturnType<typeof poolWitness>, sense: boolean): string {
  const seen = witness.discoveries;
  if (!witness.cleared) return '旧迹可温。今生再破第五层，方可涉水。';
  if (!seen.includes('echo') && ['stele', 'pool', 'plum'].every((key) => seen.includes(key))) return '三处暖意相合。再去潭心，看那一朵水中梅。';
  if (seen.includes('echo')) {
    if (witness.alchemy && !seen.includes('frost')) return '丹火方歇，潭心新苞上多了一层细霜。';
    if (witness.foundation && !seen.includes('root')) return '筑基后再看，碑下流水竟有吐纳之声。';
    if ((witness.sword || witness.peak >= 10) && !seen.includes('return')) return '故地风动。梅枝起落，似曾相识。';
    return seen.includes('frost') ? '霜铃依旧，流水为谁而暖？' : '霜铃留了根。待识丹火，不妨再来。';
  }
  if (!seen.includes('plum') && seen.includes('pool')) return '水里那朵梅，是从哪一枝上落下来的？';
  if (!seen.includes('stele') && seen.includes('plum')) return '顺水向北，崖上有三痕不留雪。';
  if (seen.includes('stele')) return '一道细流没入潭心，花影轻轻一颤。';
  return sense ? '梅、碑、水纹，三处暖意彼此应和。' : '点画中物，循一缕暖意入潭。';
}

// 暖流在水中梅旁转弯。采下花后只留一支新苞，辨过月霜，花上露珠随之消去。
function FrostBell({ rooted, gathered }: { rooted: boolean; gathered: boolean }) {
  return <svg className="tj-plant" aria-hidden="true" viewBox="0 0 84 68" fill="none" strokeLinecap="round">
    <path d="M3 56Q27 62 73 55M20 63Q46 66 81 60M12 53Q37 47 62 52" stroke="#bdffe6" opacity=".72"/>
    <path d="M42 56Q43 36 62 30Q58 47 42 56M41 55Q23 52 19 36Q37 40 41 55" fill="#62a590" stroke="#b6eac3"/>
    <path d="M41 56Q42 34 33 23Q47 34 41 56" fill="#b0d797"/>
    {rooted ? <>
      <path d="M41 54Q39 38 45 27" stroke="#caefce" strokeWidth="2"/>
      <path d="M45 35Q31 26 48 10Q57 24 45 35" fill="#b5ceee" stroke="#fbffe8" strokeWidth="1.5"/>
      <path d="M45 34Q45 24 49 13" stroke="#fffedd" strokeWidth="2"/>
      {!gathered && <g fill="#ffffeb">
        <circle cx="52" cy="21" r="2"/><circle cx="42" cy="15" r="2"/><circle cx="60" cy="30" r="2.3"/>
      </g>}
    </> : <>
      <path d="M41 54Q30 0 58 9Q63 10 65 17" stroke="#c9e7bf" strokeWidth="2"/>
      <path d="M53 30Q58 14 65 15Q74 14 81 25L75 24L72 29L66 26L62 31L58 27Z" fill="#b3d7ec" stroke="#fffced" strokeWidth="1.6"/>
      <path d="M62 28Q61 20 65 16L71 27" stroke="#fffdea"/>
    </>}
  </svg>;
}

function PoolSurface({ open, sense, clue, witness }: {
  open: (spot: PoolSpot, clue: TowerClue) => void;
  sense: boolean;
  clue: TowerClue | null;
  witness: ReturnType<typeof poolWitness>;
}) {
  const focus = clue ? POOL_READINGS[clue].spot : undefined;
  const rooted = witness.discoveries.includes('echo');
  return <div className="tj-paint-clip">
    <div className="tj-paint" data-sense={sense} data-focus={focus}
      style={{ transformOrigin: focus && FOCUS[focus] }}>
      <div className="tj-paint-light" aria-hidden="true" />
      {(rooted || clue === 'echo') && <FrostBell rooted={rooted} gathered={witness.discoveries.includes('frost')} />}
      {!focus && witness.peak >= 5 && <>
        {sense && <svg className="tj-warmth" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <path d="M270,360 C215,515 405,700 510,725 C675,700 760,490 754,421"/>
          <path d="M270,395 C410,709 540,830 760,450"/>
        </svg>}
        {SPOTS.map(([spot, label]) => {
          const clue = poolReading(witness, spot);
          const familiar = witness.discoveries.includes(clue);
          const newMeaning = spot !== clue && !familiar && witness.cleared;
          return <button key={spot} type="button" data-clue={spot} className="tj-spot"
            data-seen={familiar} data-again={newMeaning}
            aria-label={`察看${label}${newMeaning ? ' · 再悟' : familiar ? ' · 旧迹' : ''}`}
            onClick={() => open(spot, clue)}>
            <span className="tj-light" aria-hidden="true" />
            <span>{familiar && <Check size={13} aria-hidden="true" />}{label}{newMeaning && <em>再悟</em>}</span>
          </button>;
        })}
      </>}
    </div>
  </div>;
}

export function TowerExplore({ onClimb }: JourneyProps) {
  const witness = useGameStore(useShallow(poolWitness));
  const observe = useGameStore((s) => s.observeClue);
  const [sense, setSense] = useState(false);
  const [clue, setClue] = useState<TowerClue | null>(null);
  const [gathered, setGathered] = useState(false);
  const scene = useRef<HTMLElement>(null);
  const previous = useRef<PoolSpot | null>(null);
  const reading = clue ? POOL_READINGS[clue] : null;
  const known = clue && witness.discoveries.includes(clue);
  const memory = clue && earlierReading(witness, clue);
  const revisiting = useRef(false);
  const earned = reading?.herb && gathered && known ? HERB_MAP[reading.herb] : null;
  const canAct = witness.cleared && !known;
  const returnToPool = () => { setClue(null); setGathered(false); };
  useLayoutEffect(() => {
    if (clue) {
      const target = revisiting.current ? '[data-clue-remember]' : canAct ? '[data-clue-act]' : '[data-clue-back]';
      scene.current?.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true });
      revisiting.current = false;
    } else if (previous.current) {
      scene.current?.querySelector<HTMLButtonElement>(`[data-clue="${previous.current}"]`)?.focus({ preventScroll: true });
      previous.current = null;
    }
  }, [clue, canAct]);

  return <section ref={scene} className="ink-enter tj-scene tj-pool" data-journey="explore" aria-label="青冥返照潭"
    data-discoveries={witness.discoveries.join(',')} onKeyDown={(event) => {
      if (event.key === 'Escape' && clue) { event.stopPropagation(); returnToPool(); }
    }}>
    <PoolSurface witness={witness} clue={clue} sense={sense && !reading}
      open={(spot, key) => { previous.current = spot; setGathered(false); setClue(key); }} />
    <div className="tj-caption">
      <span>{CRAG.affix} · {CRAG.domain}</span>
      <h3>返照潭</h3>
    </div>
    {memory && <button type="button" className="ink-action tj-memory" data-clue-remember
      onClick={() => { revisiting.current = true; setGathered(false); setClue(memory); }}>
      再看 · {POOL_READINGS[memory].title}
    </button>}
    {witness.peak < 5 ? <Gate onClimb={onClimb} /> : reading && clue ?
      <div className="tj-inspect" data-local-scroll>
        <div aria-live="polite" data-clue-note>
          <h4>{reading.title}
            {earned && <span><InkGlyph {...herbGlyph(earned)} />{earned.name} × 1</span>}
            {known && !gathered && <span>旧迹</span>}
          </h4>
          <p>{known ? reading.result : reading.hint}</p>
          {!witness.cleared && !known && <p>今生重破第五层，便可近看。</p>}
        </div>
        <div className="tj-actions">
          <button data-clue-back type="button" className="ink-action" onClick={returnToPool}><ArrowLeft size={15} />回望全潭</button>
          {canAct && <button key={clue} data-clue-act type="button" className="ink-action tj-gold"
            onClick={() => setGathered(observe(clue))}>{reading.action}</button>}
          {!witness.cleared && <button type="button" className="ink-action tj-gold" onClick={onClimb}>前往登塔</button>}
        </div>
      </div>
      : <div className="tj-sense">
        <p role="status">{whisper(witness, sense)}</p>
        <button type="button" className="ink-action" data-clue-sense aria-pressed={sense} onClick={() => setSense(!sense)}>
          <Eye size={17} aria-hidden="true" />{sense ? '收敛神识' : '神识察迹'}
        </button>
      </div>}
  </section>;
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
