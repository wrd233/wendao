// Isolated native Store and exact primary bytes. No browser profile or private save.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const T = 1798471800000, wood = 'relic_wooden_sword';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const [mode = '--run', target, filename] = process.argv.slice(2);
const absolute = value => { assert(path.isAbsolute(value ?? ''), 'external absolute path required'); return value; };
function check(row, baseline = false) {
  assert.equal(row.before.weapon, wood, 'equip.open.weapon');
  assert.equal(row.attempt.result, baseline, 'equip.failed.action-result');
  assert.equal(row.attempt.bytes, row.before.bytes, 'equip.failed.primary-bytes');
  assert.equal(row.attempt.diskWeapon, wood, 'equip.failed.disk-weapon');
  assert.equal(row.attempt.weapon, baseline ? null : wood, 'equip.failed.memory-weapon');
  assert.equal(row.attempt.status, 'unavailable', 'equip.failed.status');
  assert(row.emitted.length > 0, 'equip.failed.subscriber-was-exercised');
  assert.equal(row.emitted.some(x => x.weapon !== wood), baseline, 'equip.failed.subscriber-publication');
  assert.equal(row.recovered.diskWeapon, baseline ? null : wood, 'equip.saveNow.no-deferred-equip');
  assert.deepEqual(row.recovered.wallet, row.before.wallet, 'equip.recovery.wallet');
  assert.equal(row.retry.result, true, 'equip.retry.confirmed');
  assert.equal(row.retry.diskWeapon, null, 'equip.retry.disk-weapon');
  assert.equal(row.retry.writes, 1, 'equip.retry.exactly-once-write');
}
if (mode === '--check' || mode === '--negative') {
  const report = JSON.parse(await readFile(absolute(target), 'utf8'));
  if (mode === '--negative') report.attempt.weapon = null;
  check(report);
} else {
  assert(['--run', '--baseline'].includes(mode), 'unknown equipment-audit mode');
  const root = target ? absolute(target) : process.cwd();
  const { build } = createRequire(pathToFileURL(path.join(root,'package.json')))('esbuild');
  const r = await build({ write: false, bundle: true, platform: 'node', format: 'esm', target: 'node24',
    define: { 'import.meta.env.DEV': 'false' }, stdin: { resolveDir: root, contents: `
      export {useGameStore as store} from './src/store/useGameStore';
      export {saveSession} from './src/store/saveSession';
      export {createInitialState,serializeSave,SAVE_KEY} from './src/engine/saveEngine';
      export {seededRandom} from './src/utils/random';
    ` } });
  const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64'));
  Date.now = () => T;
  Math.random = m.seededRandom(17);
  const main = m.SAVE_KEY, disk = new Map();
  let full = false, writes = 0;
  const localStorage = { getItem: k => disk.get(k) ?? null,
    setItem(k, v) {
      if (k === main && full) throw Error('test quota');
      if (k === main) writes++;
      disk.set(k, v);
    }, removeItem: k => disk.delete(k) };
  globalThis.window = { localStorage };
  globalThis.localStorage = localStorage;
  disk.set(main,m.serializeSave(m.createInitialState(T,m.seededRandom(17)),T));
  const get=m.store.getState;
  m.store.setState({ ...m.saveSession.load().state, saveEpoch: 33, saveStatus:'ready', soundEnabled:false });
  const snap=() => {
    const state=get(), bytes=disk.get(main);
    return {status:state.saveStatus,weapon:state.equippedBySlot.weapon,original:state.relicLifetime?.slots.weapon??null,
      diskWeapon:JSON.parse(bytes).equippedBySlot.weapon,bytes:hash(bytes),wallet:[state.spiritStones,state.relicEssence]};
  };
  const before=snap(),emitted=[],stop=m.store.subscribe(()=>emitted.push(snap()));
  full=true;
  const attempt={result:get().equipRelicSlot('weapon',null),...snap()};
  stop();
  full=false;
  get().saveNow();
  const recovered=snap(), already=writes;
  const retry={result:get().equipRelicSlot('weapon',null),...snap(),writes:writes-already};
  const report={schema:1,mode,before,attempt,emitted,recovered,retry};
  check(report,mode==='--baseline');
  if (filename) await writeFile(absolute(filename),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report));
}
