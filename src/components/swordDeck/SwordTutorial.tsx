import { useLayoutEffect, useRef, useState } from 'react';
import { MENTOR_INTENTS, READ_TABLE } from '../../data/swordDeck/tutorial';
import { startLesson, stepLesson, tutorialGuide, type LessonChapter } from '../../engine/swordDeck/tutorial';
import { BattleStage } from './BattleStage';
import { SpotlightCoach } from './SpotlightCoach';
import { TutorialDraft } from './TutorialDraft';
import { SwordChoice } from './useSwordPress';
import './SwordTutorial.css';

interface TutorProps {
  onExit: () => void;
  onSkip?: () => void;
  /** Omitted if entering a new journey could overwrite an unfinished one. */
  onShallow?: () => void;
  onComplete?: () => void;
  returnLabel?: string;
  startAt?: LessonChapter;
}

const illuminated = {
  guard: '[data-meter=guard],[data-sword-intent],.wj-coverage',
  strike: '[data-meter=enemy],[data-meter=posture]',
  end: '[data-meter=guard],[data-sword-intent],.wj-coverage',
  sunder: '[data-sword-intent],[data-meter=posture],.wj-posture',
  finish: '[data-meter=enemy],.wj-posture',
};

function available(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button:enabled'))
    .filter(el => el.tabIndex >= 0 && !el.closest('[inert]') && el.getClientRects().length
      && getComputedStyle(el).visibility === 'visible');
}

// The desk retains the real journey and owns focus restoration.
// This scene gets neither a player object nor a save writer.
export function SwordTutorial({ onExit, onSkip = onExit, onShallow, onComplete, startAt = 'read',
  returnLabel = '返回原处' }: TutorProps) {
  const [lesson, setLesson] = useState(() => startLesson(startAt));
  const current = useRef(lesson);
  const [serial, setSerial] = useState(0);
  const [selected, select] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [recap, setRecap] = useState(false);
  const [chapters, chooseChapter] = useState(false);
  const marked = useRef(false);
  const keyboard = useRef(false);
  const root = useRef<HTMLElement>(null);
  const { chapter, glance, duel } = lesson;
  const { battle } = duel;
  const reading = chapter === 'read' ? READ_TABLE[glance] : undefined;
  const guide = chapter === 'duel' ? tutorialGuide(duel) : undefined;
  const step = recap ? 'won' : busy ? 'show' : reading?.id ?? guide?.id ?? 'draft';
  const won = battle.result === 'won';

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (chapters) {
      el.querySelector<HTMLButtonElement>('[data-rehearse]')?.focus({ preventScroll: true });
      return;
    }
    if (recap) {
      el.querySelector('h2')?.focus({ preventScroll: true });
      return;
    }
    // A nested coach mounts after the dialog. Preserve pointer previews until
    // the player actually touches a slip; restore the guide for keyboard users.
    if (busy || !keyboard.current) {
      el.focus({ preventScroll: true });
      return;
    }
    const tick = requestAnimationFrame(() => {
      available(el).find(button => !button.closest('.sd-tutor-tools'))?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(tick);
  }, [step, serial, chapters, busy, recap]);

  function advance(action: Parameters<typeof stepLesson>[1]) {
    // A stale handler must not act on a newer, visually similar hand.
    if (current.current !== lesson || busy || chapters) return false;
    const next = stepLesson(lesson, action);
    if (next === lesson) return false;
    current.current = next;
    setLesson(next);
    return true;
  }

  function again(at: LessonChapter) {
    const fresh = startLesson(at);
    current.current = fresh;
    marked.current = false;
    setLesson(fresh);
    select(undefined);
    setBusy(false);
    setRecap(false);
    chooseChapter(false);
    setSerial(n => n + 1);
  }

  function closeScroll() {
    if (marked.current || chapter !== 'draft' || busy) return;
    marked.current = true;
    setRecap(true);
    onComplete?.();
  }

  return <section className="sd-tutor" aria-label="问剑初演" ref={root} tabIndex={-1}
    data-sword="tutorial" data-step={step}
    onPointerDownCapture={() => { keyboard.current = false; }}
    onKeyDownCapture={e => {
      keyboard.current = true;
      // A second native dialog cancel can be non-cancelable. Consume Escape
      // here so re-entering and leaving a lesson never closes the real desk.
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) {
          if (chapters) chooseChapter(false);
          else onExit();
        }
        return;
      }
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      if (e.key !== 'Tab') return;
      const list = available(e.currentTarget);
      const index = list.findIndex(item => item === e.target);
      const next = index < 0 ? e.shiftKey ? list.length - 1 : 0 : (index + (e.shiftKey ? -1 : 1) + list.length) % list.length;
      e.preventDefault();
      list[next]?.focus();
    }}>
    <div className="sd-tutor-canvas" data-coach-scope inert={chapters} key={serial}>
      {recap ? <div className="sd-tutor-recap" data-local-scroll>
        <div className="sd-tutor-pine" aria-hidden="true">
          <img src="/art/portraits/lu-qingsong.webp" alt="" draggable={false} />
        </div>
        <div className="sd-tutor-scroll">
          <span className="sd-kicker">听松剑客 · 陆青松</span>
          <h2 tabIndex={-1}>{won ? '两合制胜' : '路在脚下'}</h2>
          <blockquote>
            <span>「剑能收住，才看得清来路。</span>
            <span>挑牌也是一样，</span><span>懂得舍，才摸得到要紧的那一招。」</span>
          </blockquote>
          {won && <ol aria-label="两合回看">
            <li><span>守</span><p>横舟挡下 <b>{battle.stats.blocked}</b> 伤，气血无损。</p></li>
            <li><span>破</span><p>叩石截下 <b>{MENTOR_INTENTS[1].damage}</b> 伤，隔溪一剑打出 <b>{battle.stats.openDamage}</b> 伤。</p></li>
          </ol>}
          <div className="sd-tutor-actions">
            <SwordChoice className="sd-quiet" data-sword="tutorial-again" onClick={() => again('read')}>再练一遍</SwordChoice>
            {onShallow && <SwordChoice className="sd-call" data-sword="tutorial-shallow" onClick={onShallow}>直入浅潭试剑</SwordChoice>}
            <SwordChoice className={onShallow ? 'sd-quiet' : 'sd-call'} data-sword="tutorial-return" onClick={onExit}>{returnLabel}</SwordChoice>
          </div>
        </div>
      </div> : chapter === 'draft' && !busy
        ? <TutorialDraft onComplete={closeScroll} />
        : <>
          <BattleStage title="问剑初演" battle={battle} onAction={advance}
            tutorial={{ target: busy ? 'read' : guide?.target ?? 'read', onSelect: select, onBusy: setBusy }} />
          {reading && <SpotlightCoach step={reading.id} title={reading.title} hint={reading.hint}
            selector={'[data-sword-spot="' + reading.id + '"]'}
            reveal={reading.id === 'energy' ? '.wj-slip-cost' : undefined}
            onNext={() => advance({ type: 'read', area: reading.id })} />}
          {!busy && guide && <SpotlightCoach step={guide.id} selector="[data-sword-guide]"
            title={'陆青松 · 第' + (battle.turn === 1 ? '一' : '二') + '合'}
            hint={selected === guide.target ? guide.selectedHint : guide.hint}
            slip={guide.target === 'end' ? undefined : selected === guide.target ? 'armed' : 'ready'}
            reveal={illuminated[guide.id]} />}
        </>}
    </div>
    <nav className="sd-tutor-tools" aria-label="演练去留">
      <SwordChoice data-sword="tutorial-chapters" onClick={() => chooseChapter(!chapters)}
        aria-expanded={chapters}>{chapters ? '收起' : '分段'}</SwordChoice>
      {!recap && <SwordChoice data-sword="tutorial-skip" onClick={onSkip}>跳过演练</SwordChoice>}
      <SwordChoice data-sword="tutorial-exit" onClick={onExit} aria-label="退出演练">退出</SwordChoice>
      {chapters && <div className="sd-tutor-chapters" role="group" aria-label="选一段重温">
        <SwordChoice data-rehearse="read" onClick={() => again('read')}>从头全练<small>认盘面 · 过招 · 组牌</small></SwordChoice>
        <SwordChoice data-rehearse="duel" onClick={() => again('duel')}>两合对练<small>先格挡，再破定</small></SwordChoice>
        <SwordChoice data-rehearse="draft" onClick={() => again('draft')}>战后组牌<small>挑牌、佩古器、选路</small></SwordChoice>
      </div>}
    </nav>
  </section>;
}
