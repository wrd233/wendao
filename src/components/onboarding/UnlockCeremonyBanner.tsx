import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import './strongTutorial.css';

export interface Ceremony {
  title: string;
  detail: string;
  result?: boolean;
}

/** Deliberately outside the input fence. A receipt never costs a fourth click. */
export function UnlockCeremonyBanner({ announcement, onExpire }: {
  announcement: Ceremony | null;
  onExpire?: (expired: null) => void;
}) {
  const [shown, show] = useState<Ceremony | null>(null);
  useEffect(() => {
    show(announcement);
    if (!announcement) return;
    const timer = setTimeout(() => {
      show(null);
      onExpire?.(null);
    }, announcement.result ? 2100 : 1900);
    return () => clearTimeout(timer);
  }, [announcement, onExpire]);
  if (!shown) return null;
  return createPortal(
    <aside className="tut-banner" role="status" data-result={shown.result || undefined}>
      <i aria-hidden="true">{shown.result ? '成' : '启'}</i>
      <span><strong>{shown.title}</strong><small>{shown.detail}</small></span>
    </aside>,
    document.querySelector('dialog[open]') ?? document.body,
  );
}
