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
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected && !document.querySelector('dialog[open]')) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      data-sheet={sheetId}
      className={`ink-dialog ink-panel ${sheetId ? 'ink-sheet' : ''} ${wide ? 'ink-dialog-wide' : ''}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
    >
      <div className="ink-dialog-content">
        <header className="ink-dialog-heading">
          {eyebrow && <p>{eyebrow}</p>}
          <h2 id={titleId}>{title}</h2>
          {onClose && <button className="ink-close" onClick={onClose} aria-label="关闭弹窗">×</button>}
        </header>
        <div className="ink-dialog-scroll" data-local-scroll>{children}</div>
      </div>
    </dialog>
  );
}
