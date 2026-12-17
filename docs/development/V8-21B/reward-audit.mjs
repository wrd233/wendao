// Re-read the production pool and resolver, reproduce the supplied research archive byte-for-byte.
// No app-server, persistent save, RNG override or extra npm dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const src = [
  "export { createInitialState } from './src/engine/saveEngine';",
  "export { seededRandom } from './src/utils/random';",
  "export { CURATED_OPTION_MAP, queueCuratedPick, resolveCuratedPick } from './src/engine/curatedPickEngine';",
  "export { previewCuratedOption, previewArenaVictory, arenaVictoryReceipt } from './src/engine/treasurePreview';",
  "export { recordMasterVictory } from './src/engine/arenaRules';",
  "export { RELICS } from './src/data/relicsAndTechniques';",
].join('\n');
const { outputFiles } = await build({ stdin: { contents: src, resolveDir: root }, write: false, bundle: true, format: 'esm', platform: 'node' });
const e = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const s0 = e.createInitialState(1700000000000);
const fixture = JSON.parse(readFileSync(new URL('./fixtures/golden-input.json', import.meta.url), 'utf8'));
const s = { ...s0, ...fixture, bazaar: { ...s0.bazaar, ...fixture.bazaar } };
assert.equal(s.ownedRelics.length, 26);
const keys = Object.keys(e.CURATED_OPTION_MAP);
const index = new Map(keys.map((k, i) => [k, i]));
const seedRoot = 0x82512841, boxCount = 12000;
function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return (x ^ (x >>> 15)) >>> 0;
}
const awards = [], original = [];
let wearableBoxes = 0, newWearableBoxes = 0, wearableOptions = 0, newWearableOptions = 0;
const ids = new Set(), cache = new Map();
for (let i = 0; i < boxCount; i++) {
  const rng = e.seededRandom(mix(seedRoot + i));
  const head = e.queueCuratedPick(s, 'sword', rng).pendingCuratedPick;
  assert.equal(new Set(head.optionIds).size, 3);
  const views = head.optionIds.map(id => {
    if (!cache.has(id)) {
      const open = { ...s, pendingCuratedPick: head };
      const projected = e.previewCuratedOption(open, id);
      const actual = { ...open, ...e.resolveCuratedPick(open, id, () => { throw Error('unexpected draw'); }) };
      assert.equal(projected.resources.heavenShards, actual.gacha.heavenShards - open.gacha.heavenShards);
      assert.equal(projected.resources.relicEssence, actual.relicEssence - open.relicEssence);
      if (projected.kind === 'relic') {
        ids.add(projected.targetId);
        assert.equal(projected.equipmentGrant.toStar, actual.relicStars[projected.targetId]);
      }
      cache.set(id, projected);
    }
    return cache.get(id);
  });
  const wear = v => v.kind === 'relic' && v.availabilityIfClaimed.equip.native.canEquip;
  const newWear = v => wear(v) && v.equipmentGrant.isNew;
  wearableBoxes += Number(views.some(wear));
  newWearableBoxes += Number(views.some(newWear));
  wearableOptions += views.filter(wear).length;
  newWearableOptions += views.filter(newWear).length;
  // Research-only fourth byte: reproduce the supplied deterministic preference,
  // not a recommendation or rank for a real player; ties pick the leftmost.
  const rank = v => {
    const duplicate = v.equipmentGrant ? !v.equipmentGrant.isNew : v.stockBefore > 0;
    return (newWear(v) ? 100 : 0) + (wear(v) && duplicate && v.equipmentGrant.fromStar < 5 ? 70 : 0) +
      (duplicate ? 0 : 25) + (v.rarity === 'mythic' ? 8 : 0) + (v.archetype === 'sword' ? 1 : 0);
  };
  const chosen = views.reduce((a, b) => rank(a) >= rank(b) ? a : b);
  const codes = head.optionIds.map(id => index.get(id));
  awards.push(...codes); original.push(...codes, index.get(chosen.optionId));
}
const pool = Object.values(e.CURATED_OPTION_MAP);
const candidateOnlySHA256 = hash(Uint8Array.from(awards));
const fullResearchStreamSHA256 = hash(Uint8Array.from(original));
assert.equal(candidateOnlySHA256, 'aff268c533c4826364b6f6dbb0e61570d41a5b2f8ccd644b7bfc9129c1cb8610');
assert.equal(fullResearchStreamSHA256, '520c9de97d647e7ed87197125b9e4174da2c0dd43cc649a52c5b3d36a1d33f93');
assert.deepEqual([e.RELICS.length, pool.filter(x => x.kind === 'relic').length, ids.size], [49, 37, 32]);
assert.deepEqual([wearableOptions, newWearableOptions, wearableBoxes, newWearableBoxes], [16271, 4966, 10230, 4464]);

// Inventory counterexample, not a simulated guarantee: own every eligible relic at max star.
// Use the real paid wins/claims 1..5. Even five consecutive full rewards need not yield a new wearable.
const owned = { ...s, ownedRelics: e.RELICS.map(r => r.id), historicalRelics: e.RELICS.map(r => r.id),
  relicStars: Object.fromEntries(e.RELICS.map(r => [r.id, 5])) };
const masters = ['lu_qingsong', 'tang_luoyi', 'shi_wulei', 'gu_yinpo', 'mo_xuanji'];
const five = [];
let life = owned;
for (const [i, masterId] of masters.entries()) {
  const fc = e.previewArenaVictory(life, masterId);
  const after = { ...life, ...e.recordMasterVictory(life, masterId, e.seededRandom(i + 808)) };
  const verified = e.arenaVictoryReceipt(life, after, masterId);
  assert.equal(verified.newBox.position, 'head');
  assert.deepEqual(verified.credited.resources, fc.fixed.resources);
  const views = after.pendingCuratedPick.optionIds.map(id => e.previewCuratedOption(after, id));
  assert.ok(views.every(v => !v.newAndWearable));
  five.push({ masterId, ids: after.pendingCuratedPick.optionIds, newWearable: views.filter(v => v.newAndWearable).length });
  life = { ...after, ...e.resolveCuratedPick(after, after.pendingCuratedPick.optionIds[0], e.seededRandom(i + 1)) };
}
console.log(JSON.stringify({ base: '87c32321d17026593ebbfd51e6aaaccc77696480', seedRoot, boxCount,
  samples: { initialRelics: s.ownedRelics.length, distinctOfferedRelics: ids.size, distinctOfferedAllKinds: cache.size,
    fullCatalogueRelics: e.RELICS.length, globalCandidateRelics: pool.filter(x => x.kind === 'relic').length, globalOptions: keys.length,
    wearableBoxes, newWearableBoxes, wearableOptions, newWearableOptions },
  candidateOnlySHA256, fullResearchStreamSHA256, fiveWinsWithSaturatedInventory: five }, null, 2));
