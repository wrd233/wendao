import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { archive } from './archive.mjs';
import { behavior } from './behavior.mjs';
import { START, withEngine } from './engine.mjs';
import { sha } from './snapshot.mjs';

// One invocation = one isolated Node process with its own stores, clock and cache.
function compare(expected, actual, field = '') {
  if (expected === actual) return;
  if (typeof expected === 'number' && typeof actual === 'number' &&
      !Number.isInteger(expected) && !Number.isInteger(actual) && Math.abs(expected - actual) <= 1e-8) return;
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object' &&
      Array.isArray(expected) === Array.isArray(actual)) {
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      compare(expected[key], actual[key], field ? field + '.' + key : key);
    }
    return;
  }
  const hint = value => String(JSON.stringify(value)).slice(0, 150);
  throw new Error('Mismatch ' + field + ': expected ' + hint(expected) + ', observed ' + hint(actual));
}

const [mode, dir, expectedFile, inventoryFile] = process.argv.slice(2);
const read = path => readFileSync(path, 'utf8');
const write = (name, bytes) => writeFileSync(join(dir, name), bytes, { flag: 'wx' });
const json = data => JSON.stringify(data, (key, value) => {
  if (typeof value === 'number') assert(Number.isFinite(value), 'Non-finite numeric result: ' + key);
  return value;
}, 2) + '\n';

async function sample(get) {
  const actual = await behavior(get);
  const { summary, inventory, fixtures, raw } = await archive(get, dir);
  assert.equal(fixtures['entrusted-v21.json'], raw);
  const bytes = json({ behavior: actual, archive: summary });
  compare(JSON.parse(read(expectedFile)), JSON.parse(bytes));
  const expectedRows = read(inventoryFile).replaceAll('\r\n', '\n').split('\n');
  const rows = inventory.split('\n');
  for (let i = 0; i < Math.max(expectedRows.length, rows.length); i++) {
    compare(expectedRows[i], rows[i], 'keys.csv:' + (i + 1));
  }
  write('cases.json', bytes);
  write('keys.csv', inventory);
  mkdirSync(join(dir, 'fixtures'));
  for (const [name, value] of Object.entries(fixtures)) {
    assert.match(name, /^[a-z0-9-]+\.(json|txt)$/);
    write('fixtures/' + name, value);
  }
}

async function restart(get) {
  const codec = await get('engine/saveEngine');
  const raw = read(join(dir, 'fixtures/entrusted-v21.json'));
  const evidence = JSON.parse(read(join(dir, 'cases.json'))).archive;
  assert.equal(sha(raw), evidence.rollback.hashBefore);
  const s = codec.parseSave(raw, START);
  assert(s);
  const id = evidence.id;
  assert.equal(s.lastSavedAt, START);
  assert.equal(s.ownedRelics.filter(k => k === id).length, 1);
  assert.equal(s.sectTeaching[1].relicId, id);
  assert.equal(s.sect.disciples.find(d => d.id === 1)?.name, '问叶');
  assert(!s.equippedRelics.includes(id) && !s.inheritedRelicIds.includes(id) && s.epochInheritance?.id !== id);
  assert.equal(s.spiritStones, evidence.states.entrusted.stones);
  assert.equal(codec.serializeSave(s, START), raw);
  write('restart.json', json({ sha256: sha(raw), schema: s.schemaVersion, stones: s.spiritStones,
    id, disciple: s.sect.disciples[0].name, readAfterRestart: true, byteIdentical: true }));
}

assert(['sample', 'restart'].includes(mode));
await withEngine(process.cwd(), mode === 'sample' ? sample : restart);
