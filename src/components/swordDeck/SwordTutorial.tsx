import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MENTOR_INTENTS } from '../../data/swordDeck/tutorial';
import { startTutorial, stepTutorial, tutorialGuide } from '../../engine/swordDeck/tutorial';
import { getPowerMode } from '../../utils/powerProfile';
import { BattleStage } from './BattleStage';
import { SwordChoice } from './useSwordPress';
import './SwordTutorial.css';

interface TutorProps {
  onExit: () => void;
  /** Omitted if entering a new journey could overwrite an unfinished one. */
  onShallow?: () => void;
  onComplete?: () => void;
  returnLabel?: string;
}

// The enclosing desk retains the real journey and owns Escape/focus restoration.
// This short-lived scene does not receive a profile, action sink, or save handle.
export function SwordTutorial({ onExit, onShallow, onComplete, returnLabel = '返回原处' }: TutorProps) {
  const [state, setState] = useState(startTutorial);
  const [recap, setRecap] = useState(false);
  const root = useRef<HTMLElement>(null);
  const keyboard = useRef(false);
  const marked = useRef(false);
  const guide = tutorialGuide(state);
  const { battle } = state;
  const won = battle.result === 'won';

  useLayoutEffect(() => {
    if (won && !marked.current) {
      marked.current = true;
      onComplete?.();
    }
  }, [won, onComplete]);
  useEffect(() => {
    if (!won) return;
    // Let the last strike land before drawing the closing scroll. This timer
    // is presentation only; exiting during the stroke already counts as a win.
    if (getPowerMode() !== 'rich') {
      setRecap(true);
      return;
    }
    const timer = window.setTimeout(() => setRecap(true), 480);
    return () => window.clearTimeout(timer);
  }, [won]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (recap) el.querySelector('h2')?.focus({ preventScroll: true });
    else if (keyboard.current) el.querySelector<HTMLButtonElement>('[data-sword-guide]')?.focus({ preventScroll: true });
    else if (state.cursor === 0) el.focus({ preventScroll: true });
  }, [state.cursor, recap]);

  function again() {
    marked.current = false;
    setRecap(false);
    setState(startTutorial());
  }

  return <section className="sd-tutor" aria-label="问剑初演" ref={root} tabIndex={-1}
    data-sword="tutorial" data-step={guide?.id ?? (won ? 'won' : 'paused')}
    onPointerDownCapture={() => { keyboard.current = false; }}
    onKeyDownCapture={e => {
      keyboard.current = true;
      if (e.target !== e.currentTarget || e.key !== 'Tab' || e.shiftKey) return;
      const target = e.currentTarget.querySelector<HTMLButtonElement>('[data-sword-guide]');
      if (target) { e.preventDefault(); target.focus({ preventScroll: true }); }
    }}>
    {!recap && (guide || won) ? <BattleStage title="问剑初演" battle={battle} onExit={onExit}
      tutorial={guide ?? { target: 'end', hint: '胜负已分，收锋。', selectedHint: '' }}
      onAction={action => setState(previous => stepTutorial(previous, action))} /> :
      <div className="sd-tutor-recap" data-local-scroll>
        {won && onShallow && <SwordChoice className="sd-quiet sd-tutor-back" data-sword="tutorial-return"
          onClick={onExit}>{returnLabel}</SwordChoice>}
        <div className="sd-tutor-pine" aria-hidden="true">
          <img src="/art/portraits/lu-qingsong.webp" alt="" draggable={false} />
        </div>
        <div className="sd-tutor-scroll">
          <span className="sd-kicker">听松剑客 · 陆青松</span>
          <h2 tabIndex={-1}>{won ? '两合制胜' : '再试一剑'}</h2>
          {won && <>
            <blockquote>
              <span>「看清来势，守住气血。</span><span>打空定力，再一剑定胜负。</span>
              <span>其余百般变化，皆由此生。」</span>
            </blockquote>
            <ol aria-label="两合回看">
              <li><span>守</span><p>横舟挡下 <b>{battle.stats.blocked}</b> 伤，气血无损。</p></li>
              <li><span>破</span><p>叩石截下 <b>{MENTOR_INTENTS[1].damage}</b> 伤，隔溪一剑打出 <b>{battle.stats.openDamage}</b> 伤。</p></li>
            </ol>
          </>}
          <div className="sd-tutor-actions">
            <SwordChoice className="sd-quiet" data-sword="tutorial-again" onClick={again}>再练一遍</SwordChoice>
            {won && onShallow ?
              <SwordChoice className="sd-call" data-sword="tutorial-shallow" onClick={onShallow}>直入浅潭试剑</SwordChoice> :
              <SwordChoice className="sd-call" data-sword="tutorial-return" onClick={onExit}>{returnLabel}</SwordChoice>}
          </div>
        </div>
      </div>}
  </section>;
}
