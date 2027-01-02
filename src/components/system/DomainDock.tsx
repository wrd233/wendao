import { useEffect, useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import type { SignalTone } from './SkyHud';

export interface DomainDockItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: string | ReactNode;
  subLabel?: string;
  unlocked: boolean;
  lockedHint?: string;
  signal?: SignalTone | false;
}

export interface DomainDockProps {
  visible: readonly DomainDockItem[];
  current: string;
  onVisit: (id: string) => void;
  onLockedInspect?: (item: DomainDockItem) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * P02 · DomainDock — 64px symmetrical bottom navigation bar.
 * Renders strictly the visible domain set (2 -> 3 -> 5) centered in original order.
 * Mist-locked domains display real unlock conditions; re-tapping active domain is idempotent.
 */
export function DomainDock({
  visible,
  current,
  onVisit,
  onLockedInspect,
  ariaLabel = '五域主导航',
  className,
}: DomainDockProps) {
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!lockedNotice) return;
    const timer = window.setTimeout(() => setLockedNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [lockedNotice]);

  return (
    <div className={className ? `wd-dock-wrap ${className}` : 'wd-dock-wrap'} data-primitive="P02">
      {lockedNotice && (
        <div className="wd-dock-notice" role="status" aria-live="polite">
          {lockedNotice}
        </div>
      )}
      <nav
        className="wd-dock"
        data-count={visible.length}
        data-tab-count={visible.length}
        aria-label={ariaLabel}
      >
        {visible.map((item) => {
          const isCurrent = item.id === current;
          const ariaName = item.unlocked
            ? item.subLabel
              ? `${item.label}，${item.subLabel}`
              : item.label
            : `${item.label}（未开启：${item.lockedHint ?? '尚未达成条件'}）`;

          return (
            <button
              key={item.id}
              type="button"
              className="wd-dock-item"
              data-domain-tab={item.id}
              data-locked={item.unlocked ? undefined : 'true'}
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={ariaName}
              onClick={() => {
                if (!item.unlocked) {
                  const text = `${item.label}尚未开启 · ${item.lockedHint ?? '尚未达成条件'}`;
                  setLockedNotice(text);
                  onLockedInspect?.(item);
                  return;
                }
                setLockedNotice(null);
                if (!isCurrent) onVisit(item.id);
              }}
            >
              <span className="wd-dock-icon-box" aria-hidden="true">
                {typeof item.icon === 'string' ? (
                  <img
                    src={item.icon}
                    alt=""
                    className="wd-dock-icon"
                    draggable={false}
                  />
                ) : (
                  item.icon
                )}
                {!item.unlocked && (
                  <span className="wd-dock-lock">
                    <Lock size={10} />
                  </span>
                )}
                {item.unlocked && item.signal && (
                  <span className="wd-signal-pip" data-signal={item.signal} />
                )}
              </span>
              <span className="wd-dock-label">{item.shortLabel}</span>
              {item.subLabel && <span className="wd-dock-sub wd-num">{item.subLabel}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
