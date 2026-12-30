import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { FilmGate, planBattleFilm, type BattleFilm, type BeatName, type FilmTicket, type Impact } from '../../engine/swordDeck/battleFilm';
import type { GuardProjection } from '../../engine/swordDeck/projection';
import type { Battle, BattleAction } from '../../engine/swordDeck/types';
import { getPowerMode, subscribePower } from '../../utils/powerProfile';
import { animateBeat, castOrigin, type SlipRect } from './battleBrush';
import './BattleFx.css';

const speedKey = 'wendao:sword-speed';
export function readSwordSpeed() {
  try { return localStorage.getItem(speedKey) === '2'; } catch { return false; }
}

type Film = BattleFilm & { origin?: SlipRect };
type Phase = BeatName | 'idle';
type Submit = (action: BattleAction) => boolean | void;
interface Request {
  ticket: FilmTicket;
  preview?: GuardProjection | null;
  origin?: SlipRect;
  power: BattleFilm['power'];
}

/** Commit on the input event, not on animationend. Only the visible frame is
 * delayed. A superseded timer cannot release the next stroke or play a card. */
export function useBattleFx(battle: Battle, submit: Submit) {
  const scope = useRef<HTMLElement>(null);
  const [gate] = useState(() => new FilmGate());
  const [fast, setFast] = useState(readSwordSpeed);
  const power = useSyncExternalStore(subscribePower, getPowerMode, getPowerMode);
  const [request, setRequest] = useState<Request>();
  const [index, setIndex] = useState(0);
  const film = useMemo<Film | undefined>(() => {
    if (!request || power !== request.power) return;
    const { ticket, origin, preview } = request;
    if (ticket.before === battle || ticket.before.seed !== battle.seed) return;
    return { ...planBattleFilm(ticket.before, ticket.action, battle, { power, fast, preview }), origin };
  }, [request, power, fast, battle]);
  const beat = film?.beats[index];
  const shown = beat?.shown ?? battle;

  const flush = useCallback(() => {
    gate.clear();
    setRequest(undefined);
  }, [gate]);

  function foldEnd() {
    if (gate.foldEnd(battle, performance.now())) flush();
  }

  function toggleFast() {
    flush();
    setFast(!fast);
    try { localStorage.setItem(speedKey, fast ? '1' : '2'); } catch { /* The live switch still works. */ }
  }

  function play(action: BattleAction, commit: () => boolean | void, preview?: GuardProjection | null): boolean {
    const ticket = gate.request(battle, action, shown, performance.now());
    if (ticket === 'queued') return true;
    if (ticket === 'fold') flush();
    if (typeof ticket === 'string') return false;
    const origin = power === 'still' ? undefined : castOrigin(scope.current, action);
    try {
      if (commit() === false) { flush(); return false; }
    } catch (error) {
      flush();
      throw error;
    }
    setIndex(0);
    setRequest({ ticket, preview, origin, power });
    return true;
  }

  useLayoutEffect(() => {
    if (!request) return;
    const { ticket } = request;
    if (!gate.owns(ticket)) return;
    if (!film || !beat || document.hidden || (ticket.receipt && ticket.receipt !== battle)) {
      flush();
      return;
    }
    const total = film.beats.reduce((sum, b) => sum + b.ms, 0);
    const follow = gate.land(ticket, battle, performance.now(), total);
    // A real swipe and a second finger may release before React publishes
    // the first receipt. Let the parent's commit lock clear, then use the
    // fresh callback, not a closure holding the previous hand.
    if (follow) queueMicrotask(() => {
      if (gate.owns(ticket) && !document.hidden) play(follow, () => submit(follow));
    });
    // Start each timer only after its frame has reached the DOM. Under
    // load, a delayed frame must not combine the remaining beats into one.
    let frame = 0;
    let cancelled = false;
    const curtain = () => {
      if (cancelled || !gate.owns(ticket)) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => { if (gate.owns(ticket)) flush(); });
      });
    };
    const timer = window.setTimeout(() => {
      if (!gate.owns(ticket)) return;
      if (index + 1 !== film.beats.length) { setIndex(index + 1); return; }
      if (battle.result === 'playing' || power === 'still') { flush(); return; }
      // A busy browser can begin the final meter transitions well after
      // this timer starts. Hold the stage for their actual painted ending.
      const meters = Array.from(scope.current?.querySelectorAll('[data-fill]') ?? []);
      const moving = meters.flatMap(meter => meter.getAnimations())
        .filter(animation => typeof CSSTransition !== 'undefined' && animation instanceof CSSTransition);
      void Promise.allSettled(moving.map(animation => animation.finished)).then(curtain);
    }, beat.ms);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [request, battle, film, gate, flush, index, beat, power]);

  useLayoutEffect(() => {
    const hide = () => { if (document.hidden) flush(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    window.addEventListener('resize', flush);
    return () => {
      gate.clear();
      window.removeEventListener('resize', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [gate, flush]);

  const phase: Phase = beat?.name ?? 'idle';
  return { scope, shown, film, phase, busy: !!beat, fast, power, play, toggleFast, flush, foldEnd };
}

type Mark = 'slash' | 'break' | 'breath' | 'shield' | 'guard' | 'wound' | 'counter';
function InkMark({ kind, side, fine }: { kind: Mark; side: 'hero' | 'foe'; fine: boolean }) {
  const water = kind === 'shield' || kind === 'guard' || kind === 'breath';
  return <svg viewBox="0 0 220 178" data-fx-mark={kind} data-bank={side} fill="currentColor">
    {water ? <>
      <path d="M105 7C4 14-2 156 91 170C3 145 30 19 105 7M130 10C235 48 181 188 88 168C195 175 195 49 130 10" />
      <path d="M20 109Q-5 136 98 111Q203 91 209 64Q213 98 102 117Q-2 137 20 109" />
      <ellipse cx="110" cy="88" rx="85" ry="73" stroke="currentColor" strokeWidth="1.3" fill="none" />
      {fine && <path opacity=".8" d="M54 54Q79 14 134 22Q80 19 54 54M57 134Q152 203 184 81Q158 194 57 134M12 98Q101 97 184 54Q139 87 12 98" />}
    </> : <>
      <path d="M7 158C42 109 143 38 215 22C110 63 91 93 7 158M26 137Q111 54 198 40Q134 44 26 137" />
      <path d="M19 154Q135 58 216 35Q144 63 19 154M71 127L99 95L85 116ZM128 65L166 38L148 56Z" />
      {kind === 'break' && <path d="M34 19L108 75L108 6L118 73L163 43L124 86L208 106L120 96L163 165L108 105L68 163L95 103L13 99L91 87ZM144 120L182 147L160 124ZM33 59L73 71L55 60Z" />}
    </>}
    {fine && <g className="wj-fx-spray">
      <path d="M38 38l17 8-13-1zM166 22l-8 12 2-12zM174 119l23 11-13-1zM83 142l-16 22 14-8zM39 101l-19 11 6-7z" />
      <circle cx="76" cy="22" r="2.5"/><circle cx="198" cy="64" r="2"/>
      <circle cx="186" cy="146" r="3"/><circle cx="44" cy="143" r="2"/>
    </g>}
  </svg>;
}

function Words({ hit }: { hit: Impact }) {
  return <>{(['hero', 'foe'] as const).map(side => hit[side].length > 0 &&
    <div data-fx-text={side} data-lines={hit[side].length} data-bank={side} key={side}>
      {hit[side].map((word, i) => <b key={i} data-tone={word.startsWith('破定') ? 'gold'
        : word.startsWith('挡下') || word.includes('+') ? 'jade' : word.startsWith('削定') ? 'sand' : 'red'}>
        {word}
      </b>)}
    </div>)}</>;
}

// The light layer never owns a button, a focus target or the game clock.
export function BattleFx({ film, phase }: { film?: Film; phase: Phase }) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (layer.current && film && phase !== 'idle') return animateBeat(layer.current, film, phase);
  }, [film, phase]);
  if (!film || phase === 'idle') return null;
  const fine = film.power === 'rich';
  const cast = film.cast;
  const reply = film.reply;
  return <div ref={layer} className="wj-fx" data-fx-frame={phase} aria-hidden="true">
    {phase === 'cast' && film.origin && <svg className="wj-fx-arc"><path pathLength="1" /></svg>}
    {phase === 'hit' && <>
      {(cast.breaks || film.target === 'foe' || cast.foe.length > 0) &&
        <InkMark kind={cast.breaks ? 'break' : 'slash'} side="foe" fine={fine} />}
      {(cast.guards || film.target === 'hero') &&
        <InkMark kind={cast.guards ? 'shield' : 'breath'} side="hero" fine={fine} />}
      <Words hit={cast} />
    </>}
    {phase === 'lunge' && <InkMark kind="counter" side="hero" fine={fine} />}
    {phase === 'resolve' && <>
      {reply.guards && <InkMark kind="guard" side="hero" fine={fine} />}
      {reply.wounded && <InkMark kind="wound" side="hero" fine={fine} />}
      {reply.breaks && <InkMark kind="break" side="foe" fine={fine} />}
    </>}
    {(phase === 'resolve' || phase === 'deal') && <Words hit={reply} />}
    {phase === 'still' && <Words hit={{ ...reply,
      hero: [...cast.hero, ...reply.hero], foe: [...cast.foe, ...reply.foe] }} />}
  </div>;
}
