// Native Store in an isolated Node process. Browser evidence is kept separately.
// No fixture adds items or progress; the only failing I/O is deliberate on a test disk.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { build } from 'esbuild';

const arg = process.argv.slice(2);
const baseControl = arg.includes('--baseline');
const bad = arg.includes('--negative');
const p = arg.indexOf('--out');
if (p >= 0) assert(isAbsolute(arg[p + 1] ?? ''), 'external absolute output file required');
const bundle = await build({ write: false, bundle: true, platform: 'node', format: 'esm', target: 'node24',
  define: { 'import.meta.env.DEV': 'false' }, stdin: { resolveDir: process.cwd(), contents: `
    export { useWorldStore } from './src/store/worldStore';
    export { saveSession } from './src/store/saveSession';
    export { createInitialState, serializeSave, parseSave, SAVE_KEY } from './src/engine/saveEngine';
    export { seededRandom } from './src/utils/random';
    export { runInkDuel } from './src/engine/towerInk';
    export { readGrowthBattle } from './src/engine/natalCraft/growth/battle';
    export { previewLoadout, equipDecision } from './src/engine/loadoutPreview';
  ` } });
const e = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const day = 1798471800000;
Date.now = () => day;
Math.random = e.seededRandom(17);
const disk = new Map();
let diskFull = false;
const localStorage = { getItem: k => disk.get(k) ?? null,
  setItem(k,v) { if (k === e.SAVE_KEY && diskFull) throw Error('fixture disk full'); disk.set(k,v); } };
globalThis.window = { localStorage };
globalThis.localStorage = localStorage;
const hash = x => createHash('sha256').update(x).digest('hex');
const initial = e.createInitialState(day, e.seededRandom(17));
const seeded = e.serializeSave(initial,day);
disk.set(e.SAVE_KEY,seeded);
e.saveSession.load();
e.useWorldStore.setState({ ...initial, saveStatus:'ready', saveEpoch:78, soundEnabled:false });
const get = e.useWorldStore.getState, plan = {form:'sword',stance:'A',auto:true};
const saved = () => disk.get(e.SAVE_KEY);
const branch = [];
function duel(floor) {
  const s=get(), t=s.beginInk(plan,floor);
  assert(t && s.launchInk(t));
  const result=e.runInkDuel(t);
  assert.equal(get().settleInk(t,{...result,ticks:result.ticks+1}),false);
  assert(get().settleInk(t,result));
  assert.equal(get().settleInk(t,result),false);
  branch.push({floor,win:result.won,lastHit:result.lastHit,ticks:result.ticks,
    physical: t.living?.map(x=>x.objectId)??[], after:digest()});
  return result;
}
function summary(s) {
  return {weapon:s.equippedBySlot.weapon, original:s.relicLifetime?.slots.weapon??null,
    bouts:s.towerInk.bouts, people:e.readGrowthBattle(s).carriers.map(o=>o.id),
    uses:Object.fromEntries((s.relicLifetime?.items??[]).map(({id,used,source})=>[id,{used,source}]))};
}
const digest=()=>hash(saved());
const choose = (id,decision) => {
  const s=get(), q=e.previewLoadout(s,{kind:'owned',id},{floor:5,plan,saveEpoch:s.saveEpoch});
  assert(q.status==='ready'&&q.action, 'only offered gear can be confirmed');
  return e.equipDecision(q.action,get)(decision);
};
for(const f of [1,2,3,4,5])assert(duel(f).won);
const pre=summary(get()), silk='relic_silk_sword', wood='relic_wooden_sword';
const oldId=pre.original;
assert.equal(oldId,'old:'+wood);
const newId=get().relicLifetime.items.find(x=>x.species===silk).id;
assert.match(pre.uses[newId].source,/^tower:4:/);
const owned = get().ownedRelics.slice(), stars = { ...get().relicStars };
const beforeSave=digest();
assert.equal(choose(silk,'cancel'),'cancel');
assert.equal(digest(),beforeSave);
assert.equal(choose(silk,'confirm'),'equipped');
const equipped=summary(get());
const actual=duel(5);
assert(actual.lastHit && actual.won);
const repeat=summary(get()), durable=e.parseSave(saved(),day);
assert(durable);
assert.deepEqual(get().ownedRelics,owned);
assert.deepEqual(get().relicStars,stars);
const cold=summary(durable), ownReceipt = bad ? oldId : newId;
if(baseControl) {
  assert.equal(equipped.original,oldId);
  assert.equal(repeat.uses[newId].used,pre.uses[newId].used);
  assert.equal(cold.original,newId);
} else {
  assert.equal(equipped.original,newId,'original-seat-mismatch-before-first-reload');
  assert.equal(equipped.weapon,silk);
  assert(equipped.people.includes(newId));
  assert.equal(repeat.uses[oldId].used,pre.uses[oldId].used);
  assert.equal(repeat.uses[ownReceipt].used,pre.uses[ownReceipt].used+1,'wrong-participating-original');
  assert.deepEqual(cold,repeat);
  const beforeFailed=digest();
  diskFull=true;
  const refused=choose(wood,'confirm');
  assert(['save-unconfirmed','store-rejected'].includes(refused),'failed write reported successful equipment');
  assert.equal(digest(),beforeFailed);
  assert.equal(get().beginInk(plan,5),null);
  assert.equal(summary(e.parseSave(saved(),day)).original,newId);
}
const report={mode:baseControl?'exact-common-base-reproduction':'candidate',seed:17,scope:'native Store; fresh initialization; no inserted progress; not a GUI run',
  opening:hash(seeded),oldId,newId,pre,equipped,repeat,cold,branch};
if(p>=0)await writeFile(arg[p+1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({mode:report.mode,oldId,newId,equipped:equipped.original,afterReload:cold.original,usesBefore:pre.uses[newId].used,usesAfter:repeat.uses[newId].used}));
