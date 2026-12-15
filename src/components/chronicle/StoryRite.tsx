import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import './StoryStage.css';

type Moment = 'admit' | 'gift' | 'teach' | 'recipe' | 'seal' | 'visit' | 'farewell' | 'learn';
export interface Scene { kind: Moment; title: string; line: string; image?: ReactNode; lamp?: boolean }
export const stillPaper = () => typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function storySound(kind: Moment | 'open') {
  if (kind === 'visit' || kind === 'farewell') {
    inkSynth.playInk('old-chime', .3, [
      ['sine', 293, 292, 1.75, .035], ['sine', 589, 586, 1.1, .014], ['sine', 878, 877, .86, .008, .08],
    ]);
  } else if (kind === 'seal') {
    inkSynth.playInk('red-wax', .2, [['brush', 650, 140, .15, .047], ['sine', 197, 146, .35, .035]]);
  } else {
    inkSynth.playInk('at-the-window', .2, [
      ['triangle', 391, 392, .7, .021], ['sine', 587, 586, .86, .025, .16],
      ['sine', 783, 784, .7, .01, .17],
    ]);
  }
}

export function Wing() {
  return <svg className="st-wing" viewBox="0 0 136 54" fill="currentColor" aria-hidden="true">
    <path d="M39 33c8-3 16-3 26 1C55 27 51 12 32 2c33 5 28 21 48 25 5 0 11-1 18-6 3-2 6-1 9 0l-8 3c-13 10-21 13-34 13l-18 7 7-8z" />
    <path d="M73 28c21-5 33-20 54-20-14 4-23 12-34 17l-9 6zM1 23q10-1 15 5l12-2-13 5zM98 47q6-2 11 0l11-7-10 10z" opacity=".65" />
  </svg>;
}

/** A new page stays in the same native dialog, with its own reading origin. */
export function StoryPage({ mark, children }: { mark: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = root.current;
    const paper = node?.closest('.ink-dialog-scroll');
    if (paper) paper.scrollTop = 0;
    node?.focus({ preventScroll: true });
  }, [mark]);
  return <div tabIndex={-1} className="st-page" ref={root}>{children}</div>;
}

export function Stamp({ children }: { children: ReactNode }) {
  return <i className="st-seal" aria-hidden="true">{children}</i>;
}

/** The pupil's own finishing gesture, not a combat effect or a claim of identity. */
function PartedLight() {
  return <svg className="st-lit" viewBox="0 0 300 82" fill="none" aria-hidden="true">
    <g stroke="#ffdc88" strokeLinecap="round">
      <path pathLength="1" d="M149 6Q161 30 125 35T48 57" />
      <path pathLength="1" d="M149 6Q158 30 201 31T252 57" />
    </g>
    {[48, 252].map(n => <g key={n} className="st-flame" transform={'translate(' + n + ',58)'}>
      <ellipse cy="10" rx="19" ry="3" stroke="#e4b775" />
      <path d="M0 5Q-6 1 1-12Q9-2 0 5" fill="#fff0ac" />
    </g>)}
  </svg>;
}

/** The lives action already succeeded. Only the drawing waits for a timer. */
export function StoryRite({ scene, dismiss }: { scene: Scene; dismiss: () => void }) {
  const latest = useRef(dismiss);
  useLayoutEffect(() => { latest.current = dismiss; });
  const { kind, title, line } = scene;
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const end = () => latest.current();
    media?.addEventListener?.('change', end);
    const id = window.setTimeout(end, kind === 'seal' ? 1650 : 2250);
    return () => {
      clearTimeout(id);
      media?.removeEventListener?.('change', end);
    };
  }, [kind]);
  return <aside data-rite={kind} className="st-rite" role="status">
    <div className="st-ink" aria-hidden="true" />
    <Wing />
    {scene.image}
    <h3>{title}</h3><p>{line}</p>
    {scene.lamp && <PartedLight />}
    {!scene.lamp && <Stamp>{({ admit: '入门', gift: '相赠', teach: '传道', recipe: '亲授', seal: '手书',
      visit: '旧识', farewell: '辞山', learn: '会心' })[kind]}</Stamp>}
    <button type="button" data-story="skip" className="st-quiet" onClick={dismiss}>跳过</button>
  </aside>;
}

export function Scroll({ text, name, seal = '手书' }: { text: string; name: string; seal?: string }) {
  return <article className="st-scroll">
    <Wing />
    {text.split('\n').filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
    <footer>{name}<Stamp>{seal}</Stamp></footer>
  </article>;
}
