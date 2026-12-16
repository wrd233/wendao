import { describe, expect, it } from 'vitest';
import { auditSamples, auditViolations } from './auditMetrics';

const empty = () => new Float32Array(48000);
const check = (...sides: Float32Array[]) => auditViolations(auditSamples(sides, 48000));

describe('OfflineAudioContext audit negative controls', () => {
  it('rejects missing, non-finite and silent channels rather than passing a dead graph', () => {
    expect(() => auditSamples([], 48000)).toThrow();
    expect(() => auditSamples([empty(), new Float32Array(4000)], 48000)).toThrow();
    expect(check(empty())).toContain('silent');
    const bad = empty();
    bad.set([NaN, -Infinity, Infinity], 100);
    expect(auditSamples([empty(), bad], 48000).invalid).toBe(3);
    expect(check(bad)).toContain('nonfinite');
    expect(auditViolations(auditSamples([empty()], 48000), true)).toEqual([]);
    expect(auditViolations(auditSamples([empty().fill(1e-8)], 48000), true)).toContain('bleed');
  });

  it('finds a failing right channel and opposite phase DC even if a mono sum hides them', () => {
    const hot = empty();
    hot.set([-.96, -.98], 7000);
    expect(check(empty(), hot)).toContain('headroom');
    expect(check(empty(), hot)).not.toContain('clipped');
    hot[7001] = 1;
    expect(check(empty(), hot)).toContain('clipped');
    expect(check(empty().fill(.02), empty().fill(-.02))).toContain('DC');
  });

  it('distinguishes an endpoint cut, a padded splice and an interior jump', () => {
    const signal = empty();
    signal[signal.length - 1] = .0001;
    expect(check(signal)).toContain('edge');
    signal.fill(0).fill(.002, 200, 780);
    expect(check(signal)).toContain('splice');
    signal.fill(0).fill(.0001, 150, 1700);
    signal[551] = .2;
    const report = auditSamples([empty(), signal], 48000);
    expect(auditViolations(report)).toEqual(['step']);
    expect(report.worstChannel).toEqual(1);
    expect(report.worstAt).toBeCloseTo(551 / 48000);
  });

  it('measures an unaligned smooth 100 ms pulse and reports energy, not signed amplitude', () => {
    const wave = empty();
    for (let i = 0; i < 4800; i++) wave[1300 + i] = .05 * Math.sin(Math.PI * i / 4800);
    const report = auditSamples([wave, wave.map(n => -n)], 48000);
    expect(auditViolations(report)).toEqual([]);
    expect(report.active).toBeCloseTo(.05 / Math.SQRT2, 6);
    expect(report.rms).toBeCloseTo(.05 / Math.sqrt(20), 6);
    expect(report.tail99).toBeGreaterThan(.08);
    expect(report.tail99).toBeLessThan(.1);
  });
});
