// A device preference, never part of a character, save, or simulation clock.
const profiles = {
  rich:  { fps: 60, dpr: 2,    ink: 1,  labels: 1 },
  eco:   { fps: 30, dpr: 1.25, ink: .5, labels: .5 },
  still: { fps: 30, dpr: 1,    ink: 0,  labels: .5 },
} as const;

export type PowerMode = keyof typeof profiles;
const key = 'wendao:ink-power';
const listeners = new Set<() => void>();
let media: MediaQueryList | undefined;
let preferred: PowerMode | null = null;

function read() {
  try {
    const value = localStorage.getItem(key);
    if (value === 'rich' || value === 'eco' || value === 'still') return value;
  } catch { /* Storage denied: keep local controls functional. */ }
  return null;
}

export const getPowerPreference = () => preferred;
export const getPowerMode = (): PowerMode => media?.matches ? 'still' : preferred ?? 'rich';
export const powerProfile = () => profiles[getPowerMode()];
export function subscribePower(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function sync() {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.inkPower = getPowerMode();
  }
  listeners.forEach(notify => notify());
}

export function setPowerMode(mode: PowerMode | null): boolean {
  preferred = mode;
  sync();
  try {
    if (mode) localStorage.setItem(key, mode);
    else localStorage.removeItem(key);
    return true;
  } catch { return false; }
}

export function mountPower() {
  media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reload = (event?: StorageEvent) => {
    if (!event?.key || event.key === key) {
      preferred = read();
      sync();
    }
  };
  reload();
  media.addEventListener('change', sync);
  window.addEventListener('storage', reload);
  return () => {
    media?.removeEventListener('change', sync);
    window.removeEventListener('storage', reload);
    media = undefined;
  };
}

// Only painting is sampled. Keep the fractional phase across late frames;
// never replay missed paints or feed a rounded interval back to a simulator.
export class PaintCadence {
  private next = 0;

  reset() { this.next = 0; }

  due(now: number) {
    if (now + .25 < this.next) return false;
    const period = 1000 / powerProfile().fps;
    if (!this.next) this.next = now;
    this.next += (1 + Math.floor((now + .25 - this.next) / period)) * period;
    return true;
  }
}

export function paintDpr() {
  return Math.min(powerProfile().dpr, window.devicePixelRatio || 1);
}
