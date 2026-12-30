import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DESTINY_MAP } from '../../../data/destinies';
import { destinyAdvice } from '../../../data/prestige/destiny';
import { LIFE_DOCTRINES } from '../../../data/singularities';
import { DESTINY_DESIGNATION_COST, DESTINY_REROLL_COST } from '../../../engine/prestigeEngine';
import { useWorldStore } from '../../../store/worldStore';
import { getPowerMode, subscribePower } from '../../../utils/powerProfile';
import { StoryArrival } from '../../chronicle/StoryFarewell';
import { useSceneUi } from '../../layout/SceneUi';
import './DestinyStage.css';

// Each little asterism has a different hand: a rising sword, a kiln, a gnomon…
const asterisms: Record<string, [number, number][]> = {
  剑: [[26,78],[39,64],[35,53],[51,63],[43,59],[67,19],[62,42],[46,62]],
  雷: [[43,24],[73,17],[47,47],[66,43],[35,81],[44,55],[23,59],[43,24]],
  木: [[50,16],[71,76],[18,39],[82,39],[29,76],[50,16]],
  蛊: [[24,31],[45,25],[70,37],[67,65],[43,74],[32,51],[51,41],[57,53],[47,57]],
  丹: [[28,70],[17,48],[42,41],[37,17],[59,17],[53,41],[82,48],[70,70],[28,70]],
  璧: [[31,23],[62,16],[81,38],[72,67],[44,80],[19,60],[23,42],[41,31],[55,43],[49,55]],
  印: [[27,74],[20,39],[50,20],[80,39],[73,74],[27,74],[50,45],[73,74]],
  晷: [[22,33],[50,17],[78,33],[67,59],[32,60],[50,17],[50,80],[67,59]],
};

function SignStars({ mark }: { mark: string }) {
  const stars = asterisms[mark] ?? asterisms['木'];
  return <span className="fate-sky" aria-hidden="true">
    <svg viewBox="0 0 100 100" fill="none">
      <g stroke="currentColor" strokeWidth=".56">
        <circle cx="50" cy="50" r="46" strokeDasharray=".7 3.3" />
        <circle cx="50" cy="50" r="41" strokeDasharray="98 18 18 45" opacity=".46" />
        <path d="M8 50H1m90 0h8M50 2v7m0 82v7M16 16l5 5m58 58 5 5M16 84l5-5m58-58 5-5" />
        <ellipse cx="50" cy="50" rx="48" ry="16" opacity=".36" transform="rotate(-30 50 50)" />
      </g>
      <polyline points={stars.join(' ')} stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      {stars.map(([x, y], i) => <g key={i} fill="currentColor">
        <circle cx={x} cy={y} r={i % 3 === 1 ? 5 : 3} opacity=".18" />
        <circle cx={x} cy={y} r={i % 3 === 1 ? 2.35 : 1.5} />
      </g>)}
    </svg>
    <b>{mark}</b>
  </span>;
}

function slipTurn(root: HTMLElement) {
  const mode = getPowerMode();
  if (mode === 'still' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const simple = mode === 'eco';
  const turns: Animation[] = [];
  root.querySelectorAll<HTMLElement>('.fate-turn').forEach((slip, i) => {
    if (typeof slip.animate !== 'function') return;
    const ink = simple
      ? [{ opacity: .4, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }]
      : [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }];
    turns.push(slip.animate(ink, {
      duration: simple ? 220 : 630, delay: i * (simple ? 65 : 145),
      easing: 'cubic-bezier(.36,.08,.16,1)', fill: 'backwards',
    }));
  });
  const finish = () => turns.forEach(animation => animation.cancel());
  const stopWatching = subscribePower(finish);
  root.addEventListener('focusin', finish);
  return () => {
    stopWatching();
    root.removeEventListener('focusin', finish);
    finish();
  };
}

export function DestinyStage({ doctrine }: { doctrine: ReactNode }) {
  const { openSheet } = useSceneUi();
  const choices = useWorldStore(s => s.pendingDestinyChoices);
  const balance = useWorldStore(s => s.daoFruits);
  const reroll = useWorldStore(s => s.rerollDestinyChoices);
  const path = useWorldStore(s => s.lifeDoctrine);
  const rack = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const lastDraw = useRef(-Infinity);
  const [expanded, setExpanded] = useState(false);
  const [draw, setDraw] = useState(0);
  const id = useId();
  const signatures = choices.join('/');

  useLayoutEffect(() => {
    if (rack.current) return slipTurn(rack.current);
  }, [signatures, draw]);

  useLayoutEffect(() => {
    const stage = scroll.current;
    if (stage && expanded) stage.scrollTop = stage.scrollHeight - stage.clientHeight;
  }, [expanded]);

  function redraw() {
    // A double tap must not spend two draws. No screen state is advanced
    // by animationend, so interruption and reduced motion cost the same.
    const now = performance.now();
    if (now - lastDraw.current < 520 || !reroll()) return;
    lastDraw.current = now;
    setDraw(value => value + 1);
  }

  return <div className="fate-gallery" data-local-scroll ref={scroll}>
    <div className="fate-paper">
      <StoryArrival />
      <header className="fate-intro">
        <strong>三签择一</strong>
        <span>点开细看，再定此生</span>
        <span role="status" className="fate-wallet">道果 <b>{balance}</b></span>
      </header>
      <div ref={rack} className="fate-rack" data-guide="destiny-choice" aria-label="来世三签" role="group">
        {choices.map(choice => {
          const fate = destinyAdvice(choice);
          const name = DESTINY_MAP[choice].name;
          return <button type="button" className="fate-sign" key={choice} data-destiny-id={choice}
            onClick={() => openSheet(`prestige:destiny:${choice}`)}>
            <span className="fate-turn">
              <span className="fate-cover" aria-hidden="true"><i>命</i></span>
              <span className="fate-face">
                <SignStars mark={fate.mark} />
                <strong>{name}</strong>
                <span className="fate-advice">{fate.line}</span>
                <span className="fate-effect">{fate.verses.map(verse => <span key={verse}>{verse}</span>)}</span>
              </span>
            </span>
          </button>;
        })}
      </div>
      <div className="fate-actions">
        <button type="button" data-destiny-reroll disabled={balance < DESTINY_REROLL_COST}
          onClick={redraw}>重推天机 · {DESTINY_REROLL_COST} 道果</button>
        <button type="button" data-destiny-designate disabled={balance < DESTINY_DESIGNATION_COST}
          onClick={() => openSheet('prestige:designate')}>钦定命格 · {DESTINY_DESIGNATION_COST} 道果</button>
        <button type="button" data-destiny-doctrine aria-controls={id} aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}>{expanded ? '收起道途' : '本世道途 · ' + LIFE_DOCTRINES[path]}</button>
      </div>
      <div id={id} hidden={!expanded}>{expanded && doctrine}</div>
    </div>
  </div>;
}
