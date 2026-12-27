import type { DuelStyle } from '../engine/combat/DuelEngine';

// Type-only boundary: neither the world rules nor scene panels import DSP code.
export type InkMix = Readonly<{ ambient: number; music: number; effects: number }>;
export type InkScene =
  | 'mountain' | 'rain' | 'snow' | 'incense' | 'mist' | 'lantern' | 'blade'
  | 'pond' | 'tomb' | 'kiln' | 'ferry' | 'stars' | 'map' | 'market' | 'alchemy' | 'battle';
export type InkNote = readonly [
  tone: 'sine' | 'triangle' | 'brush', from: number, to: number, seconds: number, peak: number, delay?: number,
];

export type MaterialCue = 'tap-wood' | 'tap-jade' | 'sheet-open' | 'sheet-close' | 'deny';

export type InkCue =
  | { kind: MaterialCue }
  | { kind: 'ink'; name: string; notes: readonly InkNote[]; interval: number }
  | { kind: 'preview'; track: keyof InkMix }
  | { kind: 'style'; style: DuelStyle }
  | { kind: 'chime'; step: number }
  | { kind: 'stroke'; form: 'sword' | 'heavy' | 'poison' | 'thunder' | 'star' }
  | { kind:
      | 'breath' | 'page' | 'seal' | 'unroll' | 'inspect' | 'haggle' | 'gavel' | 'draw'
      | 'heat' | 'golden' | 'pill' | 'landmark' | 'scan' | 'confluence' | 'charge'
      | 'breakthrough' | 'clash' | 'thunder' | 'swing' | 'crit' | 'parry' | 'poise' | 'dodge'
      | 'awakening' | 'forge' | 'event'
    };
