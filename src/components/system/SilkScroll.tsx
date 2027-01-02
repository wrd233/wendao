import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

export type SilkScrollPurpose = 'choice' | 'brief' | 'confirm' | 'directory' | 'roster';
export type SilkScrollClosePolicy = 'dismissible' | 'explicit' | 'locked';

export interface SilkScrollProps {
  open?: boolean;
  title: string;
  eyebrow?: string;
  purpose?: SilkScrollPurpose;
  closePolicy?: SilkScrollClosePolicy;
  onClose?: () => void;
  /** Explicit trigger element to restore focus to on unmount; falls back to activeElement. */
  origin?: HTMLElement | null;
  wide?: boolean;
  panoramic?: boolean;
  immersive?: boolean;
  sheetId?: string;
  actions?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
}

/**
 * P06 · SilkScroll — Warm parchment native <dialog> overlay.
 * Single paper surface, sticky title header, local scroll body, Esc + backdrop parity, focus restoration.
 */
export function SilkScroll({
  open = true,
  title,
  eyebrow,
  purpose = 'brief',
  closePolicy = 'dismissible',
  onClose,
  origin,
  wide = false,
  panoramic = false,
  immersive = false,
  sheetId,
  actions,
  testId,
  className,
  children,
}: SilkScrollProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    const trigger = origin ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
    } else if (!dialog.open) {
      dialog.setAttribute('open', '');
    }
    return () => {
      if (typeof dialog.close === 'function' && dialog.open) {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute('open');
        }
      } else {
        dialog.removeAttribute('open');
      }
      if (trigger && trigger.isConnected && !document.querySelector('dialog[open]')) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open, origin]);

  if (!open) return null;

  const canDismissBackdrop = closePolicy === 'dismissible' && Boolean(onClose);
  const canDismissCloseBtn = closePolicy !== 'locked' && Boolean(onClose);

  return (
    <dialog
      ref={dialogRef}
      data-ui="v16"
      data-primitive="P06"
      data-surface-mode="paper"
      data-purpose={purpose}
      data-close-policy={closePolicy}
      data-panoramic={panoramic || undefined}
      data-wide={wide ? 'true' : undefined}
      data-sheet={sheetId}
      data-testid={testId}
      aria-labelledby={immersive ? undefined : titleId}
      aria-label={immersive ? title : undefined}
      className={className ? `wd-scroll ${className}` : 'wd-scroll'}
      onKeyDown={event => {
        if (event.key === 'Escape') event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (closePolicy !== 'locked') onClose?.();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget && event.button === 0;
      }}
      onPointerCancel={() => {
        pressedBackdrop.current = false;
      }}
      onClick={(event) => {
        if (canDismissBackdrop && pressedBackdrop.current && event.target === event.currentTarget) {
          onClose?.();
        }
        pressedBackdrop.current = false;
      }}
    >
      <div className="wd-scroll-shell">
        {!immersive && <header className="wd-scroll-head">
          <div className="wd-scroll-heading">
            {eyebrow && <span className="wd-scroll-eyebrow">{eyebrow}</span>}
            <h2 id={titleId} className="wd-scroll-title">{title}</h2>
          </div>
          {canDismissCloseBtn && (
            <button
              type="button"
              className="wd-scroll-close"
              aria-label="关闭卷轴"
              onClick={onClose}
            >
              ×
            </button>
          )}
        </header>}

        <div className="wd-scroll-body" data-local-scroll="">
          {children}
        </div>

        {actions && <footer className="wd-scroll-foot">{actions}</footer>}
      </div>
    </dialog>
  );
}
