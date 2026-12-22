import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL('../docs/design/' + file, import.meta.url), 'utf8');
const graph = JSON.parse(read('disclosure-topology.json'));
const taxonomy = [...read('02-mode-taxonomy.md').matchAll(/^\|\x60([^\x60]+)\x60/gm)].map(m => m[1]);
const words = s => s.split(' ');
const stages = Array.from({ length: 8 }, (_, i) => 'S' + i);
const fields = (obj, keys, label) => {
  assert(obj && typeof obj === 'object' && !Array.isArray(obj), label);
  assert.deepEqual(Object.keys(obj).sort(), words(keys).sort(), label);
};
const string = x => typeof x === 'string' && x.trim().length > 0;
fields(graph, 'schemaVersion baseline kind nodes', '顶层字段');
assert.equal(graph.schemaVersion, 2);
assert.equal(graph.kind, 'proposed-disclosure');
assert.equal(graph.baseline, 'b199ac637d4c5f19385d112fa47acbbd77385e2e');
const { nodes } = graph;
assert(Array.isArray(nodes) && nodes.length === 240, '应有 240 个节点');
const byId = new Map(nodes.map(n => [n.id, n]));
assert.equal(byId.size, 240, '重复 ID');
assert.deepEqual([...byId.keys()].sort(), taxonomy.sort(), '02 目录与图的 ID 不一致');
const primary = n => n.tier === 'primary';
const main = n => n.surface.endsWith(':main');
const deps = n => [...n.prerequisites.all, ...n.prerequisites.any];
const retired = new Set();
for (const n of nodes) {
  const id = n.id;
  fields(n, 'id name parentSystem modeCategory prerequisites unlockTrigger retiresOrAutomates feedsInto optionalForAscension tier parentModeId unlockStage surface cognitiveWeight retiresNodeId', id);
  assert([id, n.name, n.parentSystem, n.unlockTrigger, n.retiresOrAutomates].every(string), id);
  assert(words('experience progression hybrid meta').includes(n.modeCategory), id);
  assert.equal(typeof n.optionalForAscension, 'boolean', id);
  fields(n.prerequisites, 'all any', id);
  for (const refs of [n.prerequisites.all, n.prerequisites.any, n.feedsInto]) {
    assert(Array.isArray(refs) && new Set(refs).size === refs.length, id);
    for (const ref of refs) assert(byId.has(ref), id + ' 悬空引用 ' + ref);
  }
  assert(n.feedsInto.length && new Set(deps(n)).size === deps(n).length, id);
  assert(stages.includes(n.unlockStage) && [1, 2, 3].includes(n.cognitiveWeight), id);
  assert(string(n.surface) && /^(modal|(hub|tower|gear|cave|alchemy|market|sect|star|prestige):(main|drawer))$/.test(n.surface), id);
  if (primary(n)) assert.equal(n.parentModeId, null, id);
  else {
    const parent = byId.get(n.parentModeId);
    assert(n.tier === 'sub' && parent && primary(parent) && !main(n), id + ' 子项归属或首屏错误');
    assert(parent.unlockStage <= n.unlockStage, id + ' 早于父模式');
  }
  if (n.retiresNodeId !== null) {
    const old = byId.get(n.retiresNodeId);
    assert(old && old !== n && old.unlockStage <= n.unlockStage && !retired.has(old.id), 'R4 无效退场 ' + id);
    retired.add(old.id);
  }
}
const gear = {
  up: 'up warm itemStar dupe itemRefine grade consecrate natal allocate vaultLv salvage consume',
  effect: 'wear effect trial trialGear art branch combo focus set borrow forge reshape',
  roll: 'roll lock etch thunder nine aspect',
  ledger: 'bond soul ledger vault name relay reclaim pledge phantom smith filter dossier treasure daoG',
};
assert.equal(nodes.filter(n => n.parentSystem === '藏剑').length, 44);
for (const [root, ids] of Object.entries(gear)) {
  for (const id of words(ids)) {
    const n = byId.get(id);
    assert(n.parentSystem === '藏剑' && (id === root ? primary(n) : n.parentModeId === root), '藏剑归属 ' + id);
  }
}

// any 即使有可绕行分支也不能藏环。只按前置排序，不把回流或托管当成钥匙。
const visiting = new Set(), order = new Set();
function visit(id) {
  if (order.has(id)) return;
  assert(!visiting.has(id), '前置环 ' + id);
  visiting.add(id);
  deps(byId.get(id)).forEach(visit);
  visiting.delete(id);
  order.add(id);
}
nodes.forEach(n => visit(n.id));
function reachable(excluded) {
  const seen = new Set();
  const has = id => seen.has(id);
  for (const id of order) {
    const { all, any } = byId.get(id).prerequisites;
    if (!excluded.has(id) && all.every(has) && (!any.length || any.some(has))) seen.add(id);
  }
  return seen;
}
const games = new Set(words('deck draft tomb scroll swordExam deep cardExam switch glory td endless charms early starsTD poker trade magic pokerScore pokerRank rts camp defense drill muster rally rival drills third'));
const optional = new Set(nodes.filter(n => n.optionalForAscension).map(n => n.id));
assert.equal(optional.size, 207);
assert([...games].every(id => optional.has(id)), '小游戏侵入必经路线');
for (const [label, removed] of [['全图', new Set()], ['去四局', games], ['去全部可选', optional]]) {
  const seen = reachable(removed);
  assert(seen.has('abyss') && seen.has('sky') && seen.size === nodes.length - removed.size, label + ' 断链');
  console.log(label, seen.size + '/' + (nodes.length - removed.size), 'sky、abyss 可达');
}
const negative = reachable(new Set([...optional, 'second']));
assert.equal(negative.size, 29);
assert(words('mirror sky abyss').every(id => !negative.has(id)), '负对照未拦截');
console.log('必经再去 second 29/32，mirror、sky、abyss 均不可达');
const edges = nodes.reduce((sum, n) => sum + deps(n).length, 0);
assert.equal(edges, 309);
const modes = nodes.filter(primary);
assert(modes.length >= 30 && modes.length <= 35, 'L1 总数超界');
console.log('前置边', edges, '无环、无悬空，藏剑 44 → 4，L1', modes.length, 'L2', nodes.length - modes.length);
console.log('阶段 | 新L1 | 必经 | 权重和 | 最大扇出 | 主屏峰值 | 新模式');
const active = new Set();
function peak(keys) {
  const counts = new Map();
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['无', 0];
}
for (const stage of stages) {
  const batch = nodes.filter(n => n.unlockStage === stage);
  const fresh = batch.filter(primary);
  const required = fresh.filter(n => !n.optionalForAscension).length;
  const weight = fresh.reduce((sum, n) => sum + n.cognitiveWeight, 0);
  if (stage === 'S0') {
    assert(fresh.length <= 4 && weight <= 6 && batch.every(n => n.cognitiveWeight < 3), 'R1 S0 超标');
  } else {
    assert(fresh.length <= 5 && required <= 3, 'R1 ' + stage + ' 超标');
    if (fresh.length > 4 || required > 2) console.log('R1 超出 03a 目标', stage, fresh.length, '项，必经', required);
  }
  const visible = fresh.filter(main);
  const [parent, fan] = peak(visible.flatMap(deps));
  assert(fan <= 2, 'R2 ' + stage + ' ' + parent);
  visible.forEach(n => active.add(n));
  const pairs = batch.filter(n => n.retiresNodeId !== null);
  pairs.forEach(n => active.delete(byId.get(n.retiresNodeId)));
  const [scene, count] = peak([...active].map(n => n.surface));
  assert(count <= 4, 'R3 ' + stage + ' ' + scene);
  if (stage >= 'S2' && stage <= 'S6') assert(pairs.length, 'R4 ' + stage + ' 缺少托管');
  console.log([stage, fresh.length, required, weight, fan + ' ' + parent, count + ' ' + scene, fresh.map(n => n.id).join(' ')].join(' | '));
  console.log('  新项 → 退场或托管', pairs.map(n => n.id + ' → ' + n.retiresNodeId).join('，'));
}

// feedsInto 允许回环。从终点反推至不再扩张，孤立的闭环无法入集。
const connected = new Set(['tower', ...Object.keys(gear)]);
let previous;
do {
  previous = connected.size;
  for (const n of nodes) if (n.feedsInto.some(id => connected.has(id))) connected.add(n.id);
} while (previous !== connected.size);
const experiences = nodes.filter(n => ['experience', 'hybrid'].includes(n.modeCategory));
for (const n of experiences) assert(connected.has(n.id), 'R5 孤岛 ' + n.id);
console.log('R5 体验与混合', experiences.length + '/' + experiences.length, '回流登塔或藏剑四主线，R1–R5 通过');
