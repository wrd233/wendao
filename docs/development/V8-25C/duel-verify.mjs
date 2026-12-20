// Run with <absolute evidence root>. Recompute from production browser snapshots, not summary rows.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: "export {readGrowthBattle} from './src/engine/natalCraft/growth/battle'",
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
});
const { readGrowthBattle } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const root = process.argv[2];
const wood = 'old:relic_wooden_sword';
const rows = [];
function verify(data, seed, round, device) {
  const { log, errors } = data;
  assert.deepEqual(errors, []);
  const step = (n) => log.find((l) => l.name === n);
  const save = (n) => JSON.parse(step(n).save.wendao_changsheng_save_v1);
  const book = (n) => save(n).relicLifetime;
  const slot = (n) => book(n).slots.weapon;
  const used = (n) => Object.fromEntries(book(n).items.map((o) => [o.id, o.used]));
  const participants = (n) => readGrowthBattle(save(n)).carriers.map((o) => o.id);
  const wallet = (n) => {
    const s = save(n);
    return [s.spiritStones, s.herbs.green_spirit_grass, s.herbs.corrosive_vine];
  };
  const s = save('five');
  assert.equal(s.bestTowerWave, 5);
  assert.equal(slot('five'), wood);
  assert.equal(slot('decision'), seed === 42 ? wood : 'r1');
  assert.deepEqual(book('five'), book('same'), 'trial mutated book');
  const items = book('five').items.map((o) => [o.id, o.species, o.source]);
  assert.deepEqual(
    items.slice(1).map(([id, s, src]) => [id, s, src.split(':').slice(0, 2).join(':')]),
    [
      ['r1', 'relic_silk_sword', 'tower:4'],
      ['r2', 'relic_iron_cleaver', 'tower:5'],
    ],
  );
  const expected = seed === 42 || seed === 73 ? wood : 'r1';
  const pre = seed === 73 ? 'undo' : 'decision';
  for (const n of [pre, 'result', 'manualOutcome', 'manualAgain', 'reloaded']) {
    assert.equal(slot(n), expected, 'wrong original');
    assert.deepEqual(participants(n), [expected], 'wrong participants');
  }
  assert.equal(step(pre).carriers, expected);
  assert.deepEqual(used('manualAgain'), used('reloaded'));
  const fifth = step('five').sources.find((x) => x.sourceFloor === '5');
  assert.equal(fifth.frontier, 'true');
  assert.deepEqual(
    JSON.parse(fifth.wallet).map((x) => [x.id, x.before, x.after, x.delta]),
    [
      ['spiritStones', 325, 405, 80],
      ['corrosive_vine', 3, 4, 1],
    ],
  );
  for (const name of ['same', 'slow']) {
    assert(step(name).text.includes('秒') && !step(name).text.includes('快 396 刻'));
  }
  if (round === 'final') assert(step('key').text.includes('最重一击'));

  for (const [i, n] of ['five', 'result', 'manualOutcome', 'manualAgain'].entries()) {
    assert.deepEqual(wallet(n), [405, 8, 4]);
    assert.equal(save(n).towerInk.bouts, 5 + i);
    assert.equal(used(n)[expected], used(pre)[expected] + i, 'wrong battle use');
    if (i > 0) assert.equal(step(n).sources.length, 0, 'repeated reward');
    assert.equal(step(n).report.outcome, i < 2 ? 'win' : 'loss');
  }
  assert.equal(step('result').report.comparison, 'matched');
  return {
    round,
    device,
    seed,
    items,
    decision: slot('decision'),
    pre: slot(pre),
    participants: participants(pre),
    before: used(pre),
    after: used('result'),
    final: used('reloaded'),
    wallet: wallet('five'),
  };
}
for (const device of ['desktop', 'phone']) {
  const historic = JSON.parse(fs.readFileSync(root + '/duel-24c-' + device + '.json'));
  const baseline = JSON.parse(fs.readFileSync(root + '/duel-old/' + device + '.json')).log;
  for (const [i, n] of ['five', 'result', 'manualOutcome', 'manualAgain'].entries()) {
    const old = JSON.parse(historic.find((x) => x.name === n).raw);
    const s = JSON.parse(baseline.find((x) => x.name === n).save.wendao_changsheng_save_v1);
    for (const [state, green, vine] of [
      [old, 9, 3],
      [s, 8, 4],
    ]) {
      assert.deepEqual(
        [state.herbs.green_spirit_grass, state.herbs.corrosive_vine, state.towerInk.bouts],
        [green, vine, 5 + i],
      );
    }
    if (i > 0) assert.equal(s.relicLifetime.items.find((o) => o.id === 'r1').used, 0);
  }
}
for (const round of ['first', 'final'])
  for (const device of ['desktop', 'phone'])
    for (const seed of ['fresh', 17, 42, 73]) {
      const path = root + '/duel-' + round + '-' + seed + '/' + device;
      const data = JSON.parse(fs.readFileSync(path + '.json'));
      rows.push(verify(data, seed, round, device));
      assert(fs.statSync(path + '.webm').size > 10000);
      if (seed === 73) {
        const entry = data.log.find((l) => l.name === 'undo').save;
        const s = JSON.parse(entry.wendao_changsheng_save_v1);
        s.relicLifetime.slots.weapon = 'r1';
        entry.wendao_changsheng_save_v1 = JSON.stringify(s);
        assert.throws(() => verify(data, seed, round, device), /wrong original/);
      }
    }
if (fs.existsSync(root + '/repeat'))
  for (const device of ['desktop', 'phone']) {
    const data = JSON.parse(fs.readFileSync(root + '/repeat/' + device + '.json'));
    const audit = verify(data, 17, 'final', device);
    assert.deepEqual(
      audit,
      rows.find((x) => x.round === 'final' && x.seed === 17 && x.device === device),
    );
    assert(data.log.some((x) => x.review?.includes('同敌推演曾取胜')));
  }
console.log(JSON.stringify({ rows, negative: 'wrong original rejected' }, null, 2));
