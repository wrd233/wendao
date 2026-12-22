import type { ButtonHTMLAttributes, ReactNode } from 'react';
type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'gold' | 'crimson' | 'jade';
  cost?: ReactNode;
  affordable?: boolean;
  success?: string;
  successKey?: string | number;
};
export function ActionForgeButton({
  tone = 'gold',
  cost,
  affordable = true,
  success,
  successKey,
  children,
  disabled,
  className = '',
  ...props
}: Props) {
  return (
    <button
      type="button"
      {...props}
      className={'ui-action ' + className}
      data-tone={tone}
      disabled={disabled || !affordable}
    >
      <span className="ui-action-label">{children}</span>
      {cost != null && (
        <span className="ui-price" data-short={!affordable}>
          {cost}
        </span>
      )}
      {success && (
        <span key={successKey ?? success} className="ui-float" role="status">
          {success}
        </span>
      )}
    </button>
  );
}
