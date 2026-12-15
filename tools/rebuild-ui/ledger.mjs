import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export const world = 'world:问鼎长生-r10';
export const database = 'wendao.rebuild.g05:' + world;
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

// One read-only snapshot. Never create a missing game, import an application
// module, invoke a reducer, inspect the user's profile or infer success from DOM.
async function readBlocks({ database, pointer }) {
  const list = await indexedDB.databases();
  if (!list.length) return null;
  if (list.length !== 1 || list[0].name !== database) throw Error('发现非 R10 的存档空间');
  const read = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const opening = indexedDB.open(database);
  opening.onupgradeneeded = () => opening.transaction.abort();
  const db = await read(opening);
  try {
    const tables = ['records', 'debits', 'indexes', 'facts'];
    const tx = db.transaction(['meta', ...tables, 'originals'], 'readonly');
    const head = await read(tx.objectStore('meta').get('head'));
    const sizes = await Promise.all([...tables, 'originals'].map(k => read(tx.objectStore(k).count())));
    if (!head) {
      if (sizes.some(Boolean)) throw Error('未开卷但已有实物、索引或回执');
      return null;
    }
    const [records, debits, indexes, facts] = await Promise.all(
      tables.map(key => read(tx.objectStore(key).get(pointer ?? head.pointer))),
    );
    // Send one JSON value across the automation boundary. A protocol object
    // per byte of an archived world is very slow and can exhaust small hosts.
    let wire = null;
    if (indexes.originalPointer) {
      const bytes = await read(tx.objectStore('originals').get(indexes.originalPointer));
      let text = '';
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      wire = btoa(text);
    }
    return JSON.stringify({ head, records, debits, indexes, facts, sizes, wire });
  } finally { db.close(); }
}

function digest(value) {
  return sha(JSON.stringify(value, (_, part) => part && typeof part === 'object' && !Array.isArray(part)
    ? Object.fromEntries(Object.keys(part).sort().map(k => [k, part[k]])) : part));
}

// Check both hashes: the G05/1 import envelope and the V20/V21 bytes within.
// Rollback must leave both available via the old pointer, with no second refund.
function archive(wire, links, domain) {
  if (!wire) {
    assert.equal(links.originalHash, null);
    assert(!domain.sha256);
    return null;
  }
  const bytes = Buffer.from(wire, 'base64');
  assert.equal(sha(bytes), links.originalHash);
  const { format, content, checksum } = JSON.parse(bytes.toString());
  assert.equal(format, 'G05/1');
  assert.equal(sha(content), checksum);
  const frozen = JSON.parse(content);
  assert.equal(JSON.parse(frozen.world).world, world);
  assert.equal(frozen.domain.start, domain.start);
  if (domain.start !== 'legacy') return null;
  const original = Buffer.from(frozen.domain.original, 'base64');
  assert.equal(sha(original), domain.sha256);
  assert.equal(frozen.domain.sha256, domain.sha256);
  assert.equal(frozen.domain.original, domain.original);
  assert.equal(frozen.domain.migration, domain.migration);
  const migrated = JSON.parse(domain.migration);
  const classic = JSON.parse(original.toString('utf8'));
  assert.equal(migrated.version, classic.schemaVersion);
  const before = [migrated.fruitBefore, migrated.sourceBefore];
  const after = [migrated.fruitAfter, migrated.sourceAfter];
  if (classic.schemaVersion === 21) {
    assert.deepEqual([classic.daoFruits, classic.immortalSource], [7, 5]);
    assert.deepEqual(before, [7, 5]);
    assert.deepEqual(after, [91, 35]);
  } else assert.equal(classic.schemaVersion, 20);
  return { version: classic.schemaVersion, before, after, sha256: domain.sha256,
    bytes: original.length, importHash: links.originalHash, at: links.originalPointer };
}

// Independently reconstruct the current G04 lots, including old G08 micro
// purses. A scene-local counter or a changed projection alone cannot pass.
function crossCheck(domain, assets) {
  const lots = new Map();
  for (const movement of JSON.parse(domain.ledger)) for (const leg of movement.legs) {
    assert.deepEqual(leg.before, lots.get(leg.subject) ?? null, '物账前后不连续：' + leg.subject);
    if (leg.after) lots.set(leg.subject, leg.after);
    else lots.delete(leg.subject);
  }
  assert.equal(lots.size, assets.length);
  const stocks = new Map();
  let stones = 0n, herbs = 0n, pills = 0n, fruit = 0n, source = 0n;
  for (const a of assets) {
    const current = lots.get(a.subject);
    assert.deepEqual(current?.asset, a, 'G04/G05 资产不符：' + a.subject);
    const { material: m, site } = current;
    const credits = site === '历世账' && m.nature === '历世';
    const owner = credits ? 'person:历世本卷' : domain.actor;
    if (a.holder !== owner || a.title.owner !== owner || a.state !== 'stock' ||
      !a.users.includes(owner)) continue;
    const free = a.reservations.reduce((n, r) => n - BigInt(r.quantity.value), BigInt(a.quantity.value));
    assert(free >= 0n);
    if (m.unit === 'micro' && ['batch:g08-purse', 'batch:g08-allowance'].includes(a.subject)) {
      assert.equal(free % 1000000n, 0n);
      stones += free / 1000000n;
    }
    if (m.unit !== 'piece') continue;
    if (owner === domain.actor) stocks.set(m.name, (stocks.get(m.name) ?? 0n) + free);
    if (site === '随身' && m.name === '灵石' && m.nature === '通货') stones += free;
    if (site === '山居药库' && m.name === '青灵草' && m.nature === '普通') herbs += free;
    if (site === '山居药库' && m.name === '聚气丹') pills += free;
    if (credits && m.name === '道果') fruit += free;
    if (credits && m.name === '仙源') source += free;
  }
  const r = domain.reading;
  assert.deepEqual([r.stones, r.herbs, r.pills], [stones, herbs, pills].map(String), '可用余额与共享物账不同');
  const { self, trial, sky, epoch } = JSON.parse(domain.personal);
  assert.deepEqual([r.fruit, r.source], [fruit, source].map(String), '道果或仙源与历世物账不同');
  assert.equal(r.life, self.life);
  assert.equal(r.epoch, epoch);
  assert.equal(r.qi, String(self.growth.qi));
  assert.equal(r.mind, String(self.growth.mind));
  const { wall, attention, controlledMs } = JSON.parse(domain.clock);
  assert.equal(Number(wall.wallHighWater.value), domain.wall);
  assert.equal(Number(wall.elapsed.value) + controlledMs, domain.time);
  assert.equal(Number(attention.settledAt.value), domain.time);
  assert.equal(JSON.parse(domain.voyage).body.nowMs, domain.time);
  const { sale, sect, tower } = JSON.parse(domain.activities);
  const { cleared, peak, status } = tower.frontier;
  const arena = domain.arena && JSON.parse(domain.arena);
  const frontier = { cleared, peak, status, merit: arena?.merit ?? 0, last: arena?.last?.id ?? null };
  const stock = Object.fromEntries([...stocks].map(([name, n]) => [name, String(n)]));
  return { realmIndex: self.growth.r, frontier, stock, sale, grant: sect.requests.founder ?? null,
    floor: sky.floor, rank: sky.rank, trial: trial && { status: trial.status, steps: trial.steps.length,
    spent: trial.spent, hp: trial.hp, remaining: trial.remaining } };
}

export async function inspect(page, pointer, review) {
  const raw = await page.evaluate(readBlocks, { database, pointer });
  if (!raw) return null;
  const { head, records, debits, indexes, facts, sizes, wire } = JSON.parse(raw);
  assert.equal(head.world, world);
  assert.equal(head.format, 'G05/1');
  assert.equal(records.world, world);
  assert(sizes.slice(0, 4).every(n => n === sizes[0]));
  const { assets, domain, sources, claims } = debits;
  const { receipts } = records;
  const { checksum, operations, changes, ...links } = indexes;
  assert.equal(links.pointer, pointer ?? head.pointer);
  if (!pointer) {
    assert.equal(links.branch, head.branch);
    assert.equal(checksum, head.checksum);
  }
  const snapshot = { world: { ...records, assets }, domain, sources, claims };
  assert.equal(digest({ ...links, snapshot }), checksum, 'G05 摘要与库内四块不符');
  assert.equal(domain.format, 'G17/1');
  assert.deepEqual(operations, receipts.map(r => r.command.operation));
  assert.equal(new Set(operations).size, operations.length, '重发了同号回执');
  assert.deepEqual(changes, receipts.flatMap(r => r.result.changes));
  const events = receipts.flatMap(r => r.result.facts);
  assert.deepEqual(facts, events.map(({ event, source }) => ({ event, source })));
  assert.equal(new Set(events.map(f => f.event)).size, events.length);
  const accepted = new Set();
  let version = 0n;
  for (const { command, result } of receipts) {
    assert.equal(command.world, world);
    assert.equal(result.source, command.operation);
    assert.equal(result.before.value, String(version));
    if (result.status === 'accepted') {
      assert.equal(command.seen.value, String(version));
      version++;
      accepted.add(command.operation);
    } else {
      assert.equal(result.status, 'rejected');
      assert.deepEqual(result.changes, []);
    }
    assert.equal(result.after.value, String(version));
  }
  assert.equal(records.version.value, String(version));
  assert(Object.values(claims).every(operation => accepted.has(operation)));
  const seen = new Set();
  for (const { subject, quantity } of assets) {
    assert(!seen.has(subject) && Object.hasOwn(sources, subject), '实物重复或无来源版本：' + subject);
    seen.add(subject);
    assert(BigInt(quantity.value) > 0n);
  }
  const r = domain.reading;
  const sword = assets.find(a => a.subject === 'item:houchao-001');
  if (sword) {
    assert.equal(sword.quantity.value, '1');
    assert.equal(sword.title.owner, r.owner);
    assert.equal(sword.holder, r.holder);
  }
  assert(domain.start !== 'lujin' || sword, '芦津剑未进入共享账本');
  const original = archive(wire, links, domain);
  // Review the exact same immutable, checksummed publication. The callback
  // runs in Node on the deserialized copy and cannot touch the live session.
  if (review) review({ domain, assets, receipts, facts, checksum, claims });
  return {
    ...links, ...crossCheck(domain, assets), checksum, frames: sizes[0], archives: sizes.at(-1),
    epoch: head.epoch, writer: head.owner, version: String(version), receipts: receipts.length,
    operation: operations.at(-1), status: receipts.at(-1)?.result.status, reason: receipts.at(-1)?.result.reason,
    assetsHash: digest(assets), domainHash: digest(domain), historyHash: digest(receipts),
    start: domain.start, theme: domain.theme, wall: domain.wall, time: domain.time,
    original, reading: r, facts: facts.length, assets: assets.length, claims: Object.keys(claims).length,
  };
}

export function compareUI(current, state) {
  const { reading: r } = current;
  assert.equal(state.world, world);
  for (const key of ['pointer', 'branch', 'version', 'epoch', 'theme', 'time', 'receipts', 'start']) {
    assert.equal(state[key], String(current[key]), '画面与 G05 不符：' + key);
  }
  assert.equal(state.grass, r.herbs);
  assert.equal(state.realm, String(current.realmIndex));
  assert.equal(Number(state.at), Number(r.at) / 1000);
  for (const key of ['stones', 'pills', 'qi', 'mind', 'inProcess', 'life']) {
    assert.equal(state[key], String(r[key]), '画面与物账不符：' + key);
  }
  assert.equal(state.hit, String(r.mark.step));
  assert.equal(state.won, String(r.win));
  assert.equal(state.owner, r.owner?.slice('person:'.length) ?? '');
  assert.equal(state.holder, r.holder?.slice('person:'.length) ?? '');
}

export function sameFrame(before, after) {
  assert.equal(after.pointer, before.pointer, '未提交操作改变了存档指针');
  assert.equal(after.checksum, before.checksum, '原存档字节有变化');
}
