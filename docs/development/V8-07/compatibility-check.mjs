/**
 * Differential checks against the unmodified engine. No player files involved.
 * node docs/development/V8-07/compatibility-check.mjs BASE_DIR CANDIDATE_DIR
 */
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';

const roots = process.argv.slice(2).map(p => realpathSync(p));
assert.equal(roots.length, 2, 'Pass baseline and candidate source roots');
const protectedFiles = [
  'package.json', 'package-lock.json', 'vite.config.ts', 'index.html', 'src/mount.tsx', 'src/App.tsx',
  'src/types/game.ts', 'src/components/layout/prefetch.ts', 'src/components/hub/HubMountain.tsx',
  'src/engine/historicalSave.ts', 'src/engine/saveEngine.ts', 'src/engine/towerSuppression.ts',
  'src/store/saveSession.ts', 'src/store/worldStore.ts', 'src/store/useGameStore.ts',
];
for (const file of protectedFiles) {
  const [a, b] = roots.map(root => readFileSync(join(root, file)));
  assert(a.equals(b), file);
}
const results = { protectedFiles, histories: 0, accepted: 0, fullHistories: 0, invalid: 0, malformed: 0,
  saveChecks: 0, gateCombinations: 0, readingChecks: 0, memoryChecks: 0, grantChecks: 0,
  mutationChecks: 0, surveyChecks: 0, claims: 0, refused: 0 };
const services = [];
async function engine(root, overlay) {
  const server = await createServer({ root, configFile: false, logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom' });
  services.push(server);
  const api = {};
  for (const path of ['towerClues', 'towerInkState', 'towerSuppression', 'saveEngine', ...(overlay ? ['exploration/index', 'exploration/chronicle', 'chronicle/biography', 'chronicle/tiandaoExport',
      'prestigeEngine', 'ghostMarketEngine'] : [])]) {
    Object.assign(api, await server.ssrLoadModule('/src/engine/' + path + '.ts'));
  }
  return api;
}

try {
  const old = await engine(roots[0], false);
  const next = await engine(roots[1], true);
  const steps = old.TOWER_DISCOVERIES;
  assert.deepEqual(steps, ['stele', 'pool', 'plum', 'echo', 'root', 'frost', 'return']);
  assert.deepEqual(next.TOWER_DISCOVERIES, steps);
  assert.deepEqual(next.POOL_READINGS, old.POOL_READINGS);
  const now = 1770000000000;
  const base = old.createInitialState(now);
  const spots = steps.slice(0, 3);
  function checkSave(s) {
    const raw = old.serializeSave(s, now);
    for (const schemaVersion of [20, 21]) {
      const input = { ...JSON.parse(raw), schemaVersion };
      if (schemaVersion === 20) {
        for (const key of ['crossRealmRecords', 'swordGrimoire', 'equippedGrimoire', 'tamedSwordSpirits',
          'boundSwordSpirits', 'swordBreakerStance', 'swordTrials', 'legacyV20Privileges']) delete input[key];
      }
      const fixture = JSON.stringify(input);
      const a = old.parseSave(fixture, now), b = next.parseSave(fixture, now);
      assert(a && b);
      assert.deepEqual(b, a);
      assert.equal(next.serializeSave(b, now), old.serializeSave(a, now));
      assert.deepEqual(next.parseSave(next.serializeSave(b, now), now), old.parseSave(old.serializeSave(a, now), now));
      results.saveChecks++;
    }
  }
  checkSave({ ...base, towerInk: undefined });
  for (const x of [null, {}, 'pool', ['pool', 'pool'], ['unknown'], [...steps, 'pool'], [null], [{}]]) {
    assert.equal(old.validPoolHistory(x), false);
    assert.equal(next.validPoolHistory(x), false);
    results.malformed++;
  }
  function visit(path) {
    const accepted = old.validPoolHistory(path);
    const towerInk = { ...base.towerInk, discoveries: path };
    results.histories++;
    assert.equal(next.validPoolHistory(path), accepted);
    assert.equal(!!next.readSavedTower(towerInk, 0), accepted);
    if (!accepted) { results.invalid++; return; }
    results.accepted++;
    if (path.length === steps.length) results.fullHistories++;
    assert.deepEqual(next.initialTowerInk(towerInk), old.initialTowerInk(towerInk));
    // Regress to the original realm and floor: prior discoveries still survive.
    checkSave({ ...base, towerInk, reincarnationCount: 1, towerPeakWave: 50 });
    for (let flags = 0; flags < 32; flags++) {
      const wave = (flags & 1) ? 5 : 0;
      const s = { ...base, towerInk, bestTowerWave: wave, towerPeakWave: (flags & 2) ? 10 : wave,
        realmIndex: (flags & 4) ? 2 : 0, daoTiers: {
          alchemy_sage: (flags & 8) ? 1 : 0, gear_soul: (flags & 16) ? 1 : 0,
        } };
      const before = JSON.stringify(s.towerInk);
      const a = old.poolWitness(s), b = next.poolWitness(s);
      assert.deepEqual(b, a);
      results.gateCombinations++;
      const view = next.explorationView(s, 'pool');
      for (const [i, spot] of spots.entries()) {
        assert.equal(next.poolReading(b, spot), old.poolReading(a, spot));
        assert.equal(view.spots[i].clue, old.poolReading(a, spot));
        results.readingChecks++;
      }
      for (const clue of steps) {
        const spot = spots.indexOf(old.POOL_READINGS[clue].spot);
        assert.equal(next.earlierReading(b, clue), old.earlierReading(a, clue));
        results.memoryChecks++;
        const expected = old.applyTowerClue(s, clue);
        const action = { type: 'see', id: 'pool', spot, clue };
        assert.deepEqual(next.applyTowerClue(s, clue), expected);
        results.grantChecks++;
        assert.deepEqual(next.applyExploration(s, action), expected);
        results.surveyChecks++;
        if (expected) {
          const after = { ...s, ...expected };
          assert.equal(next.applyExploration(after, action), null);
          results.claims++;
        } else results.refused++;
      }
      assert.equal(JSON.stringify(s.towerInk), before);
      results.mutationChecks++;
    }
  }
  function enumerate(path, available) {
    visit(path);
    for (const id of available) enumerate([...path, id], available.filter(x => x !== id));
  }
  enumerate([], steps);
  assert.equal(results.histories, 13700);

  // The chapter order is fixed here, but the ten actual choices vary freely.
  // Hit the new engine, old save codec and old reset routine, not a mock store.
  const cast = { ...base, realmIndex: 6, bestTowerWave: 50, towerPeakWave: 50, towerRewardWave: 50,
    lifeDoctrine: 'sword', unlockedSystems: [...base.unlockedSystems, 'market', 'prestige'],
    daoTiers: { gear_soul: 2, alchemy_sage: 1, cave_world: 1 } };
  cast.everDaoTiers = { ...cast.daoTiers };
  const session = next.marketSession(cast, now);
  Object.assign(cast, next.resolveGhost(cast, { kind: 'open', session }, now));
  Object.assign(cast, next.resolveGhost(cast, { kind: 'inspect', session, index: 0 }, now));
  assert.equal(cast.bazaar.ghost.deals[0].inspected, true);
  const ids = ['pool', 'tomb', 'kiln', 'ferry', 'star'];
  const tokens = new Set();
  for (const id of ids) {
    for (const spot of [0, 1, 2]) {
      const clue = id === 'pool' ? spots[spot] : undefined;
      const patch = next.applyExploration(cast, { type: 'see', id, spot, clue });
      assert(patch);
      Object.assign(cast, patch);
    }
  }
  results.routes = 0;
  results.postRebirthChecks = 0;
  for (let route = 0; route < 1024; route++) {
    let current = structuredClone(cast);
    let i = 0;
    for (const id of ids) {
      for (const act of ['core', 'deep']) {
        const view = next.explorationView(current, id);
        assert.equal(view.ready, act);
        const choice = (route >> i++) & 1;
        const action = { type: 'choose', id, act, choice, witness: view.witness };
        const patch = next.applyExploration(current, action);
        assert(patch);
        assert.deepEqual(Object.keys(patch), ['towerInk']);
        current = { ...current, ...patch };
        assert.equal(next.applyExploration(current, { ...action, choice: 1 - choice }), null);
      }
    }
    const entries = next.explorationEntries(current);
    assert.equal(entries.length, 10);
    entries.forEach((item, k) => {
      assert.equal(item.choice, (route >> k) & 1);
      assert.equal(item.id, ids[Math.floor(k / 2)]);
      assert.equal(item.act, k % 2 ? 'deep' : 'core');
      tokens.add(item.token);
    });
    const saved = next.parseSave(next.serializeSave(current, now), now);
    assert(next.validExploration(saved));
    assert.deepEqual(next.explorationEntries(saved), entries);
    const born = next.resetMortalLife(saved, next.createInitialState(now), null, 0);
    const reopened = next.parseSave(next.serializeSave(born, now), now);
    assert.equal(reopened.reincarnationCount, 1);
    assert.equal(reopened.bestTowerWave, 0);
    assert(next.validExploration(reopened));
    assert.deepEqual(next.explorationEntries(reopened), entries);
    for (const id of ids) {
      const view = next.explorationView(reopened, id);
      assert(view.unlocked && !view.active && view.core && view.deep && !view.ready);
      results.postRebirthChecks++;
    }
    const book = next.openBook(reopened);
    const draft = next.exportTiandao(reopened);
    assert.deepEqual(draft.exploration, entries);
    for (const item of entries) {
      const sameTime = e => e.life === item.life && e.year === item.year;
      assert.equal(book.lands.filter(e => sameTime(e) && e.title === item.title && e.text === item.text).length, 1, item.text);
      assert.equal(book.objects.filter(e => sameTime(e) && e.title === item.token).length, 1, item.token);
    }
    results.routes++;
  }
  results.tokens = tokens.size;
  assert.equal(results.tokens, 20);
  // Vary where the journey begins. Dispatch a genuine patrol before making
  // each choice. The old engine has no new scrolls and is the control group.
  const floors = { pool: 5, tomb: 15, kiln: 25, ferry: 35, star: 50 };
  const withoutScrolls = ({ scrolls, ...tower }) => tower;
  results.crossLifeOrders = 0;
  results.patrolChecks = 0;
  function travel(order) {
    let current = structuredClone(cast);
    let control = { ...current, towerInk: withoutScrolls(current.towerInk) };
    for (const [i, id] of order.entries()) {
      current.towerInk = next.dispatchSuppression(current, floors[id]);
      control.towerInk = old.dispatchSuppression(control, floors[id]);
      assert(current.towerInk && control.towerInk);
      for (const seconds of [299.5, 0.5, 603.25]) {
        Object.assign(current, next.advanceSuppression(current, seconds));
        Object.assign(control, old.advanceSuppression(control, seconds));
        if (seconds === 299.5) {
          const { witness } = next.explorationView(current, id);
          assert.deepEqual(witness.earlier, Object.fromEntries(order.slice(0, i).map((v, k) => [v, k % 2])));
          const patch = next.applyExploration(current, { type: 'choose', id, act: 'core', choice: i % 2, witness });
          assert(patch);
          Object.assign(current, patch);
        }
        assert.deepEqual(withoutScrolls(current.towerInk), control.towerInk);
        for (const key of ['herbs', 'spiritStones', 'daoEssence', 'discoveredCodex']) {
          assert.deepEqual(current[key], control[key], key);
        }
        results.patrolChecks++;
      }
    }
    const before = next.explorationEntries(current);
    assert.deepEqual(before.map(e => e.id), order);
    const born = next.resetMortalLife(current, next.createInitialState(now), null, 0);
    // Simulate progression in life 2, not the time or rewards to reach it.
    const again = { ...born, pendingDestinyChoices: [], realmIndex: 6, bestTowerWave: 50, daoTiers: cast.daoTiers };
    for (const id of [...order].reverse()) {
      const { witness, ready } = next.explorationView(again, id);
      assert.equal(ready, 'deep');
      assert.equal(witness.life, 2);
      const patch = next.applyExploration(again, { type: 'choose', id, act: 'deep', choice: 1, witness });
      assert(patch);
      Object.assign(again, patch);
    }
    const reopened = next.parseSave(next.serializeSave(again, now), now);
    const all = next.explorationEntries(reopened);
    assert.deepEqual(all.slice(0, 5), before);
    assert.deepEqual(all.slice(5).map(e => [e.id, e.life]), [...order].reverse().map(id => [id, 2]));
    assert.deepEqual(next.exportTiandao(reopened).exploration, all);
    results.crossLifeOrders++;
  }
  function permute(chosen, remaining) {
    if (!remaining.length) travel(chosen);
    for (const id of remaining) permute([...chosen, id], remaining.filter(x => x !== id));
  }
  permute([], ids);
  assert.equal(results.crossLifeOrders, 120);
  assert.equal(results.patrolChecks, 1800);
  // Keep each core before its own return, but let all ten chapters interleave.
  // Count prefixes once. Choice combinations were traversed separately above.
  results.chapterPrefixes = 0;
  results.chapterOrders = 0;
  function weave(state, stages, earlier, depth) {
    results.chapterPrefixes++;
    if (depth === 10) { results.chapterOrders++; return; }
    const { witness } = next.explorationView(state, 'pool');
    assert.deepEqual(witness.earlier, earlier);
    for (const [k, id] of ids.entries()) {
      const at = stages[k];
      if (at === 2) continue;
      const choice = (depth + k) % 2;
      const act = at === 0 ? 'core' : 'deep';
      const patch = next.applyExploration(state, { type: 'choose', id, act, choice, witness });
      assert(patch);
      const entries = patch.towerInk.scrolls.memories;
      assert.equal(entries.length, depth + 1);
      assert.equal(entries.at(-1).id, id);
      assert.equal(entries.at(-1).act, act);
      const after = stages.slice();
      after[k]++;
      weave({ ...state, ...patch }, after, at ? earlier : { ...earlier, [id]: choice }, depth + 1);
    }
  }
  weave(cast, ids.map(() => 0), {}, 0);
  assert.equal(results.chapterPrefixes, 326011);
  assert.equal(results.chapterOrders, 113400); // 10! / 2^5
  console.log(JSON.stringify({ node: process.version, ...results }, null, 2));
} finally { for (const instance of services) await instance.close(); }
