import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export const world = 'world:芦津一夜-r2';
export const database = 'wendao.rebuild.g05:' + world;

// Runs only inside the verifier's temporary profile. Open an existing R2
// database read-only; never initialize a missing DB or enumerate other saves.
async function readBlocks({ database, pointer }) {
  const list = await indexedDB.databases();
  if (list.length !== 1 || list[0].name !== database) throw Error('未找到唯一的 R2 独立世界');
  const read = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const opening = indexedDB.open(database);
  opening.onupgradeneeded = () => opening.transaction.abort();
  const db = await read(opening);
  try {
    const tables = ['records', 'debits', 'indexes', 'facts'];
    const tx = db.transaction(['meta', ...tables], 'readonly');
    const head = await read(tx.objectStore('meta').get('head'));
    const [records, debits, indexes, facts] = await Promise.all(
      tables.map(key => read(tx.objectStore(key).get(pointer ?? head.pointer))),
    );
    return { head, records, debits, indexes, facts };
  } finally {
    db.close();
  }
}

function digest(value) {
  const json = JSON.stringify(value, (_, part) => part && typeof part === 'object' && !Array.isArray(part)
    ? Object.fromEntries(Object.keys(part).sort().map(k => [k, part[k]])) : part);
  return createHash('sha256').update(json).digest('hex');
}

// Recompute the G05 canonical checksum and the G02 chain from real IndexedDB
// tables without importing the app, its projections, or its storage codec.
export async function inspect(page, pointer) {
  const { head, records, debits, indexes, facts } = await page.evaluate(readBlocks, { database, pointer });
  assert.equal(head.world, world);
  assert.equal(head.format, 'G05/1');
  assert.equal(records.world, world);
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
  assert.deepEqual(operations, receipts.map(r => r.command.operation));
  assert.equal(new Set(operations).size, operations.length, '重发了同号回执');
  assert.deepEqual(changes, receipts.flatMap(r => r.result.changes));
  const events = receipts.flatMap(r => r.result.facts);
  assert.deepEqual(facts, events.map(({ event, source }) => ({ event, source })));
  assert.equal(new Set(events.map(f => f.event)).size, events.length);
  let version = 0n;
  for (const { command, result } of receipts) {
    assert.equal(command.world, world);
    assert.equal(result.source, command.operation);
    assert.equal(result.before.value, String(version));
    if (result.status === 'accepted') version++;
    else {
      assert.equal(result.status, 'rejected');
      assert.deepEqual(result.changes, []);
    }
    assert.equal(result.after.value, String(version));
  }
  assert.equal(records.version.value, String(version));
  const seen = new Set();
  let grass = 0, inProcess = 0, pills = 0;
  let total = 0n, purse = 0n;
  for (const { subject, title, state, quantity } of assets) {
    assert(!seen.has(subject) && Object.hasOwn(sources, subject), '实物重复或无来源版本：' + subject);
    seen.add(subject);
    assert.equal(title.kind, 'sole');
    if (quantity.unit === 'micro') {
      assert.match(subject, /^batch:g08-(purse|house|allowance)$/);
      assert.equal(state, 'stock');
      total += BigInt(quantity.value);
      if (title.owner === 'person:沈砚') purse += BigInt(quantity.value);
      else assert.equal(title.owner, 'person:药庐');
    } else {
      assert.equal(quantity.unit, 'piece');
      if (subject === 'item:houchao-001') continue;
      if (state === 'in-process') {
        assert.match(subject, /^batch:入炉-\d+$/);
        inProcess += Number(quantity.value);
      } else {
        assert.equal(state, 'stock');
        assert.match(subject, /^batch:(聚气丹|青灵草)-\d+$/);
        if (subject.startsWith('batch:聚气丹-')) pills += Number(quantity.value);
        else grass += Number(quantity.value);
      }
    }
  }
  const sword = assets.find(a => a.subject === 'item:houchao-001');
  assert.equal(sword.quantity.value, '1');
  assert.equal(domain.format, 'R2/1');
  const { production, gift, combat, ledger } = domain;
  assert(ledger.length > 0 && ledger.every(m => m.request.world === world));
  assert.equal(new Set(ledger.map(m => m.request.operation)).size, ledger.length);
  const choice = gift.settlement?.choice ?? null;
  const stones = choice === 'gift' ? 375 : choice === 'carry' ? 75 : 900;
  assert.equal(purse, BigInt(stones) * 1000000n);
  assert.equal(total, choice ? 975000000n : 900000000n);
  const owner = choice === 'gift' ? '清玄' : '沈砚';
  assert.equal(sword.title.owner, 'person:' + owner);
  assert.equal(sword.holder, sword.state === 'loan' ? 'person:清玄' : sword.title.owner);
  assert.equal(String(grass + inProcess + 2 * pills), production.harvested, '实草与炉丹不守恒');
  const atMs = production.attention.settledAt.value;
  const at = Number(atMs) / 1000;
  const firing = production.journal.firings.at(-1);
  const remaining = firing && !firing.finished ? (Number(firing.due.value) - Number(atMs)) / 1000 : '';
  assert.equal(inProcess, remaining === '' ? 0 : 2);
  if (inProcess) assert(production.pending.some(e => e.action === '聚气丹入库' && e.at.value === firing.due.value));
  const { original, late } = combat.reports;
  assert.equal(original.tick, 14.4 * 120);
  assert.equal(original.outcome, '败');
  if (late) {
    assert.equal(late.tick, 11.6 * 120);
    assert.equal(late.outcome, '胜');
    assert.equal(Number(late.selfHp), 1200);
    assert(late.events.some(e => e.tick === 192 && Number(e.amount) === 823.68));
    assert(operations.includes(late.source), '试胜战报无真实回执');
  }
  return {
    pointer: links.pointer, branch: links.branch, checksum, previous: links.previous,
    irreversible: links.irreversible, forkedFrom: links.forkedFrom,
    epoch: head.epoch, writer: head.owner, version: String(version), receipts: receipts.length,
    operation: operations.at(-1), status: receipts.at(-1)?.result.status, reason: receipts.at(-1)?.result.reason,
    at, remaining, grass, inProcess, pills, owner, holder: sword.holder.slice('person:'.length),
    choice, stones, worldStones: Number(total / 1000000n), won: !!late, mark: combat.mark,
    assetsHash: digest({ assets, claims }), combatHash: digest(combat), reportsHash: digest(combat.reports),
    productionHash: digest(production), domainHash: digest(domain),
  };
}

export function compareUI(current, state) {
  assert.equal(state.world, world);
  assert.equal(state.receipt, current.operation);
  assert.equal(state.hit, String(current.mark.step));
  for (const key of ['pointer', 'branch', 'version', 'receipts', 'at', 'remaining', 'grass', 'pills', 'owner', 'holder', 'stones', 'won', 'inProcess']) {
    assert.equal(state[key], String(current[key]), '屏幕与同一笔已验存档不符：' + key);
  }
}

export function sameFrame(before, after) {
  assert.equal(after.pointer, before.pointer, '未提交操作改变了存档指针');
  assert.equal(after.checksum, before.checksum, '原存档字节有变化');
}
