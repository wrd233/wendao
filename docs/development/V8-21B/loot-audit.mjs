// Prints fresh observations from synthetic games; never reads a real browser profile.
// Run from the repository root after installing the original lock.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const src = [
  "export { createInitialState } from './src/engine/saveEngine';",
  "export { saveSession } from './src/store/saveSession';",
  "export { useWorldStore as store } from './src/store/worldStore';",
  "export { REALMS } from './src/data/realms';",
  "export { computeDerivedStats } from './src/engine/modifierEngine';",
  "export { advanceTowerAuto } from './src/engine/towerAutoEngine';",
  "export { runInkDuel } from './src/engine/towerInk';",
  "export { readTowerSettlement, readLootReceipt, readOfflineLoot } from './src/engine/lootReceipt';",
  "export { calculateOfflineProgress } from './src/engine/offlineEngine';",
  "export { compareLootLoadouts } from './src/engine/loadoutPreview';",
].join('\n');
const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v),
  removeItem: k => memory.delete(k),
} });
const js = await build({ stdin: { contents: src, resolveDir: root }, write: false, bundle: true,
  format: 'esm', platform: 'node', define: { 'process.env.NODE_ENV': '"production"' } });
const g = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));
const s0 = () => ({ ...g.createInitialState(1700000000000), realmIndex: 4, unlockedSystems: [...g.REALMS[4].unlocksSystems] });
let epoch = 0;
const reset = (patch = {}) => {
  memory.clear();
  g.saveSession.load();
  g.store.setState({ ...s0(), ...patch, saveEpoch: ++epoch, saveStatus: 'ready' });
};
const get = g.store.getState;
const plan = { form: 'sword', stance: 'A', auto: true };
const audit = { baseline: '87c32321d17026593ebbfd51e6aaaccc77696480', fixture: 'synthetic; localStorage = fresh Map',
  firstLeg: {}, frontiers: [], offline: {} };

reset();
let leg;
for (let floor = 1; floor <= 5; floor++) {
  const setup = get().beginInk(plan, floor);
  assert.ok(setup); assert.equal(get().launchInk(setup), true);
  const result = g.runInkDuel(setup);
  const before = get();
  assert.ok(result.won); assert.strictEqual(before.settleInk(setup, result), true);
  const after = get();
  assert.equal(after.saveStatus, 'ready');
  const closed = g.readTowerSettlement(before, after, { floor, won: result.won }, leg);
  assert.ok(closed); leg = closed.leg;
  // Not part of the synchronous fight: a deliberately unrelated edit between bouts.
  g.store.setState({ spiritStones: after.spiritStones + 9876 });
}
const candidates = g.compareLootLoadouts(get(), leg, { floor: 6, plan, saveEpoch: get().saveEpoch }).candidates.map(v => v.id);
assert.deepEqual(leg.newRelicIds, ['relic_silk_sword', 'relic_iron_cleaver']);
assert.deepEqual([...candidates].sort(), [...leg.newRelicIds].sort());
audit.firstLeg = { issuedAndVerifiedVia: 'beginInk/launchInk/runInkDuel/settleInk', injectedUnrelatedStonesEachBout: 9876,
  byFloor: leg.bouts.map(b => ({ floor: b.floor, won: b.won, added: b.receipt.newRelicIds, net: b.receipt.amounts })),
  totals: leg.totals, newRelicIds: leg.newRelicIds, trialCandidates: candidates };

for (const [floor, total] of [[25, 21], [39, 29], [45, 32]]) {
  reset({ bestTowerWave: floor - 1, towerPeakWave: floor - 1 });
  const before = get();
  const auto = { ...before, towerAuto: { ...before.towerAuto, enabled: true } };
  const step = g.advanceTowerAuto(auto, floor % 5 ? 8 : 12, { ...g.computeDerivedStats(auto), swordDamage: 1e10 });
  const idle = g.readLootReceipt(auto, { ...auto, ...step }, { kind: 'background-tower' });
  // Native payout only (controlled high-floor grant), not an assertion that a fresh character won this duel.
  before.recordCombatProgress(floor, { herbs: {}, spiritStones: 7, newCodexIds: [] });
  const after = get(), paid = g.readLootReceipt(before, after, { kind: 'tower', floor, won: true });
  assert.deepEqual(idle.newRelicIds, []); assert.equal(idle.frontier.after, floor);
  assert.equal(after.ownedRelics.length, total); assert.equal(paid.newRelicIds.length, total - 1);
  audit.frontiers.push({ floor, controlledEntryOwned: before.ownedRelics.length,
    nativeGrantOwned: after.ownedRelics.length, nativeGrantNewIds: paid.newRelicIds, background: idle.frontier, backgroundNewIds: idle.newRelicIds });
}

const sleeping = { ...s0(), bestTowerWave: 10, towerPeakWave: 10, imprintedSweepWave: 10, sweepRelicPity: 100 };
sleeping.towerAuto.enabled = false;
const away = g.readOfflineLoot(sleeping, g.calculateOfflineProgress(sleeping, 600, () => .04));
assert.equal(away.production.sweep.relicIds.length, 1);
assert.deepEqual(away.receipt.newRelicIds, away.production.sweep.relicIds);
audit.offline = { elapsedSec: 600, rng: 0.04, sweepPityAtStart: 100, sweep: away.production.sweep,
  net: away.receipt.amounts, newRelicIds: away.receipt.newRelicIds, boxesAdded: away.receipt.curated.added };
console.log(JSON.stringify(audit, null, 2));
