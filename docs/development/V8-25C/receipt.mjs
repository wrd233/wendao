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
const raw = fs.readFileSync(root + '/sword.v21.json', 'utf8');
let state = parseSave(raw, JSON.parse(raw).lastSavedAt);
let epoch = 1,
  refuse = true,
  writes = 0;
const api = createOriginalApi23(
  () => state,
  () => false,
);
state = {
  ...state,
  get saveEpoch() {
    return epoch;
  },
  saveStatus: 'ready',
  chronicleAction(fn) {
    if (refuse) return false;
    const patch = fn(state);
    if (!patch) return false;
    Object.assign(state, patch);
    writes++;
    return true;
  },
};
const objectId = api.listOriginals23().slots.weapon;
const quote = () => api.previewOriginalAction23({ type: 'growth', action: { kind: 'enhance', objectId } });
const pay = (q) => api.commitOriginalAction23(q.ticket, { deliberate: true });
const debit = (q) => api.readOriginalDebit24(q.ticket);
const rejected = quote();
assert(rejected.ok, rejected.reason);
const fail = pay(rejected);
assert.equal(fail.ok, false);
assert.equal(debit(rejected), null);
const stale = quote();
epoch++;
refuse = false;
assert.equal(pay(stale).ok, false);
assert.equal(writes, 0);
const q = quote();
assert(pay(q).ok);
const change = debit(q);
assert.equal(change.objectId, objectId);
assert.equal(change.changes.find((r) => r.resource === 'stones').change, -12);
assert.equal(debit({ ...q, ticket: { ...q.ticket } }), null);
assert.equal(pay(q).duplicate, true);
assert.equal(writes, 1);
epoch++;
assert.equal(debit(q), null);
console.log(JSON.stringify({ fail, change, writes }));
