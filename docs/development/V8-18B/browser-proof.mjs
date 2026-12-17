// Offline verification: no Chromium dependency and no mutation of tracked captures.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from '../V8-13A/browser-profile.mjs';

const docs = fileURLToPath(new URL('.', import.meta.url));
const dimensions = { desktop: [1280, 800], phone: [390, 844] };
const mainFrames = ('entry lesson green-thread practice swap practice-core draft ring pick wonder ' +
  'pause carry storm beam last story result ledger advice').split(' ');
const limits = { rich: [36, 96], eco: [18, 36], still: [9, 0] };
const sha = value => assert.match(value, /^[a-f0-9]{64}$/);
const load = async phase => JSON.parse(await readFile(join(docs, 'browser-' + phase + '.json'), 'utf8'));
const frameNames = p => (p.lane === 'campaign' ? mainFrames : p.label === 'phone' ? ['five', 'novice', 'still'] :
  ['five', 'novice']).map(k => p.label + '-' + k + '.jpg');

function jpeg(buf) {
  assert.equal(buf.readUInt16BE(0), 0xffd8);
  assert.equal(buf.readUInt16BE(buf.length - 2), 0xffd9);
  for (let i = 2; i < buf.length - 9;) {
    const marker = buf.readUInt16BE(i);
    if (marker === 0xffc0 || marker === 0xffc2) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    const span = buf.readUInt16BE(i + 2);
    assert(marker >= 0xff00 && marker !== 0xffda && span >= 2);
    i += 2 + span;
  }
  assert.fail('No JPEG frame');
}

function checkPaint(p, sample, mode) {
  const { start, end, rate, cap } = sample;
  const scale = Math.min(p.dpr, { rich: 2, eco: 1.25, still: 1 }[mode]);
  for (const edge of [start, end]) {
    assert.equal(edge.power, mode);
    assert.equal(edge.dpr, p.dpr);
    assert.deepEqual(edge.logical, dimensions[p.label]);
    assert.deepEqual(edge.pixels, edge.logical.map(n => Math.round(n * scale)));
    assert.equal(edge.frames, edge.backdrops);
  }
  assert(end.wall - start.wall >= 1590 && end.sprites > start.sprites && end.tick > start.tick);
  assert.equal(rate, Math.round(100000 * (end.frames - start.frames) / (end.wall - start.wall)) / 100);
  assert.equal(cap, mode === 'rich' ? 60 : 30);
  assert(rate > 0 && rate < cap + 2);
  const peak = p.ink.peaks[mode];
  assert.deepEqual([peak.fxLimit, peak.particleLimit], limits[mode]);
  assert(peak.fx > 0 && peak.fx <= peak.fxLimit && peak.particles >= 0 && peak.particles <= peak.particleLimit);
}

function checks(p, final) {
  const phone = p.label === 'phone', veteran = p.lane === 'campaign';
  const s = Object.fromEntries(p.steps.map(x => [x.id, x]));
  assert.equal(Object.keys(s).length, p.steps.length);
  assert(p.complete && p.gestures >= (veteran ? 50 : 14));
  assert.deepEqual([p.width, p.height], dimensions[p.label]);
  assert.equal(p.dpr, phone ? 2 : 1);
  assert.equal(p.input, phone ? 'touch' : 'mouse');
  sha(s.import.sha256);
  assert.deepEqual([s.import.schema, s.import.size, s.import.coreGenerations], [21, veteran ? 6 : 5, veteran ? [1, 2] : []]);
  assert.deepEqual([p.ink.excess, p.ink.text, p.ink.hiddenPaints], [[], [], 0]);
  checkPaint(p, s.paint, veteran ? (phone ? 'eco' : 'rich') : (phone ? 'rich' : 'still'));
  const { hidden, later, resumed } = s.visibility;
  assert(later.wall - hidden.wall >= 1190 && resumed.frames > later.frames && resumed.tick > later.tick);
  for (const key of ['frames', 'backdrops', 'sprites', 'tick', 'hiddenPaints'])
    assert.equal(hidden[key], later[key]);
  assert.equal(later.hiddenPaints, 0);
  assert.deepEqual([s.closed.ring, s.closed.previewRing, s.closed.ringAfter], [0, 10, 10]);
  assert.deepEqual([s['free-swap'].cost, s['free-swap'].ring], [0, 0]);
  const stage = s['free-swap'].wave;
  assert.equal(s['free-swap'].restored, stage ? s['wave-' + stage].ring : 10);
  if (final) for (const step of p.steps.filter(k => 'labelGap' in k)) assert(step.labelGap >= 0, step.id);
  if (!veteran) {
    assert(s.automatic.tick >= 300 && s.automatic.speed === 1 && s.withdrawn.unawarded);
    assert.equal(s.cancelled.by, phone ? 'touchCancel' : 'Escape');
    if (phone) {
      checkPaint(p, s.reduced, 'still');
      assert.equal(s.import.mode, 'rich');
    }
    return;
  }
  for (const n of [1, 2]) {
    const a = s['lesson-' + n];
    assert(a.linksAfter === a.previewLinks && a.linksAfter > a.links);
  }
  for (const n of [3, 4]) {
    const a = s['lesson-' + n];
    assert(a.ticks === 200 && a.kills > 0);
  }
  assert(s['lesson-4'].core > 0 && s['lesson-swap'].cost === 0);
  const drill = s['clean-drill'];
  sha(drill.rawBefore);
  assert.equal(drill.rawBefore, drill.rawAfter);
  assert.deepEqual(drill.writes, ['wendao:cave-lesson:v1']);
  assert(s['re-entry'].paused && s['re-entry'].tickBefore === s['re-entry'].tickAfter);
  assert(s['draft-2'].span === 2 && s.relocated.target === 29 && s.redraw.previous - s.redraw.current === 3);
  assert(s.view.hud > 0 && s.view.free >= 90 && s.view.field === p.width * p.height);
  for (let n = 1; n <= 6; n++) {
    const w = s['wave-' + n];
    assert.equal(w.choiceSet.length, 3);
    assert(w.ring >= 10 && w.hp > 0);
    if ([3, 5, 6].includes(n)) {
      const b = s['burst-' + n];
      assert(b.wave === n && b.tick > w.startTick && b.count > (n === 5 ? w.core : w.thunder));
    }
  }
  const r = s.settled;
  assert.deepEqual([r.cleared, r.marks, r.wins, r.acts], [6, 4, 1, 3]);
  assert(r.qi > 0 && Math.abs(r.currentQi - r.previousQi - r.qi) < 1e-5);
  assert(r.kills > 0 && r.hp > 0 && r.thunder > 0 && r.core > 0 && r.beams >= r.core);
  assert(r.reactionCounts.length === 5 && r.reactionCounts.every(n => n > 0));
  assert.equal(r.caveSha256, s.import.caveSha256);
  assert.equal(r.bookSha256, s['read-only'].bookSha256);
  assert.deepEqual(s['story-complete'].lines, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(s['story-skip'].lines, []);
  return [s.closed.seed, r.cleared, r.kills, r.hp, r.thunder, r.beams, r.core, ...r.reactionCounts,
    r.qi, r.marks, r.wins, r.acts];
}

async function verify(phase) {
  const report = await load(phase);
  assert.equal(report.phase, phase);
  assert(report.complete && report.chromium);
  assert.deepEqual(report.lanes, ['campaign', 'beginner']);
  assert.deepEqual(report.errors, []);
  sha(report.html);
  sha(report.assets);
  assert(Object.keys(report.chunks).some(name => name.startsWith('LivingFormation-')));
  assert.deepEqual(report.profiles.map(p => p.label + ':' + p.lane).sort(),
    ['desktop:beginner', 'desktop:campaign', 'phone:beginner', 'phone:campaign']);
  const path = join(docs, 'screens', phase);
  const frames = new Map(), results = [];
  for (const p of report.profiles) {
    const final = phase === 'final';
    const score = checks(p, final);
    if (score) results.push(score);
    assert.deepEqual(p.screens.map(s => s.name), frameNames(p));
    for (const s of p.screens) {
      const bytes = await readFile(join(path, s.name));
      assert.deepEqual(s.viewport, dimensions[p.label]);
      assert.deepEqual(jpeg(bytes), s.viewport);
      assert.equal(hash(bytes), s.sha256, s.name);
      frames.set(s.name, s.sha256);
      if (final) {
        assert(!s.problems && s.checked === s.hits, s.name);
        if (s.min != null) assert(s.min >= 44, s.name);
        if (s.minCell != null) assert(s.minCell >= 44, s.name);
      }
      if (s.frames) for (const [, error] of s.frames) assert(error < 1);
    }
  }
  assert.deepEqual(results[0], results[1], 'Same seed and input, different combat results');
  assert.deepEqual((await readdir(path)).sort(), [...frames.keys()].sort());
  const screens = report.profiles.flatMap(p => p.screens);
  assert.equal(frames.size, 43);
  assert.equal(report.summary.screenshots, screens.length);
  assert.equal(report.summary.gestures, report.profiles.reduce((n, p) => n + p.gestures, 0));
  for (const key of ['cells', 'hits', 'checked'])
    assert.equal(report.summary[key], screens.reduce((n, s) => n + s[key], 0));
  if (phase === 'final') assert.deepEqual(report.summary.issues, []);
  console.log(phase, report.chromium, JSON.stringify(report.summary));
  console.log('Campaign digest:', hash(JSON.stringify(results[0])));
  return { report, frames };
}

const before = await verify('round1');
const after = await verify('final');
assert.notEqual(before.report.assets, after.report.assets);
for (const label of Object.keys(dimensions)) for (const name of ['ring', 'storm', 'wonder', 'beam']) {
  const key = label + '-' + name + '.jpg';
  assert.notEqual(before.frames.get(key), after.frames.get(key), 'Duplicate: ' + key);
}
const dist = process.argv[2];
if (dist) {
  const root = resolve(dist), folder = join(root, 'assets');
  assert.equal(hash(await readFile(join(root, 'index.html'))), after.report.html);
  assert.equal(hash((await readdir(folder)).sort().join('\n')), after.report.assets);
  for (const [name, digest] of Object.entries(after.report.chunks)) {
    assert.match(name, /^[A-Za-z0-9_-]+\.(js|css)$/);
    assert.equal(hash(await readFile(join(folder, name))), digest, name);
  }
  console.log('Production entry, assets list and cave chunk digests verified.');
}
