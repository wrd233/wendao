// Print the metrics of a completed run without altering references.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

for (const folder of process.argv.slice(2)) {
  const report = JSON.parse(await readFile(join(folder, 'report.json'), 'utf8'));
  assert(report.passed && !report.errors.length && !report.warnings.length);
  const actions = report.runs.flatMap(r => r.actions);
  const frames = report.runs.flatMap(r => r.frames);
  const touches = actions.filter(a => a[1] === 'tap' && a[7]);
  const checks = report.runs.flatMap(r => r.checks);
  const clips = report.runs.flatMap(r => r.lines);
  const files = [];
  for (const frame of frames) {
    const bytes = await readFile(join(folder, frame.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), frame.hash, frame.file);
    files.push(bytes.length);
  }
  console.log({
    phase: report.phase, instances: report.runs.length, checks: checks.length, controls: actions.length,
    hit: actions.filter(a => a[6]).length, targetTouches: touches.length,
    minTouchW: touches.length && Math.min(...touches.map(a => a[4])),
    minTouchH: touches.length && Math.min(...touches.map(a => a[5])),
    screenshotCount: files.length, screenshotBytes: files.reduce((a,b) => a+b, 0),
    overflowCount: frames.filter(f => Math.max(...f.overflow) > 1).length,
    dialogue: clips.length, lines: clips.reduce((n,e) => n + e.lines.length, 0), pairs: clips.filter(e => e.pair).length,
    verdicts: report.runs.flatMap(r => r.outcomes || []).length,
    issues: report.issues,
  });
  for (const r of report.runs) {
    console.log(r.name, r.checks.length, r.actions.length, r.frames.length,
      r.checks.find(([_, value]) => value?.intervals)?.[1] || '');
  }
}
