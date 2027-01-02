import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { SilkScroll } from './SilkScroll';

export interface SceneSealRoute {
  id: string;
  label: string;
  subtitle?: string;
  icon?: ReactNode;
  badge?: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface SceneSealBack {
  label: string;
  onBack: () => void;
}

export interface SceneSealProps {
  title: string;
  location?: string;
  routes?: readonly SceneSealRoute[];
  currentRouteId?: string;
  onSelectRoute?: (routeId: string) => void;
  back?: SceneSealBack;
  /** Optional quick detail trigger or companion control on top-right of stage */
  trailing?: ReactNode;
  detail?: {
    label: string;
    onOpen: () => void;
  };
  className?: string;
}

/**
 * P03 · SceneSeal — Floating top-left 44px scene title seal.
 * Consolidates intra-domain routes into a SilkScroll directory rather than stacking horizontal tab bars.
 */
export function SceneSeal({
  title,
  location,
  routes,
  currentRouteId,
  onSelectRoute,
  back,
  trailing,
  detail,
  className,
}: SceneSealProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hasRoutes = Boolean(routes && routes.length > 1 && onSelectRoute);

  return (
    <div
      className={className ? `wd-scene-seal-bar ${className}` : 'wd-scene-seal-bar'}
      data-primitive="P03"
    >
      <div className="wd-scene-seal-left">
        {back && (
          <button
            type="button"
            className="wd-scene-seal"
            aria-label={`返回${back.label}`}
            onClick={back.onBack}
          >
            <ChevronLeft size={18} aria-hidden="true" />
            <span className="wd-t2">{back.label}</span>
          </button>
        )}

        {hasRoutes ? (
          <button
            ref={triggerRef}
            type="button"
            className="wd-scene-seal"
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-label={location ? `${title} · ${location}，切换同域去处` : `${title}，切换同域去处`}
            onClick={() => setDrawerOpen(true)}
          >
            <span className="wd-scene-seal-title">{title}</span>
            {location && <span className="wd-scene-seal-loc">{location}</span>}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        ) : detail ? (
          <button
            type="button"
            className="wd-scene-seal"
            aria-label={`${title} · ${detail.label}`}
            onClick={detail.onOpen}
          >
            <span className="wd-scene-seal-title">{title}</span>
            {location && <span className="wd-scene-seal-loc">{location}</span>}
          </button>
        ) : (
          <div className="wd-scene-seal" role="heading" aria-level={2}>
            <span className="wd-scene-seal-title">{title}</span>
            {location && <span className="wd-scene-seal-loc">{location}</span>}
          </div>
        )}
      </div>

      {trailing && <div className="wd-scene-seal-right">{trailing}</div>}

      {drawerOpen && routes && onSelectRoute && (
        <SilkScroll
          title={title}
          eyebrow="同域去处"
          purpose="directory"
          origin={triggerRef.current}
          onClose={() => setDrawerOpen(false)}
        >
          <div className="wd-route-list" role="navigation" aria-label={`${title}去处`}>
            {routes.map((route) => {
              const isCurrent = route.id === currentRouteId;
              return (
                <button
                  key={route.id}
                  type="button"
                  className="wd-route-option"
                  data-route={route.id}
                  aria-current={isCurrent ? 'page' : undefined}
                  disabled={route.disabled}
                  onClick={() => {
                    onSelectRoute(route.id);
                    setDrawerOpen(false);
                  }}
                >
                  <span>
                    <strong className="wd-t3">{route.icon ? <>{route.icon} </> : null}{route.label}</strong>
                    {(route.subtitle || route.disabledReason) && (
                      <span className="wd-t1" style={{ display: 'block', color: 'var(--wd-quiet)' }}>
                        {route.disabled ? route.disabledReason ?? route.subtitle : route.subtitle}
                      </span>
                    )}
                  </span>
                  {route.badge && <span className="wd-t1 wd-num">{route.badge}</span>}
                </button>
              );
            })}
          </div>
        </SilkScroll>
      )}
    </div>
  );
}
