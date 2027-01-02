import type { useHoldRepeat } from '../gameUi/useHoldRepeat';
import { lazy, Suspense, memo, useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { phantomStage } from '../../engine/phantomEngine';
import { effectiveRelics } from '../../engine/gearSetEngine';
import type { GameState, RelicConfig } from '../../types/game';
import { formatNumber } from '../../utils/format';

// A first life carries the wooden practice sword. Paint it here at the scale
// of the mountain figure; reserve the full gallery for other armaments.
function PracticeSword() {
  return (
    <svg className="armament" viewBox="-18 0 36 56" aria-hidden="true">
      <path fill="#7db790" d="M0 4Q5 2 6 7T10 12Q12 14 10 20L8 14 9 12Q6 11 5 7T0 5Z" />
      <path fill="#976236" stroke="#e5b876" strokeWidth=".4" d="M-1.7 15H1.7L1.3 46 0 53-1.3 46Z" />
      <path fill="#f6d593" d="M0 15H1.4L0 51ZM0 1 2 3 1 5V14L5 14.5V16H-5V14.5L-1 14V5L-2 3Z" />
      <path fill="#26433d" d="M-.8 5H.8V13H-.8Z" />
    </svg>
  );
}
const Armament = lazy<ComponentType<{ item: RelicConfig }>>(() =>
  import('../visuals/Armament').then(
    (m) => ({ default: m.Armament }),
    () => ({ default: PracticeSword }),
  ),
);

const art = (name: string) => '/art/summit/' + name + '.webp';

// Indexed by REALMS. A return to mortality must also bring back the valley.
export const landscapes = [
  'pine', 'pine', 'spring', 'spring', 'tide', 'tide',
  'tide', 'tide', 'void', 'void', 'storm', 'heaven',
] as const;

export const MountainAir = memo(function MountainAir({ rank, stage }: { rank: number; stage: number }) {
  const [hidden, setHidden] = useState(typeof document !== 'undefined' ? document.hidden : false);
  const previous = useRef({ rank, stage });
  const [dawn, setDawn] = useState(0);
  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);
  useEffect(() => {
    const last = previous.current;
    if (rank > last.rank || (rank === last.rank && stage > last.stage)) setDawn((n) => n + 1);
    previous.current = { rank, stage };
  }, [rank, stage]);
  return (
    <div aria-hidden="true" className="mountain-air" data-paused={hidden}>
      <picture>
        {landscapes[rank] === 'pine' && <source media="(max-aspect-ratio: 2/3)" srcSet={art('pine-portrait')} />}
        <img className="summit-sky" fetchPriority="high" src={art(landscapes[rank])} alt="" />
      </picture>
      <img className="cloud-bank far-bank wd-ambient-motion" src={art('cloud')} alt="" />
      <img className="cloud-bank near-bank wd-ambient-motion" src={art('cloud')} alt="" />
      {rank < 8 && (
        <svg className="returning-flock wd-ambient-motion" viewBox="0 0 140 40">
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${i * 32} ${[21, 9, 17, 26][i]}) scale(${1 - i * 0.12})`}>
              <path style={{ animationDelay: -i * 0.23 + 's' }} d="M0 0Q6 -3 13 3Q20 -5 29 -4Q20 -3 13 6Q7 0 0 0" />
            </g>
          ))}
        </svg>
      )}
      {rank === 9 && (
        <svg className="celestial-weave" viewBox="0 0 600 360">
          {[0, 1, 2].map((i) => (
            <ellipse key={i} cx="300" cy="157" rx="254" ry="75" transform={`rotate(${i * 60} 300 157)`} />
          ))}
        </svg>
      )}
      <img className="summit-stone" src={art('stone')} alt="" />
      <img className="foot-mist" src={art('cloud')} alt="" />
      {dawn > 0 && <div key={dawn} className="summit-dawn" />}
    </div>
  );
});

export function Peak({ kind }: { kind: string }) {
  return <img className="peak" alt="" src={art(kind)} draggable={false} />;
}

function Companion({ state }: { state: GameState }) {
  const active = effectiveRelics(state);
  const id = [state.equippedBySlot.natal, state.equippedBySlot.weapon].find(
    (key) => key && active.includes(key) && state.ownedRelics.includes(key) && RELIC_MAP[key]?.slot === 'weapon',
  );
  if (!id) return null;
  const bound = id === state.natalWeaponId;
  return (
    <i className="summit-weapon" data-weapon={id} data-phase={phantomStage(state, id)} data-bound={bound}>
      {id === 'relic_wooden_sword' ? (
        <PracticeSword />
      ) : (
        <Suspense fallback={<PracticeSword />}>
          <Armament item={RELIC_MAP[id]} />
        </Suspense>
      )}
    </i>
  );
}

export function CloudSeat({
  state,
  fill,
  gain,
  onMeditate,
  hold,
  buttonRef,
  breath,
  progressLabel = '破境',
  v16 = false,
  ready = false,
}: {
  hold: ReturnType<typeof useHoldRepeat>;
  state: GameState;
  fill: number;
  gain: number;
  onMeditate: () => void;
  buttonRef: Ref<HTMLButtonElement>;
  breath: number;
  progressLabel?: string;
  v16?: boolean;
  ready?: boolean;
}) {
  const rank = state.realmIndex;
  const robe = rank < 4 ? 'linen' : rank < 8 ? 'crane' : rank < 11 ? 'crown' : 'snow';
  const clampedFill = Math.max(0, Math.min(1, fill));
  const visualFill = clampedFill > 0 && clampedFill < 0.01 ? 0.01 : clampedFill;
  const percent = fill > 0 && fill < 0.01 ? '<1' : formatNumber(Math.floor(clampedFill * 100));
  const circumference = 2 * Math.PI * 106;
  const dashOffset = circumference * (1 - visualFill);

  const hit = (children?: React.ReactNode) => (
    <button
      type="button"
      className={v16 ? 'wd-inhale' : 'cloud-seat'}
      ref={buttonRef}
      data-guide="dantian"
      aria-label={`打坐吐纳，增加 ${formatNumber(gain)} 灵气，${v16 ? progressLabel : '气海'} ${percent}%`}
      onPointerDown={hold.start}
      onClick={(event) => {
        if (!hold.consumeClick(event.detail)) onMeditate();
      }}
    >{children}</button>
  );
  const figure = (
    <>
      {v16 && (
        <svg key={breath} className="wd-dantian-ring" viewBox="0 0 228 228" aria-hidden="true">
          <circle className="wd-dantian-ring-track" cx="114" cy="114" r="106" />
          <circle
            className="wd-dantian-ring-fill"
            data-ready={ready ? 'true' : undefined}
            cx="114"
            cy="114"
            r="106"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
      )}
      <div className="summit-body" aria-hidden="true">
        <div className="summit-shadow" />
        {rank >= 1 && (
          <svg className="rock-seal" viewBox="0 0 240 60" fill="none" stroke="currentColor">
            <ellipse cx="120" cy="30" rx="111" ry="24" pathLength="100" strokeDasharray={rank === 1 ? '42 8' : undefined} />
            {rank >= 2 && (
              <>
                <ellipse cx="120" cy="30" rx="116" ry="27" strokeDasharray="1 5" />
                <path d="M0 30L120 8 240 30 120 52Z M16 30L120 2 224 30 120 58Z" />
              </>
            )}
          </svg>
        )}
        {rank === 5 && <img className="young-spirit" alt="" src={art(robe)} />}
        {rank === 8 && <div className="inner-world" />}
        <div className="summit-figure" data-robe={robe}>
          <img alt="" className="summit-robe" src={art(robe)} draggable={false} />
          <svg className="wind-silk" viewBox="0 0 200 200">
            <path d="M102 12C72 4 65 39 18 18C64 33 73 1 102 10Z" />
            <path d="M102 12C72 4 65 39 18 18C64 33 73 1 102 10Z" transform="translate(10 4) scale(.9 .7)" />
          </svg>
          {rank >= 2 && rank < 11 && (
            <svg className="robe-tie" viewBox="0 0 200 200">
              <path d="M72 111C46 168 12 147 -26 139C10 158 51 172 72 114Z" />
            </svg>
          )}
          {rank === 4 && <i className="golden-core" />}
        </div>
        <Companion state={state} />
        {breath > 0 && (
          <svg className="summit-inhale" key={breath} viewBox="0 0 200 200" fill="none">
            {[-1, 1].map((side) => (
              <g key={side} transform={`translate(${100 - side * 100} 0) scale(${side} 1)`}>
                <path pathLength="1" d="M-210 25C-62 206 76 198 100 118" />
                <path pathLength="1" d="M-164 150C-32 224 60 103 100 118" />
                <path pathLength="1" d="M-116 58C19 73 5 180 100 118" />
              </g>
            ))}
          </svg>
        )}
      </div>
    </>
  );
  if (!v16) return hit(<>{figure}<span>打坐吐纳 <b>{percent}%</b></span></>);
  return (
    <div className="wd-seat-v16">
      {figure}
      {hit()}
      <span className="wd-seat-v16-badge wd-num">{progressLabel} {percent}%</span>
    </div>
  );
}
