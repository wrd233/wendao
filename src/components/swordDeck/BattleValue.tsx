import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { PaintCadence } from '../../utils/powerProfile';

/** Time is purely presentational. Only the resolved values feed the next move. */
export const ValueDuration = createContext(220);

export function BattleValue({ value, pulse }: { value: number; pulse?: boolean }) {
  const label = useRef<HTMLSpanElement>(null);
  const visible = useRef(value);
  const duration = useContext(ValueDuration);

  useLayoutEffect(() => {
    const el = label.current;
    const from = visible.current;
    if (!el || !duration || from === value || document.hidden) {
      visible.current = value;
      if (el) el.textContent = String(value);
      return;
    }
    // Keep the partially rolled value if a fast second cut interrupts the first.
    // Update one text node, never re-render the hand or recalculate a projection.
    const start = performance.now();
    const cadence = new PaintCadence();
    let frame = 0;
    const accent = pulse ? el.animate?.([
      { transform: 'scale(1)' }, { transform: 'scale(1.13)', offset: .33 }, { transform: 'scale(1)' },
    ], { duration, easing: 'ease-out' }) : undefined;
    function paint(now: number) {
      const t = document.hidden ? 1 : Math.max(0, Math.min(1, (now - start) / duration));
      if (t === 1 || cadence.due(now)) {
        visible.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3);
        if (el) el.textContent = String(Math.round(visible.current));
      }
      if (t < 1) frame = requestAnimationFrame(paint);
      else document.removeEventListener('visibilitychange', reveal);
    }
    function reveal() {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        accent?.cancel();
        paint(start + duration);
      }
    }
    document.addEventListener('visibilitychange', reveal);
    paint(start);
    return () => {
      document.removeEventListener('visibilitychange', reveal);
      cancelAnimationFrame(frame);
      accent?.cancel();
    };
  }, [duration, value, pulse]);

  return <span ref={label} data-roll={value} aria-label={String(value)}>{value}</span>;
}

/** The preview is only a hatch over the present fill. It never changes the
 * main/trail endpoints, so selecting a card cannot pre-play the actual hit. */
export function MeterTrack({ now, limit, after = now }: { now: number; limit: number; after?: number }) {
  const fraction = (value: number) => Math.max(0, Math.min(1, value / Math.max(limit, 1)));
  const level = { transform: 'scaleX(' + fraction(now) + ')' };
  return <i className="wj-track" aria-hidden="true">
    <span data-fill="trail" style={level} />
    <span data-fill="main" style={level} />
    {after !== now && <em data-gain={after > now}
      style={{ left: fraction(Math.min(now, after)) * 100 + '%', width: fraction(Math.abs(after - now)) * 100 + '%' }} />}
  </i>;
}
