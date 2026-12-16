// This module is reachable only from the Chromium probe and its negative
// controls. Check each side independently: phase cancellation can hide DC,
// overflows and splices in a mono sum. All levels are linear full scale.
export function auditSamples(channels: readonly Float32Array[], rate: number) {
  const size = channels[0]?.length;
  if (!size || rate <= 0 || channels.some(lane => lane.length !== size)) throw Error('Invalid audio shape');
  const step = Math.round(.1 * rate), edge = Math.max(1, Math.round(.0005 * rate));
  let invalid = 0, clipped = 0, peak = 0, maxDC = 0, edgePeak = 0, maxStep = 0, boundary = 0, sumSq = 0;
  let worstAt = 0, worstChannel = 0;
  const energy = new Float64Array(size);
  for (const [c, lane] of channels.entries()) {
    let sum = 0, first = -1, last = -1;
    for (let i = 0; i < size; i++) {
      const x = lane[i], a = Math.abs(x);
      if (!Number.isFinite(x)) { invalid++; continue; }
      if (a >= 1) clipped++;
      if (a > 1e-6) { if (first < 0) first = i; last = i; }
      if (i < edge || i >= size - edge) edgePeak = Math.max(edgePeak, a);
      const jump = Math.abs(x - (lane[i - 1] ?? 0));
      if (jump > maxStep) { maxStep = jump; worstAt = i / rate; worstChannel = c; }
      peak = Math.max(peak, a);
      energy[i] += x * x;
      sum += x;
      sumSq += x * x;
    }
    if (first >= 0) boundary = Math.max(boundary, Math.abs(lane[first]), Math.abs(lane[last]));
    maxDC = Math.max(maxDC, Math.abs(sum / size));
  }

  // Use a sliding window, not a fortunate 100 ms boundary. Energy percentiles
  // are offsets from the first detectable sample, not the scheduling time.
  let rolling = 0, maxEnergy = 0, cumulative = 0, start = -1, end99 = -1;
  for (let i = 0; i < size; i++) {
    rolling += energy[i] - (energy[i - step] ?? 0);
    maxEnergy = Math.max(maxEnergy, rolling);
    cumulative += energy[i];
    if (start < 0 && energy[i] > 1e-12) start = i;
    if (end99 < 0 && cumulative >= .99 * sumSq) end99 = i;
  }
  const rms = Math.sqrt(sumSq / (size * channels.length));
  const active = Math.sqrt(maxEnergy / (Math.min(size, step) * channels.length));
  return { invalid, clipped, peak, maxDC, edgePeak, boundary, maxStep, worstAt, worstChannel, rms, active,
    tail99: start < 0 ? 0 : (end99 - start) / rate };
}

export function auditViolations(sample: ReturnType<typeof auditSamples>, silent = false) {
  const failures: string[] = [];
  if (sample.invalid) failures.push('nonfinite');
  if (sample.clipped) failures.push('clipped');
  if (sample.peak > .95) failures.push('headroom');
  if (sample.maxDC >= .01) failures.push('DC');
  if (sample.edgePeak > 1e-5) failures.push('edge');
  if (sample.boundary > .001) failures.push('splice');
  if (sample.maxStep > .12) failures.push('step');
  if (silent ? (sample.peak !== 0) : (sample.active < 1e-5)) failures.push(silent ? 'bleed' : 'silent');
  return failures;
}
