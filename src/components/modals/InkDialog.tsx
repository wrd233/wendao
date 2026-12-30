import { inkSynth } from '../../audio/inkSynth';
import { triggerTactile } from '../gameUi/tactileFeedback';
import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface InkDialogProps {
  title: string;
  eyebrow?: string;
  onClose?: () => void;
  sheetId?: string;
  wide?: boolean;
  children: ReactNode;
}

export function InkDialog({ title, eyebrow, onClose, sheetId, wide, children }: InkDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedShade = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    // A StrictMode effect rehearsal closes and reopens the same element in one turn.
    let live = true;
    queueMicrotask(() => { if (live) triggerTactile('paper'); });
    return () => {
      live = false;
      dialog.close();
      queueMicrotask(() => { if (!dialog.open) inkSynth.playMaterial('sheet-close'); });
      if (trigger instanceof HTMLElement && trigger.isConnected && !document.querySelector('dialog[open]')) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={ref}
      data-surface="paper"
      aria-labelledby={titleId}
      data-sheet={sheetId}
      className={`ink-dialog ink-panel ${sheetId ? 'ink-sheet' : ''} ${wide ? 'ink-dialog-wide' : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onPointerDown={event => {
        pressedShade.current = event.target === event.currentTarget && event.button === 0;
      }}
      onPointerCancel={() => { pressedShade.current = false; }}
      onClick={event => {
        // Dragging or selecting text out of the paper isn't a backdrop tap.
        if (pressedShade.current && event.target === event.currentTarget) onClose?.();
        pressedShade.current = false;
      }}
    >
      <div className="ink-dialog-content">
        <span className="ink-dialog-corner is-tl" aria-hidden="true" />
        <span className="ink-dialog-corner is-tr" aria-hidden="true" />
        <span className="ink-dialog-corner is-bl" aria-hidden="true" />
        <span className="ink-dialog-corner is-br" aria-hidden="true" />
        <header className="ink-dialog-heading" data-surface="lacquer">
          <div className="ink-dialog-plaque">
            {eyebrow && <p>{eyebrow}</p>}
            <h2 id={titleId}>{title}</h2>
          </div>
          {onClose && <button type="button" className="ink-close" onClick={onClose} aria-label="关闭弹窗">×</button>}
        </header>
        <div className="ink-dialog-scroll" data-local-scroll>{children}</div>
      </div>
    </dialog>
  );
}
