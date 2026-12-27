import { useEffect, useRef } from 'react';
import { tapPoint, triggerTactile } from './tactileFeedback';
import { useHoldRepeat } from './useHoldRepeat';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { RedDotBadge } from './RedDotBadge';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'gold' | 'gem' | 'crimson' | 'jade';
  cost?: ReactNode;
  affordable?: boolean;
  success?: string;
  successKey?: string | number;
  redDot?: boolean;
  onRepeat?: () => void;
};
export function ActionForgeButton({
  tone = 'gold',
  cost,
  affordable = true,
  success,
  successKey,
  redDot = false,
  children,
  disabled,
  className = '',
  onPointerDown,
  onClick,
  onRepeat,
  ...props
}: Props) {
  const isDisabled = disabled || !affordable;
  const hold = useHoldRepeat(onRepeat, isDisabled);
  const shake = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shake.current), []);
  const kind = tone === 'gold' ? 'seal' : tone === 'gem' || tone === 'jade' ? 'jade' : 'wood';
  return (
    <button
      type="button"
      {...props}
      className={'ui-action ' + className}
      data-tone={tone}
      disabled={isDisabled}
      data-repeat={onRepeat ? '' : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        if (!affordable) {
          const button = event.currentTarget;
          triggerTactile('deny', { x: event.clientX, y: event.clientY });
          window.clearTimeout(shake.current);
          button.classList.remove('is-shake');
          void button.offsetWidth;
          button.classList.add('is-shake');
          shake.current = window.setTimeout(() => button.classList.remove('is-shake'), 300);
        } else if (!isDisabled) {
          onPointerDown?.(event);
          if (!event.defaultPrevented) hold.start(event);
        }
      }}
      onClick={(event) => {
        if (isDisabled || hold.consumeClick(event.detail)) return;
        triggerTactile(kind, tapPoint(event.currentTarget, event));
        onClick?.(event);
      }}
    >
      <span className="ui-action-label">{children}</span>
      {cost != null && (
        <span className="ui-price" data-short={!affordable}>
          {cost}
        </span>
      )}
      {redDot && !isDisabled && <RedDotBadge />}
      {success && (
        <span key={successKey ?? success} className="ui-float" role="status">
          {success}
        </span>
      )}
    </button>
  );
}
