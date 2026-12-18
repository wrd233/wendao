import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)),
  root = resolve(here, '../../..');
const base = '4ca73f8ef74a70dbdc642601342ebc9c16c48a4a';
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const check = (ok, why) => {
  if (!ok) throw Error(why);
};
const allowed =
  /^(src\/(App\.tsx|components\/.+|styles\/.+|data\/lore\.ts|engine\/sceneIntroProgress(\.test)?\.ts|assets\/v8-24c\/.+)|docs\/development\/V8-24C\/.+)$/;
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
if (fs.existsSync(join(root, '.git'))) {
  git('merge-base', '--is-ancestor', base, 'HEAD');
  for (const p of git('diff', '--name-only', '--no-renames', base, 'HEAD').split('\n').filter(Boolean))
    check(allowed.test(p), 'outside scope ' + p);
}
function validate(s) {
  assert.equal(s.length, 6);
  const keys = new Set();
  for (const r of s) {
    const key = r.seed + '/' + r.device;
    check(
      !keys.has(key) && [17, 42, 73].includes(r.seed) && ['phone', 'desktop'].includes(r.device),
      'profile',
    );
    keys.add(key);
    check(r.fifth.length === 3 && new Set(r.fifth).size === 3, 'duplicate original');
    check(r.equipped === (r.seed === 42 ? r.fifth[0] : r.fifth[1]), 'wrong decision');
    check(r.rematch === (r.seed === 17 ? r.fifth[1] : r.fifth[0]), 'wrong rematch');
    check(r.failed && r.retried && r.errors === 0, 'missing loss or retry');
    check(r.before !== r.after && r.restored === r.before, 'wrong original after refresh');
    check(r.delta === 36, 'wrong price');
    check(r.storm === 1 && r.zero === 0 && r.tether === true, 'forge proof');
  }
}
const load = (folder, device) => {
  const { log, errors } = read(join(bundle, folder, device + '.json'));
  assert.deepEqual(errors, []);
  return (name) => {
    const e = log.find((x) => x.name === name);
    check(e, folder + ' missing ' + name);
    return e;
  };
};
const bundle = process.env.EVIDENCE;
function derive() {
  const rows = [];
  for (const device of ['desktop', 'phone']) {
    const b = load('second', device),
      l = load('riteFinal', device),
      t = load('silk', device);
    const equipped = (e) => e.book.slots.weapon;
    const before = equipped(b('three')),
      after = equipped(b('hall20')),
      restored = equipped(b('hall29'));
    const forged = (e) => e.book.items.find((o) => o.id === e.book.contract).installed;
    for (const seed of [17, 42, 73]) {
      const step = load('s' + seed, device);
      const save = (n) => JSON.parse(step(n).save.wendao_changsheng_save_v1);
      const fifth = save('five').relicLifetime.items.map((o) => o.id);
      rows.push({
        device,
        seed,
        fifth,
        equipped: save('decision').relicLifetime.slots.weapon,
        rematch: save('result').relicLifetime.slots.weapon,
        failed: step('manualOutcome').text.includes('暂退半步'),
        retried: save('manualAgain').towerInk.bouts > save('manualOutcome').towerInk.bouts,
        errors: 0,
        before,
        after,
        restored,
        delta: b('hall1').stones - b('three').stones,
        storm: forged(l('installed')).sources.length,
        zero: forged(l('zero')).sources.length,
        tether: forged(t('fitted')).shape.tether,
      });
    }
  }
  validate(rows);
  return rows;
}
if (process.argv.includes('--print-observed')) {
  check(bundle, 'EVIDENCE required');
  console.log(JSON.stringify(derive(), null, 2));
} else {
  const expected = read(join(here, 'observed.json'));
  validate(expected);
  const broken = structuredClone(expected);
  broken[0].restored = broken[0].after;
  assert.throws(() => validate(broken), /wrong original after refresh/);
  if (bundle) assert.deepEqual(derive(), expected);
  console.log(
    '6 profiles checked; negative rejected: wrong original after refresh' +
      (bundle ? '; logs matched' : '; compact observations only'),
  );
}

if (bundle && !process.argv.includes('--print-observed')) {
  const evidence = (name) => read(join(bundle, name));
  for (const device of ['desktop', 'phone']) {
    const natural = load('fresh', device);
    for (const [step, text] of [
      ['five', '新器入囊'],
      ['compare', '一得一失'],
      ['same', '无掉落'],
      ['homeAgain', '灵气已满'],
    ])
      check(natural(step).text.includes(text), device + ' missing ' + step);
    const donor = load('donor', device);
    assert.equal(donor('protected').book.items.length, 3);
    assert.equal(donor('star').book.items.find((x) => x.id === 'r1').locked, true);
    assert(!donor('star').book.items.some((x) => x.id === 'r2'));
    assert.equal(donor('star').stones, 3940);
    assert.equal(donor('star').essence, 5);
    const nine = load('nine', device);
    for (let n = 1; n <= 9; n++) {
      const result = nine('scar' + n);
      const scars = result.book.items[0].scars;
      assert.equal(result.stones, 90000 - 6800 * n);
      assert.equal(scars.length, n);
      assert.equal(new Set(scars.map((s) => s.id)).size, n);
      assert.equal(scars.at(-1).choice, 'open');
    }
    const reloaded = nine('hall75');
    assert.equal(reloaded.book.items[0].scars[0].choice, 'later');
    assert.equal(reloaded.book.items[0].scars[8].choice, 'taken');
    assert.equal(reloaded.stones, 28798);
    assert.equal(reloaded.essence, 11);
    const donorStory = load('pupil', device);
    const heard = (e) => donorStory(e).book.items.find((o) => o.name === '听潮');
    assert.equal(heard('loan').holder, heard('proof').owner);
    assert.equal(heard('return').holder, 'self');
    assert.equal(heard('given').id, heard('proof').id);
    assert.equal(heard('loan').id, heard('proof').id);
    assert(heard('proof').owner.startsWith('pupil:'));
    for (const seed of [17, 42, 73]) {
      const take = load('s' + seed, device);
      for (const [i, n] of ['five', 'result', 'manualOutcome', 'manualAgain'].entries()) {
        const s = JSON.parse(take(n).save.wendao_changsheng_save_v1);
        assert.deepEqual(
          [s.spiritStones, s.herbs.green_spirit_grass, s.herbs.corrosive_vine, s.towerInk.bouts],
          [405, 9, 3, 5 + i],
        );
      }
    }
  }
  const modes = evidence('verifiedOffline/modes.json');
  assert.equal(new Set(modes.map((m) => m.name)).size, 6);
  for (const r of modes) {
    assert(r.ok);
    assert.deepEqual(r.online, r.offline);
    assert.deepEqual(r.next, modes[0].next);
    assert.equal(r.next.items[0].enhance, 2);
  }
  const scenes = evidence('lessons/report.json');
  assert.equal(scenes.length, 30);
  assert.equal(scenes.filter((s) => s.dao).length, 14);
  assert(
    scenes.every(
      (s) => s.ok && (s.native === 'ferry' || (s.anchor.focus && s.geometry.inside && !s.geometry.overlap)),
    ),
  );
  const cold = evidence('audit.json');
  assert(cold.rawPass && cold.chunkPass && cold.delta.bytes <= 0);
  console.log(
    'Fresh run, trials, sacrifices, nine rites, pupil, six offline runs, guides and cold gate matched.',
  );
}
if (bundle && !process.argv.includes('--print-observed')) {
  const report = read(join(bundle, 'recheck/summary.json'));
  assert(report.complete && report.profiles.length === 10);
  assert(report.profiles.every((r) => r.ok && !r.failures && !r.consoleErrors.length));
  const background = fs
    .readFileSync(join(bundle, 'bg.log'), 'utf8')
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s));
  assert.deepEqual(
    background.map((r) => [r.width, r.height]),
    [
      [1280, 800],
      [390, 844],
    ],
  );
  for (const r of background) {
    assert.deepEqual(r.hidden, [true, r.start]);
    assert(r.resumed > r.start);
  }
  const duels = read(join(bundle, 'duels.json'));
  assert.equal(duels.length, 12);
  assert(duels.some((r) => !r.before.win && !r.after.win));
  assert(duels.some((r) => r.before.win && r.after.win && r.before.ticks < r.after.ticks));
  assert(duels.some((r) => r.before.unusedInputs && r.after.unusedInputs));
  console.log('10 quest profiles, background pause/resume and 12 same-enemy comparisons checked.');
}
