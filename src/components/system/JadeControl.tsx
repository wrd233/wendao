import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface JadeChoiceOption<T extends string = string> {
  value: T;
  label: string;
  subLabel?: string;
  disabled?: boolean;
  disabledReason?: string;
  testId?: string;
}

export interface JadeControlBase {
  label: string;
  hint?: string;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
  testId?: string;
}

export interface JadeStepControlProps extends JadeControlBase {
  kind: 'step';
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  presets?: readonly number[];
  allowAll?: boolean;
  onDraft: (next: number) => void;
}

export interface JadeToggleControlProps extends JadeControlBase {
  kind: 'toggle';
  value: boolean;
  onLabel?: string;
  offLabel?: string;
  /** Explicitly notes when toggle applies immediately instead of draft-only. */
  immediate?: boolean;
  onDraft: (next: boolean) => void;
}

export interface JadeSingleControlProps<T extends string = string> extends JadeControlBase {
  kind: 'single';
  value: T;
  options: readonly JadeChoiceOption<T>[];
  onDraft: (next: T) => void;
}

export interface JadeMultiControlProps<T extends string = string> extends JadeControlBase {
  kind: 'multi';
  value: readonly T[];
  options: readonly JadeChoiceOption<T>[];
  onDraft: (next: T[]) => void;
}

export interface JadeTextControlProps extends JadeControlBase {
  kind: 'text';
  value: string;
  placeholder?: string;
  multiline?: boolean;
  inputType?: 'text' | 'search' | 'password';
  rows?: number;
  onDraft: (next: string) => void;
  onSubmit?: () => void;
}

export interface JadeDisclosureControlProps extends JadeControlBase {
  kind: 'disclosure';
  defaultOpen?: boolean;
  summary?: string;
  triggerTestId?: string;
  children: ReactNode;
}

export type JadeControlProps<T extends string = string> =
  | JadeStepControlProps
  | JadeToggleControlProps
  | JadeSingleControlProps<T>
  | JadeMultiControlProps<T>
  | JadeTextControlProps
  | JadeDisclosureControlProps;

/**
 * P09 · JadeControl — Sole sanctioned interactive control primitive replacing native
 * dropdown, raw input, textarea, fieldset, and disclosure widgets in business views.
 */
export function JadeControl<T extends string = string>(props: JadeControlProps<T>) {
  const id = useId();
  const reasonId = useId();
  const composing = useRef(false);
  const [expanded, setExpanded] = useState(
    props.kind === 'disclosure' ? (props.defaultOpen ?? false) : false,
  );
  const classes = props.className ? `wd-control ${props.className}` : 'wd-control';

  if (props.kind === 'step') {
    const step = props.step ?? 1;
    const clamp = (n: number) => Math.max(props.min, Math.min(props.max, n));
    const canDec = !props.disabled && props.value > props.min;
    const canInc = !props.disabled && props.value < props.max;

    const handleSpinKey = (event: KeyboardEvent<HTMLDivElement>) => {
      if (props.disabled) return;
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
        event.preventDefault();
        props.onDraft(clamp(props.value + step));
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
        event.preventDefault();
        props.onDraft(clamp(props.value - step));
      } else if (event.key === 'Home') {
        event.preventDefault();
        props.onDraft(props.min);
      } else if (event.key === 'End') {
        event.preventDefault();
        props.onDraft(props.max);
      }
    };

    return (
      <div className={classes} data-primitive="P09" data-kind="step" data-testid={props.testId}>
        <div className="wd-control-head">
          <span id={id} className="wd-control-label">{props.label}</span>
          {props.hint && <span className="wd-control-hint">{props.hint}</span>}
        </div>
        <div className="wd-step-row">
          <button
            type="button"
            className="wd-step-btn"
            disabled={!canDec}
            aria-label={`减少${props.label}`}
            onClick={() => props.onDraft(clamp(props.value - step))}
          >
            −
          </button>
          <div
            role="spinbutton"
            tabIndex={props.disabled ? -1 : 0}
            className="wd-step-value wd-num"
            aria-labelledby={id}
            aria-valuemin={props.min}
            aria-valuemax={props.max}
            aria-valuenow={props.value}
            aria-valuetext={props.unit ? `${props.value} ${props.unit}` : String(props.value)}
            aria-describedby={props.disabledReason ? reasonId : undefined}
            onKeyDown={handleSpinKey}
          >
            <span>{props.value}</span>
            {props.unit && <span className="wd-t1">{props.unit}</span>}
          </div>
          <button
            type="button"
            className="wd-step-btn"
            disabled={!canInc}
            aria-label={`增加${props.label}`}
            onClick={() => props.onDraft(clamp(props.value + step))}
          >
            +
          </button>
          {props.presets?.map((preset) => (
            <button
              key={preset}
              type="button"
              className="wd-choice-pill wd-num"
              disabled={props.disabled || preset < props.min || preset > props.max}
              aria-pressed={props.value === preset}
              onClick={() => props.onDraft(clamp(preset))}
            >
              {preset}{props.unit ?? ''}
            </button>
          ))}
          {props.allowAll && (
            <button
              type="button"
              className="wd-choice-pill"
              disabled={props.disabled || props.value === props.max}
              aria-pressed={props.value === props.max}
              onClick={() => props.onDraft(props.max)}
            >
              全部
            </button>
          )}
        </div>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'toggle') {
    const onText = props.onLabel ?? '已开启';
    const offText = props.offLabel ?? '未开启';
    return (
      <div className={classes} data-primitive="P09" data-kind="toggle">
        <button
          type="button"
          role="switch"
          className="wd-toggle"
          disabled={props.disabled}
          aria-checked={props.value}
          aria-describedby={props.disabledReason ? reasonId : undefined}
          data-testid={props.testId}
          onClick={() => props.onDraft(!props.value)}
        >
          <span>
            <span className="wd-control-label">{props.label}</span>
            {(props.hint || props.immediate) && (
              <span className="wd-control-hint" style={{ display: 'block' }}>
                {props.hint ?? '切换后立即生效'}
              </span>
            )}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
            <span className="wd-t2">{props.value ? onText : offText}</span>
            <span className="wd-toggle-track" aria-hidden="true">
              <span className="wd-toggle-thumb" />
            </span>
          </span>
        </button>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'single') {
    const enabledIndices = props.options
      .map((opt, idx) => (!props.disabled && !opt.disabled ? idx : -1))
      .filter((idx) => idx >= 0);

    const onRadioKey = (event: KeyboardEvent<HTMLDivElement>) => {
      if (!enabledIndices.length) return;
      const curPos = enabledIndices.findIndex((i) => props.options[i].value === props.value);
      let nextIdx: number | undefined;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIdx = enabledIndices[(curPos + 1) % enabledIndices.length];
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIdx = enabledIndices[(curPos - 1 + enabledIndices.length) % enabledIndices.length];
      } else if (event.key === 'Home') {
        nextIdx = enabledIndices[0];
      } else if (event.key === 'End') {
        nextIdx = enabledIndices[enabledIndices.length - 1];
      }
      if (nextIdx !== undefined) {
        event.preventDefault();
        props.onDraft(props.options[nextIdx].value);
      }
    };

    return (
      <div className={classes} data-primitive="P09" data-kind="single" data-testid={props.testId}>
        <div className="wd-control-head">
          <span id={id} className="wd-control-label">{props.label}</span>
          {props.hint && <span className="wd-control-hint">{props.hint}</span>}
        </div>
        <div
          className="wd-choice-grid"
          role="radiogroup"
          aria-labelledby={id}
          onKeyDown={onRadioKey}
        >
          {props.options.map((option) => {
            const checked = option.value === props.value;
            const isDisabled = Boolean(props.disabled || option.disabled);
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                className="wd-choice-pill"
                aria-checked={checked}
                disabled={isDisabled}
                title={isDisabled ? option.disabledReason : undefined}
                data-testid={option.testId}
                onClick={() => props.onDraft(option.value)}
              >
                <span>{option.label}</span>
                {option.subLabel && <span className="wd-choice-sub">{option.subLabel}</span>}
              </button>
            );
          })}
        </div>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'multi') {
    const selectedSet = new Set(props.value);
    return (
      <div className={classes} data-primitive="P09" data-kind="multi" data-testid={props.testId}>
        <div className="wd-control-head">
          <span id={id} className="wd-control-label">{props.label}</span>
          {props.hint && <span className="wd-control-hint">{props.hint}</span>}
        </div>
        <div className="wd-choice-grid" role="group" aria-labelledby={id}>
          {props.options.map((option) => {
            const active = selectedSet.has(option.value);
            const isDisabled = Boolean(props.disabled || option.disabled);
            return (
              <button
                key={option.value}
                type="button"
                className="wd-choice-pill"
                aria-pressed={active}
                disabled={isDisabled}
                title={isDisabled ? option.disabledReason : undefined}
                data-testid={option.testId}
                onClick={() => {
                  const next = active
                    ? props.value.filter((v) => v !== option.value)
                    : [...props.value, option.value];
                  props.onDraft(next);
                }}
              >
                <span>{option.label}</span>
                {option.subLabel && <span className="wd-choice-sub">{option.subLabel}</span>}
              </button>
            );
          })}
        </div>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'text') {
    return (
      <div className={classes} data-primitive="P09" data-kind="text">
        <div className="wd-control-head">
          <label htmlFor={id} className="wd-control-label">{props.label}</label>
          {props.hint && <span className="wd-control-hint">{props.hint}</span>}
        </div>
        {props.multiline ? (
          <textarea
            id={id}
            className="wd-text-field"
            rows={props.rows ?? 3}
            disabled={props.disabled}
            placeholder={props.placeholder}
            value={props.value}
            data-testid={props.testId}
            aria-describedby={props.disabledReason ? reasonId : undefined}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onChange={(event) => props.onDraft(event.target.value)}
          />
        ) : (
          <input
            id={id}
            type={props.inputType ?? 'text'}
            className="wd-text-field"
            disabled={props.disabled}
            placeholder={props.placeholder}
            value={props.value}
            data-testid={props.testId}
            aria-describedby={props.disabledReason ? reasonId : undefined}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !composing.current && props.onSubmit) {
                event.preventDefault();
                props.onSubmit();
              }
            }}
            onChange={(event) => props.onDraft(event.target.value)}
          />
        )}
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  // kind === 'disclosure' (replaces native disclosure widgets)
  const panelId = `${id}-panel`;
  return (
    <div className={classes} data-primitive="P09" data-kind="disclosure" data-testid={props.testId}>
      <button
        type="button"
        className="wd-disclosure-trigger"
        disabled={props.disabled}
        aria-expanded={expanded}
        aria-controls={panelId}
        data-testid={props.triggerTestId}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span>
          <span>{props.label}</span>
          {props.summary && <span className="wd-control-hint"> · {props.summary}</span>}
        </span>
        {expanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
      </button>
      {expanded && (
        <div id={panelId} className="wd-disclosure-panel">
          {props.children}
        </div>
      )}
    </div>
  );
}
