// Validate recorded screenshots without running a browser or rewriting evidence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

const load = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const records = [];
for (const phase of ['baseline', 'round1', 'final']) {
  const dir = new URL('screens/' + phase + '/', import.meta.url);
  const docs = [await load('browser-' + phase + '.json')];
  if (phase !== 'baseline') docs.push(await load('browser-' + phase + '-deep.json'));
  const totals = { phase, screens: 0, gestures: 0, tested: 0, hit: 0, outsideScroll: 0, minTouch: 1000 };
  const names = new Set();
  for (const doc of docs) {
    assert.equal(doc.phase, phase);
    assert.equal(doc.html, docs[0].html);
    assert.equal(doc.assets, docs[0].assets);
    assert.equal(doc.completed, true);
    assert.deepEqual(doc.errors, []);
    const groups = [doc.profiles];
    if (phase !== 'baseline' && !doc.deep) groups.push(doc.skippedInvite);
    for (const group of groups) {
      assert.deepEqual(group.map(p => p.label).sort(), ['desktop', 'phone']);
      for (const p of group) {
        assert(p.screens.length);
        totals.gestures += p.gestures;
        for (const s of p.screens) {
          assert(!names.has(s.name) && /^(desktop|phone)-[a-z0-9-]+\.jpg$/.test(s.name));
          names.add(s.name);
          const data = await readFile(new URL(s.name, dir));
          assert.equal(createHash('sha256').update(data).digest('hex'), s.sha256, s.name);
          assert.deepEqual(s.size, p.label === 'phone' ? [390, 844] : [1280, 800]);
          if (phase === 'final') {
            assert(!s.bad, s.name);
            assert.equal(s.hits, s.checked, s.name);
          }
          totals.tested += s.checked;
          totals.hit += s.hits;
          totals.outsideScroll += s.offScroll || 0;
          if (p.input === 'touch' && s.min != null) totals.minTouch = Math.min(totals.minTouch, s.min);
        }
      }
    }
  }
  assert.deepEqual((await readdir(dir)).sort(), [...names].sort());
  totals.screens = names.size;
  if (phase === 'final') assert(totals.minTouch >= 44 && totals.minTouch < 1000);
  records.push(totals);
}
console.log(JSON.stringify(records, null, 2));
