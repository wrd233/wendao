// Select unmodified, already-hashed Chromium frames. Do not overwrite any
// checked-in evidence: the destination must be a brand-new directory.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { sha } from './driver.mjs';

const [r1, r2, target, probeFolder, keys1, keys2, towerFolder] = process.argv.slice(2);
if (!towerFolder) throw new Error('archive.mjs <round1> <final> <new-dir> <r1-folio-probe> <r1-keys> <final-keys> <final-tower>');
const out = resolve(target);
const common = ['folio-cabinet','folio-copy','folio-paste','folio-cover','folio-rejected','folio-rain',
  'folio-incense','folio-thread','folio-lantern','folio-lands','folio-archive','oath-waiting','oath-prior-victory','later-leaf'];
const more = ['folio-seal','folio-boat','folio-branch','folio-mist','folio-ending','folio-reload',
  'oath-grudge','oath-one-gate','oath-favor','oath-snow','oath-locked','oath-fight','oath-victory',
  'oath-blade','oath-delivery','legacy-v1','legacy-quiet-rain','legacy-focus','later-bowl','later-recipe',
  'later-bowl-end','later-unfinished','later-door','later-tower'];
let total = 0;
const manifest = [];
await mkdir(out);
for (const [phase, folder, selection] of [['round1', r1, common], ['final', r2, [...common, ...more]]]) {
  const summary = JSON.parse(await readFile(join(folder, phase + '.json'), 'utf8'));
  assert(summary.phase === phase && summary.passed && !summary.errors.length && !summary.warnings.length && summary.runs.length === 8);
  if (phase === 'final') assert.deepEqual(summary.issues, []);
  assert.equal(sha(await readFile(join(folder, 'build-sha256.txt'))), summary.manifest);
  const extra = phase === 'round1' && probeFolder;
  const geometry = extra ? JSON.parse(await readFile(join(extra, 'probe.json'), 'utf8')) : summary;
  assert(geometry.passed && geometry.manifest === summary.manifest && !geometry.errors.length);
  summary.shelfProbe = {
    started: geometry.started, finished: geometry.finished,
    runs: geometry.runs.filter(run => run.name.endsWith('-folio')).map(run => {
      const measure = key => run.checks.find(([k]) => k.includes(key))?.[1] ??
        geometry.issues.find(i => i.name === run.name && i.what.includes(key))?.value;
      return { name: run.name, firstCardShiftPx: measure('复制请托后'), visibleSteps: measure('旧卷首屏'),
        foldedAndFocused: run.checks.some(([k]) => k.includes('贴后自动合稿')) };
    }),
  };
  assert.equal(summary.shelfProbe.runs.length, 2);
  await mkdir(join(out, phase));
  const kept = new Set();
  const keep = async (dir, { file, sha256 }) => {
    assert(/^[a-z0-9-]+\.jpg$/.test(file));
    const bytes = await readFile(join(dir, file));
    assert.equal(sha(bytes), sha256);
    total += bytes.length;
    await writeFile(join(out, phase, file), bytes, { flag: 'wx' });
    manifest.push(sha256 + '  ' + phase + '/' + file);
    kept.add(file);
  };
  for (const run of summary.runs) {
    const targets = run.actions.filter(step => step.newUI);
    run.centers = { total: targets.length, hit: targets.filter(s => s.hit).length,
      minWidth: Math.min(...targets.map(s => s.w)), minHeight: Math.min(...targets.map(s => s.h)) };
    run.actions = run.actions.map(step => step.via + ' · ' + step.action);
    run.totalFrames = run.screens.length;
    run.maxOverflowPx = Math.max(...run.screens.flatMap(s => s.overflow));
    run.screens = run.screens.filter(s => /^phone-folio-compact-(paste|cover)\.jpg$/.test(s.file) ||
      selection.includes(s.file.replace(/^(desktop|phone)-|\.jpg$/g, '')));
    for (const screen of run.screens) await keep(folder, screen);
  }
  assert.equal(kept.size, selection.length * 2 + 2);
  // The companion probe intentionally observes a reproducible first-round
  // keyboard failure. Retain its assertion, not machine-specific stack paths.
  const keyFolder = phase === 'round1' ? keys1 : keys2;
  const probe = JSON.parse(await readFile(join(keyFolder, 'probe.json'), 'utf8'));
  assert(probe.manifest === summary.manifest && !probe.warnings.length && !probe.issues.length);
  assert.equal(probe.runs.length, 6);
  if (phase === 'round1') {
    assert.equal(probe.errors.length, 4);
    assert(probe.errors.every(([name, log]) => name.endsWith('-inks') && log[0].includes('连续 Esc 没有误关长生录')));
  } else assert(probe.passed && !probe.errors.length);
  summary.keyboard = { started: probe.started, finished: probe.finished, passed: !!probe.passed, runs: [] };
  for (const run of probe.runs) {
    const screen = run.screens.find(s => s.file.endsWith('-key-2-book.jpg'));
    if (run.name.endsWith('-inks')) {
      assert(screen);
      await keep(keyFolder, screen);
    }
    const failure = probe.errors.find(([name]) => name === run.name)?.[1]?.[0];
    const dialog = run.checks.find(([k]) => k.includes('连续 Esc'))?.[1];
    summary.keyboard.runs.push({ name: run.name, checks: run.checks.length, actions: run.actions.length,
      observed: dialog, failure, screen, maxOverflowPx: Math.max(...run.screens.flatMap(s => s.overflow)) });
  }
  assert.equal(kept.size, selection.length * 2 + 6);
  if (phase === 'final') {
    const tower = JSON.parse(await readFile(join(towerFolder, 'probe.json'), 'utf8'));
    assert(tower.passed && !tower.errors.length && !tower.issues.length && !tower.warnings.length &&
      tower.manifest === summary.manifest && tower.runs.length === 2);
    for (const run of tower.runs) {
      run.actions = run.actions.map(step => step.via + ' · ' + step.action);
      run.totalFrames = run.screens.length;
      run.screens = run.screens.filter(s => /tower-(gate|move|bell)\.jpg$/.test(s.file));
      assert.equal(run.screens.length, 3);
      for (const screen of run.screens) await keep(towerFolder, screen);
    }
    summary.tower = { started: tower.started, finished: tower.finished, passed: tower.passed, runs: tower.runs };
  }
  console.log(phase, 'frames', kept.size, 'checks', summary.runs.reduce((n, r) => n + r.checks.length, 0),
    'actions', summary.runs.reduce((n, r) => n + r.actions.length, 0), 'manifest', summary.manifest);
  const facts = JSON.stringify(summary, null, 2) + '\n';
  await writeFile(join(out, phase + '.json'), facts);
  manifest.push(sha(facts) + '  ' + phase + '.json');
}
await writeFile(join(out, 'SHA256SUMS'), manifest.sort((a, b) => a.slice(66).localeCompare(b.slice(66))).join('\n') + '\n');
console.log(total, 'JPEG bytes');
