import { useState, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react';

export type ActionTone = 'rite' | 'battle' | 'secondary' | 'link';
export type ActionState = 'idle' | 'pending' | 'disabled' | 'refused' | 'stale' | 'write-failed';

export interface ActionHoldBindings {
  start: (event: PointerEvent<HTMLButtonElement>) => void;
  consumeClick: (detail: number) => boolean;
}

export interface ActionProps {
  tone: ActionTone;
  verb: ReactNode;
  consequence?: string;
  price?: string;
  /** Explicit loss / negative consequence shown in cinnabar beside price. */
  loss?: string;
  state?: ActionState;
  surface?: 'paper' | 'plinth';
  size?: 'default' | 'compact' | 'icon';
  fullWidth?: boolean;
  icon?: ReactNode;
  pressed?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  hold?: ActionHoldBindings;
  onIntent?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
  buttonRef?: Ref<HTMLButtonElement>;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  ariaControls?: string;
  title?: string;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
  className?: string;
}

/**
 * P05 · Action — Four-tier semantic action control:
 * rite (gold breakthrough) / battle (jade primary) / secondary (ink-bordered) / link (text action).
 * Native <button> or <a> only; supports pointer press/cancel, disabled safety, and useHoldRepeat.
 */
export function Action({
  tone,
  verb,
  consequence,
  price,
  loss,
  state = 'idle',
  surface = 'paper',
  size = 'default',
  fullWidth = false,
  icon,
  pressed,
  href,
  target,
  rel,
  hold,
  onIntent,
  buttonRef,
  ariaLabel,
  ariaExpanded,
  ariaControls,
  title,
  testId,
  dataAttrs,
  className,
}: ActionProps) {
  const [pointerDown, setPointerDown] = useState(false);
  const isDisabled = state === 'disabled' || state === 'pending' || state === 'stale';
  const classes = className ? `wd-action ${className}` : 'wd-action';

  const content = (
    <>
      {icon}
      <span className="wd-action-body">
        <span className="wd-action-verb">{state === 'pending' ? '办理中…' : verb}</span>
        {(price || consequence || loss) && (
          <span className="wd-action-meta wd-num">
            {price && <span>{price}</span>}
            {consequence && <span>{consequence}</span>}
            {loss && <span className="wd-action-loss">{loss}</span>}
          </span>
        )}
      </span>
    </>
  );

  if (href && !isDisabled) {
    return (
      <a
        href={href}
        target={target}
        rel={rel}
        className={classes}
        data-primitive="P05"
        data-tone={tone}
        data-state={state}
        data-surface-mode={surface}
        data-size={size}
        data-full={fullWidth ? 'true' : undefined}
        data-pressed={pointerDown ? 'true' : undefined}
        aria-label={ariaLabel}
        title={title}
        data-testid={testId}
        onPointerDown={() => setPointerDown(true)}
        onPointerUp={() => setPointerDown(false)}
        onPointerCancel={() => setPointerDown(false)}
        onPointerLeave={() => setPointerDown(false)}
        onBlur={() => setPointerDown(false)}
        onClick={(event) => onIntent?.(event)}
        {...dataAttrs}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={classes}
      disabled={isDisabled}
      data-primitive="P05"
      data-tone={tone}
      data-state={state}
      data-surface-mode={surface}
      data-size={size}
      data-full={fullWidth ? 'true' : undefined}
      data-pressed={pointerDown ? 'true' : undefined}
      aria-pressed={pressed}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      aria-busy={state === 'pending' || undefined}
      aria-label={ariaLabel}
      title={title}
      data-testid={testId}
      onPointerDown={(event) => {
        if (isDisabled) return;
        setPointerDown(true);
        hold?.start(event);
      }}
      onPointerUp={() => setPointerDown(false)}
      onPointerCancel={() => setPointerDown(false)}
      onPointerLeave={() => setPointerDown(false)}
      onBlur={() => setPointerDown(false)}
      onClick={(event) => {
        if (isDisabled) return;
        if (hold && hold.consumeClick(event.detail)) return;
        onIntent?.(event);
      }}
      {...dataAttrs}
    >
      {content}
    </button>
  );
}
