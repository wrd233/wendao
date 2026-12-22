import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { InkDialog } from '../modals/InkDialog';

type Card = { title: string; children: ReactNode };
export function JadeCard({ title, children, onClose }: Card & { onClose: () => void }) {
  // Keep cancel from reaching an enclosing InkSheet through React's event tree.
  return createPortal(
    <div
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <InkDialog title={title} onClose={onClose}>
        <div className="ui-jade">{children}</div>
      </InkDialog>
    </div>,
    document.body,
  );
}
export function JadePopover({
  title,
  children,
  trigger,
  className = '',
  staticReading = false,
}: Card & { trigger?: ReactNode; className?: string; staticReading?: boolean }) {
  const [open, set] = useState(false);
  // Static battle reports have no dialog host or client event handlers.
  // Export the full reading there, including the lines behind its title.
  if (staticReading && typeof document === 'undefined') {
    return (
      <details className={className}>
        <summary>{trigger ?? title}</summary>
        {children}
      </details>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={title}
        className={'ui-info ' + className}
        onClick={() => set(true)}
      >
        {trigger ?? 'ⓘ ' + title}
      </button>
      {open && (
        <JadeCard title={title} onClose={() => set(false)}>
          {children}
        </JadeCard>
      )}
    </>
  );
}

// Older panels load their read model on toggle. Open them once inside the card,
// leaving the original consent, navigation and async handlers in charge.
function expose(node: HTMLDivElement | null) {
  node?.querySelectorAll<HTMLDetailsElement>('details').forEach((section) => {
    section.open = true;
  });
}
export function JadeReading({ title, children }: Card) {
  return (
    <JadePopover title={title}>
      <div className="ui-reading" ref={expose}>
        {children}
      </div>
    </JadePopover>
  );
}
