import { describe, expect, it, vi } from 'vitest';
import { Score, makeImpulse, makeLimiter, weatherTape } from './acoustics';
import { cueScore } from './voices';
import type { InkCue } from './inkTypes';

function energy(x: Float32Array, from = 0, until = x.length) {
  let sum = 0;
  for (let i = from; i < until; i++) sum += x[i] * x[i];
  return Math.sqrt(sum / (until - from));
}

describe('procedural ink instruments', () => {
  it('rings on the requested silk-string period, even when it falls between samples', () => {
    const rate = 44100;
    const pitch = 293.66;
    const x = new Score().silk(0, pitch, 1.6, .15, 'qin').render(rate, 78);
    const lag = Math.round(rate / pitch);
    const error = x.slice(3500, 9200).map((v, i) => v - x[i + 3500 - lag]);
    expect(energy(error)).toBeLessThan(energy(x, 3500, 9200) * .25);
    expect(energy(x, 3500, 9200)).toBeGreaterThan(.001);
    expect(energy(x, 3500, 9200)).toBeGreaterThan(energy(x, 42000, 48000) * 2);
  });

  it('keeps independent room reflections finite, decorrelated and quieter in the tail', () => {
    for (const room of ['mountain', 'cave', 'water', 'battle'] as const) {
      const left = makeImpulse(room, 48000, 0);
      const right = makeImpulse(room, 48000, 1);
      expect(left.length).toBe(right.length);
      expect(left[0]).toBe(0);
      expect(energy(left, 0, left.length >> 1)).toBeGreaterThan(energy(left, left.length >> 1) * 2);
      expect(energy(right.map((x, i) => x - left[i]))).toBeGreaterThan(energy(left) * .85);
      expect(energy(left) * Math.sqrt(left.length)).toBeCloseTo(1, 3);
    }
    const curve = makeLimiter();
    expect(curve[curve.length >> 1]).toBe(0);
    expect(curve[0]).toBeGreaterThan(-.95);
    expect(curve.at(-1)).toBeLessThan(.95);
    expect(curve.every((x, i) => x === -curve[curve.length - 1 - i] && (!i || x >= curve[i - 1]))).toBe(true);
  });

  it('splices the weather tape without a notch or an energetic seam', () => {
    for (const rate of [44100, 48000]) {
      const x = new Float32Array(Math.round(rate * 2.37));
      weatherTape(x, rate, 57311);
      const radius = Math.round(rate * .012);
      const rms = energy(x);
      expect(rms).toBeGreaterThan(.35);
      expect(energy(x, x.length - radius) / rms).toBeGreaterThan(.89);
      expect(energy(x, x.length - radius) / rms).toBeLessThan(1.11);
      // Adjacent correlated samples at the seam can differ by at most the
      // full innovation (.75) plus one lagged sample (.25) in each direction.
      expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThan(1.51);
    }
  });

  it('builds bounded, tapered cues without touching the game random stream', () => {
    const sounds: InkCue[] = [
      { kind: 'breath' }, { kind: 'page' }, { kind: 'seal' }, { kind: 'unroll' },
      { kind: 'inspect' }, { kind: 'haggle' }, { kind: 'gavel' }, { kind: 'draw' }, { kind: 'heat' },
      { kind: 'golden' }, { kind: 'pill' }, { kind: 'landmark' }, { kind: 'scan' }, { kind: 'confluence' },
      { kind: 'charge' }, { kind: 'breakthrough' }, { kind: 'clash' }, { kind: 'thunder' }, { kind: 'swing' },
      { kind: 'crit' }, { kind: 'parry' }, { kind: 'poise' }, { kind: 'dodge' }, { kind: 'awakening' },
      { kind: 'forge' }, { kind: 'event' }, { kind: 'chime', step: 3 },
      { kind: 'preview', track: 'music' }, { kind: 'preview', track: 'ambient' }, { kind: 'preview', track: 'effects' },
      { kind: 'ink', name: '连斩', interval: .084, notes: [['triangle', 293, 293, .156, .033]] },
      { kind: 'ink', name: '拾珠', interval: .073, notes: [['sine', 586, 586, .165, .021]] },
      { kind: 'ink', name: '锦', interval: .12, notes: [['brush', 770, 440, .24, .042], ['sine', 260, 300, .28, .049, .03]] },
    ];
    const ids = new Set<number>();
    for (const form of ['sword', 'heavy', 'poison', 'thunder', 'star'] as const) {
      const cue = { kind: 'stroke', form } as const;
      ids.add(energy(cueScore(cue).render(48000, 134)));
      sounds.push(cue);
    }
    expect(ids.size).toBe(5);
    const random = vi.spyOn(Math, 'random');
    try {
      const buffers = sounds.map(c => cueScore(c).render(48000, 132));
      expect(random).not.toHaveBeenCalled();
      for (const [i, samples] of buffers.entries()) {
        const id = JSON.stringify(sounds[i]);
        expect(samples[0], id).toBe(0);
        expect(samples.at(-1), id).toBe(0);
        expect(samples.every(x => Number.isFinite(x) && Math.abs(x) < .95), id).toBe(true);
        expect(energy(samples), id).toBeGreaterThan(.0001);
      }
    } finally {
      random.mockRestore();
    }
  });
});
