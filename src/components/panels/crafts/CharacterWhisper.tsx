import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { bindWhisper, whisperPosition, type WhisperAnchor } from './whisper';
import './CharacterWhisper.css';

interface WhisperProps {
  name: string;
  anchor?: WhisperAnchor;
  text: ReactNode;
  children?: ReactNode;
  label?: string;
  className?: string;
  triggerClassName?: string;
}

export function CharacterWhisper({ name, text, anchor = 'detail', children, label, className, triggerClassName }: WhisperProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const paper = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<'closed' | 'open' | 'leaving'>('closed');
  const open = phase === 'open';

  useLayoutEffect(() => {
    const button = trigger.current;
    if (!button) return;
    setPhase('closed');
    return bindWhisper(button, window, () => paper.current, visible => {
      if (visible) setPhase('open');
      else setPhase(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'closed' : 'leaving');
    });
  }, [name]);

  useLayoutEffect(() => {
    if (phase === 'leaving') {
      const timer = window.setTimeout(() => setPhase('closed'), 100);
      return () => window.clearTimeout(timer);
    }
    const button = trigger.current, note = paper.current;
    if (!open || !note || !button) return;
    const position = () => {
      const { left, top } = whisperPosition(button.getBoundingClientRect(), note.getBoundingClientRect(), {
        width: window.innerWidth, height: window.innerHeight,
      }, anchor);
      note.style.left = left + 'px';
      note.style.top = top + 'px';
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(button);
    observer.observe(note);
    return () => observer.disconnect();
  }, [phase, open, anchor]);

  // A modal makes the rest of the document inert. Keep a note opened inside
  // one in that same dialog while escaping the local scroll container.
  const host = phase !== 'closed' && trigger.current
    ? trigger.current.closest('dialog[open]') ?? document.body : null;
  return <span className={className}>
    <button type="button" ref={trigger} className={triggerClassName}
      data-whisper-trigger="" aria-label={label ?? `听${name}闲话`}
      aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={open ? id : undefined}>
      {children ?? '听闻'}
    </button>
    {host && createPortal(
      <span role="status" id={id} ref={paper} data-character-whisper="" data-whisper-anchor={anchor} data-local-scroll=""
        aria-hidden={!open} className="craft-whisper">
        <strong>{name}</strong><span>{text}</span>
      </span>, host,
    )}
  </span>;
}
