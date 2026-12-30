import { useEffect, useRef, useState } from 'react';

/** Flash on a newly reached milestone. Opening a panel leaves its current state still. */
export function useMilestoneFlash<T extends string | number | boolean | null>(
  milestone: T,
  reached?: (previous: T, current: T) => boolean,
) {
  const previous = useRef(milestone);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const changed = reached?.(previous.current, milestone) ?? (previous.current !== milestone && !!milestone);
    previous.current = milestone;
    setFlash(changed);
    if (!changed) return;
    const timer = window.setTimeout(() => setFlash(false), 900);
    return () => window.clearTimeout(timer);
  }, [milestone, reached]);
  return flash ? 'glow-milestone-flash' : '';
}
