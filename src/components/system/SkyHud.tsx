import type { MouseEvent, ReactNode } from 'react';

export type SignalTone = 'gold' | 'cinnabar' | 'jade';

export interface SkyHudRealmQi {
  realmLabel: string;
  qiCurrent: string;
  qiTarget: string;
  /** Progress ratio in [0, 1]. Values in (0, 0.01) still render a visible hairline. */
  progress: number;
  icon?: ReactNode;
  ariaLabel: string;
  onInspect: (event: MouseEvent<HTMLButtonElement>) => void;
  testAttrs?: Record<string, string | undefined>;
}

export interface SkyHudStones {
  amount: string;
  /** Reserved breakthrough stone watermark shown as second line inside same target (e.g. "留 961"). */
  heldLabel?: string;
  icon?: ReactNode;
  ariaLabel: string;
  onInspect: (event: MouseEvent<HTMLButtonElement>) => void;
  testAttrs?: Record<string, string | undefined>;
}

export interface SkyHudEssence {
  amount: string;
  subLabel: string;
  icon?: ReactNode;
  ariaLabel: string;
  onInspect: (event: MouseEvent<HTMLButtonElement>) => void;
  testAttrs?: Record<string, string | undefined>;
}

export interface SkyHudGap {
  label: string;
  material?: string;
  ariaLabel: string;
  onInspect: (event: MouseEvent<HTMLButtonElement>) => void;
  testId?: string;
}

export interface SkyHudSealAction {
  label: string;
  icon: ReactNode;
  signal?: SignalTone | false;
  pressed?: boolean;
  desktopOnly?: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  testId?: string;
  dataAttrs?: Record<string, string | undefined>;
}

export interface SkyHudProps {
  ready?: boolean;
  loadingLabel?: string;
  realm: SkyHudRealmQi;
  stones: SkyHudStones;
  /** Shown strictly when a real equipped growable main weapon exists. */
  equippedEssence?: SkyHudEssence;
  /** At most one dynamic resource gap chip. */
  gap?: SkyHudGap;
  dispatch: SkyHudSealAction;
  sound?: SkyHudSealAction;
  settings: SkyHudSealAction;
  ariaLabel?: string;
  className?: string;
}

/**
 * P01 · SkyHud — 72px single-row minimalist top HUD (64px on desktop).
 * Combines realm+qi, stones+held watermark, conditional weapon essence, <=1 gap, dispatch & settings.
 */
export function SkyHud({
  ready = true,
  loadingLabel = '行囊尚未读出',
  realm,
  stones,
  equippedEssence,
  gap,
  dispatch,
  sound,
  settings,
  ariaLabel = '修士状态与核心资源',
  className,
}: SkyHudProps) {
  const clampedPct = realm.progress > 0 && realm.progress < 0.01
    ? 1
    : Math.max(0, Math.min(100, realm.progress * 100));

  return (
    <header
      className={className ? `wd-sky-hud wd-num ${className}` : 'wd-sky-hud wd-num'}
      data-primitive="P01"
      aria-label={ariaLabel}
    >
      {!ready ? (
        <p className="wd-hud-loading" role="status">{loadingLabel}</p>
      ) : (
        <div className="wd-sky-hud-group wd-sky-hud-resources">
          <button
            type="button"
            className="wd-hud-chip"
            data-kind="realm"
            aria-label={realm.ariaLabel}
            onClick={realm.onInspect}
            {...realm.testAttrs}
          >
            <span className="wd-hud-chip-main">
              {realm.icon}
              <span>{realm.realmLabel}</span>
            </span>
            <span className="wd-hud-chip-sub">
              <span className="wd-hud-amount">{realm.qiCurrent}</span><span className="wd-hud-target">/{realm.qiTarget}</span>
            </span>
            <span className="wd-hud-qi-track" data-v15-motion="qi" aria-hidden="true">
              <span className="wd-hud-qi-fill" style={{ width: `${clampedPct}%` }} />
            </span>
          </button>

          <button
            type="button"
            className="wd-hud-chip"
            data-kind="stones"
            aria-label={stones.ariaLabel}
            onClick={stones.onInspect}
            {...stones.testAttrs}
          >
            <span className="wd-hud-chip-main">
              {stones.icon}
              <span><span className="wd-hud-unit">灵石 </span>{stones.amount}</span>
            </span>
            {stones.heldLabel && <span className="wd-hud-chip-sub">{stones.heldLabel}</span>}
          </button>

          {equippedEssence && (
            <button
              type="button"
              className="wd-hud-chip"
              data-kind="essence"
              aria-label={equippedEssence.ariaLabel}
              onClick={equippedEssence.onInspect}
              {...equippedEssence.testAttrs}
            >
              <span className="wd-hud-chip-main">
                {equippedEssence.icon}
                <span><span className="wd-hud-unit">器魄 </span>{equippedEssence.amount}</span>
              </span>
              <span className="wd-hud-chip-sub">{equippedEssence.subLabel}</span>
            </button>
          )}

          {gap && (
            <button
              type="button"
              className="wd-hud-chip"
              data-kind="gap"
              data-testid={gap.testId ?? 'wallet-gap'}
              aria-label={gap.ariaLabel}
              onClick={gap.onInspect}
            >
              <span className="wd-hud-chip-main">{gap.material ? `缺${gap.material}` : gap.label}</span>
            </button>
          )}
        </div>
      )}

      <div className="wd-sky-hud-group wd-sky-hud-tools">
        {ready && (
          <button
            type="button"
            className="wd-hud-seal"
            aria-label={dispatch.label}
            aria-pressed={dispatch.pressed}
            data-testid={dispatch.testId}
            onClick={dispatch.onClick}
            {...dispatch.dataAttrs}
          >
            {dispatch.icon}
            {dispatch.signal && (
              <span className="wd-signal-pip" data-signal={dispatch.signal} aria-hidden="true" />
            )}
          </button>
        )}

        {sound && (
          <button
            type="button"
            className="wd-hud-seal"
            data-desktop-only={sound.desktopOnly ? 'true' : undefined}
            aria-label={sound.label}
            aria-pressed={sound.pressed}
            data-testid={sound.testId}
            onClick={sound.onClick}
            {...sound.dataAttrs}
          >
            {sound.icon}
          </button>
        )}

        <button
          type="button"
          className="wd-hud-seal"
          aria-label={settings.label}
          aria-pressed={settings.pressed}
          data-testid={settings.testId}
          onClick={settings.onClick}
          {...settings.dataAttrs}
        >
          {settings.icon}
          {settings.signal && (
            <span className="wd-signal-pip" data-signal={settings.signal} aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
