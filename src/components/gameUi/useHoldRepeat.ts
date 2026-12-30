import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { inkSynth } from '../../audio/inkSynth';

/** Short taps stay native. Consume only the synthesized click following a repeat. */
export function useHoldRepeat(repeat: (() => void) | undefined, disabled = false) {
  const enabled = !disabled && !!repeat;
  const action = useRef(repeat);
  const repeated = useRef(false);
  const release = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    action.current = repeat;
  });
  useLayoutEffect(() => {
    return () => release.current();
  }, [enabled]);

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || !enabled) return;
    release.current();
    repeated.current = false;
    const button = event.currentTarget;
    const id = event.pointerId;
    button.setPointerCapture(id);
    let step = 0;
    let timer = window.setTimeout(tick, 320);
    function tick() {
      if (
        !button.isConnected ||
        button.disabled ||
        !action.current ||
        (document.querySelector('dialog[open]') && !button.closest('dialog[open]'))
      )
        return stop();
      repeated.current = true;
      timer = window.setTimeout(tick, Math.max(75, 180 - step * 9));
      inkSynth.playChime(step++ % 6);
      action.current();
    }
    function end(e: globalThis.PointerEvent) {
      if (e.pointerId === id) stop();
    }
    function stop() {
      window.clearTimeout(timer);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      window.removeEventListener('blur', stop);
      button.removeEventListener('blur', stop);
      button.removeEventListener('lostpointercapture', end);
      document.removeEventListener('visibilitychange', stop);
      release.current = () => {};
    }
    release.current = stop;
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('blur', stop);
    button.addEventListener('blur', stop);
    button.addEventListener('lostpointercapture', end);
    document.addEventListener('visibilitychange', stop);
  }

  return {
    start,
    consumeClick(detail: number) {
      const consume = detail !== 0 && repeated.current;
      repeated.current = false;
      return consume;
    },
  };
}
