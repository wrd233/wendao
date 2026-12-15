// Two production passes. See ../QA.md for reproducing the base seam.
import { run } from './driver.mjs';
import { bk, book, duel, enter, file, guest, herb, market, oath, old, pathOf, same, saved, volume } from './paths.mjs';
import { digest, intake, confirm, reject, paste } from './intake.mjs';

const phase = process.argv[2] || 'final';
const ink = 'guest-inkstone', boat = 'night-ferry', letter = 'guest-pine';
const choice = id => '[data-choice="' + id + '"]';
const active = id => bk('stage') + '[data-volume="' + id + '"]';
const motions = (t, el) => t.by(el).evaluate(node => node.getAnimations({ subtree: true })
  .filter(a => a.effect?.getComputedTiming()?.duration > 25 && a.playState === 'running')
  .map(a => a.animationName || a.constructor.name));

async function reload(t) {
  await t.page.reload();
  await t.ready(book);
  await t.wait(380);
  await notifications(t);
}
async function notifications(t) {
  const offline = 'dialog[data-sheet="shell:offline"]';
  const treasure = 'dialog[data-sheet="shell:curated"]';
  if (await t.by(offline).isVisible()) await t.use(offline + ' .ink-close', '合上离线简报');
  if (await t.by(treasure).isVisible()) await t.use(t.page.getByRole('button', { name: '暂缓择取' }), '暂缓择取');
  await t.gone('dialog[open]');
}
async function home(t) {
  await t.use(bk('back'), '回到长生录');
  await t.use('dialog[open] .ink-close', '合卷');
  await t.gone('dialog[open]');
  await t.ready(book);
}
async function readStory(t, id, keyboard = false) {
  await t.use(volume(id, 'ready') + ' ' + bk('read'), '读 · ' + id, keyboard ? 'Enter' : '');
  await t.ready(active(id));
}
async function stage(t, id, mood, frame, text) {
  const sel = active(id) + '[data-mood="' + mood + '"]';
  await t.ready(sel);
  await t.ready(sel + ' [data-choice]:enabled >> nth=0');
  const running = await motions(t, sel);
  const body = await t.shot(frame, t.reduced ? 180 : 820);
  t.check(body.includes(text), '实读 · ' + text);
  t.note(t.reduced ? !running.length : !!running.length, (t.reduced ? '减动静态 · ' : '展卷与意象 · ') + mood, running);
  t.note(await t.by(sel).evaluate(e => e.contains(document.activeElement)), '展卷焦点 · ' + mood);
}
async function answer(t, id, path, frame) {
  await t.use(choice(path.at(-1)), '答 · ' + path.at(-1));
  await t.ready(bk('result'));
  const sent = await t.read();
  const actual = pathOf(sent, id);
  t.check(same(path, actual), id + ' · 选择已记', actual);
  if (frame) await t.shot(frame, 820);
  return sent;
}
async function back(t) {
  await t.use(bk('return'), '回天机阁');
  await t.ready(bk('draft'));
}
async function following(t, id) {
  await t.use(bk('next'), '续读 · ' + id);
  await t.gone(bk('result'));
  await t.ready(active(id));
}
async function nextOf(t, id, title) {
  const button = bk('builtin') + '[data-volume="' + id + '"]';
  await t.use(button, '馆藏 · ' + title);
  await t.ready(bk('cover'));
  t.check((await t.by(bk('cover')).innerText()).includes(title), '馆藏卷封 · ' + title);
  await confirm(t, id);
}

async function folio(t) {
  const { by, use, page, shot, ready, read, check, note } = t;
  await enter(t);
  await intake(t);
  const before = await read();
  await readStory(t, ink);
  await stage(t, ink, 'rain', 'rain', '两处漏雨');
  await use(bk('skip'), '跳过演出');
  await ready(active(ink) + '[data-still=true]');
  note(!(await motions(t, active(ink))).length, '略过后墨景静止');
  check(same(before.tiandao, (await read()).tiandao), '跳演出不代选');
  await answer(t, ink, ['turn'], 'seal');
  await back(t);
  const trace = by(volume(ink, 'ready'));
  await trace.scrollIntoViewIfNeeded();
  const summary = await trace.innerText();
  check(/翻过来瞧/.test(summary) && /磨去半扇门/.test(summary), '可见上幕所选及下一幕', summary);
  await shot('thread');
  await reload(t);
  await enter(t);
  check(same(pathOf(await read(), ink), ['turn']), '中途刷新续在第二幕');
  await readStory(t, ink);
  await stage(t, ink, 'incense', 'incense', '磨去半扇门');
  const guestEnd = await answer(t, ink, ['turn', 'keep'], 'keepsake');
  check(herb(guestEnd) === herb(before) + 2, '只在第二幕领两株', [herb(before), herb(guestEnd)]);
  await back(t);
  await reject(t, guest, 'duplicate');
  await nextOf(t, boat, '夜渡旧债');
  await readStory(t, boat);
  await stage(t, boat, 'rain', 'boat', '十张船票');
  check(!await by(choice('inspect') + ':enabled').count() && !await by(choice('recognise') + ':enabled').count(),
    '新档不能冒认鬼市旧客');
  await answer(t, boat, ['ask']);
  await following(t, boat);
  await stage(t, boat, 'lantern', 'lantern', '票背');
  await answer(t, boat, ['ask', 'row'], 'branch');
  await following(t, boat);
  await stage(t, boat, 'mist', 'mist', '头一回坐船');
  const closed = await answer(t, boat, ['ask', 'row', 'tea'], 'ending');
  await back(t);
  await use(bk('back'), '回长生录');
  await use(bk('lands'), '翻山河纪');
  const journal = await shot('lands');
  check(journal.includes('柳听潮头一回坐自己的船') && journal.includes('再未添过一刀'),
    '内置所选和客卷所选即时落入山河纪');
  await reload(t);
  check(same(closed.tiandao, (await read()).tiandao) && herb(await read()) === herb(closed),
    '刷新后因果与实物相同');
  await use(book, '重翻长生录');
  await use(bk('lands'), '重读山河纪');
  const revived = await shot('reload');
  for (const line of ['柳听潮头一回坐自己的船', '再未添过一刀']) {
    check(revived.split(line).length === 2, '重读只见一处 · ' + line);
  }
  await use(bk('tiandao'), '重进天机阁');
  const draft = await digest(t, 'finished');
  check(draft.stories.some(s => s.arc === boat && s.status === 'finished') &&
    draft.stories.some(s => s.arc === ink && s.status === 'finished'), '两卷均归旧卷架');
  await archive(t, boat);
  // Hotkey must return to the same book, then re-open the cabinet.
  await page.keyboard.press('Escape');
  await ready(bk('tiandao'));
  note(await by(bk('tiandao')).evaluate(e => document.activeElement === e), 'Esc 回到原入口');
  if (t.touch) {
    // Additional layout pressure, not a physical software keyboard.
    await page.setViewportSize({ width: 390, height: 540 });
    await use(bk('tiandao'), '缩短可视区后重进');
    await paste(t, oath, 'compact-paste');
    await shot('compact-cover');
    await confirm(t, letter, 'waiting');
    check((await page.evaluate(() => innerHeight)) === 540, '390×540 短窗粘贴、预览、确认');
  }
}

async function archive(t, id) {
  const item = t.by(volume(id, 'finished'));
  if (!await item.isVisible()) await t.use('summary:has-text("旧卷")', '翻开旧卷架');
  await item.scrollIntoViewIfNeeded();
  const before = await t.read();
  await t.use(item.locator(bk('previous')), '追溯旧卷');
  await t.shot('archive');
  const rows = item.locator('ol li');
  const trail = await rows.allInnerTexts();
  t.check(trail.length === 3 && ['问一句船钱','替他掌篙','邀他吃茶'].every((s, i) => trail[i].includes(s)),
    '三段选项按实走次序重现，无其他分支');
  const visible = await rows.evaluateAll(items => items.filter(e => {
    const r = e.querySelector('p').getBoundingClientRect();
    const { top, bottom } = e.closest('[data-local-scroll]').getBoundingClientRect();
    return r.top >= top && r.bottom <= bottom;
  }).length);
  t.note(visible >= 1, '展开旧卷首屏可直接看到的抉择数', visible);
  const after = await t.read();
  t.check(same(before.tiandao, after.tiandao) && herb(before) === herb(after), '回顾只读，不再领奖');
}

async function threshold(t) {
  const { check, ready, shot, use, read, by } = t;
  await enter(t);
  await file(t, oath, '旧伞未还');
  await ready(bk('cover'));
  await shot('file');
  await confirm(t, letter, 'waiting');
  const locked = by(volume(letter, 'waiting'));
  check(!await locked.locator(bk('read') + ':enabled').count() &&
    /鬼市|青眼/.test(await locked.innerText()), '无鬼市旧怨与雅集之缘时不得拆信');
  await shot('waiting');
  await home(t);
  await market(t, async () => {
    await enter(t);
    await ready(locked);
    check(!await locked.locator(bk('read') + ':enabled').count() && /青眼|雅集/.test(await locked.innerText()),
      '已结怨，尚缺采药翁青眼，仍不得拆信');
    await shot('one-gate');
    await home(t);
  });
  await enter(t);
  const before = await digest(t, 'market');
  check(before.world.ghostGrudge && before.world.ghostInspected && before.world.gatheringFavor.herbalist === 1 &&
    before.world.hasSignatureRecipe && before.world.hasHeirloomHerb && !before.world.beatLuQingsong,
  '真实辨宝、结怨与青眼，前置题名方与珍株入稿，尚无陆青松胜迹');
  await readStory(t, letter);
  await stage(t, letter, 'snow', 'snow', '伞柄上的松针');
  const signed = await answer(t, letter, ['seek'], 'promise');
  check(!signed.lifeDefeatedMasters.includes('lu_qingsong') && !await by(bk('next')).count(), '只立约，不代判');
  await back(t);
  await reload(t);
  await enter(t);
  await ready(volume(letter, 'waiting'));
  check(!await locked.locator(bk('read') + ':enabled').count() && (await locked.innerText()).includes('陆青松'),
    '重开仍须亲胜陆青松');
  await shot('locked');
  await home(t);
  await duel(t);
  await enter(t);
  await readStory(t, letter);
  await stage(t, letter, 'blade', 'blade', '竹篓下的剑');
  const unsealed = await read();
  const end = await answer(t, letter, ['seek', 'offer'], 'delivery');
  check(end.spiritStones - unsealed.spiritStones === 6, '亲胜之后才收卷中的六石',
    [unsealed.spiritStones, end.spiritStones]);
  await back(t);
  await nextOf(t, boat, '夜渡旧债');
  await readStory(t, boat);
  await stage(t, boat, 'rain', 'rivals', '十张船票');
  check(await by(choice('inspect')).isEnabled() && await by(choice('recognise')).isEnabled(),
    '真实辨宝和结怨点亮两条新路');
  await answer(t, boat, ['recognise']);
  await following(t, boat);
  await answer(t, boat, ['recognise', 'listen'], 'rival');
  await following(t, boat);
  await answer(t, boat, ['recognise', 'listen', 'challenge']);
  await back(t);
  const challenge = by(volume(boat, 'waiting'));
  await ready(challenge);
  await challenge.scrollIntoViewIfNeeded();
  const text = await challenge.innerText();
  check(!await challenge.locator(bk('read') + ':enabled').count() && /约|契/.test(text) &&
    /陆青松/.test(text), '旧胜不足新约，提示再战', text);
  await shot('prior-victory');
}

async function legacy(t) {
  const { page, by, ready, use, read, check, note, shot } = t;
  // The fixed base save can be old enough to summon a lazy offline sheet.
  // Let that real modal mount, then close it. Never adjust the old timestamp.
  await by('dialog[data-sheet="shell:offline"]').waitFor({ state: 'visible', timeout: 2200 })
    .catch(e => { if (e.name !== 'TimeoutError') throw e; });
  await notifications(t);
  const oldSave = await read();
  check(same(pathOf(oldSave, 'reed-ferry'), ['keep']) && saved(oldSave, 'reed-ferry').pack.version === 1,
    '固定基点原档的未读第二幕仍在');
  await enter(t, !t.touch);
  await page.context().grantPermissions([], { origin: t.origin });
  await use(bk('director'), '拒绝自动写入剪贴板');
  const manual = by(bk('director-manual'));
  await ready(manual);
  check((await manual.inputValue()).includes('TiandaoChronicle') &&
    await manual.evaluate(e => e.selectionStart === 0 && e.selectionEnd === e.value.length), '复制被拒可改用全选手抄');
  await use(bk('cancel'), '返回，不手抄');
  await readStory(t, 'reed-ferry', !t.touch);
  await stage(t, 'reed-ferry', 'mist', 'v1', '竹篙上的水痕');
  const completed = await answer(t, 'reed-ferry', ['keep', 'tea']);
  check(herb(completed) === herb(oldSave) + 2, '基点 v1 旧卷续完实得两株');
  note(!(await motions(t, active('reed-ferry'))).length, '减动静态落印');
  await back(t);
  await reject(t, old, 'repeat-v1');
  await file(t, guest, '砚池听雨');
  await confirm(t, ink);
  await readStory(t, ink);
  await stage(t, ink, 'rain', 'quiet-rain', '两处漏雨');
  await answer(t, ink, ['leave'], 'other');
  await back(t);
  await reload(t);
  check(same(pathOf(await read(), ink), ['leave']) && same(pathOf(await read(), 'reed-ferry'), ['keep', 'tea']) &&
    herb(await read()) === herb(completed), 'v2 另一路无草；v1 同号重收与两卷重开无重发');
  await enter(t);
  await page.keyboard.press('Escape');
  await ready(bk('tiandao'));
  note(await by(bk('tiandao')).evaluate(e => e === document.activeElement), '键盘回焦天机阁');
  await shot('focus');
  await page.keyboard.press('Escape');
  await t.gone('dialog[open]');
  note(await by(book).evaluate(e => e === document.activeElement), '合卷还焦长生录');
}

async function later(t) {
  const { use, ready, read, by, check, shot, page } = t;
  const pine = 'pine-furnace', lamp = 'second-lamp';
  await enter(t);
  await nextOf(t, pine, '松炉假方');
  await readStory(t, pine);
  await stage(t, pine, 'incense', 'bowl', '少了一横');
  await answer(t, pine, ['paper']);
  await following(t, pine);
  await stage(t, pine, 'mist', 'recipe', '炉火不曾改');
  await answer(t, pine, ['paper', 'signed']);
  await following(t, pine);
  await answer(t, pine, ['paper', 'signed', 'open']);
  await following(t, pine);
  await answer(t, pine, ['paper', 'signed', 'open', 'public']);
  await following(t, pine);
  check(!await by(choice('own') + ':enabled').count(), '所修非丹道，题名方不独开两道门');
  await answer(t, pine, ['paper', 'signed', 'open', 'public', 'two'], 'bowl-end');
  await back(t);
  await nextOf(t, lamp, '隔世一灯');
  await readStory(t, lamp);
  await stage(t, lamp, 'snow', 'snake', '吞灯');
  await answer(t, lamp, ['finger']);
  await following(t, lamp);
  await stage(t, lamp, 'incense', 'leaf', '世上最细的笔');
  await answer(t, lamp, ['finger', 'moon']);
  await following(t, lamp);
  const first = await answer(t, lamp, ['finger', 'moon', 'word'], 'unfinished');
  await back(t);
  await ready(volume(lamp, 'waiting'));
  await home(t);
  await use('[data-hub-entry=gates]', '游历山门');
  await use(page.getByRole('button', { name: '轮回台', exact: true }), '轮回台');
  await use('[data-guide=prestige-rebirth]', '临行托付');
  const cave = by('[data-story=leave-cave]');
  await ready(cave);
  if (await cave.getAttribute('aria-pressed') !== 'true') await use(cave, '珍株留世');
  await use('[data-story=next]', '辞山');
  await use('[data-story=rebirth]', '确认兵解');
  await ready('[data-rite=farewell]');
  await t.gone('[data-rite=farewell]');
  await use('[data-guide=destiny-choice] button:first-child', '择命');
  await use(page.getByRole('button', { name: '择此命格', exact: true }), '应命');
  await use('.scene-back-btn', '归山');
  const next = await read();
  check(next.reincarnationCount === 1 && next.lives.start === next.lives.history[0].end + 61 &&
    same(first.tiandao, next.tiandao), '实走兵解六十一年，两卷路径保留', [next.lives.history[0].end, next.lives.start]);
  await reload(t);
  await enter(t);
  await readStory(t, lamp);
  await stage(t, lamp, 'mist', 'door', '门闩');
  const pledge = await answer(t, lamp, ['finger', 'moon', 'word', 'climb'], 'tower');
  await back(t);
  await ready(volume(lamp, 'waiting'));
  check(pledge.towerPeakWave >= 5 && !await by(volume(lamp) + ' ' + bk('read') + ':enabled').count(),
    '历世登过高层，不代判新约第五层', pledge.towerPeakWave);
}

await run(phase, [
  ['folio', {}, folio],
  ['oath', { prepared: true }, threshold],
  ['legacy', { legacy: true, reduced: true }, legacy],
  ['later', { prepared: true }, later],
]);
