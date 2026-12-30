import { createPortal } from 'react-dom';
import { onTactile, tapPoint, triggerTactile, type TactileKind } from './tactileFeedback';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { formatNumber } from '../../utils/format';

export type JuiceOrbKind = 'qi' | 'stones';

export interface JuiceFlyEvent {
  kind: JuiceOrbKind;
  x?: number;
  y?: number;
  count?: number;
}

export interface PowerBannerEvent {
  delta: number;
  label?: string;
}

type FlyListener = (ev: JuiceFlyEvent) => void;
type PowerListener = (ev: PowerBannerEvent) => void;

const flyListeners = new Set<FlyListener>();
const powerListeners = new Set<PowerListener>();

export function emitJuiceFly(ev: JuiceFlyEvent) {
  flyListeners.forEach((fn) => fn(ev));
}

export function emitPowerBanner(ev: PowerBannerEvent) {
  if (!Number.isFinite(ev.delta) || Math.abs(ev.delta) < 1) return;
  powerListeners.forEach((fn) => fn(ev));
}

interface ActiveOrb {
  id: number;
  kind: JuiceOrbKind;
  sx: number;
  sy: number;
  mx: number;
  my: number;
  tx: number;
  ty: number;
  delay: number;
}

interface ActiveBanner {
  id: number;
  delta: number;
  label: string;
}

const MOTES = [
  { mx: '12%', my: '78%', ms: '4px', md: '9.5s', ml: '-1.2s', mdx: '14px', mc: '#8be8d0' },
  { mx: '26%', my: '64%', ms: '3px', md: '11.2s', ml: '-4.8s', mdx: '-12px', mc: '#f6d186' },
  { mx: '42%', my: '84%', ms: '4.5px', md: '8.8s', ml: '-2.5s', mdx: '18px', mc: '#9ef2dc' },
  { mx: '61%', my: '72%', ms: '3.5px', md: '10.6s', ml: '-6.1s', mdx: '-16px', mc: '#ffe199' },
  { mx: '76%', my: '80%', ms: '4px', md: '9.2s', ml: '-0.8s', mdx: '10px', mc: '#8be8d0' },
  { mx: '88%', my: '62%', ms: '3px', md: '12s', ml: '-3.9s', mdx: '-14px', mc: '#f5cb74' },
  { mx: '33%', my: '46%', ms: '3px', md: '10.4s', ml: '-7.2s', mdx: '12px', mc: '#c4f8ea' },
  { mx: '69%', my: '42%', ms: '3.5px', md: '11.5s', ml: '-5.4s', mdx: '-10px', mc: '#ffe3a3' },
] as const;

export function AmbientMotes() {
  return (
    <div className="mg-ambient-motes" aria-hidden="true">
      {MOTES.map((m, idx) => (
        <span
          key={idx}
          className="mg-mote"
          style={
            {
              '--mx': m.mx,
              '--my': m.my,
              '--ms': m.ms,
              '--md': m.md,
              '--ml': m.ml,
              '--mdx': m.mdx,
              '--mc': m.mc,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function GameJuiceLayer() {
  const hostRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef(0);
  const [bursts, setBursts] = useState<
    { id: number; x: number; y: number; kind: TactileKind; host: Element }[]
  >([]);
  useEffect(() => {
    const timers = new Set<number>();
    const unsubscribe = onTactile((kind, point) => {
      const id = ++seqRef.current;
      // Native dialogs paint in the browser top layer, above even fixed siblings.
      const host = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
      setBursts((prev) => [...prev.slice(-3), { ...point, kind, id, host }]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 340);
      timers.add(timer);
    });
    function navigation(event: MouseEvent) {
      const button = event.target instanceof Element ? event.target.closest('button') : null;
      if (!button || button.disabled || button.matches('.ui-action,[data-ink-mute]')) return;
      const jade = button.matches('.ui-slot,.item-tile,.worn-strip button,.afk-btn-gem,.ink-primary');
      if (
        jade ||
        button.matches(
          'nav button,[role=tab],.ui-tabs button,[data-route],.scene-back-btn,.scene-info-btn,[data-hub-entry],.hub-quest-slip,.hub-rail-btn,.hub-realm-seal',
        )
      )
        triggerTactile(jade ? 'jade' : 'wood', tapPoint(button, event));
    }
    document.addEventListener('click', navigation, true);
    return () => {
      unsubscribe();
      timers.forEach((timer) => window.clearTimeout(timer));
      document.removeEventListener('click', navigation, true);
    };
  }, []);
  const [orbs, setOrbs] = useState<ActiveOrb[]>([]);
  const [banner, setBanner] = useState<ActiveBanner | null>(null);

  useEffect(() => {
    const reduced = () =>
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const onFly: FlyListener = ({ kind, x, y, count = 5 }) => {
      if (reduced()) return;
      const host = hostRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const shell = host.closest('.app-shell') ?? document;
      const targetEl = shell.querySelector<HTMLElement>(`[data-hud-target="${kind}"]`);
      const targetRect = targetEl?.getBoundingClientRect();
      const destX = targetRect
        ? targetRect.left - rect.left + targetRect.width * 0.5
        : kind === 'stones'
          ? Math.min(rect.width * 0.44, 170)
          : Math.min(rect.width * 0.24, 96);
      const destY = targetRect ? targetRect.top - rect.top + targetRect.height * 0.5 : 60;

      const startX = typeof x === 'number' ? x - rect.left : rect.width * 0.5;
      const startY = typeof y === 'number' ? y - rect.top : rect.height * 0.52;

      const clampedCount = Math.max(2, Math.min(8, count));
      const batch: ActiveOrb[] = [];
      for (let i = 0; i < clampedCount; i++) {
        const angle = (Math.PI * 2 * i) / clampedCount + (i % 2 ? 0.3 : -0.2);
        const spread = 24 + (i % 3) * 14;
        batch.push({
          id: ++seqRef.current,
          kind,
          sx: startX,
          sy: startY,
          mx: Math.cos(angle) * spread,
          my: Math.sin(angle) * spread - 12,
          tx: destX - startX,
          ty: destY - startY,
          delay: i * 48,
        });
      }
      const batchIds = new Set(batch.map((o) => o.id));
      setOrbs((prev) => [...prev.slice(-14), ...batch]);

      if (targetEl) {
        window.setTimeout(() => {
          targetEl.dataset.hudPulse = 'true';
          window.setTimeout(() => {
            if (targetEl.dataset.hudPulse === 'true') delete targetEl.dataset.hudPulse;
          }, 300);
        }, 560);
      }

      window.setTimeout(
        () => {
          setOrbs((prev) => prev.filter((item) => !batchIds.has(item.id)));
        },
        950 + clampedCount * 50,
      );
    };

    const onPower: PowerListener = ({ delta, label = '道行战力' }) => {
      const id = ++seqRef.current;
      setBanner({ id, delta, label });
      window.setTimeout(() => {
        setBanner((prev) => (prev?.id === id ? null : prev));
      }, 2050);
    };

    flyListeners.add(onFly);
    powerListeners.add(onPower);
    return () => {
      flyListeners.delete(onFly);
      powerListeners.delete(onPower);
    };
  }, []);

  return (
    <div ref={hostRef} className="mg-juice-layer" aria-hidden="true">
      {bursts.map(({ id, x, y, kind, host }) =>
        createPortal(
          <span className="tap-sparks" data-material={kind} aria-hidden="true" style={{ left: x, top: y }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} style={{ '--angle': i * 72 - 15 + 'deg' } as CSSProperties} />
            ))}
          </span>,
          host,
          id,
        ),
      )}
      {orbs.map((orb) => (
        <span
          key={orb.id}
          className={`mg-fly-orb ${orb.kind === 'qi' ? 'is-qi' : 'is-stones'}`}
          style={
            {
              '--sx': `${orb.sx}px`,
              '--sy': `${orb.sy}px`,
              '--mx': `${orb.mx}px`,
              '--my': `${orb.my}px`,
              '--tx': `${orb.tx}px`,
              '--ty': `${orb.ty}px`,
              '--fd': `${orb.delay}ms`,
            } as CSSProperties
          }
        />
      ))}
      {banner && (
        <div key={banner.id} className={`mg-power-banner ${banner.delta < 0 ? 'is-down' : ''}`}>
          <small>{banner.label}</small>
          <strong>
            {banner.delta > 0
              ? `+${formatNumber(Math.round(banner.delta))} ▲`
              : `${formatNumber(Math.round(banner.delta))} ▼`}
          </strong>
        </div>
      )}
    </div>
  );
}
