// Optional positive control for the other challenge target. An isolated
// first-life fixture reaches floor 4; no king win of any kind is pre-seeded.
import { run } from './driver.mjs';
import { bk, book, enter, file, pathOf, same, volume } from './paths.mjs';
import { confirm } from './intake.mjs';

const id = 'guest-bell';
const message = Buffer.from(JSON.stringify({
  format: 'TiandaoArcPack', version: 2, id, title: '塔檐铃',
  scenes: [
    { id: 'stairs', title: '第五层的声音', mood: 'mist', from: '修铃人',
      body: '塔上缺一枚铃。\n你去得高，替我听听，是哪一方檐角？',
      choices: [
        { id: 'listen', label: '上去听听', hint: '站在风里，听个分明。', next: 'wind',
          effects: [{ kind: 'challenge', target: 'tower', floor: 5 }] },
        { id: 'wait', label: '等起风', hint: '这一趟先不去了。',
          effects: [{ kind: 'record', text: '与修铃人在阶下等风。' }] },
      ] },
    { id: 'wind', title: '东南檐', mood: 'blade', from: '修铃人',
      body: '你说东南檐下没有声响。他却笑了。\n「原是那一枚。去年有燕子借去安家了。」',
      choices: [{ id: 'leave', label: '留给燕子', hint: '年年只缺这一角。',
        effects: [{ kind: 'record', text: '锁妖塔东南一角，留给春燕。' }] }] },
  ],
}));

async function trial(t) {
  const { use, by, ready, gone, check, shot, read, page } = t;
  const start = await read();
  check(start.bestTowerWave === 4 && !start.towerManualFirstClears.length &&
    !start.lives?.kingFloor, '开局第四层，无过王证据');
  await enter(t);
  await file(t, message, '塔檐铃');
  await ready(bk('cover'));
  await confirm(t, id);
  await use(volume(id) + ' ' + bk('read'), '上塔前读信');
  await use('[data-choice=listen]', '接下第五层邀约');
  await ready(bk('result'));
  await use(bk('return'), '查到下一封尚不可拆');
  await ready(volume(id, 'waiting'));
  await use(bk('back'), '回书中');
  await use('dialog[open] .ink-close', '合卷');
  await gone('dialog[open]');
  await use('[data-hub-entry=dock-combat]', '去锁妖塔');
  await ready('.vt-gate[data-tower-floor="5"]');
  const control = '[data-tower=auto]';
  if (await by(control).getAttribute('aria-pressed') === 'false') await use(control, '首轮让神识自行过关');
  await use('[data-guide=tower-enter]', '神识托管');
  await ready('[data-ink=canvas]');
  const win = '.tf-result[data-outcome=win]';
  await by(win).waitFor({ timeout: 38000 });
  const auto = await read();
  check(auto.bestTowerWave === 5 && !auto.towerManualFirstClears.includes(5) &&
    !auto.lives?.kingFloor && same(pathOf(auto, id), ['listen']), '神识初胜，塔已过而无亲胜', auto.bestTowerWave);
  await shot('auto');
  await use('[data-tower=rematch]', '原敌试招');
  await ready('.vt-gate[data-tower-floor="5"]');
  await use('.scene-back-btn', '先回山看信');
  await enter(t);
  await ready(volume(id, 'waiting'));
  const locked = by(volume(id, 'waiting'));
  check(!await locked.locator(bk('read') + ':enabled').count() && /亲手.*5.*妖王/.test(await locked.innerText()),
    '神识过王，天机阁仍等亲斩', await locked.innerText());
  await shot('gate');
  await use(bk('back'), '回书中');
  await use('dialog[open] .ink-close', '合卷');
  await gone('dialog[open]');
  await use('[data-hub-entry=dock-combat]', '回到锁妖塔');
  await use('[data-tower=atlas]', '打开千层塔图');
  await use('[data-post="5"]', '点选第五层原敌');
  await gone('dialog[open]');
  await ready('.vt-gate[data-tower-floor="5"]');
  if (await by(control).getAttribute('aria-pressed') === 'true') await use(control, '本人接手');
  await use('[data-guide=tower-enter]', '前往同一王关');
  await ready('[data-ink=canvas]');
  await use('[data-ink=q]', '亲按战技');
  await shot('move', 100);
  await by(win).waitFor({ timeout: 38000 });
  const manual = await read();
  check(manual.lives.kingFloor === 5 && same(manual.towerManualFirstClears, [5]) &&
    manual.towerInk.bouts === 2, '同一敌人，亲身再战才记首胜',
  [manual.lives.kingFloor, manual.towerManualFirstClears, manual.towerInk.bouts]);
  await shot('won');
  await page.reload();
  await ready(book);
  await enter(t);
  await ready(volume(id, 'ready'));
  await use(volume(id) + ' ' + bk('read'), '重开能读东南檐');
  const letter = await shot('bell', 820);
  check(letter.includes('东南檐') && letter.includes('燕子'), '亲斩后才读到第二封');
  await use('[data-choice=leave]', '留给燕子');
  await ready(bk('result'));
  check(same(pathOf(await read(), id), ['listen', 'leave']), '整卷走完');
}

await run('probe', [['tower', { prepared: true, tower: true }, trial]]);
