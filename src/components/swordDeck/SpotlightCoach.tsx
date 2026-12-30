import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { enclose, placeTip, type Box } from './spotlightGeometry';
import { SwordChoice } from './useSwordPress';
import './SpotlightCoach.css';

interface CoachProps {
  step: string;
  title: string;
  hint: string;
  selector: string;
  /** Read the result of a raised card without making secondary counters tappable. */
  reveal?: string;
  slip?: 'ready' | 'armed';
  onNext?: () => void;
  /** A short introduction to newly unlocked arts must never block a live turn. */
  passive?: boolean;
  onSkip?: () => void;
}

interface Layout {
  frame: Box;
  details: Box[];
  tip: ReturnType<typeof placeTip>;
}

const counters = '.echo-exit,.trial-battle>small,.trial-battle>p,.echo-head,.echo-actions,.trial-drops,.trial-gains,.tf-actions,.tf-kicker,.vt-actions,.vt-forms,.vt-stances,.vt-awaken,.vt-foe,.pulse-read > span,.zz h2,.zz h2 + p,.zz nav,.trial-battle h3,[data-trial],.trial-reading,.tf-result h3,[data-meter],[data-sword-intent],.wj-posture,.wj-slip-cost,.wj-slip-stats,.wj-energy,.wj-end';
const controls = 'button,a[href],summary,select,input,textarea,[tabindex],[role=button]';
const bounds = (el: Element) => el.getBoundingClientRect();

function viewport(): Box {
  const v = window.visualViewport;
  return { x: v?.offsetLeft ?? 0, y: v?.offsetTop ?? 0,
    width: v?.width ?? window.innerWidth, height: v?.height ?? window.innerHeight };
}

function usable(view: Box, tools?: Element | null): Box {
  // Stay below the permanent exits even when the callout is wider than the focus.
  const y = Math.max(view.y + 10, (tools ? bounds(tools).bottom : view.y + 46) + 8);
  return { x: view.x + 12, width: view.width - 24, y, height: view.height + view.y - y - 10 };
}

function rectStyle({ x, y, width, height }: Box) {
  return { left: x, top: y, width, height };
}

/** Keep the real controls in place. A read-only target gets a transparent
 * acknowledgement button instead of e.g. opening the live deck inspector. */
function guardControls(scope: HTMLElement, selector: string, reading: boolean) {
  const changed = new Set<HTMLElement>();
  function allowed(element: Element) {
    return element.closest('[data-coach]') || (!reading && element.closest(selector));
  }
  function restrict() {
    for (const element of scope.querySelectorAll<HTMLElement>(controls)) {
      if (!allowed(element) && !element.inert) {
        element.inert = true;
        changed.add(element);
      }
    }
  }
  const stop = (event: Event) => {
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target instanceof Element && allowed(event.target)) return;
    event.stopPropagation();
    event.preventDefault();
  };
  // The SVG is purely decorative. Also fence synthetic clicks and releases
  // from an old pointer capture; keyboard traversal uses the same inert nodes.
  const events = ['click', 'pointerdown', 'pointerup', 'keydown'];
  for (const type of events) scope.addEventListener(type, stop, true);
  restrict();
  const observer = new MutationObserver(restrict);
  observer.observe(scope, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    for (const type of events) scope.removeEventListener(type, stop, true);
    for (const element of changed) element.inert = false;
  };
}

function Lantern({ scope, step, title, hint, selector, onNext, onSkip, passive, reveal, slip }: CoachProps & { scope: HTMLElement }) {
  const [layout, setLayout] = useState<Layout>();
  const tip = useRef<HTMLDivElement>(null);
  const cut = useId();
  useLayoutEffect(() => {
    if (!passive || !onSkip) return;
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !tip.current?.checkVisibility()) return;
      if (document.querySelector('dialog[open]') && !tip.current.closest('dialog[open]')) return;
      e.preventDefault();
      onSkip();
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [passive, onSkip]);
  const reading = !!onNext;

  useLayoutEffect(() => {
    if (!passive) return guardControls(scope, selector, reading);
  }, [scope, selector, reading, passive, step]);

  useLayoutEffect(() => {
    if (!tip.current) return;
    const bubble = tip.current;
    const tools = scope.parentElement?.querySelector('.sd-tutor-tools');
    const stage = scope.querySelector<HTMLElement>('.wj-stage');
    let moving = false;
    let job = 0;
    let positioned = false;
    const targets = () => Array.from(scope.querySelectorAll<HTMLElement>(selector));

    function measure() {
      const nodes = targets();
      const view = viewport();
      const room = usable(view, tools);
      const anchor = nodes[0];
      if (!passive && !positioned && anchor && stage && stage.scrollHeight > stage.clientHeight) {
        // Short landscape displays use only the board's own scroller.
        const r = bounds(anchor);
        if (r.bottom > room.y + room.height || r.top < room.y) {
          stage.scrollTop += r.y + r.height / 2 - room.y - room.height / 2;
        }
        positioned = true;
      }
      // The slip rises visually but its old thumb target deliberately stays.
      const boxes = nodes.flatMap(node => [node, ...node.querySelectorAll('.wj-slip-face')]).map(bounds);
      const frame = enclose(boxes, view);
      if (!frame) { setLayout(undefined); return; }
      const details = reveal ? Array.from(scope.querySelectorAll(reveal))
        .flatMap(node => enclose([bounds(node)], view, 3) ?? []) : [];
      const avoid = Array.from(scope.querySelectorAll(counters)).map(bounds).filter(r => r.width && r.height);
      const maxWidth = room.width + 'px';
      if (bubble.style.maxWidth !== maxWidth) bubble.style.maxWidth = maxWidth;
      const position = placeTip(frame, room, bounds(bubble), [...details, ...avoid], !!slip);
      setLayout({ frame, details, tip: position });
    }
    function enqueue() {
      if (job) return;
      job = requestAnimationFrame(() => {
        job = 0;
        measure();
        if (moving) enqueue();
      });
    }
    function follow(e: TransitionEvent) {
      if (e.propertyName !== 'transform' || !(e.target instanceof Element) || !e.target.closest(selector)) return;
      moving = e.type === 'transitionrun';
      enqueue();
    }
    const resize = new ResizeObserver(enqueue);
    for (const node of [scope, bubble, ...targets()]) resize.observe(node);
    const changes = new MutationObserver(records => {
      if (records.some(r => !(r.target instanceof Element && r.target.closest('[data-coach]')))) enqueue();
    });
    changes.observe(scope, { childList: true, subtree: true, attributes:true, attributeFilter:['data-guide-hint'] });
    const v = window.visualViewport;
    v?.addEventListener('resize', enqueue);
    v?.addEventListener('scroll', enqueue);
    window.addEventListener('resize', enqueue);
    window.addEventListener('scroll', enqueue, true);
    scope.addEventListener('transitionrun', follow);
    scope.addEventListener('transitionend', follow);
    scope.addEventListener('transitioncancel', follow);
    measure();
    enqueue(); // A just-mounted parent dialog may call showModal after its children.
    return () => {
      resize.disconnect();
      changes.disconnect();
      cancelAnimationFrame(job);
      v?.removeEventListener('resize', enqueue);
      v?.removeEventListener('scroll', enqueue);
      window.removeEventListener('resize', enqueue);
      window.removeEventListener('scroll', enqueue, true);
      scope.removeEventListener('transitionrun', follow);
      scope.removeEventListener('transitionend', follow);
      scope.removeEventListener('transitioncancel', follow);
    };
  }, [scope, step, selector, hint, reveal, passive, slip]);

  const frame = layout?.frame;
  const position = layout?.tip;
  return <div className="sd-spot" data-coach={step} data-selector={selector}
    data-slip={slip} data-passive={passive || undefined} style={{ visibility: layout ? 'visible' : 'hidden' }}>
    {layout && frame && <>
      {(!passive || onSkip) && <svg className="sd-spot-shade" aria-hidden="true">
        <defs>
          <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="white" />
            {layout.details.map((r, i) => <rect key={i} {...r} rx="4" fill={passive ? "#222" : "#444"} />)}
            <rect {...frame} rx="9" fill="black" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="#02090d" fillOpacity={passive ? .62 : .77} mask={'url(#' + cut + ')'} />
      </svg>}
      <div className="sd-spot-frame" style={rectStyle(frame)}>
        {onNext && <SwordChoice data-sword="tutorial-look" tabIndex={-1}
          aria-label={title + '，继续'} onClick={onNext} />}
      </div>
    </>}
    <div className="sd-spot-tip" ref={tip} data-side={position?.side}
      style={{ left: position?.x, top: position?.y }}>
      {position && <i aria-hidden="true" style={position.side === 'left' || position.side === 'right'
        ? { top: position.pointer } : { left: position.pointer }} />}
      <div role="status" aria-live="polite" aria-atomic="true">
        <strong>{title}</strong><p>{hint}</p>
      </div>
      {onSkip && <button type="button" onClick={onSkip} aria-label="关闭引路条">跳过</button>}
      {onNext && <SwordChoice data-sword="tutorial-next" onClick={onNext}>知道了</SwordChoice>}
    </div>
  </div>;
}

/** A transformed reward sheet must not become the containing block of the
 * viewport mask. Portal into the lesson itself, never into the page behind it. */
export function SpotlightCoach(props: CoachProps) {
  const origin = useRef<HTMLSpanElement>(null);
  const [scope, setScope] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setScope(origin.current?.closest<HTMLElement>('[data-coach-scope], .sd-desk, .game-scene, .trial-battle') ?? null);
  }, []);
  return <>
    <span hidden ref={origin} />
    {scope && createPortal(<Lantern {...props} scope={scope} />, scope)}
  </>;
}
