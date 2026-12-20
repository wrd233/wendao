// Read-only. With EVIDENCE, reconstruct observations from raw captures and official APIs.
// --print only writes JSON to stdout. Never generate or repair a capture during validation.
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { review } from './forgeCheck.mjs';

const dir = import.meta.dirname;
const root = process.env.EVIDENCE;
const snapshot = join(dir, 'observed.json');
const print = process.argv.includes('--print');
const devices = ['desktop', 'phone'];
const wood = 'old:relic_wooden_sword';
const read = (f) => fs.readFileSync(resolve(root, f), 'utf8');
const load = (f) => JSON.parse(read(f));
function requireFile(file, min = 1024) {
  assert(fs.statSync(resolve(root, file)).size > min, file);
}
function run(script, ...args) {
  return execFileSync(process.execPath, [join(dir, script + '.mjs'), ...args], {
    encoding: 'utf8',
    maxBuffer: 8e6,
  });
}
function log(stem) {
  const { errors, log } = load(stem + '.json');
  assert.deepEqual(errors, [], stem);
  return (name) => {
    const row = log.find((r) => (r.label ?? r.name) === name);
    assert(row, stem + '/' + name);
    requireFile(stem + '-' + name + '.jpg');
    return row;
  };
}
function storm(stem) {
  const at = log(stem);
  const readings = [];
  for (let i = 1; i <= 9; i++) {
    const r = at('scar' + i),
      o = r.book.items.find((x) => x.id === r.id);
    assert.equal(r.id, wood);
    assert.equal(o.scars.length, i);
  }
  assert.equal(at('seal').book.contract, wood);
  for (const label of ['bare', 'unspent1', 'storm1', 'unspent4', 'storm4', 'unspent9', 'storm9', 'reload']) {
    const r = at(label),
      o = r.book?.items.find((x) => x.id === wood);
    const sources = o?.installed?.sources ?? [];
    assert.equal(sources.length, new Set(sources).size);
    for (const id of sources)
      assert(
        o.scars.some((s) => s.id === id && s.choice === 'taken'),
        'unpaid source',
      );
    assert.equal(+r.shape.sources, sources.length, 'unearned lightning');
    assert.equal(+r.shape.scars, o?.scars.length ?? 0);
    readings.push([+r.shape.scars, +r.shape.sources]);
  }
  for (const name of ['reload', 'again结契', 'again渡劫']) {
    assert.deepEqual(at(name).book, at('storm9').book);
    assert.equal(at(name).stones, at('storm9').stones);
  }
  return readings;
}
function artifacts(device) {
  for (const dir of ['before', 'hall1', 'hall2']) {
    const at = log(dir + '/' + device);
    assert.equal(at('three').book.items.length, 3);
    assert(at('protected').book.items.find((x) => x.id === 'r1').locked);
    assert.deepEqual(at('sacrifice').book, at('protected').book);
    assert.deepEqual(
      at('star').book.items.map((x) => [x.id, x.stars]),
      [
        [wood, 2],
        ['r1', 1],
      ],
    );
  }
  for (const dir of ['portrait1', 'portrait2']) {
    const at = log(dir + '/' + device + '-sword');
    assert.deepEqual([at('cancel').stones, at('sharpen').stones, at('silent').stones], [4000, 3988, 3988]);
    assert.deepEqual(at('silent').book, at('sharpen').book);
    assert.equal(at('sharpen').book.items[0].enhance, 1);
    assert.match(at('receipt').text, /4000 → 3988/);
    assert.deepEqual(
      ['stamp0', 'stampr1', 'stampr2'].map((n) => at(n).id),
      [wood, 'r1', 'r2'],
    );
    const ghost = log(dir + '/' + device + '-after')('projection').book.items[0];
    assert(ghost.carryWitness && ghost.phase === 'projection');
    const gallery = log(dir + '/' + device + '-gallery');
    assert.equal(
      new Set(
        ['wooden_sword', 'silk_sword', 'iron_cleaver', 'water_mirror'].map((k) => gallery('relic_' + k).id),
      ).size,
      4,
    );
  }
  const at = log('pupil/' + device),
    id = at('new').book.items.at(-1).id;
  const item = (n) => at(n).book.items.find((o) => o.id === id);
  assert.match(item('loan').holder, /^pupil:/);
  assert.equal(item('return').holder, 'self');
  assert.equal(item('given').owner, item('loan').holder);
  assert.equal(item('proof').owner, item('given').owner);
  assert.equal(item('proof').name, '听潮');
  for (const name of [
    'rites/' + device + '-rites',
    'portrait2/' + device + '-sword',
    'forgeRelease/' + device,
    'lessonFinal/' + device,
    'repeat/' + device,
  ])
    requireFile(name + '.webm', 10000);
  const current = storm('rites/' + device + '-rites');
  assert.deepEqual(current, storm('ritesFirst/' + device + '-rites'));
  return current;
}
function capture() {
  const duel = JSON.parse(run('duel-verify', root));
  assert.deepEqual(JSON.parse(run('duel-edge', root)), load('duel-edge.json'));
  assert.deepEqual(JSON.parse(run('receipt', join(root, 'fixtures'))), load('receipt.json'));
  assert.deepEqual(JSON.parse(run('catalog')), load('catalog.json'));
  run('lessonVerify', root);
  for (const name of ['lessonScenes2', 'lessonFirst', 'firstBreak', 'lessonFinal'])
    requireFile(name + '/report.json', 200);
  run('forgeCheck', join(root, 'forge2'));
  run('forgeCheck', join(root, 'forgeRelease'));
  const obs = {
    duels: duel.rows,
    systems: load('lessonScenes2/report.json').map((x) => [x.phone, x.id]),
    courses: load('lessonFinal/report.json').map((r) => [
      r.phone,
      r.task,
      r.negative.confirmations,
      r.result,
    ]),
    artifacts: {},
    gestures: {},
    reloads: {},
  };
  for (const device of devices) {
    obs.artifacts[device] = artifacts(device);
    const proto = ['a', 'b'].map((k) => load('forgeProto/' + device + '-' + k + '.json'));
    assert.equal(proto[0].at(-1).state, proto[1].at(-1).state);
    const forge = load('forgeRelease/' + device + '.json');
    review(forge);
    assert.match(forge.log.find((x) => x.name === 'pull').text, /回锋/);
    obs.gestures[device] = proto.map((r) => r.length);
    const stale = log('stale/' + device);
    assert.match(stale('blocked').text, /另一页已更新存档/);
    assert.deepEqual(stale('draft').book, stale('retained').book);
    assert.deepEqual(stale('draft').herbs, stale('retained').herbs);
    const kept = load('stale/' + device + '.json').log.at(-1);
    assert(kept.stale && kept.shape.includes('折返') && stale('retained').text.includes(kept.shape));
    const life = load('recovery/' + device + '.json');
    assert(life.returnFocus && life.refused.refused > 0);
    assert.deepEqual(life.errors, []);
    obs.reloads[device] = ['before', 'refused', 'recovered', 'reload'].map((k) => [
      life[k].stones,
      life[k].level,
      life[k].tracking,
    ]);
  }
  const marks = load('plate/check.json');
  assert.deepEqual(marks.errors, []);
  assert(marks.rows.every((x) => x.body.includes(x.name.slice(2))));
  assert.deepEqual([...new Set(marks.rows.map((x) => x.via))].sort(), ['hold', 'keyboard', 'tap']);
  obs.catalog = [load('catalog.json').items.length, load('catalog.json').sites.length, marks.rows.length];
  for (const dir of ['tour0', 'tour1', 'tour2']) {
    const tour = load(dir + '/tour.json');
    assert.equal(new Set(tour.map((r) => r.prefix)).size, 20);
    for (const r of tour) {
      assert.deepEqual(r.errors, []);
      requireFile(dir + '/' + r.prefix + '.jpg');
      if (r.prefix.endsWith('-combat')) requireFile(dir + '/' + r.prefix + '-result.jpg');
    }
  }
  const modes = load('offline/modes.json');
  for (const r of modes) {
    assert(r.ok);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.online, r.offline);
    assert.deepEqual(r.next, modes[0].next);
  }
  obs.modes = modes.map((r) => r.name);
  obs.background = read('bg.log')
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s));
  const bg = read('guidedBG.log')
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s));
  for (const width of [1280, 390]) {
    const x = bg.find((b) => b.width === width);
    assert.deepEqual(x.hidden, [true, x.start]);
    assert(x.resumed > x.start);
  }
  const { baseline, candidate } = load('audit.json');
  const cold = load('cold.json');
  const brief = (o, n) => ({
    raw: o.bytes,
    gzip: o.gzip,
    br: o.brotli,
    max: o.maxJS.bytes,
    oversize: o.oversizeJS.length,
    requests: n.net.map((v) => [
      v.count,
      v.transfer,
      v.data.filter((x) => /\.(js|css)$/.test(x[0]) || x[0] === '/').reduce((a, v) => a + v[2], 0),
    ]),
  });
  obs.base = brief(baseline, cold.baseline);
  obs.final = brief(candidate, cold.final);
  assert.match(read('tiandao.log'), /通过 3 卷，拒收 0 卷/);
  assert.equal(load('projection.log').games, 280);
  assert(load('meridian.log').strategies.length);
  assert.match(read('build.log'), /built in/);
  assert.match(read('confirmBuild.log'), /built in/);
  assert.match(read('typecheck-final.log'), /tsc -b --noEmit/);
  assert(!read('typecheck-final.log').includes('error TS'));
  assert(!read('typecheck.log').includes('error TS'));
  const regression = read('regression.log').replace(/\x1b\[[0-9;]*m/g, '');
  assert.match(regression, /240 passed \(240\)/);
  assert.match(regression, /2264 passed \(2264\)/);
  return obs;
}
function check(o) {
  assert.equal(o.duels.length, 16);
  for (const device of devices) {
    for (const round of ['first', 'final'])
      for (const seed of ['fresh', 17, 42, 73]) {
        const row = o.duels.find((x) => x.device === device && x.seed === seed && x.round === round);
        const actual = seed === 42 || seed === 73 ? wood : 'r1';
        assert.equal(row.pre, actual, 'wrong original');
        assert.equal(row.decision, seed === 42 ? wood : 'r1');
        assert.deepEqual(row.wallet, [405, 8, 4]);
        assert.deepEqual(row.participants, [actual]);
        assert.equal(row.after[actual] - row.before[actual], 1);
        assert.equal(row.final[actual] - row.before[actual], 3);
      }
    assert.deepEqual(
      o.artifacts[device],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [4, 1],
        [4, 4],
        [9, 4],
        [9, 9],
        [9, 9],
      ],
      'unearned lightning',
    );
    assert.deepEqual(o.gestures[device], [3, 6]);
    assert.deepEqual(o.reloads[device], [
      [4000, 0, 'off'],
      [4000, 0, 'off'],
      [3988, 1, 'off'],
      [3988, 1, 'off'],
    ]);
    const phone = device === 'phone';
    assert.equal(new Set(o.systems.filter((x) => x[0] === phone).map((x) => x[1])).size, 15);
    assert.equal(
      new Set(o.courses.filter((x) => x[0] === phone && x[2] === 0 && x[3]).map((x) => x[1])).size,
      8,
      'false lesson',
    );
    const b = o.background.find((x) => x.width === (phone ? 390 : 1280));
    assert.deepEqual(b.hidden, [true, b.start]);
    assert(b.resumed > b.start);
    for (const mode of ['rich', 'eco', 'still']) assert(o.modes.includes(device + '-' + mode));
  }
  assert.deepEqual(o.catalog, [569, 369, 18]);
  assert(o.final.raw <= o.base.raw && o.final.max <= 500000 && !o.final.oversize);
  assert.equal(o.final.requests.length, 2);
  for (const [i, r] of o.final.requests.entries())
    assert(r[2] <= o.base.requests[i][2], 'early network growth');
}
const o = root ? capture() : JSON.parse(fs.readFileSync(snapshot));
check(o);
for (const [mutate, reason] of [
  [(x) => (x.duels.find((d) => d.seed === 73).pre = 'r1'), /wrong original/],
  [(x) => (x.artifacts.phone[1][1] = 1), /unearned lightning/],
  [(x) => (x.courses[0][2] = 1), /false lesson/],
]) {
  const wrong = structuredClone(o);
  mutate(wrong);
  assert.throws(() => check(wrong), reason);
}
if (print) console.log(JSON.stringify(o, null, 2));
else {
  if (root) assert.deepEqual(o, JSON.parse(fs.readFileSync(snapshot)));
  console.log(
    root ? 'Raw evidence matches observed.json' : 'Read-only observed.json, set EVIDENCE for raw replay',
  );
  console.log('16 journeys, 30 scene actions, 16 courses, 6 power profiles and negative controls passed.');
}
