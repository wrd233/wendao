import type { InkMix } from './inkTypes';

// Device preferences, never part of a character, import or reset. Silence is
// the existing master switch, not a destructive overwrite of the three faders.
const KEY = 'wendao:ink-mix:1';
export const INK_PRESETS = Object.freeze({
  all: Object.freeze({ ambient: .65, music: .55, effects: .8 }),
  effects: Object.freeze({ ambient: 0, music: 0, effects: .8 }),
});

export function safeMix(source: unknown): InkMix {
  if (!source || typeof source !== 'object') return INK_PRESETS.all;
  const level = (key: keyof InkMix) => {
    const value: unknown = (source as Partial<InkMix>)[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(1, value)) : INK_PRESETS.all[key];
  };
  return Object.freeze({ ambient: level('ambient'), music: level('music'), effects: level('effects') });
}

export function readMix(): InkMix {
  try {
    const data = window.localStorage.getItem(KEY);
    if (data && data.length < 256) return safeMix(JSON.parse(data));
  } catch { /* Private browsing or an unreadable setting: use the quiet balance. */ }
  return INK_PRESETS.all;
}

export function writeMix(mix: InkMix) {
  try { window.localStorage.setItem(KEY, JSON.stringify(mix)); }
  catch { /* A full or unavailable store leaves the in-memory faders usable. */ }
}
