import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inspect, sameFrame } from './ledger.mjs';

const initial = {
  page: 'home', owner: '沈砚', stones: 900, at: 0, grass: 0, pills: 0, remaining: '',
  won: false, mode: 'writer', phase: 'ready',
};
const gifted = { owner: '清玄', stones: 375, at: 580, pills: 1, won: true };
const awarded = '候潮现主为清玄，已赠出，原身不再持有';
const trialOnly = '旧战试影，不发真赏';

async function committed(p, action, expected, ...parts) {
  const before = await p.state();
  await p.hit(action);
  return p.expect({ receipts: +before.receipts + 1, version: +before.version + 1, phase: 'ready', ...expected }, ...parts);
}

async function dismiss(p, origin, how = 'Escape') {
  if (how === 'backdrop') {
    const box = await p.page.locator('dialog[open]').boundingBox();
    assert(box.x > 4 || box.y > 4, '遮罩不可达');
    if (p.log.touch) await p.page.touchscreen.tap(4, 4);
    else await p.page.mouse.click(4, 4);
  } else if (how === 'Escape') await p.page.keyboard.press('Escape');
  else await p.hit(how);
  await p.page.locator('dialog[open]').waitFor({ state: 'detached' });
  await p.focus(origin);
  p.log.returnedTo++;
}

async function start(p) {
  await p.expect(initial, '芦津仙山', '芦津一夜', '900石');
  const first = await p.check('home', true);
  assert.equal(first.choice, null);
  if (p.log.reduced) {
    const reduced = await p.page.evaluate(() => ({
      matches: matchMedia('(prefers-reduced-motion: reduce)').matches,
      running: document.getAnimations().filter(a => a.playState === 'running').length,
    }));
    assert.deepEqual(reduced, { matches: true, running: 0 });
    p.log.motion = reduced;
  }
  // Tab navigation, Escape and backdrop dismissal all return focus to the
  // actual opener, including on the two smallest layouts.
  for (let i = 0; i < 24 && (await p.state()).focus !== 'settings'; i++) await p.page.keyboard.press('Tab');
  await p.focus('settings');
  await p.page.keyboard.press('Enter');
  await p.page.locator('dialog[open]').waitFor();
  await p.check('settings');
  await dismiss(p, 'settings');
  await p.hit('settings');
  await dismiss(p, 'settings', 'backdrop');
  sameFrame(first, await p.frame('drawer-return'));
}

async function farm(p) {
  await p.hit('cave');
  await p.expect({ page: 'cave' }, '青灵草', '播种');
  await p.check('cave');
  await committed(p, 'seed', { growing: true, at: 0 });
  await committed(p, 'advance-200', { at: 200, grass: 1, pills: 0 }, '青灵草1');
  await p.check('200-grass');
  await committed(p, 'advance-400', { at: 400, grass: 0, pills: 0, remaining: 180 }, '在制2株');
  assert.equal((await p.check('400-fire', true)).inProcess, 2);
  await committed(p, 'advance-490', { at: 490, remaining: 90 }, '余90秒');
  const mid = await p.check('490');
  await p.recover(mid, '490-reload');
  await p.hit('nav-cave');
  await p.expect({ page: 'cave', at: 490, remaining: 90 }, '余90秒');
  sameFrame(mid, await p.check('490-recovered', true));
  await committed(p, 'advance-580', { at: 580, remaining: '', pills: 1 }, '聚气丹1');
  const pill = await p.check('580-first', true);
  await p.recover(pill, '580-reload');
  await p.expect({ page: 'home', pills: 1 }, '聚气丹1', '580秒', pill.operation);
  await p.hit('cave');
  await p.hit('home');
  await p.expect({ page: 'home', pills: 1 }, '聚气丹1', '580秒', pill.operation);
  sameFrame(pill, await p.check('580-home', true));
  await p.hit('nav-book');
  await p.expect({ page: 'book' }, '聚气丹1', '580秒', pill.operation);
  await p.hit('receipt');
  await p.expect({ pills: 1 }, '580秒', pill.operation);
  sameFrame(pill, await p.check('580-ledger', true));
  await dismiss(p, 'receipt', 'close');
  return pill;
}

async function battle(p, pill) {
  await p.hit('nav-fight');
  await p.expect({ page: 'fight', won: false }, '照水', '14.4秒败', '163.2', '撞冰5次', trialOnly);
  await p.check('defeat', true);
  for (const [i, second] of [0.9, 2.9, 6.9, 8.9, 12.9].entries()) {
    await p.hit('ice-' + i);
    await p.expect({ page: 'fight' }, second + '秒', '92.16');
    assert.equal(await p.button('ice-' + i).getAttribute('aria-pressed'), 'true');
  }
  await p.hit('hold');
  await p.hit('hold-33');
  await p.expect({ won: false }, '3.3秒', '撞冰');
  await p.hit('hold-34');
  await p.expect({ won: false }, '3.4秒', '穿隙');
  sameFrame(pill, await p.check('hold-compare'));
  await dismiss(p, 'hold');
  await p.hit('late');
  await p.expect({ page: 'fight' }, '迟归', '1.6秒', '823.68');
  await committed(p, 'battle', { page: 'play', hit: 1 }, '120Hz', '0.3秒', '336');
  await committed(p, 'next', { page: 'play', hit: 2 }, '1.6秒', '回剑穿隙', '823.68', '5416.32');
  const second = await p.check('second-strike', true);
  assert.deepEqual(second.mark, { step: 2, style: '迟归' });
  await p.hit('toggle');
  await p.page.waitForFunction(() => Number(document.querySelector('.lujin').dataset.hit) > 2);
  await p.hit('toggle');
  await p.expect({ page: 'play', playing: false, phase: 'ready' }, '播放');
  const paused = await p.check('paused');
  await p.page.waitForTimeout(1500); // longer than the largest real inter-hit gap
  sameFrame(paused, await p.frame('still-paused'));
  await committed(p, 'finish', { page: 'win', won: true }, '11.6秒', '余血1200', '823.68', trialOnly);
  const won = await p.check('win', true);
  assert.equal(won.assetsHash, pill.assetsHash, '试影改了实物或奖励');
  assert.equal(won.productionHash, pill.productionHash, '试影改了炉田');
  await p.recover(won, 'win-reload');
  await p.expect({ page: 'home', won: true, pills: 1 }, '试胜', '11.6秒');
  return won;
}

async function twoTabs(p, won) {
  await p.hit('nav-cave');
  const second = await p.sibling();
  sameFrame(won, await second.check('second-observer', true));
  await second.hit('nav-cave');
  assert(await second.button('advance-980').isDisabled(), '旁观页可以写入');
  const before = await p.frame('old-writer');
  // Submit the actual 980s order. Pause only the response from the candidate
  // seal, then transfer the durable lease while that old task is in flight.
  await p.hold(before, 'advance-980');
  const candidate = await p.page.evaluate(() => window.r2Gate.candidate);
  const after = await second.takeOver();
  assert.notEqual(after.pointer, candidate);
  await p.release();
  await p.expect({ mode: 'observer', phase: 'error', at: 580, pills: 1 }, '落笔未生效');
  const late = await p.check('late-rejected', true);
  sameFrame(before, late);
  assert.equal(late.writer, after.writer);
  assert.equal(late.epoch, after.epoch);
  assert(await p.button('advance-980').isDisabled());
  p.log.takeover = {
    candidate, pointer: late.pointer, oldEpoch: before.epoch, newEpoch: late.epoch,
    oldAt: before.at, requestedAt: 980, currentAt: late.at, unchanged: true,
  };
  await p.storage();
  await p.page.close();
  p.page = second.page;
  await p.expect({ mode: 'writer', phase: 'ready', at: 580, pills: 1 });
}

async function sign(p, path) {
  const gift = path === 'gift';
  const owner = gift ? '清玄' : '沈砚';
  const stones = gift ? 375 : 75;
  const before = await p.frame('before-' + path);
  await p.hit('mirror');
  await p.hit(path);
  await p.hit('preview');
  await p.focus('cancel');
  await p.expect({ owner: '沈砚', stones: 900 }, owner, stones + '石');
  sameFrame(before, await p.check(path + '-preview', true));
  if (gift) {
    await dismiss(p, 'preview', 'cancel');
    sameFrame(before, await p.check('gift-cancelled'));
    await p.hit('preview');
    const target = await p.hold(before, 'confirm');
    // A second physical activation while the first commit is still pending.
    if (p.log.touch) await p.page.touchscreen.tap(target.x, target.y);
    else await p.page.mouse.click(target.x, target.y);
    sameFrame(before, await p.frame('second-click-pending'));
    await p.release();
  } else await p.hit('confirm');
  await p.expect({
    page: 'book', owner, stones, phase: 'ready', receipts: before.receipts + 1,
    version: Number(before.version) + 1,
  }, '候潮现主为' + owner, '新身盘缠', stones + '石');
  const signed = await p.check(path + '-signed', true);
  assert.equal(signed.choice, path);
  assert.equal(signed.worldStones, 975);
  assert.equal(signed.irreversible, before.pointer);
  assert.equal(signed.previous, before.pointer);
  assert.equal(signed.productionHash, before.productionHash);
  assert.equal(signed.combatHash, before.combatHash);
  return signed;
}

async function relationship(p, won) {
  await p.hit('nav-book');
  await p.expect({ page: 'book', owner: '沈砚' }, '候潮', '900石');
  await committed(p, 'loan', { owner: '沈砚' }, '清玄借持', '不可转赠');
  const loan = await p.check('loan', true);
  assert.equal(loan.holder, '清玄');
  await committed(p, 'return', { owner: '沈砚' }, '真剑在手');
  const back = await p.check('returned');
  assert.equal(back.holder, '沈砚');
  assert.equal(back.productionHash, won.productionHash);
  assert.equal(back.combatHash, won.combatHash);
  const gift = await sign(p, 'gift');
  await p.recover(gift, 'gift-reload');
  await p.expect({ ...gifted, page: 'home' }, awarded, '375石', '试胜', '聚气丹1');
  await p.check('gift-home', true);
  await p.hit('book');
  await p.expect({ ...gifted, page: 'book' }, awarded, '375石', '聚气丹1');
  await p.check('gift-book', true);
  await p.hit('nav-fight');
  await p.expect({ ...gifted, page: 'fight' }, awarded, trialOnly, '试胜', '11.6秒');
  await p.check('gift-fight', true);
  await p.hit('result');
  await p.expect({ ...gifted, page: 'win' }, '余血1200', trialOnly);
  sameFrame(gift, await p.check('after-gift-report'));
  await p.recover(gift, 'browser-restart', true);
  await p.expect({ ...gifted, page: 'home' }, awarded, '375石', '试胜', '聚气丹1');
  await p.hit('book');
  for (const id of ['loan', 'give']) {
    const before = await p.frame('before-denied-' + id);
    await p.hit(id);
    await p.expect({ ...gifted, phase: 'error', receipts: before.receipts + 1 }, '落笔未生效');
    const denied = await p.check('denied-' + id);
    assert.equal(denied.status, 'rejected');
    assert.equal(denied.version, gift.version);
    assert.equal(denied.domainHash, gift.domainHash);
    assert.equal(denied.assetsHash, gift.assetsHash);
  }
}

async function diagnostics(p) {
  const before = await p.frame('before-export');
  await p.hit('settings');
  const pending = p.page.waitForEvent('download');
  await p.hit('export');
  const blob = await pending;
  const bytes = await readFile(await blob.path());
  const raw = JSON.parse(bytes.toString('utf8'));
  const meta = raw.dump.find(table => table.name === 'meta');
  const head = meta.values[meta.keys.indexOf('head')];
  assert.equal(head.pointer, before.pointer);
  assert.equal(head.checksum, before.checksum);
  p.log.diagnostic = { pointer: head.pointer, checksum: head.checksum, bytes: bytes.length };
  await dismiss(p, 'settings', 'close');
  sameFrame(before, await p.frame('after-export'));
}

async function freshBranch(p, name) {
  const old = await p.frame('before-' + name);
  await p.hit('reset');
  await p.focus('cancel');
  await p.check(name + '-preview');
  await dismiss(p, 'reset', 'cancel');
  sameFrame(old, await p.frame(name + '-cancelled'));
  await p.hit('reset');
  await p.hit('confirm-reset');
  await p.expect(initial, '芦津仙山');
  const clean = await p.check(name, true);
  assert.notEqual(clean.branch, old.branch);
  assert.equal(clean.forkedFrom, old.pointer);
  sameFrame(old, await inspect(p.page, old.pointer));
  p.log.forks.push({ from: old.branch, to: clean.branch, retained: old.pointer, checksum: old.checksum });
  return old;
}

export async function journey(p) {
  p.log.forks = [];
  await start(p);
  const pill = await farm(p);
  const won = await battle(p, pill);
  await twoTabs(p, won);
  await relationship(p, won);
  await diagnostics(p);
  const giftBranch = await freshBranch(p, 'reset-for-carry');
  await p.hit('cave');
  await committed(p, 'seed', { growing: true, at: 0 });
  await committed(p, 'advance-980', { at: 980, pills: 2, remaining: '' }, '聚气丹2');
  await p.check('980-two', true);
  await p.hit('nav-book');
  const carried = await sign(p, 'carry');
  await p.recover(carried, 'carry-reload');
  await p.expect({ page: 'home', pills: 2, owner: '沈砚', stones: 75 }, '75石', '新身封护');
  const carryBranch = await freshBranch(p, 'reset-for-withdraw');
  await p.hit('cave');
  await committed(p, 'seed', { growing: true, at: 0 });
  await committed(p, 'cancel-400', { at: 400, grass: 2, pills: 0, remaining: '' }, '已撤令', '青灵草2');
  const retained = await p.check('400-withdraw', true);
  assert.equal(retained.inProcess, 0);
  for (const old of [giftBranch, carryBranch]) sameFrame(old, await inspect(p.page, old.pointer));
}
