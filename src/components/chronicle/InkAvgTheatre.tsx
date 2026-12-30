import {
  useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { SoundSeal } from '../../audio/SoundSeal';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import { useWorldStore } from '../../store/worldStore';
import type { TiandaoMood } from '../../engine/chronicle/tiandaoSchema';
import type { StoryBeat } from '../../data/storyScript';
import { portraitRoleTitle } from './InkAvgBlocking';
import { InkAvgScene } from './InkAvgScene';
import { beatTiming } from './InkAvgTiming';
import './InkAvgTheatre.css';

export interface InkAvgProps {
  title: string;
  subtitle?: string;
  mood?: TiandaoMood;
  setting?: 'gate' | 'mountain';
  /** A landscape already opened in the game, never supplied by an imported script. */
  landscapeArt?: ReactNode;
  memory?: 'aged' | 'absent';
  volumeId?: string;
  beats: readonly StoryBeat[];
  onClose: () => void;
  choices?: ReactNode;
  result?: ReactNode;
  warning?: string;
  choiceLabel?: string;
  closeLabel?: string;
  autoStart?: boolean;
  onSkip?: () => void;
  skipLabel?: string;
  fading?: boolean;
}

function useReadingRoom() {
  const [hidden, setHidden] = useState(() => document.hidden);
  const [media] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'));
  const [still, setStill] = useState(() => media.matches);
  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    const motion = () => setStill(media.matches);
    document.addEventListener('visibilitychange', visibility);
    media.addEventListener('change', motion);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      media.removeEventListener('change', motion);
    };
  }, [media]);
  return { hidden, still };
}

// One interruptible timer per cue, not one render per glyph. Time spent
// looking back or in another tab is not counted as time spent reading.
function useCue(key: string, duration: number | undefined, paused: boolean, step: () => void) {
  const next = useRef(step);
  const remaining = useRef(0);
  useLayoutEffect(() => { next.current = step; });
  useLayoutEffect(() => { remaining.current = duration ?? 0; }, [key, duration]);
  useLayoutEffect(() => {
    if (paused || duration === undefined) return;
    const start = performance.now();
    const timer = window.setTimeout(() => next.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [key, duration, paused]);
}

function DialogueLog({ title, beats, resume }: {
  title: string; beats: readonly StoryBeat[]; resume: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const scroll = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true });
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, []);
  return <div className="ink-avg-curtain" onClick={e => {
    if (e.target === e.currentTarget) resume();
  }}>
    <section data-avg="backlog" role="region" aria-label="本幕前文" className="ink-avg-log">
      <header><h3>{title} · 回看</h3>
        <button ref={back} data-avg="back" type="button" onClick={resume}>接着读</button>
      </header>
      <ol ref={scroll} data-local-scroll tabIndex={0}>
        {beats.map((beat, i) => <li key={i}>
          {beat.speaker && <b>{beat.speaker}</b>}
          <p>{beat.text}</p>
        </li>)}
      </ol>
    </section>
  </div>;
}

const names: Record<TiandaoMood, string> = {
  rain: '夜雨', mist: '江雾', lantern: '灯下', snow: '落雪', blade: '松风', incense: '炉烟',
};

/** Key the theatre by scene. It owns only the reading position: the caller
 * owns every decision, including whether an inscription may be written. */
export function InkAvgTheatre({
  title, subtitle, mood = 'mist', setting, landscapeArt, memory, volumeId, beats, choices, result,
  choiceLabel, closeLabel = '收卷', warning, onClose, onSkip, autoStart = false, skipLabel,
  fading = false,
}: InkAvgProps) {
  const theatre = useRef<HTMLDialogElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const focus = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLButtonElement>(null);
  const lineBox = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { hidden, still } = useReadingRoom();
  const [auto, setAuto] = useState(autoStart);
  const [history, setHistory] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [ask, setAsk] = useState(false);

  const beat = beats[index];
  const score = useMemo(() => beatTiming(beat), [beat]);
  const last = index === beats.length - 1;
  const paused = hidden || history || fading;
  const ready = revealed || still;
  const phase = result ? 'result' : ask ? 'choosing' : ready ? 'read' : 'typing';
  const finished = ask || !!result;
  const role = beat.portrait ? portraitRoleTitle(beat.portrait) : undefined;
  const identification = memory === 'absent' ? '遗音' : memory === 'aged' ? '旧影' : role;
  const speaker = beat.speaker ?? (setting === 'gate' ? '山门' : names[mood]);

  const soundEnabled = useWorldStore(s => s.soundEnabled);
  useInkScene(fading ? null : mood, 'dialogue');
  // One brush per spoken line. Revealing letters, opening the log, returning
  // from it or replaying a Strict Mode effect must not voice the line again.
  const spoken = useRef(-1);
  useEffect(() => {
    if (paused || skipped || spoken.current === index) return;
    spoken.current = index;
    inkSynth.play({ kind: 'breath' });
  }, [index, paused, skipped]);

  // A native top-layer dialog escapes the sheet's clipping and makes the
  // mountain inert. Parent sheets open in layout effects, so open this last.
  useEffect(() => {
    const modal = theatre.current!;
    modal.showModal();
    desk.current?.focus({ preventScroll: true });
    return () => modal.close();
  }, []);
  useLayoutEffect(() => {
    const paths = focus.current;
    if (!paths) return;
    // The slips are mounted only once eligible. Focus a real action without
    // scrolling past earlier, unavailable alternatives or choosing for the reader.
    const first = paths.querySelector<HTMLButtonElement>('button:not(:disabled)');
    (first ?? paths).focus({ preventScroll: true });
    if (first && first.offsetTop + first.offsetHeight > paths.clientHeight)
      first.scrollIntoView({ block: 'nearest' });
  }, [phase]);
  useLayoutEffect(() => {
    if (still) setRevealed(true);
  }, [still, index]);
  useLayoutEffect(() => {
    if (lineBox.current) lineBox.current.scrollTop = 0;
  }, [index]);

  function advance() {
    if (paused || finished) return;
    if (!ready) setRevealed(true);
    else if (!last) {
      setIndex(index + 1);
      setRevealed(false);
    } else if (choices) setAsk(true);
    else onClose();
  }

  // The final line never signs on the player's behalf. In reduced motion
  // mode glyphs are already visible, but automatic reading keeps its pace.
  const delay = finished ? undefined : !ready ? score.reveal :
    last && choices ? (still && !auto ? 0 : score.settle + (still ? score.reveal : 0)) :
    auto && !last ? score.hold + (still ? score.reveal : 0) : undefined;
  useCue(index + ':' + phase, delay, paused, advance);

  function skip() {
    if (fading) return;
    if (onSkip) return onSkip();
    if (!choices) return onClose();
    setAuto(false);
    setSkipped(true);
    setIndex(beats.length - 1);
    setRevealed(true);
    setAsk(true);
  }
  function back() {
    if (fading) return;
    if (!history) return onClose();
    setHistory(false);
    requestAnimationFrame(() => (finished ? tools : desk).current?.focus({ preventScroll: true }));
  }
  function key(event: KeyboardEvent<HTMLDialogElement>) {
    event.stopPropagation();
    if (event.nativeEvent.isComposing || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) back();
    } else if (event.key === ' ' || event.key === 'Enter') {
      if (event.repeat) event.preventDefault();
      if (event.repeat || history || finished || event.altKey || event.ctrlKey || event.metaKey) return;
      if ((event.target as Element).closest('button:not([data-avg=advance])')) return;
      event.preventDefault();
      advance();
    }
  }

  return createPortal(<dialog ref={theatre} className="ink-avg" aria-labelledby={titleId}
    data-avg="stage" data-book={volumeId ? 'stage' : undefined} data-volume={volumeId}
    data-mood={mood} data-setting={setting} data-memory={memory} data-still={still || skipped}
    data-beat={index} data-index={index} data-phase={phase} data-ready={ready}
    data-paused={paused} data-fading={fading}
    onKeyDown={key} onClick={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); back(); }}>
    <div className="ink-avg-desk" ref={desk} tabIndex={-1} inert={history || fading}>
      <InkAvgScene beats={beats} index={index} mood={mood} setting={setting} landscapeArt={landscapeArt} />
      <header className="ink-avg-head">
        <div className="ink-avg-title">
          {subtitle && <small>{subtitle}</small>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <nav aria-label="读卷">
          <SoundSeal at="avg" enabled={soundEnabled} toggle={useWorldStore.getState().toggleSound} />
          {!finished && <button type="button" data-avg="auto" aria-pressed={auto} onClick={() => {
            setAuto(!auto);
            desk.current?.focus({ preventScroll: true });
          }}><i aria-hidden="true" />自动</button>}
          <button ref={tools} type="button" data-avg="history" onClick={() => {
            inkSynth.play({ kind: 'page' });
            setHistory(true);
          }}>回看</button>
          {!finished && <button type="button" data-book="skip" data-story="skip" data-avg="skip"
            onClick={skip} title={choices && !onSkip ? '跳过至抉择' : '跳过本幕'}>{skipLabel ?? '跳过'}</button>}
          <button type="button" data-book="return" data-story="back" data-avg="close" onClick={back}>{closeLabel}</button>
        </nav>
      </header>
      {finished && <div className="ink-avg-paths" tabIndex={-1} ref={focus} data-local-scroll>
        {result ? <div data-avg="result">{result}</div> : <>
          {choiceLabel && <h3>{choiceLabel}</h3>}
          <div data-avg="choices" className="ink-avg-tickets">{choices}</div>
        </>}
      </div>}
      <div className="ink-avg-caption">
        {warning && <p role="alert" className="ink-avg-warning">{warning}</p>}
        <button className="ink-avg-read" data-avg="advance" type="button" ref={lineBox}
          aria-keyshortcuts="Enter Space" aria-label={finished ? '末句' : !ready ? '读完这句' : !last ? '下一句' : choices ? '看抉择' : closeLabel}
          data-local-scroll aria-disabled={finished} tabIndex={finished ? -1 : 0} onClick={advance}>
          <span className="ink-avg-plaque" data-voice={!!beat.speaker}>
            <b data-avg="speaker">{speaker}</b>
            {beat.speaker && identification && <small>{identification}</small>}
          </span>
          <span key={index} data-avg="line" className="ink-avg-line" aria-hidden="true">
            {ready ? beat.text : score.glyphs.map((glyph, i) =>
              <span key={i} style={{ animationDelay: score.offsets[i] + 'ms' }}>{glyph}</span>)}
          </span>
        </button>
        <span className="ink-avg-speech" role="status" aria-atomic="true">{speaker}。{beat.text}</span>
        {!finished && <span aria-hidden="true" className="ink-avg-cue">
          {auto ? '自动' : !ready ? <><span className="ink-avg-touch">轻点显字</span><span className="ink-avg-key">空格显字</span></> :
            !last ? '续读' : choices ? '抉择' : closeLabel}
          <i />
        </span>}
      </div>
    </div>
    {history && <DialogueLog title={title} beats={beats.slice(0, index + 1)} resume={back} />}
  </dialog>, document.body);
}
