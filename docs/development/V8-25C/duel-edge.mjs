// Supplemental replay of an isolated browser export. Never open the user's store.
import { build } from 'esbuild';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = process.argv[2];
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export {createOriginalApi23} from './src/store/natalCraft/index'
export {parseSave} from './src/engine/saveEngine'
`,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
});
const { createOriginalApi23, parseSave } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const rows = [];
for (const seed of [17, 42, 73]) {
  const { log } = JSON.parse(fs.readFileSync(root + '/duel-final-' + seed + '/phone.json'));
  const raw = log.find((l) => l.name === 'manualAgain').save.wendao_changsheng_save_v1;
  const state = parseSave(raw, JSON.parse(raw).lastSavedAt);
  let writes = 0,
    epoch = 1;
  const session = () => ({
    ...state,
    saveEpoch: epoch,
    saveStatus: 'ready',
    chronicleAction() {
      writes++;
      return false;
    },
  });
  const api = createOriginalApi23(session, () => false);
  const { items, slots } = api.listOriginals23();
  const copy = JSON.stringify(state);
  const shape = {
    trigger: 'outward',
    aim: 'origin',
    payload: 'native',
    branches: 1,
    hold: 1,
    tether: false,
    route: 'sealed',
  };
  const forecast = api.forecastOriginalForgeTrial23(
    slots.weapon,
    shape,
    { floor: 1, plan: { form: 'sword', stance: 'A', auto: true } },
    [],
  );
  assert(forecast.result?.ok);
  const misses = forecast.result.after.relicEvents.filter((e) => e.phase === 'miss');
  rows.push({ seed, misses, withheld: forecast.withheld, forecast: forecast.mode });
  for (const item of items.filter((o) => o.id !== slots.weapon)) {
    const q = api.previewOriginalAction23({ type: 'life', action: { kind: 'equip', id: item.id } });
    assert(q.ok, q.reason);
    for (const auto of [true, false]) {
      const result = api.beginOriginalTrial23(
        {
          floor: 5,
          plan: { auto, form: 'sword', stance: 'A' },
          tape: [{ tick: 5000, input: { type: 'guard' } }],
        },
        q.ticket,
      );
      assert(result.ok, result.reason);
      assert.deepEqual(result.opening.before.enemy, result.opening.after.enemy);
      const brief = ({ result: r, unusedInputs }) => ({
        ticks: r.ticks,
        win: r.won,
        hp: r.hp,
        enemy: r.enemyHp,
        unusedInputs,
      });
      const before = brief(result.before),
        after = brief(result.after);
      rows.push({ seed, auto, old: slots.weapon, id: item.id, before, after });
      assert(api.recheckOriginalTrial23(result.trial, 'before').ok);
      assert(!api.recheckOriginalTrial23(result.trial, 'after').ok);
    }
    api.cancelOriginalAction23(q.ticket);
  }
  const q = api.previewOriginalAction23({
    type: 'life',
    action: { kind: 'rename', id: slots.weapon, name: '听潮' },
  });
  assert(q.ok);
  const trial = api.beginOriginalTrial23(
    { floor: 5, plan: { auto: true, form: 'sword', stance: 'A' } },
    q.ticket,
  );
  assert(trial.ok);
  assert.deepEqual(trial.before.result, trial.after.result);
  const malformed = api.beginOriginalTrial23(
    { floor: 5, plan: trial.encounter.plan, tape: [{ tick: 5000, input: { type: 'aim', x: NaN, y: 0 } }] },
    q.ticket,
  );
  assert.equal(malformed.reason, 'invalid-tape');
  rows.push({ seed, unchanged: true, rejected: malformed.reason });
  assert.equal(writes, 0);
  assert.equal(api.commitOriginalAction23(q.ticket, { deliberate: true }).reason, 'write-not-committed');
  epoch++;
  assert.equal(api.recheckOriginalTrial23(trial.trial, 'before').reason, 'save-changed');
  assert.equal(api.commitOriginalAction23(q.ticket, { deliberate: true }).reason, 'save-changed');
  assert.equal(writes, 1);
  rows.push({ seed, epoch, writes, recheck: api.recheckOriginalTrial23(trial.trial, 'before').reason });
  assert.equal(JSON.stringify(state), copy);
}
console.log(JSON.stringify(rows, null, 2));
assert(rows.some((r) => r.before && !r.before.win && !r.after.win));
assert(
  rows.some(
    (r) =>
      (r.before && r.before.win && (!r.after.win || r.after.ticks > r.before.ticks)) ||
      (r.before && !r.before.win && r.after.enemy > r.before.enemy),
  ),
);
assert(rows.some((r) => r.before && r.before.unusedInputs && r.after.unusedInputs));

assert(rows.some((r) => r.misses?.length));
