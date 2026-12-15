import assert from 'node:assert/strict';
import { inspect, sameFrame } from './ledger.mjs';

const quotes = {
  wash: { craft: '洗练', stones: 28, focus: 90, sand: 0, seconds: 0 },
  mark: { craft: '铭雷', stones: 180, focus: 252, sand: 10, seconds: 300 },
};

async function catalog(p, go, tab) {
  await go(p, 'book');
  await p.hit('book-gear');
  await p.expect({ scene: 'gear', busy: false });
  await p.button('gear-器谱').waitFor();
  if (tab) await p.hit('gear-' + tab);
}

// The app foreground cannot supply a balance, quote or replacement for
// these checks: all are re-read from the same signed G05 publication.
async function workshop(p, frame) {
  let result;
  const checked = await inspect(p.page, undefined, ({ domain, receipts, assets }) => {
    const action = JSON.parse(receipts.at(-1).command.input.action);
    const state = JSON.parse(domain.forge);
    const owned = assets.filter(a => a.title.owner === domain.actor && a.holder === domain.actor);
    for (const id of Object.keys(state.items)) {
      const match = owned.filter(a => a.subject === id);
      assert.equal(match.length, 1, '改纹未绑定唯一实物');
      assert.equal(match[0].quantity.value, '1');
      assert.equal(state.items[id].owner, domain.actor);
    }
    result = { state, action };
  });
  sameFrame(frame, checked);
  const shown = await p.page.locator('[data-qa=forge-stock]').evaluate(el => ({ ...el.dataset }));
  assert.deepEqual([shown.stones, shown.focus, shown.sand, shown.wash],
    [frame.reading.stones, frame.reading.mind, frame.stock['业砂'] ?? '0', frame.stock['洗练石'] ?? '0'],
    '公砧展示的材料与账内实持不符');
  const item = await p.page.locator('[data-qa=forge-item]').evaluate(el => ({ ...el.dataset }));
  const current = result.state.items[item.id];
  assert(current, '画面显示的实体没有对应的物证');
  assert.equal(item.revision, String(current.revision));
  if (current.mark) assert.equal(item.mark, current.mark.name + ' · ' + current.mark.tier);
  for (const line of current.pair ?? []) assert(item.pair.includes(line.grade + '·' + line.name));
  return result;
}

function balance(frame) {
  return { stones: Number(frame.reading.stones), focus: Number(frame.reading.mind), sand: Number(frame.stock['业砂'] ?? 0) };
}

async function cancel(p, before, label) {
  const writes = await p.writes();
  const preview = p.page.locator('[data-qa=forge-preview]');
  await p.hit('forge-preview');
  await preview.waitFor();
  const offer = await preview.innerText();
  sameFrame(before, await p.check(label + '-preview', true));
  await p.hit('forge-cancel');
  await preview.waitFor({ state: 'hidden' });
  sameFrame(before, await p.frame(label + '-cancel'));
  assert.equal(await p.writes(), writes, '预览或取消触发写入');
  await p.hit('forge-preview');
  assert.equal(await preview.innerText(), offer, '取消再开改变了报价或样纹');
  return offer;
}

async function sign(p, go, committed, before, label) {
  const { craft, stones, focus, sand, seconds } = quotes[label];
  const offer = await cancel(p, before, label);
  const posted = await committed(p, 'forge-commit');
  const { state, action } = await workshop(p, posted);
  const { id, intent } = action;
  assert.equal(action.kind, 'forge');
  assert.equal(intent.craft, craft);
  assert.equal(JSON.parse(action.quote).seconds, seconds);
  const old = balance(before), paid = balance(posted);
  assert.deepEqual(paid, { stones: old.stones - stones, focus: old.focus - focus, sand: old.sand - sand });
  assert(posted.assetsHash !== before.assetsHash);
  let pending = posted;
  if (label === 'mark') {
    assert.deepEqual([state.job.id, state.job.kind, state.job.remainingMs, state.job.passed],
      [id, craft, seconds * 1000, 9]);
    assert.equal(state.job.operation, posted.operation);
    assert.deepEqual(intent.guards, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    pending = await committed(p, 'forge-advance');
    assert.equal(pending.time - posted.time, seconds * 1000);
  } else {
    assert.equal(intent.mode, '普通');
    assert.equal(intent.lock, null);
  }
  const proposed = (await workshop(p, pending)).state.items[id];
  assert.equal(proposed.pending.kind, craft);
  if (label === 'mark') {
    await p.recover(pending, 'mark-pending-reload');
    await catalog(p, go, craft);
    assert.deepEqual((await workshop(p, pending)).state.items[id], proposed);
  }
  const applied = await committed(p, 'forge-swap');
  assert.deepEqual(balance(applied), balance(pending), '裁定候选又一次扣款');
  const item = (await workshop(p, applied)).state.items[id];
  assert.equal(item.pending, null);
  if (label === 'mark') {
    assert.equal(item.passedNine, true);
    assert.deepEqual(item.mark, { name: '千锋', tier: '清霆' });
    assert.deepEqual(item.pair, proposed.pair, '铭雷改掉了已确认的实纹');
  } else {
    assert.equal(item.pair.length, 2);
    assert.deepEqual(item.pair, proposed.pending.pair);
  }
  await p.recover(applied, label + '-reload');
  await catalog(p, go, craft);
  sameFrame(applied, await p.check(label + '-restored', true));
  assert.deepEqual((await workshop(p, applied)).state.items[id], item);
  p.log.workshop[label] = {
    craft, offer, id, original: before.pointer, paidAt: posted.pointer, appliedAt: applied.pointer,
    confirmed: posted.operation, ready: pending.operation, replaced: applied.operation,
    appliedHash: applied.checksum, pair: item.pair, mark: item.mark, nine: item.passedNine,
    before: old, after: paid, seconds, cancelledWithoutWrite: true, persisted: true,
  };
  return applied;
}

async function custom(p, go, committed, marked) {
  await p.hit('gear-定作');
  for (const index of [0, 1]) await committed(p, 'forge-study-' + index);
  const order = await committed(p, 'forge-supply');
  const { job } = (await workshop(p, order)).state;
  assert.deepEqual([job.kind, job.plan.material, job.plan.count, job.remainingMs], ['备料', '洗练石', 18, 25920000]);
  const ready = await committed(p, 'forge-advance');
  assert.equal(ready.time - order.time, job.remainingMs);
  assert.equal(Number(ready.stock['洗练石']) - Number(order.stock['洗练石'] ?? 0), 18);
  await cancel(p, ready, 'custom');
  const signed = await committed(p, 'forge-commit');
  const { action: { id, intent }, state } = await workshop(p, signed);
  assert.deepEqual([intent.craft, state.job.kind, state.job.remainingMs], ['定作', '定作', 900000]);
  assert.equal(id, p.log.workshop.mark.id);
  assert.equal(Number(ready.reading.stones) - Number(signed.reading.stones), 360);
  assert.equal(Number(ready.reading.mind) - Number(signed.reading.mind), 720);
  assert.equal(Number(ready.stock['洗练石']) - Number(signed.stock['洗练石'] ?? 0), 18);
  const applied = await committed(p, 'forge-advance');
  assert.equal(applied.time - signed.time, 900000);
  const final = (await workshop(p, applied)).state;
  assert.equal(final.job, null);
  assert.equal(final.items[id].pending, null);
  assert.deepEqual(final.items[id].pair.map(a => a.name), intent.pair);
  assert.deepEqual(final.items[id].pair.map(a => a.grade), ['天', '天']);
  assert.deepEqual(final.items[id].mark, p.log.workshop.mark.mark);
  await p.recover(applied, 'custom-reload');
  await catalog(p, go, '定作');
  assert.deepEqual((await workshop(p, applied)).state, final);
  sameFrame(applied, await p.check('custom-restored', true));
  p.log.workshop.custom = {
    id, initial: marked.pointer, supply: order.operation, confirmed: signed.operation, filled: applied.operation,
    saved: applied.checksum, seconds: 900, washStones: 18, stones: 360, focus: 720,
    pair: final.items[id].pair, persisted: true,
  };
}

export async function gearWalk(p, { go, committed, v20 }) {
  assert.equal(v20.original.version, 20);
  p.log.workshop = { fixture: 'V20 · 用界面开卷与导入的合成旧器', original: v20.original.sha256 };
  const counts = {};
  const count = async (name, expected) => {
    const list = p.page.locator('[data-qa=gear-' + name + '] option');
    const choices = await list.allTextContents();
    assert.equal(choices.length, expected, name);
    assert.equal(new Set(choices).size, expected, '图鉴重复：' + name);
    counts[name] = choices.length;
  };
  await catalog(p, go, '器谱');
  await count('relics', 54);
  sameFrame(v20, await p.check('gear', true));
  for (const [tab, label] of [['套装', 'sets'], ['功法', 'books'], ['定作', 'custom'], ['洗练', 'wash']]) {
    await p.hit('gear-' + tab);
    if (tab === '套装') {
      await count('sets', 9);
      const slots = await p.page.locator('[data-qa=gear-members] small').allTextContents();
      assert.deepEqual(slots, Array(4).fill('只见图样'));
      await p.expect({ scene: 'gear' }, '实有 0 件', '实佩 0 / 4', '万象铭', '孤剑', '不叠');
    }
    if (tab === '功法') { await count('books', 18); await count('combos', 10); }
    if (tab === '定作') await count('affixes', 12);
    sameFrame(v20, await p.check(label, true));
  }
  p.log.workshop.counts = counts;
  if (['desktop', 'phone'].includes(p.log.name)) {
    const washed = await sign(p, go, committed, v20, 'wash');
    await p.hit('gear-铭雷');
    await count('marks', 12);
    const order = await committed(p, 'forge-supply');
    const { job } = (await workshop(p, order)).state;
    assert.deepEqual([job.kind, job.plan.material, job.plan.count, job.remainingMs], ['备料', '业砂', 10, 7800000]);
    assert.equal(balance(order).sand, balance(washed).sand);
    const ready = await committed(p, 'forge-advance');
    assert.equal(ready.time - order.time, 7800000);
    assert.equal(balance(ready).sand - balance(order).sand, 10);
    p.log.workshop.supply = { order: order.operation, delivery: ready.operation, ms: 7800000, sand: 10 };
    const marked = await sign(p, go, committed, ready, 'mark');
    await custom(p, go, committed, marked);
  } else {
    await p.hit('gear-铭雷');
    await count('marks', 12);
    sameFrame(v20, await p.check('mark', true));
  }
}
