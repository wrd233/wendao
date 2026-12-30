import { useLayoutEffect, useRef, useState } from 'react';
import { formatNumber } from '../../utils/format';

export function AnimatedNumber({
  value,
  format = formatNumber,
  duration = 240,
}: {
  value: number;
  format?: (value: number) => string;
  duration?: number;
}) {
  const current = useRef(value);
  const [display, setDisplay] = useState(value);
  const [direction, setDirection] = useState('');
  useLayoutEffect(() => {
    const start = current.current;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame = 0;
    function finish() {
      cancelAnimationFrame(frame);
      current.current = value;
      setDisplay(value);
      setDirection('');
    }
    if (start === value || motion?.matches || duration <= 0) return finish();
    const began = performance.now();
    setDirection(value > start ? 'is-rising' : 'is-spending');
    function draw(now: number) {
      const t = Math.max(0, (now - began) / duration);
      if (t >= 1) return finish();
      current.current = start + (value - start) * (1 - 2 ** (-10 * t));
      setDisplay(current.current);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    motion?.addEventListener('change', finish);
    return () => {
      cancelAnimationFrame(frame);
      motion?.removeEventListener('change', finish);
    };
  }, [duration, value]);
  return <span className={('rolling-number ' + direction).trim()}>{format(display)}</span>;
}
