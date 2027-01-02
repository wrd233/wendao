import type { KeyboardEvent } from 'react';

/** Keyboard boundary for an in-scene result or a portal, below any native dialog. */
export function surfaceKeys(event: KeyboardEvent<HTMLElement>, close?: () => void) {
  const surface = event.currentTarget;
  if (event.defaultPrevented || !surface.contains(event.target as Node) ||
    (event.target as Element).closest('dialog[open]')) return;
  if (event.key === 'Escape' && close && !event.repeat) {
    event.stopPropagation();
    event.preventDefault();
    close();
  }
  if (event.key !== 'Tab') return;
  const items = Array.from(surface.querySelectorAll<HTMLElement>(
    'button:enabled, a[href], input:enabled, [tabindex="0"]',
  )).filter(el => el.tabIndex >= 0 && el.offsetWidth && !el.closest('[inert]'));
  const edge = event.shiftKey ? items.at(0) : items.at(-1);
  if (event.target === edge || event.target === surface) {
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0])?.focus();
  }
}
