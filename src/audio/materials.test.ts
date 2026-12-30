import { expect, it } from 'vitest';
import { cueScore } from './voices';

it('五个材质短音在 ±6% 回放扰动内仍为 30–140ms，非静音且不削波', () => {
  const lengths = new Set<number>();
  for (const kind of ['tap-wood', 'tap-jade', 'sheet-open', 'sheet-close', 'deny'] as const) {
    const pcm = cueScore({ kind }).render(48000, 42);
    const peak = Math.max(...pcm.map(Math.abs));
    expect(peak).toBeGreaterThan(0.001);
    expect(peak).toBeLessThan(0.5);
    expect(pcm.length / 48 / 1.06).toBeGreaterThanOrEqual(30);
    expect(pcm.length / 48 / 0.94).toBeLessThanOrEqual(140);
    lengths.add(pcm.length);
  }
  expect(lengths.size).toBe(5);
});
