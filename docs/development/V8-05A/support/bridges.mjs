// Six letters; two entry points; keyboard, touch and reduced motion.
// This is a synthetic cross-check, not an additional built-in story.
import { run } from './driver.mjs';
import { bk, enter, file, saved, volume } from './paths.mjs';

const st = (key, item) => '[data-story="' + key + '"]' + (item ? '[data-key="' + item + '"]' : '');
const arc = 'weather-lamps';
const weather = ['rain', 'lantern', 'snow', 'mist', 'incense', 'blade'];
const places = ['雨落渡头', '一灯照路', '雪压柴门', '雾落江心', '旧炉一炷', '刃上初霜'];
const guest = Buffer.from(JSON.stringify({ format: 'TiandaoArcPack', version: 2, id: arc, title: '灯下六封',
  scenes: weather.map((m, i) => ({ id: m, mood: m, title: places[i], from: '渡娘', body: '你去后，渡头无人值夜。\n我给舱里的旧书包了一层油纸。明日过江，替我留个靠岸的座吧。',
    choices: [{ id: 'promise', label: '留一个座', hint: '船到时，我在青石边等。', effects: [{ kind: 'record', text: '船头还有一个空座。' }],
        ...(i + 1 < weather.length && { next: weather[i + 1] }) }] })) }));

const escape = async (t) => { await t.page.keyboard.press('Escape'); await t.wait(120); };
const focus = async (t) => t.page.evaluate(() => { const e = document.activeElement; return e.dataset.book || e.dataset.story || e.className || e.tagName; });
const animations = async (el) => el.evaluate(e => e.getAnimations({ subtree: true }).map(x => x.animationName));

async function crossing(t) {
  const { page, use, ready, by, read, shot, check, gone } = t;
  await enter(t, !t.touch);
  await file(t, guest, '灯下六封');
  await ready(bk('cover'));
  await use(bk('confirm'), '收卷');
  let i = 0;
  for (const mood of weather) {
    await ready(volume(arc, 'ready'));
    await use(volume(arc) + ' ' + bk('read'), '从天机阁拆 ' + mood);
    const target = bk('stage') + '[data-mood="' + mood + '"]';
    await ready(target);
    const first = await by(target).innerText();
    check(first.includes(places[i]), '题名 ' + mood);
    if (t.reduced) {
      check(!await by(bk('skip')).isVisible(), '静雅不出跳过键 ' + mood);
      const moving = await animations(by(target));
      check(moving.length === 0, '减动无动画 ' + mood, moving);
    }
    else {
      const moving = await animations(by(target));
      check(moving.length > 0, '有演出 ' + mood, moving);
      await use(bk('skip'), '静看 ' + mood);
      const after = await animations(by(target));
      check(after.length === 0, '跳过即静 ' + mood, after);
    }
    if (i === 0)
      await shot('book-rain', 240);
    await escape(t);
    if (i === 1)
      await shot('key-1-volume', 0);
    await ready(volume(arc));
    check(await focus(t) === 'volume', 'Esc 回到这一卷', await focus(t));
    await escape(t);
    if (i === 1) {
      await shot('key-2-book', 0);
      const back = await page.evaluate(() => ({ opened: document.querySelectorAll('dialog[open]').length,
        inBook: !!document.querySelector('dialog[open] [data-book=tiandao]'),
        hidden: !!document.querySelector('dialog:not([open]) [data-book=tiandao]') }));
      check(back.opened === 1 && back.inBook && !back.hidden, '连续 Esc 没有误关长生录', back);
    }
    await ready(bk('tiandao'));
    check(await focus(t) === 'tiandao', 'Esc 回到天机阁入口', await focus(t));
    await escape(t);
    await gone('dialog[open]');
    if (i === 1)
      await shot('key-3-hub', 0);
    check(await focus(t) === 'book', 'Esc 回到山中长生录', await focus(t));
    check(saved(await read(), arc).path.length === i, '未写回信不推进 ' + mood);
    await use(st('lamp'), '点飞鸿');
    await use(st('mail'), '从飞鸿拆 ' + mood);
    await ready(target);
    const second = await by(target).innerText();
    check(second.replace('回到灯下', '回天机阁') === first, '双入口同一封 ' + mood, [first.slice(0, 20), second.slice(0, 20)]);
    await shot('lamp-' + mood, t.reduced ? 80 : 660);
    await use('[data-choice=promise]', '回信 ' + mood);
    await ready(bk('result'));
    check(saved(await read(), arc).path.length === ++i, '只寄一回 ' + mood);
    if (i === 1 || i === 6)
      await shot('sent-' + mood, 760);
    await escape(t);
    await gone('dialog[open]');
    if (i === 2)
      await shot('key-4-lamp', 0);
    check(await focus(t) === 'lamp', 'Esc 回灯', await focus(t));
    await enter(t);
  }
  await ready(volume(arc, 'finished'));
  await use(bk('previous'), '重温');
  check(await by(volume(arc) + ' ol li').count() === 6, '六封来信均在旧卷架');
  await shot('old', 200);
  await use(bk('back'), '回书中');
  await use(bk('lands'), '山河纪');
  const text = await shot('lands', 270);
  check(places.every(x => text.includes(x)), '六封同年同名客仍逐幕有记');
}

async function pupil(t) {
  const { page, use, read, shot, ready, check, by } = t;
  await use(st('lamp'), '飞鸿');
  await use(st('candidate', '1:qingxuan'), '清玄');
  await use(st('admit'), '收为亲传');
  await use(st('teach'), '传技');
  await use(st('pick', 'tech_qingyun_sword'), '青云御剑诀');
  await use(st('give'), '传授');
  await use(st('letter'), '值夜');
  const text = await shot('counsel', 120);
  check(await by(bk('stage')).count() === 0 && text.includes('青云御剑诀') && text.includes('守阵'), '亲传来信保留本人语境与样式');
  await use(st('answer', 'free'), '试一月');
  await ready(st('reply'));
  await shot('seal', 80);
  const s = await read();
  check(s.lives.students[0].choice === 'free' && s.lives.students[0].technique === 'tech_qingyun_sword' && !s.tiandao, '原生师徒记在弟子身上，不占客卷');
  await use(st('reply'), '拆回信');
  await shot('answer', 80);
  await escape(t);
  await page.reload();
  await ready(st('lamp'));
  const year = (await read()).lives.students[0].read;
  check(year === 1, '刷新仍已读（天地元年）', year);
}

await run('probe', [
  ['inks', { reduced: false }, crossing],
  ['quiet-inks', { reduced: true }, crossing],
  ['native', { prepared: true, reduced: true }, pupil],
]);
