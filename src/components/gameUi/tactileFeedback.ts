import { inkSynth } from '../../audio/inkSynth';

const sounds = {
  wood: 'tap-wood',
  jade: 'tap-jade',
  seal: 'seal',
  paper: 'sheet-open',
  deny: 'deny',
} as const;
export type TactileKind = keyof typeof sounds;
type Point = { x: number; y: number };
type Listener = (kind: TactileKind, point: Point) => void;
const listeners = new Set<Listener>();

export function onTactile(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function triggerTactile(kind: TactileKind, point?: Point) {
  if (typeof window === 'undefined') return;
  inkSynth.playMaterial(sounds[kind]);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    if (!ua || ua.hasBeenActive) {
      navigator.vibrate?.(kind === 'seal' ? [12, 24, 16] : kind === 'deny' ? [14, 28, 14] : 8);
    }
  } catch {
    /* A sandboxed embedding can deny vibration. */
  }
  if (point) listeners.forEach((listener) => listener(kind, point));
}

export function tapPoint(target: Element, event?: { detail: number; clientX: number; clientY: number }) {
  if (event?.detail) return { x: event.clientX, y: event.clientY };
  const rect = target.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
