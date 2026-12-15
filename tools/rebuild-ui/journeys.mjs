import assert from 'node:assert/strict';
import { migrationWalk } from './migration.mjs';
import { arenaWalk } from './arena-walk.mjs';
import { gearWalk } from './gear-walk.mjs';
import { inspect, sameFrame } from './ledger.mjs';

const ready = { busy: false, mode: 'writer' };
const field = (p, id) => p.page.locator('[data-qa="' + id + '"]').innerText();
const compact = text => text.replace(/[\s,，]/g, '');

// Read the real G05 head after each successful action. A busy→ready animation
// alone is not evidence of a commit, and a rejection cannot masquerade as one.
async function committed(p, id, expected = {}, ...text) {
  const before = await p.state();
  await p.hit(id);
  await p.expect({ ...ready, version: Number(before.version) + 1, ...expected }, ...text);
  const frame = await p.frame(id);
  assert.equal(frame.previous, before.pointer, id + ' 不是一笔连续提交');
  assert.equal(frame.status, 'accepted');
  return frame;
}

// Preserve one-tap contextual shortcuts on the original playthrough. Only
// use secondary navigation when the destination isn't directly offered.
async function go(p, scene) {
  const from = (await p.state()).scene;
  const primary = { fight: 'tower', field: 'cave', world: 'sect', friend: 'sect',
    rebirth: 'cultivation', mirror: 'cultivation', heaven: 'cultivation' }[scene];
  const direct = await p.button('nav-' + scene).isVisible();
  if (!direct && primary) {
    await p.hit('nav-' + primary);
    await p.expect({ scene: primary, busy: false });
  }
  await p.hit('nav-' + scene);
  const result = await p.expect({ scene, busy: false });
  p.log.routes.push({ from, to: scene, taps: direct ? 1 : 2 });
  return result;
}

async function dismiss(p, origin, how = 'Escape') {
  if (how === 'backdrop') {
    const box = await p.page.locator('dialog[open]').boundingBox();
    assert(box.x > 4 || box.y > 4, '遮罩不可达');
    if (p.log.touch) await p.page.touchscreen.tap(4, 4);
    else await p.page.mouse.click(4, 4);
  } else if (how === 'Escape') await p.page.keyboard.press('Escape');
  else await p.hit(how);
  await p.page.locator('dialog[open]').waitFor({ state: 'hidden' });
  await p.focus(origin);
  p.log.returnedTo++;
}

async function settings(p) {
  await p.hit('settings');
  await p.page.locator('dialog[open]').waitFor();
}
async function closeIfOpen(p) {
  if (await p.page.locator('dialog[open]').count()) await dismiss(p, 'settings');
}

async function opening(p) {
  const old = await p.frame('before-restart');
  await settings(p);
  await p.hit('reset');
  await p.expect({ scene: 'opening', busy: false }, '另启一卷');
  sameFrame(old, await p.frame('before-selection'));
  return old;
}

async function fork(p, old, start) {
  await p.expect({ ...ready, scene: 'home' });
  const next = await p.check('entry-' + start + '-' + p.log.forks.length, true);
  assert.notEqual(next.branch, old.branch);
  assert.equal(next.forkedFrom, old.pointer);
  assert.equal(next.start, start);
  sameFrame(old, await inspect(p.page, old.pointer));
  p.log.forks.push({ start, from: old.branch, to: next.branch, retained: old.pointer, checksum: old.checksum });
  return next;
}

async function fresh(p, domains) {
  assert.equal(await p.check('opening', true), null);
  await p.hit('new-life');
  await p.expect({ ...ready, scene: 'home', theme: 'ink' }, '炼气');
  const first = await p.check('fresh', true);
  assert.equal(first.start, 'fresh');
  p.log.navigation = p.log.views.at(-1).navigation;
  assert.deepEqual(p.log.navigation.labels, ['仙山', '修行', '洞府', '锁妖塔', '物篇', '人间', '长生录']);
  assert.equal(first.time, 0);
  assert.equal(Number(first.reading.qi), 20);
  assert.equal(Number(first.reading.stones), 75);
  if (p.log.reduced) {
    const reduced = await p.page.evaluate(() => ({
      matches: matchMedia('(prefers-reduced-motion: reduce)').matches,
      running: document.getAnimations().filter(a => a.playState === 'running').length,
    }));
    assert.deepEqual(reduced, { matches: true, running: 0 });
    p.log.motion = reduced;
  }
  for (let i = 0; i < 40 && (await p.state()).focus !== 'settings'; i++) await p.page.keyboard.press('Tab');
  await p.focus('settings');
  await p.page.keyboard.press('Enter');
  await p.page.locator('dialog[open]').waitFor();
  await p.check('settings', true);
  await dismiss(p, 'settings');
  await settings(p);
  await dismiss(p, 'settings', 'backdrop');
  sameFrame(first, await p.frame('drawer-return'));

  await go(p, 'cultivation');
  await p.check('cultivation');
  const breathed = await committed(p, 'p-breathe');
  assert(Number(breathed.reading.qi) > Number(first.reading.qi));
  for (let i = 0; i < 6; i++) await committed(p, 'p-point');
  await committed(p, 'p-breathe');
  await p.expect(ready, '纯自守余量16', '护器余量31', '护识余量27');
  const gate = await p.check('defenses', true);
  const passed = await committed(p, 'p-self', {}, '筑基');
  assert.notEqual(gate.reading.realm, passed.reading.realm);
  await p.check('foundation', true);
  await go(p, 'rebirth');
  sameFrame(passed, await p.check('rebirth'));
  await go(p, 'cave');
  const warm = await committed(p, 'water-warm');
  assert.match(compact(await field(p, 'water-report')), /520秒/);
  // Time before this click is real elapsed time, but was not yet authorized
  // crop work. Use a non-integer second to catch threshold/rounding shortcuts.
  p.log.wall += 12137;
  await p.page.context().clock.setFixedTime(p.log.wall);
  const seed = await committed(p, 'field-start');
  assert.equal(seed.time - warm.time, 12137);
  assert.equal(seed.wall - warm.wall, 12137);
  assert.equal(seed.reading.at, '0');
  await p.check('warm', true);
  await settings(p);
  const brewed = await committed(p, 'advance-600', { pills: 1 });
  assert.equal(brewed.time - seed.time, 600000);
  assert.equal(brewed.wall, seed.wall);
  assert.equal(brewed.reading.at, '600000');
  await closeIfOpen(p);
  await go(p, 'cave');
  assert.match(compact(await field(p, 'cave-stock')), /聚气丹1/);
  await p.check('first-pill', true);
  await go(p, 'tower');
  const old = await field(p, 'tower-gear');
  const gear = await committed(p, 'tower-change');
  const changed = await field(p, 'tower-gear');
  assert.notEqual(changed, old);
  assert.match(changed, /斩岳.*乙/);
  await p.check('tower', true);
  const signed = await arenaWalk(p, { go, committed, domains, gear });
  await settings(p);
  const paper = await committed(p, 'theme', { theme: 'paper' });
  assert.equal(signed.assetsHash, paper.assetsHash);
  await closeIfOpen(p);
  await p.recover(paper, 'paper-reload');
  await p.expect({ theme: 'paper', pills: 1 });
  await go(p, 'tower');
  assert.equal(await field(p, 'tower-gear'), changed, '试换兵形跨刷新丢失');
  p.log.fresh = { realm: [first.reading.realm, gate.reading.realm, passed.reading.realm],
    points: 6, change: [old, changed], warmSeconds: 520, controlledMs: brewed.time - seed.time,
    beforeConsentMs: seed.time - warm.time, plantedAtMs: seed.reading.at,
    pills: Number(paper.reading.pills), theme: paper.theme };
  await go(p, 'world');
  await p.check('map', true);
  const travel = await committed(p, 'atlas-depart');
  assert.equal(travel.time, paper.time);
  await p.storage();
  return travel;
}

async function away(p, before) {
  // Shut the browser down. The same synthetic profile now returns ten minutes
  // later; a read-only page must not settle another person's world.
  p.log.wall += 600000;
  p.page = await p.relaunch();
  await p.expect({ scene: 'home', mode: 'observer', busy: false });
  sameFrame(before, await p.frame('away-observer'));
  await p.hit('takeover');
  await p.expect({ ...ready, version: Number(before.version) + 1 }, '归山简报');
  const returned = await p.check('return', true);
  assert.equal(returned.time - before.time, 600000);
  assert.equal(returned.wall - before.wall, 600000);
  assert.equal(returned.previous, before.pointer);
  assert.equal(returned.reading.life, before.reading.life);
  assert.equal(returned.reading.epoch, before.reading.epoch);
  assert.match(returned.reading.realm, /筑基/);
  assert(Number(returned.reading.pills) > Number(before.reading.pills), '已授权的灵田未结算');
  await p.recover(returned, 'return-no-repeat');
  await go(p, 'world');
  await p.expect(ready, '驿讯已达');
  const exercise = await committed(p, 'atlas-general', {}, '余兵4');
  assert.equal(exercise.assetsHash, returned.assetsHash, '玉壶演练发了实赏');
  await go(p, 'chronicle');
  await p.expect(ready, '发生·', '获知·', '驿书');
  if (p.log.arena.frost) {
    // The earlier claim and victory both survive the second match, travel,
    // theme change, a simulated absence and a full browser process restart.
    for (const title of ['锁妖塔实战', '寒潭实战']) {
      const entries = p.page.locator('.lj-journal li b').filter({ hasText: title });
      assert.equal(await entries.count(), 1, '长生录应各有一笔 ' + title);
    }
  }
  await p.check('chronicle', true);
  p.log.offline = { elapsed: returned.wall - before.wall, from: before.time, to: returned.time,
    pills: [before.reading.pills, returned.reading.pills], noExtraPost: true, restart: true };
}

async function commerce(p) {
  await go(p, 'cave');
  for (const room of ['阵盘', '百艺', '市坊']) {
    await p.hit('cave-' + room);
    await p.check('room-' + room);
  }
  const before = await p.frame('before-sale');
  const sold = await committed(p, 'sell-南岸', {}, '净入囊');
  assert.equal(Number(before.reading.pills) - Number(sold.reading.pills), 1);
  assert.equal(Number(sold.reading.stones) - Number(before.reading.stones), sold.sale.net);
  assert.equal(sold.sale.net + sold.sale.commission, sold.sale.gross);
  assert.deepEqual(sold.sale, { town: '南岸', gross: 24, commission: 2, net: 22 });
  await go(p, 'sect');
  await p.hit('dao-商');
  const recall = await committed(p, 'dao-learn');
  assert.equal(recall.assetsHash, sold.assetsHash);
  await p.check('merchant');
  await p.hit('sect-南阵');
  const handover = await committed(p, 'guard-handover');
  assert.equal(handover.assetsHash, sold.assetsHash);
  await p.check('friend-post');
  await p.hit('sect-公库');
  for (const vote of ['council', 'autonomy']) {
    const result = await committed(p, 'fund-' + vote);
    assert.equal(result.assetsHash, sold.assetsHash);
  }
  await p.hit('fund-founder');
  const authorized = await committed(p, 'fund-yes');
  assert(authorized.grant.approved);
  assert.equal(authorized.grant.balance, 200);
  assert.notEqual(authorized.assetsHash, sold.assetsHash);
  assert.equal(authorized.reading.stones, sold.reading.stones);
  await p.check('grant', true);
  await go(p, 'friend');
  sameFrame(authorized, await p.check('friend'));
  p.log.commerce = { sale: sold.sale, stones: [before.reading.stones, sold.reading.stones, authorized.reading.stones],
    publicGrant: authorized.grant, dao: '商', balanceSeparated: true };
}

async function farm(p) {
  const old = await opening(p);
  await p.hit('new-lujin');
  const start = await fork(p, old, 'lujin');
  assert.equal(Number(start.reading.stones), 900);
  assert.equal(start.time, 0);
  await go(p, 'field');
  await committed(p, 'seed');
  const grass = await committed(p, 'advance-200');
  assert.equal(Number(grass.reading.herbs), 1);
  const fire = await committed(p, 'advance-400');
  assert.equal(Number(fire.reading.inProcess), 2);
  await committed(p, 'advance-490', { pills: 0 }, '90秒');
  const mid = await p.check('490', true);
  await p.recover(mid, '490-reload');
  await go(p, 'field');
  await p.expect(ready, '90秒');
  await committed(p, 'advance-580', { pills: 1 }, '聚气丹1');
  const pill = await p.check('580-first', true);
  assert.equal(pill.time, 580000);
  await p.recover(pill, '580-reload');
  await go(p, 'home');
  await p.check('580-home', true);
  await p.expect({ scene: 'home', pills: 1 }, '聚气丹');
  await p.hit('receipt');
  await p.page.locator('dialog[open]').waitFor();
  await p.expect(ready, pill.operation);
  sameFrame(pill, await p.check('ledger'));
  await dismiss(p, 'receipt');
  return pill;
}

async function battle(p, pill) {
  await go(p, 'fight');
  await p.expect({ won: false }, '照水', '14.4秒', '不发真赏');
  await p.check('defeat');
  await p.hit('late');
  await p.expect(ready, '迟归', '1.6秒', '823.68');
  await committed(p, 'battle', { hit: 1 }, '120Hz');
  await committed(p, 'next', { hit: 2 }, '1.6秒', '823.68');
  await p.check('second-strike');
  await committed(p, 'finish', { won: true }, '11.6秒', '1200', '不发真赏');
  const won = await p.check('win', true);
  assert.equal(won.assetsHash, pill.assetsHash, '试影改了实物或发了真赏');
  assert.equal(won.time, pill.time, '120Hz 战斗刻流入天地历');
  return won;
}

async function twoTabs(p, won) {
  await go(p, 'field');
  const second = await p.sibling();
  sameFrame(won, await second.check('second-observer'));
  await go(second, 'field');
  assert(await second.button('advance-980').isDisabled(), '旁观页可以写入');
  const before = await p.frame('old-writer');
  await p.hold(before, 'advance-980');
  const candidate = await p.page.evaluate(() => window.r10Gate.candidate);
  const after = await second.takeOver();
  assert.notEqual(after.pointer, candidate);
  await p.release();
  await p.expect({ mode: 'observer', busy: false, pills: 1 });
  const late = await p.check('late-rejected', true);
  sameFrame(before, late);
  assert.equal(late.writer, after.writer);
  assert.equal(late.epoch, after.epoch);
  assert.equal(late.frames, before.frames);
  assert(await p.button('advance-980').isDisabled());
  p.log.takeover = { candidate, pointer: late.pointer, oldEpoch: before.epoch, newEpoch: late.epoch,
    oldAt: before.time, requestedAt: 980000, currentAt: late.time, unchanged: true };
  await p.storage();
  await p.page.close();
  p.page = second.page;
  await p.expect({ ...ready, pills: 1 });
}

async function relationship(p) {
  await go(p, 'book');
  await committed(p, 'loan', { owner: '沈砚', holder: '清玄' }, '不可转赠');
  await p.check('loan');
  const before = await committed(p, 'return', { holder: '沈砚' });
  await go(p, 'mirror');
  await p.hit('preview');
  await p.focus('cancel');
  await p.expect({ owner: '沈砚', stones: 900 }, '清玄', '375石');
  sameFrame(before, await p.check('gift-preview', true));
  await dismiss(p, 'preview', 'cancel');
  sameFrame(before, await p.check('gift-cancelled'));
  await p.hit('preview');
  p.log.wall += 1001;
  await p.page.context().clock.setFixedTime(p.log.wall);
  const target = await p.hold(before, 'confirm');
  if (p.log.touch) await p.page.touchscreen.tap(target.x, target.y);
  else await p.page.mouse.click(target.x, target.y);
  sameFrame(before, await p.frame('second-click-pending'));
  await p.release();
  await p.expect({ ...ready, version: Number(before.version) + 1, owner: '清玄', stones: 375, won: true });
  const gift = await p.check('gift-signed', true);
  assert.equal(gift.previous, before.pointer);
  assert.equal(gift.irreversible, before.pointer);
  assert.equal(gift.frames, before.frames + 1);
  assert.equal(gift.time - before.time, 1001);
  await p.recover(gift, 'gift-reload');
  for (const scene of ['home', 'book', 'fight', 'chronicle']) {
    await go(p, scene);
    await p.expect({ owner: '清玄', stones: 375, won: true }, '清玄');
    sameFrame(gift, await p.check('gift-' + scene));
  }
  p.log.lujin = { deliveredAt: 580000, won: gift.reading.win, owner: gift.reading.owner,
    stones: gift.reading.stones, elapsedWhileReading: gift.time - before.time, singleSignature: true, sameLedger: true };
}

export async function journey(p, domains) {
  p.log.routes = [];
  const paper = await fresh(p, domains);
  await away(p, paper);
  await commerce(p);
  const pill = await farm(p);
  const won = await battle(p, pill);
  await twoTabs(p, won);
  await relationship(p);
  await migrationWalk(p, { opening, fork, go, settings, closeIfOpen, committed, gearWalk });
  const destinations = new Set(p.log.routes.map(r => r.to));
  assert.deepEqual(destinations, new Set(['home', 'cultivation', 'cave', 'field', 'tower', 'fight',
    'friend', 'book', 'sect', 'world', 'chronicle', 'mirror', 'rebirth', 'heaven']));
  for (const route of p.log.routes) {
    assert.equal(route.taps, 1, '原路径多出一层：' + JSON.stringify(route));
  }
}
