// Offline cross-check. No browser, dependencies, network or filesystem writes.
// Optional CLI argument binds every reported final game chunk to a fresh dist/.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const root = import.meta.dirname;
const scenes = {
  baseline: 'entry lesson opening combat',
  entry: 'novice legacy novice-empty rim-2 rim-6 rim-9 pause',
  campaign: 'entry campaign lesson lesson-petal lesson-bond lesson-clone lesson-target lesson-flag opening petal rally pair hero clones meteor combat branch fourth chief story result pass stars',
  high: 'unlocked bridge lava flying bone dragon seal lord third-act endless',
};
const reports = {};

function dimensions(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
  let i = 2;
  while (i < bytes.length - 9) {
    const tag = bytes.readUInt16BE(i);
    if ([0xffc0, 0xffc1, 0xffc2].includes(tag)) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
    if (tag === 0xffda) break;
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  assert.fail('JPEG has no image frame');
}

function verifyLane(profile, final) {
  const { lane, label, steps, ink } = profile;
  const get = id => {
    const row = steps.find(x => x.id === id);
    assert(row, label + '/' + lane + '/' + id);
    return row;
  };
  assert(profile.complete);
  const imported = get('import');
  assert.equal(imported.schema, 21);
  if (lane === 'baseline') {
    assert.deepEqual(get('prebuilt'), { id: 'prebuilt', size: 6, towers: 11, hearts: 100 });
    return;
  }
  assert(ink.cached > 0 && !ink.hidden && !ink.labels.length);
  const mode = lane === 'entry' ? 'still' : label === 'phone' ? 'eco' : 'rich';
  assert.equal(imported.mode, mode);
  for (const level of lane === 'high' ? [2, 3, 4, 5] : [1]) {
    const row = get('open-' + level);
    assert.equal(row.count, [0, 10, 11, 12, 12, 14][level]);
    assert(row.hits === row.count && row.maxError < 1 && row.min >= 44);
    assert(row.prebuilt === 0 && row.hp === 20);
  }
  if (lane !== 'high') {
    const { start, end, rate } = get(lane === 'entry' ? 'still' : 'paint');
    assert(start.power === mode && end.power === mode && start.terrain === 1 && end.terrain === 1);
    assert(end.cached > start.cached && rate > 0 && end.tick > start.tick);
  }
  if (lane === 'entry') {
    assert(imported.size === 5 && imported.coreGenerations.length === 0);
    const legacy = get('synthetic-book');
    assert(legacy.version === 1 && legacy.sha256 === get('legacy-unmodified').sha256);
    const { samples } = get('wheels');
    assert.equal(samples.length, 10);
    assert(samples.every((s, i) => s.n === i && s.min >= 44 && s.inset >= 0 && s.hits === 4));
    const { hidden, later, resumed } = get('visibility');
    assert(later.wall - hidden.wall >= 1100);
    for (const k of ['frames', 'tick', 'cached', 'hidden']) assert.equal(hidden[k], later[k]);
    assert(resumed.frames > later.frames && get('pause').after > get('pause').tick);
  } else if (lane === 'campaign') {
    const lesson = get('lesson');
    assert.equal(lesson.before, lesson.after);
    assert.deepEqual(lesson.writes, []);
    assert.equal(lesson.side, null);
    assert.deepEqual(lesson.lights.map(l => l.step), [1, 1, 2, 2, 3, 3, 4]);
    assert(lesson.lights.every(l => l.hittable && l.inside && (!final || l.centerError <= 1)));
    assert(lesson.cloneBlocks && lesson.bonus && lesson.links && get('repeat-skip').unchanged && get('off-target').blocked);
    assert(get('view').free >= 90 && !get('rally').heroMoves && get('rally').rallies === 1);
    for (let w = 1; w <= 6; ++w) assert(get('wave-' + w).hp > 0);
    const s = get('settled');
    assert(s.phase === 'won' && s.stars === 3 && s.hp >= 18 && s.marks === 8 && s.caveSha256 === imported.caveSha256);
    assert(s.heroMoves && s.rallies && s.meteors && s.clones >= 2 && s.early >= 2 && s.bonus && s.links);
    assert(s.towers.some(t => t[2] === 4) && Math.abs(s.currentQi - s.previousQi - get('bounded-reward').qi) < 1e-5);
    assert.deepEqual(get('first-act').lines, Array.from({ length: 10 }, (_, i) => i));
    const t = get('talents');
    assert(t.lit.seal === 3 && !Object.values(t.reset).some(Boolean) && t.selected.sword === 1 && get('story-skip').noReward);
  } else {
    const monsters = get('armor-and-air').monsters;
    assert(monsters.includes('crow') && monsters.includes('golem'));
    assert.deepEqual(get('synthetic-book').campaign.stars, [3,3,3,3,0]);
    const seal = get('seal'), finish = get('dragon-finish');
    assert(seal.wave === 8 && seal.sealed > 0 && seal.monsters.includes('lord'));
    assert(finish.summons && finish.seals && finish.phase === 'won' && get('endless').started);
  }
}

for (const phase of ['baseline', 'round1', 'final']) {
  const report = reports[phase] = JSON.parse(await readFile(join(root, 'browser-' + phase + '.json'), 'utf8'));
  const { profiles, summary } = report;
  assert(report.complete && report.phase === phase);
  assert.deepEqual(report.errors, []);
  assert(report.warnings.every(w => reports.baseline.warnings.includes(w)));
  const lanes = phase === 'baseline' ? ['baseline'] : ['entry', 'campaign', 'high'];
  assert.deepEqual(report.lanes, lanes);
  assert.equal(profiles.length, lanes.length * 2);
  const dir = join(root, 'screens', phase);
  const photos = [];
  for (const lane of lanes) for (const label of ['desktop', 'phone']) {
    const p = profiles.find(s => s.lane === lane && s.label === label);
    const size = label === 'desktop' ? [1280, 800] : [390, 844];
    assert.deepEqual([p.width, p.height], size);
    verifyLane(p, phase === 'final');
    assert.deepEqual(p.screens.map(x => x.name), scenes[lane].split(' ').map(x => label + '-' + x + '.jpg'));
    for (const shot of p.screens) {
      const bytes = await readFile(join(dir, shot.name));
      assert.equal(sha(bytes), shot.sha256, phase + '/' + shot.name);
      assert.deepEqual(dimensions(bytes), size);
      assert.deepEqual(shot.viewport, size);
      if (phase === 'final') assert(!shot.problems && shot.hits === shot.checked && shot.min >= 44, shot.name);
      photos.push(shot);
    }
  }
  assert.deepEqual((await readdir(dir)).filter(f => f.endsWith('.jpg')).sort(), photos.map(s => s.name).sort());
  assert.equal(summary.screenshots, photos.length);
  for (const key of ['hits', 'checked', 'pads']) assert.equal(summary[key], photos.reduce((n,s) => n + (s[key] || 0), 0));
  assert.equal(summary.gestures, profiles.reduce((n,p) => n + p.gestures, 0));
  console.log(phase, summary.screenshots, 'JPEG+SHA-256', summary.gestures, 'inputs', summary.hits + '/' + summary.checked, 'centres');
}
assert.notEqual(reports.round1.assets, reports.final.assets);
if (process.argv[2]) {
  const dist = process.argv[2], assets = join(dist, 'assets');
  assert.equal(sha(await readFile(join(dist, 'index.html'))), reports.final.html);
  assert.equal(sha((await readdir(assets)).sort().join('\n')), reports.final.assets);
  for (const [name, digest] of Object.entries(reports.final.chunks)) {
    assert.match(name, /^[\w.-]+\.(?:css|js)$/);
    assert.equal(sha(await readFile(join(assets, name))), digest, name);
  }
  console.log('Final build matches the captured HTML, asset names and listed chunks.');
}
