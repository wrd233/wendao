/**
 * From repository root after npm run build:
 * PW_PATH=/absolute/node_modules/playwright CHROME=/absolute/chrome node docs/development/V8-04/support/verify.mjs
 * External browser harness only. See README.md for recipe and test limits.
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { audit, profiles } from './driver.mjs';
import { SWORD, CARRY, TEACH, RECIPE, NAME, SECT, SEAL } from './seed.mjs';

const phase = process.argv[2] || 'final';
assert(['probe', 'round1', 'final'].includes(phase));
const A = '1:qingxuan', B = '1:asheng', SILK = 'relic_silk_sword';
const st = (action, key) => '[data-story="' + action + '"]' + (key ? '[data-key="' + key + '"]' : '');
const bk = action => '[data-book="' + action + '"]';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const story = s => ({
  ownership: [s.ownedRelics, s.equippedRelics, s.inheritedRelicIds, s.phantomRelicIds],
  lives: s.lives && { ...s.lives, elapsed: undefined }, tiandao: s.tiandao,
  pupils: s.sectTeaching, chronicle: s.reincarnationChronicle, recipes: s.alchemy.signatures,
  fate: [s.reincarnationCount, s.activeDestinyId, s.daoFruits, s.pendingDestinyChoices],
});
const herb = s => s.herbs.green_spirit_grass ?? 0;
const volume = s => s.tiandao?.volumes.find(v => v.pack.id === 'reed-ferry');
const visits = s => s.lives.visits;
const pupil = (s, id = A) => (s.lives.students.find(a => a.id === id)
  || s.lives.history.flatMap(l => l.students).find(a => a.id === id));

async function helpers(test) {
  const { p, by, use, wait, ready, hidden, check, shot, info, quiet, touch, issue } = test;
  const dialog = 'dialog[open]';
  const close = async () => {
    await use('dialog[open] .ink-close', '合卷');
    await hidden(dialog);
  };
  // A passive DOM observer records the interval during which the player
  // actually sees the scene (including a skip), not an engine constant.
  const observer = await p.evaluateHandle(() => {
    const events = [];
    let active;
    const observer = new MutationObserver(() => {
      const el = document.querySelector('[data-rite]');
      if (el === active) return;
      if (active) events.at(-1).end = performance.now();
      if (el) events.push({ kind: el.dataset.rite, start: performance.now(), end: null });
      active = el;
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return { events, observer };
  });
  const rite = async (kind, id, skip = false) => {
    const visible = '[data-rite="' + kind + '"]';
    if (quiet) {
      await wait(140);
      check(!await by('[data-rite]').count() && !await by(st('skip')).count(), '减动无拦路过场 · ' + kind);
      const moving = await p.locator('dialog[open]').evaluate(e => e.getAnimations({ subtree: true })
        .map(a => a.effect?.getComputedTiming().duration).filter(n => typeof n === 'number' && n > 25));
      check(!moving.length, '减动无长动画 · ' + kind, moving);
      if (id) await shot(id);
      return;
    }
    await ready(visible);
    await ready(st('skip'));
    const motion = await by(visible).evaluate(e => e.getAnimations({ subtree: true })
      .map(a => a.effect?.getComputedTiming().duration).filter(n => typeof n === 'number' && n > 25));
    if (id) await shot(id, kind === 'seal' ? 275 : phase !== 'round1' && kind === 'visit' ? 1180 : 840);
    if (skip) await use(st('skip'), '略过 · ' + kind);
    await hidden(visible);
    const turn = await observer.evaluate(h => h.events.at(-1));
    check(turn?.kind === kind && turn.end !== null, '过场收卷 · ' + kind, turn?.kind);
    const ms = Math.round(turn.end - turn.start);
    info.rites.push({ kind, scene: id, skipped: skip, ms, motion });
    if (!skip && ['farewell', 'gift', 'visit', 'admit'].includes(kind)) {
      if (ms < 1480 || ms > 3100) issue('natural ritual outside 1.5–3s ± one frame/scheduling', { kind, ms });
    }
  };
  const pick = async (kind, id, preview, confirmed, skip = true) => {
    await use(st(kind), kind);
    await use(st('pick', id), '择 ' + id);
    await ready(st('give'));
    if (preview) await shot(preview);
    await use(st('give'), '交予 ' + id);
    await rite(kind, confirmed, skip);
  };
  const lamp = async () => {
    await use(st('lamp'), '看信灯');
    await ready(dialog);
  };
  const admit = async (id, first, skip) => {
    await use(st('candidate', id), '见 ' + id);
    if (first) await shot('candidate');
    await use(st('admit'), '收徒 ' + id);
    await rite('admit', first && 'initiation', skip);
  };
  const focus = async () => {
    const el = by(st('lamp'));
    await ready(el);
    if (!touch) {
      let found = false;
      for (let n = 1; n <= 32; n++) {
        await p.keyboard.press('Tab');
        if (await el.evaluate(e => document.activeElement === e)) { found = n; break; }
      }
      check(!!found, 'Tab 可达信灯', found);
      await use(el, '键盘开信', true);
      await ready(dialog);
      await wait(250);
      check(await by(dialog).evaluate(e => e.contains(document.activeElement)), '焦点入卷');
      await shot('keyboard');
      await p.keyboard.press('Escape');
      await hidden(dialog);
      await wait(100);
      check(await el.evaluate(e => document.activeElement === e), 'Esc 还焦到信灯');
    }
  };
  return { lamp, admit, pick, rite, close, focus };
}

async function journey(test) {
  const { p, info, by, use, wait, ready, check, shot, download, read, button, sha, touch } = test;
  const { lamp, admit, pick, rite, close } = await helpers(test);
  await ready(st('lamp') + '[data-lit=true]');
  check(await by(st('lamp')).count() === 1 && !await by('dialog[open]').count(), '信灯不催，无自动弹窗');
  await shot('lamp');
  await lamp();
  await shot('directory');
  await admit(A, true, false);
  check(pupil(await read()).name === '清玄', '清玄拜师入门');
  await pick('teach', TEACH, 'teach', 'teaching');
  check(pupil(await read()).technique === TEACH, '实授青云御剑诀');
  await use(st('letter'), '展开值夜来信');
  const letter = await shot('letter', 980);
  check(letter.includes('清玄') && letter.includes('丹'), '练剑弟子欲试医药');
  if (phase === 'final') check(letter.includes('青云御剑诀') && letter.includes('木牌') && !letter.includes('三十年'), '来信承接所授，年月不虚写');
  await use(st('answer', 'free'), '允他试一月');
  await rite('seal', 'seal-note');
  check(pupil(await read()).choice === 'free', '信中抉择落档');
  check((await read()).equippedBySlot.weapon === SWORD, '所赠实剑正佩在身');
  await pick('gift', SWORD, 'selection', 'giving', false);
  const gifted = await read();
  const g = pupil(gifted).gift;
  check(!gifted.ownedRelics.includes(SWORD) && !gifted.equippedRelics.includes(SWORD) && gifted.equippedBySlot.weapon !== SWORD &&
    !gifted.inheritedRelicIds.includes(SWORD) && gifted.historicalRelics.includes(SWORD), '赠剑后只留图录');
  check(g.id === SWORD && g.name === '折云霜锋' && g.inscription.id === SEAL.id &&
    g.stars === 3 && g.refinement === 2 && g.spirit === 72 && !!g.uid, '剑、铭、器灵同往', g);
  await pick('recipe', RECIPE, 'recipe', 'giving-recipe');
  const recipeSave = await read();
  check(recipeSave.alchemy.signatures[RECIPE].name === NAME && pupil(recipeSave).recipe.name === NAME,
    '赐方而不忘所知', NAME);
  await shot('pupil');
  await use(st('reply'), '读归鸿');
  await shot('reply', 970);
  await use(st('back'), '回到徒弟身边');
  if (!await by(st('candidate', B)).isVisible()) await use(st('back'), '回到山门');
  await admit(B, false, true);
  check(pupil(await read(), B).name === '阿生', '阿生入门');
  await close();
  await use('[data-hub-entry=gates]', '游历山门');
  await use(button('轮回台'), '轮回台');
  await ready('[data-guide=prestige-rebirth]');
  await shot('altar');
  await use('[data-guide=prestige-rebirth]', '兵解重修');
  await ready(st('farewell'));
  await shot('farewell');
  const before = await read();
  for (const part of ['cave', 'sect', 'recipe']) {
    const el = by(st('leave-' + part)).first();
    await ready(el);
    if (await el.getAttribute('aria-pressed') !== 'true') await use(el, '托付 · ' + part);
  }
  await use(st('leave-gift', B), '为阿生留剑');
  await use(st('pick', SILK), '选流莹丝剑');
  await use(st('give'), '临行托付');
  await shot('arranged');
  await use(st('next'), '细看随身物');
  await ready(st('rebirth'));
  await shot('ready');
  const candidate = await read();
  check(candidate.reincarnationCount === before.reincarnationCount && candidate.ownedRelics.includes(SILK)
    && !pupil(candidate, B).gift, '确认前只预览，不交剑、不换世');
  await use(st('rebirth'), '确认兵解重修');
  await rite('farewell', 'parting');
  await ready('[data-guide=destiny-choice]');
  const next = await read(), past = next.lives.history[0];
  check(next.reincarnationCount === 1 && next.pendingDestinyChoices.length === 3 && next.daoFruits > 0,
    '新世只抽三席、只换一世', [next.reincarnationCount, next.pendingDestinyChoices.length, next.daoFruits]);
  check(next.lives.start > past.end && past.life === 1 && !next.lives.students.length, '天地纪年跨世，亲传不回档', [past.end, next.lives.start]);
  check(past.estate.sect === SECT && past.estate.cave.herbs.some(h => h.id === 'green_spirit_grass') &&
    past.estate.cave.decor.includes('tea') && past.estate.recipe.name === NAME, '珍株、茶席、丹方、山门俱在');
  check(!next.ownedRelics.includes(SWORD) && !next.ownedRelics.includes(SILK) && next.ownedRelics.includes(CARRY)
    && pupil(next, B).gift.id === SILK && pupil(next, B).gift.onDeparture && same(g, pupil(next).gift), '二剑留世，剑匣随身');
  await shot('fate');
  await use('[data-guide=destiny-choice] button:first-child', '择命');
  await use(button('择此命格'), '应命');
  await use('.scene-back-btn', '归山');
  await ready(st('lamp') + '[data-lit=true]');
  await shot('home');
  await lamp();
  await shot('old-gate');
  await use(st('visit') + '[data-name="清玄"]', '问故山剑式');
  await rite('visit', 'reunion');
  await ready(st('learn'));
  const found = await shot('sword');
  check(found.includes('清玄') && found.includes('折云霜锋') && found.includes('霆鸣'), '在旧山看到原剑及淬铭');
  const skill = (await read()).techniqueMasteryExp[TEACH] || 0;
  await use(st('learn'), '反求收剑一式');
  await rite('learn', 'learning-rite', true);
  await shot('learning', 970);
  const learned = await read();
  check(visits(learned)[A].learnedLife === 2 && !!visits(learned)[A].met &&
    !learned.ownedRelics.includes(SWORD), '习得变招不取回旧剑', visits(learned)[A]);
  check(learned.techniqueMasteryExp[TEACH] === skill + 120, '反哺进入原功法熟练', [skill, learned.techniqueMasteryExp[TEACH]]);
  await use(st('back'), '回山径');
  await use(st('visit') + '[data-name="阿生"]', '去接遗札');
  await rite('visit', 'unposted', true);
  const lastNote = await shot('postscript', 1050);
  check(!!visits(await read())[B + ':letter']?.met, '寿尽遗札与故人相见分开记载');
  await close();
  await use(st('book'), '长生录');
  await ready(bk('prev'));
  const nextLife = await shot('life2');
  if (phase === 'final') check(lastNote.includes('桥修好了') && lastNote.includes(NAME) &&
    nextLife.includes('阿生') && nextLife.includes('桥修好了') && !nextLife.includes('青石下') &&
    nextLife.includes('分灯'), '同一封遗札在旧屋和小传中内容相合，未虚写旧信藏处');
  await use(bk('prev'), '前一世');
  const bio = await shot('life1');
  check(bio.includes('清玄') && bio.includes('折云霜锋') && bio.includes(NAME), '首世小传有据可查');
  for (const [id, heading] of [['people','清玄'],['objects','折云霜锋'],['lands',SECT]]) {
    await use(bk(id), '翻至 ' + id);
    const text = await shot(id);
    check(text.includes(heading), '雅册 · ' + heading);
  }
  await use(bk('objects'), '再看传世物');
  const album = by('.cs-album');
  await ready(album);
  await wait(320);
  const sword = album.locator('article').filter({ has: p.getByRole('heading', { name: '折云霜锋', exact: true }) });
  await ready(sword);
  const measure = () => sword.evaluate(e => {
    const a = e.getBoundingClientRect(), b = e.closest('.cs-album').getBoundingClientRect();
    return { upper: Math.round(a.top - b.top), visible: a.top >= b.top - 2 && a.bottom <= b.bottom + 2, offset: Math.round(a.bottom - b.bottom),
      x: Math.round(b.left + b.width * .65), y: Math.floor(b.top + b.height * .85), h: Math.floor(b.height) };
  });
  const initial = await measure();
  info.rubbing = { gesture: touch ? 'touch swipe' : 'wheel', initial };
  for (let k = 0; k < 5; k++) {
    const { upper, offset, x, y: bottom, h, visible } = await measure();
    // If the old sword is already first, physically scroll past it and back.
    if (visible && k > 0) break;
    const target = visible ? h * .65 : upper < -2 ? upper : offset;
    const distance = Math.sign(target) * Math.min(Math.abs(target) + 68, Math.floor(h * .65));
    const y = distance < 0 ? bottom - Math.floor(h * .65) : bottom;
    if (touch) {
      const session = await p.context().newCDPSession(p);
      const move = (type, count) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - Math.round(distance * count / 14) }],
      });
      try {
        await move('touchStart', 0);
        for (let i = 1; i <= 14; i++) { await move('touchMove', i); await wait(15); }
        await wait(100);
        await move('touchEnd', 14);
      } finally { await session.detach(); }
    } else {
      await p.mouse.move(x, y);
      await p.mouse.wheel(0, distance);
    }
    await wait(275);
    if (k === 0) info.rubbing.moved = await measure();
  }
  check(info.rubbing.moved.offset !== initial.offset, '滚轮或触摸确实移动本卷');
  const seen = info.rubbing.seen = await measure();
  check(seen.visible && (await sword.innerText()).includes('霆鸣'), '传世物本卷可滑至旧剑及淬铭', seen);
  await shot('objects-sword');
  await use(bk('people'), '旧人再见');
  await use(by('.cs-album button').filter({ hasText: '翻到第二世' }).first(), '由故人翻至重逢');
  await ready('[data-book-life="2"]');
  await use(bk('prev'), '回前世落印');
  await ready('[data-book-life="1"]');
  await use(bk('seal'), '长生印');
  const portrait = by('img[alt*="长生印"]');
  await ready(portrait);
  const pixels = await portrait.evaluate(async e => {
    await e.decode();
    const src = await (await fetch(e.src)).arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', src))].map(n => n.toString(16).padStart(2, '0')).join('');
    const c = document.createElement('canvas');
    c.width = 120; c.height = 240;
    const g = c.getContext('2d');
    g.drawImage(e, 0, 0, c.width, c.height);
    const a = g.getImageData(0, 0, c.width, c.height).data;
    let gold = 0, cinnabar = 0, light = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i] > 110 && a[i + 1] > 70 && a[i] > a[i + 2] * 1.4) gold++;
      if (a[i] > 102 && a[i] > a[i + 1] * 1.9) cinnabar++;
      if (a[i] > 124) light++;
    }
    return { width: e.naturalWidth, height: e.naturalHeight, hash, gold, cinnabar, light };
  });
  await shot('portrait');
  if (phase === 'final') {
    await use(bk('zoom'), '细看长生印');
    await shot('zoom');
    check(await by(bk('zoom')).getAttribute('aria-pressed') === 'true' &&
      await by('.cs-print').getAttribute('data-enlarged') === 'true', '长图可展开');
    await use(bk('zoom'), '返回全幅');
  }
  const png = await download(bk('save'), 'seal');
  check(png.toString('hex', 0, 8) === '89504e470d0a1a0a' && sha(png) === pixels.hash &&
    pixels.width >= 800 && pixels.height > pixels.width && pixels.light > 90 && pixels.gold > 30 && pixels.cinnabar > 0,
    '客户端预览与实际下载 PNG 字节相同，长幅非空', pixels);
  await use(bk('back'), '返回书中');
  await use(bk('next'), '后一世');
  await use(bk('tiandao'), '天机');
  await shot('tiandao');
  const draft = JSON.parse(await download(bk('draft'), 'draft'));
  const draftText = JSON.stringify(draft);
  check(draft.format === 'TiandaoChronicle' && draft.world.life === 2 && !/lastSavedAt|pendingOfflineSummary|saveKey|"logs"|wendao_changsheng_save/.test(draftText) &&
    !draftText.includes(SECT) && !draftText.includes(NAME) && !draftText.includes('清玄') && draftText.includes('霆鸣') &&
    draft.triggered.includes('local:1:qingxuan:crossing') && draft.history[0].students[0].reunion.learnedLife === 2,
    '导出第二世脱敏底稿', [draft.format, draft.world.life, draft.world.year]);
  const upload = async file => {
    const [pick] = await Promise.all([p.waitForEvent('filechooser'), use(bk('import'), '导入 ' + file)]);
    await pick.setFiles(fileURLToPath(new URL('../samples/' + file + '.json', import.meta.url)));
  };
  const immutable = await read();
  await upload('forbidden');
  await ready('dialog[open] [role=alert]');
  const refused = await shot('refused');
  const declined = await read();
  info.rejectedByteIdentical = same(immutable, declined);
  check(refused.includes('未曾收入') && !JSON.stringify(declined).includes('forbidden-ferry') && same(story(immutable), story(declined))
    && same(immutable.herbs, declined.herbs), '拒绝超量第二幕，剧情与库存不变');
  await upload('reed-letter');
  await ready(bk('read'));
  await shot('installed');
  const installed = await read();
  check(herb(installed) === herb(declined) && volume(installed)?.path.length === 0, '导入只添来信，不先给药');
  await use(bk('read'), '拆信');
  const letter1 = await shot('reed1', 940);
  check(letter1.includes('浅滩一盏灯'), '新卷第一幕');
  await use(by(st('answer')).filter({ hasText: '留灯' }), '留灯');
  await rite('seal', 'reed-note', true);
  if (await by(st('mail')).count()) await use(st('mail'), '拆下一封信');
  const letter2 = await shot('reed2', 940);
  check(letter2.includes('竹篙上的水痕') && herb(await read()) === herb(installed), '条件解锁第二幕，药仍未领');
  if (phase === 'final') check(letter2.includes('随信附青灵草两株'), '揭信即明附赠两株');
  await use(by(st('answer')).filter({ hasText: '收下青灵草' }), '收下青灵草');
  await rite('seal', 'reed-end', true);
  const played = await read();
  check(herb(played) === herb(installed) + 2 && same(volume(played).path.map(d => d.id), ['keep', 'tea']),
    '仅两株青灵草，路径唯一', [herb(installed), herb(played)]);
  if (await by('dialog[open]').count()) await close();
  await p.reload();
  await ready(st('book'));
  const after = await read();
  check(same(story(played), story(after)) && herb(after) === herb(played) &&
    !after.ownedRelics.includes(SWORD) && !after.ownedRelics.includes(SILK) && after.techniqueMasteryExp[TEACH] === skill + 120, '刷新保留原剑去向、习得、遗札、命格、故事和奖励');
  await shot('restored');
  await use(st('book'), '刷新后重翻');
  await use(bk('lands'), '查看新写山河纪');
  const river = await shot('river');
  if (phase === 'final') check(river.split('竹篙上的水痕').length === 2 && river.includes('茶友'), '同一幕不重复写两次');
  check(river.includes('江心'), '山河纪收录实际选项');
  await use(bk('tiandao'), '再翻天机');
  const reread = JSON.parse(await download(bk('draft'), 'draft-2'));
  check(reread.triggered.includes('reed-ferry:reed-lamp') && reread.triggered.includes('reed-ferry:pole') &&
    !/渡娘|江心|鹭渡来书|竹篙上的水痕/.test(JSON.stringify(reread)) && reread.friends.some(f => f.relation === '茶友'),
    '刷新后二幕入稿，客札以别称代替且不泄原文');
  await upload('reed-letter');
  await ready('dialog[open] [role=alert]');
  await shot('duplicate');
  const duplicate = await read();
  check(same(volume(duplicate), volume(played)) && herb(duplicate) === herb(played), '同卷不再发药');
  check((info.webAudio.Oscillator || 0) > 0, '有声状态触发浏览器发声器', info.webAudio.Oscillator);
  info.evidence = { fate: after.activeDestinyId, oldSword: g.uid, learned: visits(after)[A].learned,
    years: [past.start, past.end, next.lives.start], path: volume(played).path };
}

async function quietRoute(test) {
  const { p, by, use, ready, check, shot, read, info } = test;
  const { lamp, admit, close, focus, pick } = await helpers(test);
  await focus();
  await lamp();
  await admit(A, true, true);
  const start = await read();
  await use(st('gift'), '试着挑剑');
  await use(st('pick', SWORD), '试选折云霜锋');
  await ready(st('give'));
  await shot('before-cancel');
  await close();
  check(same(story(start), story(await read())), '未赠先合卷，进度原样');
  await p.reload();
  await lamp();
  await use(st('student', A), '重见清玄');
  const after = await read();
  check(after.ownedRelics.includes(SWORD) && !pupil(after).gift && !pupil(after).choice, '刷新未送出，未替人作主');
  await pick('gift', SWORD, null, 'quiet-gift');
  check(!await by(st('gift') + ':enabled').count(), '已赠无第二个赠送入口');
  await use(st('letter'), '读来信');
  const letter = await shot('quiet-letter');
  check(letter.includes('丹房') && !letter.includes('三十年'), '新入门不追写三十年');
  await close();
  await p.reload();
  const again = await read();
  check(again.lives.students.length === 1 && !!pupil(again).gift && !pupil(again).choice &&
    !again.ownedRelics.includes(SWORD), '赠剑刷新不重放，合信未代答');
  check(!info.webAudio.Oscillator, '静音未发出振荡音', info.webAudio);
  await ready(st('lamp') + '[data-lit=true]');
  await shot('quiet-lamp');
}

async function freshRoute(test) {
  const { use, ready, shot, check, by } = test;
  await ready(st('lamp') + '[data-lit=false]');
  check(!await by('dialog[open]').count(), '首屏不催读');
  await shot('fresh');
  await use(st('book'), '无前缘开卷');
  await ready(bk('seal'));
  const intro = await shot('first');
  check(!/清玄|折云霜锋|照溪门|听雨消寒/.test(intro), '空卷不补造人物旧事');
}

// In a separate profile take real actions, close the session, then let the
// production loader read those exact save bytes fifteen hours later. This is
// simulated absence and not part of the unmodified wall-clock main journey.
async function closing(test) {
  const { lamp, admit, pick, close } = await helpers(test);
  const { check, read, shot, use } = test;
  await lamp();
  await admit(A, true, true);
  await pick('teach', TEACH, null, null);
  await use(st('letter'), '初次读信');
  const opened = await shot('early');
  check(!opened.includes('三十年'), '刚授剑不写三十年');
  await close();
  const s = await read();
  check(!pupil(s).choice && !pupil(s).read && pupil(s).technique === TEACH, '保留未决心愿');
  return s;
}

async function thirty(test) {
  const { ready, check, read, shot, use, info } = test;
  const { lamp, close } = await helpers(test);
  await ready('[data-sheet="shell:offline"]');
  await shot('offline');
  await close();
  await lamp();
  await use(st('student', A), '三十年后见清玄');
  await use(st('letter'), '读迟来的问话');
  const opened = await shot('letter', 930);
  const s = await read();
  check(opened.includes('三十年') && s.lives.elapsed >= 54000 && !pupil(s).choice, '三十年有凭据，仍未代答',
    [info.simulatedOfflineSeconds, Math.floor(s.lives.elapsed / 1800)]);
  await use(st('answer', 'wait'), '换我守一夜');
  await ready(st('reply'));
  await use(st('reply'), '回信');
  const reply = await shot('reply');
  check(pupil(await read()).choice === 'wait' && reply.includes('厚衣'), '另一选择有另一封回信');
}

await audit(phase, async one => {
  for (const profile of profiles) {
    if (phase === 'probe' && process.env.ONE && (profile[2] ? 'phone' : 'desktop') !== process.env.ONE) continue;
    const legacy = phase === 'probe' ? !process.env.ONLY || process.env.ONLY === 'lives' : true;
    if (legacy) await one(profile, 'lives', { v20: profile[2] }, journey);
    if (phase !== 'probe' || !process.env.ONLY || process.env.ONLY === 'quiet')
      await one(profile, 'quiet', { v20: !profile[2], quiet: true, mute: true }, quietRoute);
    if (phase !== 'probe' || !process.env.ONLY || process.env.ONLY === 'fresh')
      await one(profile, 'fresh', { fresh: true }, freshRoute);
    if (!profile[2] && (phase !== 'probe' || !process.env.ONLY || process.env.ONLY === 'thirty')) {
      const resume = await one(profile, 'earlier', { quiet: true, mute: true }, closing);
      if (resume) await one(profile, 'thirty', { quiet: true, mute: true, resume, elapsed: 54000 }, thirty);
    }
  }
});
