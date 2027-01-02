import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface JadeChoiceOption<T extends string = string> {
  value: T;
  label: string;
  subLabel?: string;
  disabled?: boolean;
  disabledReason?: string;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
}

export interface JadeControlBase {
  label: string;
  hint?: string;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
  testId?: string;
  ariaLabel?: string;
  dataAttrs?: Record<string, string | undefined>;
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
  id?: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  inputType?: 'text' | 'search' | 'password' | 'number';
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  min?: number;
  max?: number;
  rows?: number;
  readOnly?: boolean;
  maxLength?: number;
  spellCheck?: boolean;
  autoComplete?: string;
  autoCorrect?: string;
  autoCapitalize?: string;
  enterKeyHint?: HTMLAttributes<HTMLInputElement>['enterKeyHint'];
  hideLabel?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  textareaRef?: Ref<HTMLTextAreaElement>;
  onFocus?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onDraft: (next: string) => void;
  onSubmit?: () => void;
}

export interface JadeFileControlProps extends JadeControlBase {
  kind: 'file';
  buttonLabel?: string;
  accept?: string;
  onFile: (file: File) => void;
}

export interface JadeRangeControlProps extends JadeControlBase {
  kind: 'range';
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  ariaValueText?: string;
  onDraft: (next: number) => void;
}

export interface JadeDisclosureControlProps extends JadeControlBase {
  kind: 'disclosure';
  defaultOpen?: boolean;
  summary?: string;
  triggerTestId?: string;
  onToggle?: (expanded: boolean) => void;
  children: ReactNode;
}

export type JadeControlProps<T extends string = string> =
  | JadeStepControlProps
  | JadeToggleControlProps
  | JadeSingleControlProps<T>
  | JadeMultiControlProps<T>
  | JadeTextControlProps
  | JadeFileControlProps
  | JadeRangeControlProps
  | JadeDisclosureControlProps;

/**
 * P09 · JadeControl — Sole sanctioned interactive control primitive replacing native
 * dropdown, raw input, textarea, fieldset, and disclosure widgets in business views.
 */
export function JadeControl<T extends string = string>(props: JadeControlProps<T>) {
  const id = useId();
  const reasonId = useId();
  const composing = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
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
          aria-label={props.ariaLabel}
          aria-describedby={props.disabledReason ? reasonId : undefined}
          data-testid={props.testId}
          onClick={() => props.onDraft(!props.value)}
          {...props.dataAttrs}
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
          aria-labelledby={props.ariaLabel ? undefined : id}
          aria-label={props.ariaLabel}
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
                {...option.dataAttrs}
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
    const fieldId = props.id ?? id;
    return (
      <div className={classes} data-primitive="P09" data-kind="text">
        {!props.hideLabel && (
          <div className="wd-control-head">
            <label htmlFor={fieldId} className="wd-control-label">{props.label}</label>
            {props.hint && <span className="wd-control-hint">{props.hint}</span>}
          </div>
        )}
        {props.multiline ? (
          <textarea
            id={fieldId}
            ref={props.textareaRef}
            className="wd-text-field"
            rows={props.rows ?? 3}
            disabled={props.disabled}
            readOnly={props.readOnly}
            maxLength={props.maxLength}
            spellCheck={props.spellCheck}
            placeholder={props.placeholder}
            value={props.value}
            aria-label={props.ariaLabel ?? (props.hideLabel ? props.label : undefined)}
            data-testid={props.testId}
            aria-describedby={props.disabledReason ? reasonId : undefined}
            onFocus={props.onFocus}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onChange={(event) => props.onDraft(event.target.value)}
            {...props.dataAttrs}
          />
        ) : (
          <input
            id={fieldId}
            ref={props.inputRef}
            type={props.inputType ?? 'text'}
            inputMode={props.inputMode}
            min={props.min}
            max={props.max}
            className="wd-text-field"
            disabled={props.disabled}
            readOnly={props.readOnly}
            maxLength={props.maxLength}
            spellCheck={props.spellCheck}
            autoComplete={props.autoComplete}
            autoCorrect={props.autoCorrect}
            autoCapitalize={props.autoCapitalize}
            enterKeyHint={props.enterKeyHint}
            placeholder={props.placeholder}
            value={props.value}
            aria-label={props.ariaLabel ?? (props.hideLabel ? props.label : undefined)}
            data-testid={props.testId}
            aria-describedby={props.disabledReason ? reasonId : undefined}
            onFocus={props.onFocus}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !composing.current && props.onSubmit) {
                event.preventDefault();
                props.onSubmit();
              }
            }}
            onChange={(event) => props.onDraft(event.target.value)}
            {...props.dataAttrs}
          />
        )}
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'file') {
    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) props.onFile(file);
    };
    return (
      <div className={classes} data-primitive="P09" data-kind="file" data-testid={props.testId}>
        <input
          ref={fileRef}
          id={id}
          type="file"
          accept={props.accept}
          hidden
          disabled={props.disabled}
          aria-label={props.ariaLabel ?? props.label}
          onChange={handleFileChange}
          {...props.dataAttrs}
        />
        <button
          type="button"
          className="wd-choice-pill wd-file-trigger"
          disabled={props.disabled}
          aria-describedby={props.disabledReason ? reasonId : undefined}
          onClick={() => fileRef.current?.click()}
        >
          <span>{props.buttonLabel ?? props.label}</span>
          {props.hint && <span className="wd-choice-sub">{props.hint}</span>}
        </button>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  if (props.kind === 'range') {
    const span = Math.max(1, props.max - props.min);
    const pct = Math.max(0, Math.min(100, ((props.value - props.min) / span) * 100));
    return (
      <div className={classes} data-primitive="P09" data-kind="range" data-testid={props.testId}>
        <div className="wd-range-row">
          <label htmlFor={id} className="wd-range-label">
            <span className="wd-control-label">{props.label}</span>
            {props.hint && <span className="wd-control-hint">{props.hint}</span>}
          </label>
          <input
            id={id}
            type="range"
            className="wd-range-input"
            min={props.min}
            max={props.max}
            step={props.step ?? 1}
            value={props.value}
            disabled={props.disabled}
            aria-label={props.ariaLabel ?? props.label}
            aria-valuetext={props.ariaValueText ?? `${props.value}${props.unit ?? ''}`}
            style={{ '--wd-range-pct': `${pct}%` } as React.CSSProperties}
            onChange={(event) => props.onDraft(event.currentTarget.valueAsNumber)}
            {...props.dataAttrs}
          />
          <span className="wd-range-value wd-num" aria-hidden="true">
            {props.value}{props.unit ?? ''}
          </span>
        </div>
        {props.disabledReason && (
          <span id={reasonId} className="wd-control-reason">{props.disabledReason}</span>
        )}
      </div>
    );
  }

  // kind === 'disclosure' (replaces native disclosure widgets)
  const panelId = `${id}-panel`;
  return (
    <div className={classes} data-primitive="P09" data-kind="disclosure" data-testid={props.testId} {...props.dataAttrs}>
      <button
        type="button"
        className="wd-disclosure-trigger"
        disabled={props.disabled}
        aria-expanded={expanded}
        aria-controls={panelId}
        data-testid={props.triggerTestId}
        onClick={() => setExpanded((prev) => {
          const next = !prev;
          props.onToggle?.(next);
          return next;
        })}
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
