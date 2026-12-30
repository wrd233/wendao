import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { nearTurn, turnIndex } from './skyOrbit';

interface Hand {
  id: number;
  cx: number;
  cy: number;
  startX: number;
  startY: number;
  angle: number;
  moved: boolean;
}

function bearing(x: number, y: number) {
  return Math.atan2(y, x) * 180 / Math.PI;
}

/** A finger moves only the brass ring. Choose a seat once, on release.
 * CSS counterturns the inscriptions, including while dragging across north. */
export function useTurningSky(count: number, index: number, choose: (index: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const turn = useRef(-index * 360 / count);
  const hand = useRef<Hand | null>(null);
  const moved = useRef(false);

  function point(i: number) {
    turn.current = nearTurn(turn.current, -i * 360 / count);
    ref.current?.style.setProperty('--sky-turn', turn.current + 'deg');
  }

  useLayoutEffect(() => { if (!hand.current) point(index); }, [index]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || hand.current) return;
    moved.current = false;
    const box = e.currentTarget.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) < box.width * .16) return;
    hand.current = {
      id: e.pointerId, cx, cy, startX: e.clientX, startY: e.clientY, moved: false,
      angle: bearing(e.clientX - cx, e.clientY - cy),
    };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const active = hand.current;
    if (!active || active.id !== e.pointerId) return;
    if (!active.moved) {
      if (Math.hypot(e.clientX - active.startX, e.clientY - active.startY) < 9) return;
      active.moved = moved.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.turning = 'true';
    }
    if (Math.hypot(e.clientX - active.cx, e.clientY - active.cy) < 30) return;
    const next = bearing(e.clientX - active.cx, e.clientY - active.cy);
    turn.current += nearTurn(active.angle, next) - active.angle;
    active.angle = next;
    e.currentTarget.style.setProperty('--sky-turn', turn.current + 'deg');
  }

  function release(e: PointerEvent<HTMLDivElement>) {
    const active = hand.current;
    if (!active || active.id !== e.pointerId) return;
    hand.current = null;
    delete e.currentTarget.dataset.turning;
    if (!active.moved) return;
    const i = e.type === 'pointerup' ? turnIndex(turn.current, count) : index;
    point(i);
    if (index !== i) choose(i);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const shift = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const i = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1
      : shift ? (index + count + shift) % count : -1;
    if (i < 0) return;
    e.preventDefault();
    choose(i);
    ref.current?.querySelector<HTMLButtonElement>('[data-seat="' + i + '"]')?.focus({ preventScroll: true });
  }

  function onClickCapture(e: MouseEvent<HTMLDivElement>) {
    if (!moved.current || e.detail === 0) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function onPointerLeave(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) release(e);
  }
  // A touch starts with implicit capture on the exact label under the
  // finger. Its bubbling lostpointercapture only means we took over.
  function onLostPointerCapture(e: PointerEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) release(e);
  }

  return { ref, onKeyDown, onClickCapture, onPointerDown, onPointerMove, onPointerUp: release,
    onPointerCancel: release, onLostPointerCapture, onPointerLeave };
}
