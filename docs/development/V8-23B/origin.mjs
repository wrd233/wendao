// Exchange verifier. It never calls the live browser or writes/credits any save.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const packageEntry = `
export { collectRelics } from './src/engine/equipmentCollection';
export { grantTreasure } from './src/engine/gachaEngine';
export { parseSave, serializeSave, createInitialState } from './src/engine/saveEngine';
export { readLifetime } from './src/engine/natalCraft/lifetime/core';
export { useGameStore } from './src/store/useGameStore';
export { runInkDuel } from './src/engine/towerInk';
export { REALMS } from './src/data/realms';
export { ARENA_MASTER_MAP } from './src/data/arena';
export { RELIC_MAP, TECHNIQUE_MAP } from './src/data/relicsAndTechniques';
export { calculateOfflineProgress } from './src/engine/offlineEngine';
export { seededRandom } from './src/utils/random';
`;
const js = await build({ stdin: { contents: packageEntry, resolveDir: root }, write: false, bundle: true,
  target: 'node24', platform: 'node', format: 'esm', define: { 'import.meta.env.DEV': 'false' } });
const e = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));
const readV21 = (raw) => {
  assert.equal(raw.schemaVersion, 21, '只接收 V21 交易快照');
  const s = e.parseSave(JSON.stringify(raw), raw.lastSavedAt);
  assert(s, '原生存档读取器拒绝此输入');
  return s;
};
const nativeFields = [
  'ownedRelics', 'historicalRelics', 'phantomRelicIds', 'starterReplicaIds', 'relicStars',
  'unlockedTechniques', 'historicalTechniques', 'techniqueStars', 'discoveredCodex',
  'relicRefineLevels', 'techniqueRefineLevels', 'relicEssence', 'gacha',
];
const byID = (state, kind, id) => (kind === 'relic' ? state.ownedRelics : state.unlockedTechniques).includes(id);
function patchOf(state, g, origin) {
  if (g.method === 'collectRelics') {
    assert(Array.isArray(g.ids) && g.ids.length && g.ids.every(id => Object.hasOwn(e.RELIC_MAP, id)), '不存在的落库器种');
    return e.collectRelics(state, g.ids, origin);
  }
  assert.equal(g.method, 'grantTreasure');
  const x = g.item;
  assert(x && ['relic', 'technique'].includes(x.kind) && ['common', 'rare', 'epic', 'mythic'].includes(x.rarity)
    && Object.hasOwn(x.kind === 'relic' ? e.RELIC_MAP : e.TECHNIQUE_MAP, x.itemId), '不存在的奇珍或品阶');
  return e.grantTreasure(state, x, origin).nextState;
}
function check(row, i) {
  const rawBefore = JSON.stringify(row.before);
  const state = readV21(row.before), declared = readV21(row.after);
  const o = row.origin, g = row.grant;
  assert(o && ['tower','arena','sweep'].includes(o.source) && typeof o.sourceId === 'string' &&
    (o.source === 'arena' ? Object.hasOwn(e.ARENA_MASTER_MAP, o.sourceId) : /^[1-9]\d{0,3}$/.test(o.sourceId)) &&
    typeof o.eventKey === 'string' && o.eventKey.length > 0 && o.eventKey.length <= 120, '来源末参不合法');
  assert(g && typeof g === 'object', '交易方法缺失');
  const patch = patchOf(state, g, o), untagged = patchOf(state, g), next = { ...state, ...patch };
  for (const key of nativeFields) {
    assert.deepEqual(next[key], declared[key], `第 ${i+1} 笔：原有字段 ${key} 无法对账`);
    assert.deepEqual(next[key], { ...state, ...untagged }[key], `第 ${i+1} 笔：标签改写旧权益 ${key}`);
  }
  const before = e.readLifetime(state), after = e.readLifetime(next);
  if (row.after.relicLifetime) assert.deepEqual(e.readLifetime(declared), after, '原物权账与对方提供的 B 增量不同');
  assert.deepEqual(e.readLifetime(readV21(JSON.parse(e.serializeSave(next, state.lastSavedAt)))), after, '原物权写回丢失');
  const rootKey = o.source + ':' + o.sourceId + ':' + o.eventKey + ':';
  const ids = g.method === 'collectRelics' ? g.ids : g.item.kind === 'relic' ? [g.item.itemId] : [];
  for (const [j,id] of ids.entries()) {
    const already = before.items.some(x => x.species===id && x.phase==='body' && x.owner==='self');
    const tagged = after.items.filter(x => x.species===id && x.source === rootKey + j && x.phase==='body');
    if (already || ids.indexOf(id) !== j) assert.equal(tagged.length, 0, '旧真品没有变成另一个来历');
    else if (!before.items.some(x=>x.species===id&&x.carryWitness)) assert.equal(tagged.length, 1, '新增实物漏了可信出处');
    assert(byID(next, 'relic', id));
  }
  const simulatedRepeat = { ...next, ...patchOf(next, g, o) };
  for (const id of ids) {
    const bodies = s => e.readLifetime(s).items.filter(x=>x.species===id && x.phase==='body' && x.owner==='self').map(x=>x.id);
    assert.deepEqual(bodies(simulatedRepeat), bodies(next), '同一入库回执重放复制了原物');
  }
  assert.equal(JSON.stringify(row.before), rawBefore, '验证污染了输入');
  return { source:o, grant:g, newOriginals:after.items.filter(x=>x.source.startsWith(rootKey)).map(x=>({id:x.id,species:x.species,source:x.source})),
    unchangedEconomy: true, duplicateBody: false };
}

function makeExamples() {
  // Fixed anonymous snapshots: unrelated cultivation can be prepared, winnings are not injected.
  const now = 1790000012000;
  const play = e.useGameStore.getState;
  const clean = s => JSON.parse(e.serializeSave(s, now));
  const prepare = state => e.useGameStore.setState({ ...state, saveEpoch: play().saveEpoch + 1, saveStatus:'ready' });
  const start = (realm=3) => ({ ...e.createInitialState(now,e.seededRandom(433)), realmIndex:realm,
    unlockedSystems:[...REALMS(realm),'combat'], soundEnabled:false });
  const REALMS = i => e.REALMS[i].unlocksSystems.filter(x => x!=='combat');
  const rows = [], proof = [];
  const add = (before, origin, grant, info, outerAfter) => {
    const safe = clean(before), patch = patchOf(readV21(safe), grant, origin);
    rows.push({ before:safe, origin, grant, after:clean({ ...readV21(safe), ...patch }) });
    proof.push({ before:safe, externalAfter:clean(outerAfter), origin, grant, info });
  };
  prepare(start());
  for (let floor=1;floor<=5;floor++) {
    const s=play(), setup=s.beginInk({form:'sword',stance:'A',auto:true},floor);
    assert(setup && s.launchInk(setup),'真塔发票失败');
    const before=play(), result=e.runInkDuel(setup);
    assert(result.won&&before.settleInk(setup,result),'真塔胜利无法结算');
    const end=play();
    const ids=end.ownedRelics.filter(id=>!before.ownedRelics.includes(id));
    if(ids.length) add(before,{source:'tower',sourceId:String(floor),eventKey:'life1:first:'+floor+':example'},
      {method:'collectRelics',ids},{method:'beginInk / launchInk / runInkDuel / settleInk',floor,ticks:result.ticks},end);
  }
  const init=start(), sweep={...init,bestTowerWave:10,towerPeakWave:10,imprintedSweepWave:10,sweepRelicPity:100,
    towerAuto:{...init.towerAuto,enabled:false}};
  const offline=e.calculateOfflineProgress(sweep,600,e.seededRandom(924));
  assert(offline.summary.relicDrops.length>0,'扫荡正样必须真的发一件');
  add(sweep,{source:'sweep',sourceId:'10',eventKey:'life1:sweep:1:'+offline.nextState.sweepSerial},
    {method:'collectRelics',ids:offline.summary.relicDrops},{method:'calculateOfflineProgress',seconds:600,summary:offline.summary},
    {...sweep,...offline.nextState});
  const master='shi_wulei', prize=e.ARENA_MASTER_MAP[master].reward.prize;
  prepare({...start(6),bestTowerWave:26,qi:24000,spirit:1200});
  const before=play(), duel=before.createMasterDuel(master);
  assert(duel,'擂台开局失败');
  duel.setAssist(true);
  let ticks=0;
  while (ticks<28800 && !duel.getHud().result) {duel.step();ticks++;}
  assert.equal(duel.getHud().result,'victory','真擂台奖必须有胜负');
  assert(byID(play(),'relic',prize.itemId),'真擂台奖未入库');
  add(before,{source:'arena',sourceId:master,eventKey:'life1:first:'+master},
    {method:'grantTreasure',item:prize},{method:'createMasterDuel / step / native onEnd',ticks},play());
  assert(new Set(rows.map(r=>r.origin.source)).size===3);
  return { rows, proof };
}
const [op,file,outer] = process.argv.slice(2);
if (!['--read','--write-example','--negative'].includes(op)||!(file&&isAbsolute(file)))
  throw Error('origin.mjs --read <absolute origin-23.json> | --write-example <absolute output> [<absolute full-trades.json>] | --negative <absolute origin-23.json>');
let rows;
if (op==='--write-example') {
  const made=makeExamples();
  rows=made.rows;
  if (outer) {
    assert(isAbsolute(outer) && outer!==file);
    await writeFile(outer,JSON.stringify(made.proof,null,2)+'\n',{flag:'wx'});
  }
} else rows=JSON.parse(await readFile(file,'utf8'));
assert(Array.isArray(rows)&&rows.length>0&&rows.length<=256,'需要 1..256 行来源交易');
if(op==='--negative')rows[0].after.ownedRelics=[];
const audit=rows.map(check);
if(op==='--write-example')await writeFile(file,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({ rows:audit, pure:true },null,2));
