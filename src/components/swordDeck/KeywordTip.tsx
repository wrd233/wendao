import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { keywordDefinition, keywordParts } from '../../data/swordDeck/keywords';
import { plainText } from '../../data/swordDeck/plainText';
import './KeywordTip.css';

interface KeywordProps {
  term: string;
  children?: ReactNode;
  description?: string;
  className?: string;
  tier?: string;
}

function position(note: HTMLElement, anchor: HTMLElement) {
  const box = anchor.getBoundingClientRect();
  const { width, height } = note.getBoundingClientRect();
  const gap = 8;
  const x = box.left + (box.width - width) / 2;

  // Keep HP and posture visible while explaining the break. Inside a card
  // sheet prefer the space below the line, so the card name stays readable.
  const loadout = anchor.closest('.sd-set');
  const heading = anchor.closest('.wj-side')?.querySelector('.wj-name')
    ?? loadout?.querySelector('.sd-swap, summary');
  const above = (heading?.getBoundingClientRect().top ?? box.top) - height - gap;
  const below = box.bottom + gap;
  const fitsBelow = below + height <= window.innerHeight - gap;
  const preferBelow = anchor.closest('.wj-folio');
  const y = (preferBelow && fitsBelow) || above < gap ? below : above;
  note.style.left = Math.max(gap, Math.min(x, window.innerWidth - width - gap)) + 'px';
  note.style.top = Math.max(gap, Math.min(y, window.innerHeight - height - gap)) + 'px';
}

// Keep the note in its own dialog's accessible subtree. A manual popover
// clears local scroll clipping without making the underlying page interactive.
export function KeywordTip({ term, children, description = keywordDefinition(term), className, tier }: KeywordProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState<'peek' | 'pinned'>();
  const timer = useRef<number>(undefined);
  const hold = () => { window.clearTimeout(timer.current); timer.current = undefined; };
  const close = () => { hold(); setOpen(undefined); };
  const peek = () => { hold(); setOpen(previous => previous ?? 'peek'); };
  // A layout change under a stationary cursor must not open a note.
  const hover = () => {
    if (open) hold();
    else if (timer.current === undefined) timer.current = window.setTimeout(peek, 160);
  };
  const leave = () => {
    hold();
    if (open === 'peek' && !trigger.current?.matches(':focus-visible'))
      timer.current = window.setTimeout(close, 120);
  };
  const showing = !!open;
  useLayoutEffect(() => {
    const button = trigger.current, tip = note.current;
    if (!showing || !button || !tip) return hold;
    tip.showPopover?.();
    position(tip, button);
    function dismiss(event: Event) {
      const target = event.target;
      if (target instanceof Node && (button?.contains(target) || tip?.contains(target))) return;
      close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    const events = new AbortController();
    const listener = { signal: events.signal, capture: true };
    document.addEventListener('pointerdown', dismiss, listener);
    document.addEventListener('focusin', dismiss, listener);
    document.addEventListener('keydown', escape, listener);
    document.addEventListener('scroll', close, listener);
    window.addEventListener('resize', close, listener);
    button.dispatchEvent(new Event('sword:explain', { bubbles: true }));
    document.addEventListener('sword:explain', dismiss, listener);
    return () => {
      events.abort();
      hold();
      tip.hidePopover?.();
    };
  }, [showing, term, description]);
  if (!description) return <>{children ?? term}</>;
  return <>
    <button type="button" ref={trigger} className={className ? 'wj-keyword ' + className : 'wj-keyword'}
      data-sword-keyword={term} data-tier={tier} aria-expanded={showing} aria-describedby={showing ? id : undefined}
      onPointerMove={e => { if (e.pointerType === 'mouse') hover(); }} onPointerLeave={leave}
      onFocus={e => { if (e.currentTarget.matches(':focus-visible')) peek(); }}
      onBlur={close} onClick={() => { hold(); setOpen(previous => previous === 'pinned' ? undefined : 'pinned'); }}>
      {children ?? term}
    </button>
    {showing && <span ref={note} role="tooltip" id={id} popover="manual" data-sword-tip={term}
      className="wj-word-note" onPointerEnter={hold} onPointerLeave={leave}>
      <strong>{term}</strong>{plainText(description)}
    </span>}
  </>;
}

// Never nest an explanation in a playable card or action button. Repeated
// terms in the same sentence share the first stop in the keyboard order.
export function KeywordText({ text }: { text: string }) {
  const seen = new Set<string>();
  return <>{keywordParts(plainText(text)).map(part => {
    if (!keywordDefinition(part) || seen.has(part)) return part;
    seen.add(part);
    return <KeywordTip term={part} key={part} />;
  })}</>;
}
