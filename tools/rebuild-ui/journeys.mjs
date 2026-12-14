import assert from 'node:assert/strict';

// Fixed expectations independent of the UI data files. Columns from the
// 单改迟归 rows in model/results/frost-events.csv, before the terminal screen.
const events = [
  [0.3, 336, 6240, 4800], [1.6, 823.68, 5416.32, 4800], [2.3, 336, 5080.32, 4800],
  [2.4, 720, 5080.32, 4080], [2.9, 288, 4792.32, 4080], [3.6, 823.68, 3968.64, 4080],
  [4.3, 336, 3632.64, 4080], [4.4, 720, 3632.64, 3360], [5.6, 624, 3008.64, 3360],
  [6.3, 336, 2672.64, 3360], [6.4, 720, 2672.64, 2640], [7.6, 823.68, 1848.96, 2640],
  [8.3, 336, 1512.96, 2640], [8.4, 720, 1512.96, 1920], [9.6, 823.68, 689.28, 1920],
  [10.3, 336, 353.28, 1920], [10.4, 720, 353.28, 1200],
];
const initial = { owner: '沈砚', stones: 900, arranged: false, won: false, receipts: 0, rewards: 0 };
const acceptedWater = { arranged: true, water: 'furnace', receipts: 1, owner: '沈砚', stones: 900 };
const unchanged = ({ owner, stones, arranged, won, receipts, receipt, rewards }) =>
  ({ owner, stones, arranged, won, receipts, receipt, rewards });
const same = (before, after) => assert.deepEqual(unchanged(before), unchanged(after));

async function reset(p) {
  await p.hit('reset');
  await p.hit('confirm-reset');
  await p.expect({ ...initial, page: 'home', phase: 'ready', requests: 0 }, '一夜归山');
}

async function water(p, full) {
  await p.expect({ page: 'home', ...initial }, '查四株青灵草');
  await p.check('home', true);
  await p.hit('grass');
  await p.expect({ page: 'cause' }, '两株已入炉', '两株已交船', '余草0株');
  await p.check('cause', full);
  await p.hit('cave');
  const before = await p.expect({ page: 'cave' }, '凝石的两股水', '580→520秒', '每小时少凝12石');
  await p.check('cave', full);
  await p.hit('water');
  await p.expect({ phase: 'preview' }, '580', '520', '少凝12石');
  await p.hit('expand');
  const draft = await p.expect({ phase: 'preview', requests: 0 }, /520.*920.*1320/);
  same(before, draft);
  await p.check('three-furnaces', true);
  await p.hit('cancel');
  same(before, await p.expect({ page: 'cave', phase: 'ready', requests: 0 }, '580→520秒'));
  await p.hit('water');
  await p.hit('confirm', p.options.touch ? 'doubleTap' : 'dblclick');
  same(before, await p.submitting(1));
  const receipt = await p.expect({ ...acceptedWater, page: 'cave', phase: 'success', requests: 1 },
    '水已回炉', '还没有新丹', 'LJ-1-water');
  assert.equal(receipt.receipt, 'LJ-1-water');
  const pointer = await p.page.evaluate(() => window.g06Audit().pointer.slice(-2));
  assert.equal(pointer.length, 2);
  assert.equal(pointer[0].action, 'confirm');
  assert.equal(pointer[1].action, 'pending');
  assert(pointer.every(event => event.type === (p.options.touch ? 'touch' : 'mouse')));
  assert.equal(pointer[0].x, pointer[1].x);
  assert.equal(pointer[0].y, pointer[1].y);
  await p.check('water-success', full);
  await p.hit('back');
  await p.expect({ ...acceptedWater, page: 'cause' }, '已改送炉边', '520秒');
  await p.hit('cave');
  await p.hit('receipt');
  await p.expect({ requests: 1 }, 'LJ-1-water', '520', '920', '1320');
  await p.check('water-receipt');
  await p.hit('close');
  await p.reload();
  await p.expect({ ...acceptedWater, page: 'home', requests: 0 }, '已约三炉');
  await p.hit('nav-cave');
  await p.expect({ ...acceptedWater, page: 'cave' }, 'LJ-1-water', '还没有新丹');
}

async function battle(p, full) {
  const start = await p.state();
  await p.hit('nav-fight');
  await p.expect({ page: 'fight' }, '14.4秒', '163.2', '照水', '不发奖励');
  await p.check('defeat', full);
  await p.hit('traces');
  for (const [i, second] of [0.9, 2.9, 6.9, 8.9, 12.9].entries()) {
    await p.hit('ice-' + i);
    await p.expect({ page: 'traces' }, '第' + second + '秒', '回剑撞冰', '92.16');
    assert.equal(await p.button('ice-' + i).getAttribute('aria-pressed'), 'true');
  }
  await p.check('ice', full);
  await p.hit('kit');
  const traceTop = p.log.actions.at(-1).target.paperTop;
  await p.expect({ page: 'kit' }, '照水', '迟归', '同一玄冥妖尊', '攻体各480');
  await p.hit('back');
  await p.expect({ page: 'traces' }, '第12.9秒');
  assert.equal(await p.button('ice-4').getAttribute('aria-pressed'), 'true');
  const restored = await p.state();
  assert.equal(restored.focus, 'kit');
  assert.equal(restored.top, traceTop);
  if (p.options.width === 320) assert(traceTop > 0, '未覆盖有局部滚动的返回');
  await p.hit('kit');
  await p.hit('late');
  await p.expect({ page: 'kit' }, '已换迟归', '去576', '去336', '回624');
  await p.check('kit', full);
  await p.hit('battle');
  await p.expect({ page: 'play' }, '0.3秒', '去剑336');
  await p.hit('next');
  await p.expect({ page: 'play' }, '1.6秒', '回剑穿隙823.68', '5416.32/6576');
  await p.check('second-strike', true);
  // The result of stepping must be visible without scrolling back up to see it.
  const strike = await p.page.locator('.lj-hit').evaluate(el => {
    const line = el.getBoundingClientRect();
    const reading = el.closest('.paper-scroll').getBoundingClientRect();
    return { line: [line.top, line.bottom], area: [reading.top, reading.bottom] };
  });
  p.log.strike = strike;
  assert(strike.line[0] >= strike.area[0] - 1 && strike.line[1] <= strike.area[1] + 1,
    '下一击读数不在可见纸面：' + JSON.stringify(strike));
  if (full) {
    await p.hit('toggle');
    await p.page.locator('.lj-hit').filter({ hasNotText: '823.68' }).waitFor();
    await p.hit('toggle');
    const paused = await p.expect({ page: 'play' }, '播放');
    // Longer than the largest inter-event interval, without a fake clock.
    await p.page.waitForTimeout(1500);
    assert.equal((await p.state()).text, paused.text, '暂停后击次仍在改变');
  }
  const win = async () => {
    const state = await p.expect({
      page: 'win', won: true, requests: start.requests, stones: start.stones,
      owner: start.owner, receipts: start.receipts, rewards: 0,
    }, '14.4秒', '11.6秒', '余血1200', '末剑入624', '敌余0', '不发奖励');
    assert.equal(state.receipt, start.receipt);
    return state.text;
  };
  await p.hit('finish');
  const direct = await win();
  await p.check('win', true);
  if (full) {
    await p.hit('replay');
    for (const [second, amount, enemy, self] of events) {
      await p.expect({ page: 'play' }, second + '秒', String(amount), enemy + '/6576', self + '/4800');
      await p.hit('next');
    }
    assert.equal(await win(), direct, '逐击与直达结局不一致');
    await p.hit('replay');
    await p.hit('toggle');
    await p.wait({ page: 'win' }, 25000);
    assert.equal(await win(), direct, '自然播放与直达结局不一致');
  }
  await p.hit('defeat');
  await p.expect({ page: 'fight', won: true }, '14.4秒', '试胜', '余血1200');
  await p.hit('result');
  assert.equal(await win(), direct);
  await p.reload();
  await p.expect({ page: 'home', won: true }, '试胜');
}

async function openMirror(p, capture = false) {
  await p.hit('nav-friend');
  await p.expect({ page: 'friend', owner: '沈砚' }, '空鞘', '非真剑');
  await p.check('friend', capture);
  await p.hit('book');
  await p.expect({ page: 'book', owner: '沈砚' }, '候潮', '青竹剑', '归沈砚持有', '沈砚取竹为剑');
  await p.check('book', capture);
  await p.hit('mirror');
  await p.expect({ page: 'mirror' }, '谁带走候潮', '尚未交割');
}

async function sign(p, choice, capture, cancel) {
  const owner = choice === 'gift' ? '清玄' : '沈砚';
  const stones = choice === 'gift' ? 375 : 75;
  await openMirror(p, capture && choice === 'gift');
  await p.hit(choice);
  const before = await p.expect({ owner: '沈砚', stones: 900 }, '新身将得' + stones + '石');
  await p.check(choice + '-mirror', capture);
  await p.hit('preview');
  const state = await p.expect({ phase: 'preview' }, owner, stones + '石');
  same(before, state);
  await p.check(choice + '-preview', true);
  if (cancel) {
    await p.hit('cancel');
    const cancelled = await p.wait({ page: 'mirror', phase: 'ready', requests: before.requests });
    same(before, cancelled);
    assert.equal(cancelled.focus, 'preview');
    assert.equal(await p.button(choice).getAttribute('aria-pressed'), 'true');
    await p.hit('back');
    await p.expect({ page: 'book', owner: '沈砚', stones: 900 }, '归沈砚持有', '空鞘');
    await p.hit('mirror');
    await p.hit(choice);
    await p.hit('preview');
  }
  await p.hit('confirm');
  same(before, await p.submitting(+before.requests + 1));
  const id = 'LJ-' + (+before.version + 1) + '-' + choice;
  const result = { owner, stones, receipt: id, receipts: +before.receipts + 1, rewards: 0 };
  await p.expect({ ...result, page: 'new', phase: 'success' }, owner + '持有', stones + '石', id);
  await p.check(choice + '-new', true);
  await p.hit('book');
  await p.expect({ ...result, page: 'book' }, '归' + owner + '持有', '新身盘缠' + stones + '石', id);
  await p.check(choice + '-book', capture);
  await p.hit('receipt');
  await p.expect(result, id, owner, stones + '石');
  await p.check(choice + '-receipt', capture);
  await p.hit('close');
  await p.reload();
  await p.expect({ ...result, page: 'new', requests: 0 }, id);
  await p.hit('nav-book');
  await p.expect({ ...result, page: 'book', requests: 0 }, '归' + owner + '持有', id);
}

export async function journeys(p) {
  const full = p.options.full;
  await water(p, full);
  await battle(p, full);
  await sign(p, 'gift', full, true);
  await reset(p);
  await sign(p, 'carry', full, false);
}

export async function rejection(p) {
  await openMirror(p);
  const before = await p.state();
  await p.hit('preview');
  await p.hit('confirm');
  same(before, await p.submitting(1));
  same(before, await p.expect({ phase: 'rejected', requests: 1 }, '重试'));
  await p.check('rejected', true);
  await p.hit('retry');
  await p.expect({ page: 'new', owner: '清玄', stones: 375, requests: 2, receipts: 1 }, 'LJ-1-gift');
}

export async function stale(p) {
  await p.hit('nav-cave');
  const before = await p.state();
  await p.hit('water');
  await p.hit('confirm');
  const outdated = await p.expect({ phase: 'stale', requests: 1 }, '重读');
  same(before, outdated);
  await p.check('stale', true);
  assert.equal(await p.button('confirm').count(), 0);
  await p.hit('reread');
  const reread = await p.wait({ phase: 'preview', requests: 1, reads: +outdated.reads + 1 });
  same(before, reread);
  assert(+reread.version > +before.version, '重读未更新版次');
  await p.hit('confirm');
  await p.expect({ ...acceptedWater, requests: 2, phase: 'success' }, 'LJ-2-water');
}

export async function late(p) {
  await p.hit('nav-cave');
  await p.hit('water');
  await p.hit('confirm');
  await p.wait({ phase: 'submitting', requests: 1, arranged: false });
  await p.hit('close');
  await p.hit('nav-fight');
  const before = await p.wait({ page: 'fight', arranged: false });
  await p.page.waitForTimeout(2500);
  const after = await p.expect({ page: 'fight', requests: 1 }, '冰上折锋');
  assert.equal(after.sheet, null);
  assert.equal(after.text, before.text);
  await p.check('late-away', true);
  await p.hit('nav-cave');
  await p.expect({ ...acceptedWater, requests: 1 }, 'LJ-1-water');
  await p.check('late-reread', true);
}

export async function lateReset(p) {
  await openMirror(p);
  await p.hit('preview');
  await p.hit('confirm');
  await p.wait({ phase: 'submitting', requests: 1 });
  await p.hit('close');
  await reset(p);
  await p.page.waitForTimeout(2500);
  await p.expect({ ...initial, page: 'home' }, '一夜归山');
  await p.reload();
  await p.hit('nav-book');
  await p.expect({ ...initial, page: 'book' }, '归沈砚持有');
  await p.check('late-reset');
}

export async function noStorage(p) {
  await p.hit('nav-cave');
  await p.hit('water');
  await p.hit('confirm');
  await p.expect({ ...acceptedWater, storage: 'memory', phase: 'success' }, 'LJ-1-water');
  await p.reload();
  await p.expect({ ...initial, storage: 'memory', page: 'home' }, '一夜归山');
  await p.check('memory-reentry', true);
}

export async function keyboard(p) {
  const motion = await p.page.evaluate(() => ({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    running: document.getAnimations().filter(a => a.playState === 'running').length,
  }));
  p.log.motion = motion;
  assert.deepEqual(motion, { reduced: true, running: 0 });
  await p.tabTo('grass');
  await p.press('Enter');
  await p.wait({ page: 'cause' });
  await p.tabTo('cave');
  const source = await p.state();
  await p.press('Space');
  await p.wait({ page: 'cave' });
  await p.tabTo('water');
  const field = await p.state();
  await p.press('Enter');
  const draft = await p.wait({ phase: 'preview' });
  assert.equal(draft.focus, 'cancel', '预览应默认聚焦取消');
  await p.check('focus-cancel', true);
  await p.press('Tab');
  assert.equal((await p.state()).focus, 'confirm');
  await p.press('Escape');
  const returned = await p.wait({ phase: 'ready', page: 'cave', requests: 0 });
  assert.equal(returned.focus, 'water');
  assert.equal(returned.top, field.top);
  await p.check('focus-restored', true);
  await p.press('Escape');
  const original = await p.wait({ page: 'cause' });
  assert.equal(original.focus, 'cave');
  assert.equal(original.top, source.top);
  await p.press('Enter');
  await p.hit('water');
  const box = await p.page.locator('dialog[open]').boundingBox();
  assert(box.x > 4 || box.y > 4, '无法触及遮罩');
  await p.act('backdrop', () => p.page.mouse.click(4, 4));
  assert.equal((await p.wait({ phase: 'ready', requests: 0 })).focus, 'water');
  await p.hit('water');
  await p.reload();
  await p.expect({ ...initial, page: 'home', requests: 0 }, '一夜归山');
  await p.hit('settings');
  await p.check('settings');
  await p.hit('scenario-reject');
  await p.hit('nav-cave');
  await p.hit('water');
  await p.hit('confirm');
  await p.expect({ phase: 'rejected', requests: 1, receipts: 0 }, '拒绝');
}

export async function largeText(p) {
  await p.hit('nav-cave');
  await p.hit('water');
  const sizes = () => p.page.evaluate(() => ({
    root: parseFloat(getComputedStyle(document.documentElement).fontSize),
    paragraph: parseFloat(getComputedStyle(document.querySelector('.sheet-scroll p')).fontSize),
  }));
  const normal = await sizes();
  // Change the real font scale, not the bitmap size or devicePixelRatio.
  await p.page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const enlarged = await sizes();
  p.log.fonts = { normal, enlarged };
  assert(enlarged.root >= 2 * normal.root && enlarged.paragraph >= 2 * normal.paragraph - 0.1,
    JSON.stringify(p.log.fonts));
  await p.hit('expand');
  await p.expect({ phase: 'preview' }, '520', '920', '1320');
  await p.check('water-200', true);
  await p.hit('cancel');
  await p.hit('nav-mirror');
  await p.hit('gift');
  await p.hit('preview');
  await p.expect({ phase: 'preview' }, '沈砚', '清玄', '375石', '返回不能撤销');
  await p.check('gift-200', true);
  await p.page.locator('.sheet-scroll').hover();
  await p.act('scroll-detail', () => p.page.mouse.wheel(0, 1200));
  await p.page.waitForFunction(() => {
    const el = document.querySelector('.sheet-scroll');
    return el.scrollTop > 0 && el.scrollHeight - el.scrollTop - el.clientHeight <= 1;
  });
  await p.check('gift-200-bottom', true);
  await p.hit('cancel');
  await p.expect({ ...initial, page: 'mirror', requests: 0 }, '尚未交割');
}
