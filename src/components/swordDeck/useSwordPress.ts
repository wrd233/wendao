import { createContext, createElement, useContext, useRef, type ButtonHTMLAttributes, type MouseEvent, type PointerEvent } from 'react';
import type { Battle } from '../../engine/swordDeck/types';

// undefined outside combat; false while the previous hand is still on screen.
// A card or art must still point at its receipt. The end seal instead belongs
// to the whole turn, including the last legal card played before touch-up.
type PressOwner = (Pick<Battle, 'mode' | 'seed' | 'turn'> & { closing?: boolean }) | false | undefined;
export const SwordPressOwner = createContext<PressOwner>(undefined);
type Press = { id: number; x: number; y: number; moved: boolean; owner: PressOwner };

// A resolved press can replace the entire map with a battle before the
// browser dispatches click. The receiving button was never pressed. Let
// the persistent desk swallow that single echo, not the next real tap.
function catchTouchEcho(e: PointerEvent<HTMLButtonElement>) {
  const desk = e.currentTarget.closest<HTMLDialogElement>('dialog.sd-desk');
  if (!desk || e.pointerType !== 'touch') return;
  const { pointerId, clientX, clientY } = e;
  const pending = new AbortController();
  const once = { once: true, capture: true, signal: pending.signal };
  const clear = () => pending.abort();
  desk.addEventListener('pointerdown', clear, once);
  desk.addEventListener('close', clear, once);
  desk.addEventListener('click', event => {
    clear();
    const click: globalThis.MouseEvent & { pointerType?: string; pointerId?: number;
      sourceCapabilities?: { firesTouchEvents?: boolean } | null } = event;
    if (click.detail === 0) return;
    const matching = click.pointerType === 'touch' && click.pointerId === pointerId;
    const legacy = !click.pointerType && click.sourceCapabilities?.firesTouchEvents &&
      Math.abs(click.clientX - clientX) <= 14 && Math.abs(click.clientY - clientY) <= 14;
    if (!matching && !legacy) return;
    event.preventDefault();
    event.stopPropagation();
  }, once);
}

/**
 * Chromium can suppress the click after a quick upward swipe even though
 * the next tap delivered its full pointer sequence. Resolve direct touch
 * on release; a compatibility click must never be a second instruction.
 * Mouse clicks and keyboard/assistive activation still use native click.
 */
export function useSwordPress(tap: () => void, swipe?: () => void, onClosingTap?: () => void) {
  const owner = useContext(SwordPressOwner);
  const press = useRef<Press | null>(null);
  const consumed = useRef(false);

  function clear(e: PointerEvent<HTMLButtonElement>) {
    if (press.current?.id !== e.pointerId) return;
    press.current = null;
    consumed.current = true;
    const button = e.currentTarget;
    button.style.removeProperty('--flick');
    if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
  }

  return {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary || e.button !== 0 || e.currentTarget.disabled) return;
      consumed.current = false;
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, owner };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const start = press.current;
      if (start?.id !== e.pointerId || start.owner === false || start.owner !== owner) return;
      const rise = start.y - e.clientY;
      if (Math.abs(rise) > 14 || Math.abs(start.x - e.clientX) > 14) start.moved = true;
      if (swipe) e.currentTarget.style.setProperty('--flick', -Math.max(0, Math.min(42, rise)) + 'px');
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const start = press.current;
      if (start?.id !== e.pointerId) return;
      const rise = start.y - e.clientY;
      const across = Math.abs(start.x - e.clientX);
      clear(e);
      catchTouchEcho(e);
      if (start.owner === false || start.owner !== owner || e.currentTarget.disabled) return;
      if (swipe && rise >= 42 && rise > across) return swipe();
      if (start.moved || Math.abs(rise) > 14 || across > 14) return;
      // A raised slip extends above its button. For the turn seal, leaving
      // the exact bounds cancels even a short touch along its edge.
      if (!swipe) {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) return;
      }
      // A repeat on the old seal may shorten its own film, never end a
      // fresh turn. Ownership and geometry were both checked above.
      if (owner && owner.closing) {
        onClosingTap?.();
        return;
      }
      if (e.pointerType === 'touch') tap();
      else consumed.current = false;
    },
    onPointerCancel: clear,
    onLostPointerCapture: clear,
    onContextMenu: (e: MouseEvent<HTMLButtonElement>) => e.preventDefault(),
    onClick(e: MouseEvent<HTMLButtonElement>) {
      const native = e.nativeEvent;
      if (('pointerType' in native && native.pointerType === 'touch') || (e.detail && consumed.current)) return;
      tap();
    },
  };
}

type ChoiceProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  onClick: () => void;
  onClosingTap?: () => void;
};

// The first choice after a winning swipe can also lose its click, even
// when the reward sheet has been visible for a full second. Keep native
// scrolling: a drag or pointercancel never acquires a card or boon.
export function SwordChoice({ onClick, onClosingTap, ...button }: ChoiceProps) {
  const press = useSwordPress(onClick, undefined, onClosingTap);
  return createElement('button', { type: 'button', ...button, ...press });
}
