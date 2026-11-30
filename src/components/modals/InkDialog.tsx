import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

interface InkDialogProps {
  title: string;
  eyebrow?: string;
  onClose?: () => void;
  children: ReactNode;
}

export function InkDialog({ title, eyebrow, onClose, children }: InkDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="ink-dialog ink-panel"
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <div className="ink-dialog-content">
        <header className="ink-dialog-heading">
          {eyebrow && <p>{eyebrow}</p>}
          <h2 id={titleId}>{title}</h2>
          {onClose && <button className="ink-close" onClick={onClose} aria-label="关闭弹窗">×</button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}
