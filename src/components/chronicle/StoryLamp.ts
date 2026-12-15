import type { GameState } from '../../types/game';
import { baseGate, deliveryBlock, unfold, lamp } from '../../engine/chronicle/tiandaoLegacy';

let frame: number;
export function shouldLightTiandao(s: GameState) {
  return !s.pendingDestinyChoices.length && !!s.tiandao?.volumes.some(v => {
    try {
      const scene = unfold(v);
      if (!scene) return false;
      if (v.pack.version === 1) return !baseGate(s, scene, v.path.at(-1)) &&
        scene.choices.some(c => !deliveryBlock(s, c));
      if (lamp.read) return !!lamp.read(s, v);
      // Only a returning reader with a live v2 scene needs the heavier rules.
      // A failed download leaves the letter safely dark, never answered.
      frame ??= requestAnimationFrame(() => requestAnimationFrame(() => {
        void import('../../engine/chronicle/tiandaoLens').catch(() => {});
      }));
    } catch { /* A damaged guest cannot hide older letters. */ }
    return false;
  });
}
