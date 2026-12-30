import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { tapPoint, triggerTactile } from './tactileFeedback';

export function VictoryStamp({
  active,
  first,
  retreat,
  children,
}: {
  active: boolean;
  first?: boolean;
  retreat?: boolean;
  children: ReactNode;
}) {
  const stamp = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      if (stamp.current) triggerTactile('seal', tapPoint(stamp.current));
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return (
    <strong
      ref={stamp}
      data-first={first}
      data-strike={active || undefined}
      className={retreat ? 'ui-seal is-retreat' : 'ui-seal'}
    >
      {children}
    </strong>
  );
}
