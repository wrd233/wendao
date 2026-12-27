import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { RedDotBadge } from './RedDotBadge';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'gold' | 'gem' | 'crimson' | 'jade';
  cost?: ReactNode;
  affordable?: boolean;
  success?: string;
  successKey?: string | number;
  redDot?: boolean;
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
  ...props
}: Props) {
  const isDisabled = disabled || !affordable;
  return (
    <button
      type="button"
      {...props}
      className={'ui-action ' + className}
      data-tone={tone}
      disabled={isDisabled}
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
