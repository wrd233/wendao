// A real prior production build supplies both the save shape and legacy finds.
// Read with QA.md. Nothing is injected into the app after first navigation.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { seed } from '../V8-04/support/seed.mjs';
import { book, same } from '../V8-05A/support/paths.mjs';
import { run, sha } from './driver.mjs';

const phase = process.argv[2] || 'final';
const seven = ['stele', 'pool', 'plum', 'echo', 'root', 'frost', 'return'];
const plans = [[5,'pool','潭'],[15,'tomb','冢'],[25,'kiln','炉'],[35,'ferry','渡'],[50,'star','星']];
const hub = '.hub-mountain';
const dock = '[data-hub-entry=dock-combat]';
const home = '.scene-back-btn';
const explore = '[data-route=explore]';
const scene = '[data-journey=explore]';
const stage = 'dialog[data-avg=stage][open]';
const tab = n => '[data-scroll-tab="' + n + '"]';
const sense = '[data-clue-sense]';
const clue = id => '[data-clue="' + id + '"]';
const note = '[data-clue-note]';
const back = '[data-clue-back]';
const act = '[data-clue-act]';
const herbs = s => ['green_spirit_grass','snowbell','frost_pollen'].map(k => s.herbs[k] ?? 0);

function open(fresh, size, floor = 50) {
  const s = seed(fresh);
  const ranks = { gear_soul: 2, alchemy_sage: 1, cave_world: 1 };
  Object.assign(s, { spiritStones: 5_000_000, spirit: 12_000, soundEnabled: false,
    lifeDoctrine: 'formation', daoTiers: ranks, everDaoTiers: { ...ranks }, bestTowerWave: floor,
    towerPeakWave: floor, towerRewardWave: floor, lifeManualTowerWave: floor,
    towerManualFirstClears: s.towerManualFirstClears.filter(n => n <= floor) });
  Object.assign(s.herbs, { green_spirit_grass: 200 });
  Object.assign(s.caveGrid[2][1].farm, { keptSec: 600_000, progressSec: 300, plantedAt: s.lastSavedAt - 600_000_000 });
  assert(!s.tiandao && !s.bazaar.ghost && !s.bazaar.gathering && !s.lifeDefeatedMasters.length);
  assert(!s.towerInk.discoveries.length && !s.towerInk.scrolls?.memories?.length);
  return s;
}
function early(fresh, size) {
  // 化神 may visit the observatory without clearing floor 50. Keep this
  // fixture below that route as well as below floors 15, 25, 35 and 50.
  const state = open(fresh, size, 5);
  return { ...state, realmIndex: 2, qi: 100, lifeDoctrine: 'free', daoTiers: {}, everDaoTiers: {} };
}
async function legacy(_fresh, size) {
  const base = process.env.V8_BASE;
  const previous = JSON.parse(await readFile(join(base, 'report.json'), 'utf8'));
  const bytes = await readFile(join(base, size + '-v21.json'));
  const trace = previous.runs.find(r => r.name === size + '-classic');
  assert(previous.passed && previous.phase === 'base' && trace.savedV21 === sha(bytes),
    'V8_BASE must carry the exact seven discoveries from a completed classic run');
  const s = JSON.parse(bytes);
  assert.equal(s.schemaVersion, 21);
  assert.deepEqual(s.towerInk.discoveries, seven);
  assert(!s.towerInk.scrolls);
  return { ...s, lastSavedAt: Date.now() };
}
export async function enter(t) {
  await t.use(dock, '锁妖塔');
  await t.use(explore, '探幽');
  await t.ready(scene);
  await t.ready(sense);
  await t.wait(280);
}

async function original(t) {
  const { read, check, by, use, ready, shot, gone, size, out } = t;
  const before = await read();
  check(!before.towerInk.discoveries.length, '无既往发现');
  await enter(t);
  if (t.phase !== 'base') {
    await plate(t, 'pool');
    await motion(t);
  }
  if (await by(sense).getAttribute('aria-pressed') !== 'true') await use(sense, '察迹');
  await ready('[data-sense=true]');
  await shot('sense', 560);
  for (const [i, site] of ['stele','pool','plum','pool','stele','pool','plum'].entries()) {
    const key = seven[i];
    await use(clue(site), '近看 ' + site);
    await ready(note);
    await use(act, await by(act).innerText());
    await gone(act);
    const seen = (await read()).towerInk.discoveries;
    check(same(seen, seven.slice(0, i + 1)), '依次记入 ' + key, seen);
    if (i === 3 || i === 6) await shot(key, 550);
    await use(back, '退回全潭');
  }
  const old = await read();
  check(same(herbs(old), herbs(before).map(n => n + 1)), '青灵、霜铃、月霜各一', herbs(old));
  await use(clue('pool'), '从潭心重读');
  check((await by(note).innerText()).includes('月下辨药') && !await by(act).count(), '不能再采月霜');
  await use('[data-clue-remember]', '翻看此前');
  check((await by(note).innerText()).includes('花下有铃'), '看见霜铃');
  await shot('memory');
  await use(back, '回潭');
  check(same(herbs(await read()), herbs(old)), '未重复收获');
  check(same((await read()).towerInk.discoveries, seven), '旧七迹保持');
  if (t.phase === 'base') {
    const bytes = JSON.stringify(old);
    t.info.savedV21 = sha(bytes);
    await writeFile(join(out, size + '-v21.json'), bytes);
  }
}
if (phase === 'base') await run(phase, [['classic', open, original]]);

// Compare a sanctioned synthetic legacy history with a fresh run of this build.
// The former is never constructed by writing seven IDs into storage.
import { duel, market } from '../V8-05A/support/paths.mjs';
import { digest } from '../V8-05A/support/intake.mjs';
const avg = name => '[data-avg="' + name + '"]';
const verdict = '[data-verdict-close]';
const journal = '[data-journal=open]';
const closeBook = '[data-journal=close]';
const leaf = n => '[data-journal-tab="' + n + '"]';
const encounter = kind => '[data-encounter=' + kind + ']';
const recall = kind => '[data-recall=' + kind + ']';
const spot = i => '[data-spot="' + i + '"]';
const decision = i => '[data-decision="' + i + '"]';
const story = s => s.towerInk.scrolls;
const records = s => story(s)?.memories ?? [];
const outcomes = (s) => ({ seven: s.towerInk.discoveries, scrolls: story(s), herbs: herbs(s) });

async function move(t, n, id) {
  await t.use(tab(n), '展卷 ' + n);
  await t.ready('[data-realm="' + id + '"]');
  await t.wait(300);
}

async function plate(t, id) {
  const img = t.by('.xe-plate img');
  await t.ready(img);
  const measured = await img.evaluate(async e => {
    await e.decode();
    return [new URL(e.currentSrc).pathname, e.naturalWidth, e.naturalHeight, e.offsetWidth, e.offsetHeight];
  });
  t.check(measured[0] === '/art/exploration/' + id + (t.touch ? '-p' : '') + '.webp' &&
    measured.slice(1).every(x => x > 0), '所选画卷实解码 ' + id, measured);
}

// Run after the picture has decoded. Sample only the already-open scene:
// real sweep, observe, withdraw, and settle. No screenshot within this window.
async function motion(t) {
  const { by, check, page, use, wait } = t;
  await wait(600);
  const result = page.evaluate(() => new Promise(resolve => {
    const stamps = [];
    function frame(time) {
      stamps.push(time);
      if (time - stamps[0] < 3000) return requestAnimationFrame(frame);
      const deltas = stamps.slice(1).map((x, i) => x - stamps[i]).sort((a, b) => a - b);
      const pct = n => +deltas[Math.ceil(deltas.length * n) - 1].toFixed(2);
      const delta = time - stamps[0];
      resolve({
        ms: +delta.toFixed(1), intervals: deltas.length, meanHz: +(deltas.length * 1000 / delta).toFixed(1),
        p50: pct(.5), p95: pct(.95), max: pct(1), over33_4: deltas.filter(n => n > 33.4).length,
        noMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
      });
    }
    requestAnimationFrame(frame);
  }));
  await use(sense, '神识一扫');
  const sweep = await by('[data-sense=true]').count();
  await wait(420);
  await use(clue('stele'), '推镜残碑');
  await t.ready(note);
  await wait(480);
  const zoom = await by('.xe-print').evaluate(e => {
    const css = getComputedStyle(e);
    return [css.transform, css.transitionDuration];
  });
  await use(back, '收镜');
  await t.ready(clue('stele'));
  check(!!sweep, '神识扫过，画面进入探查');
  check(!(await t.read()).towerInk.discoveries.length, '看碑未采，不记发现');
  const frames = await result;
  check(frames.intervals > 0 && frames.ms >= 3000, '扫、推镜、收镜三秒采样', frames);
  check(zoom[0] !== 'none', '实看残碑推镜', zoom);
  t.note((parseFloat(zoom[1]) > 0) !== frames.noMotion, '减动与常态分开', zoom[1]);
  if (frames.noMotion) {
    const moving = await by(scene).evaluate(e => e.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length);
    t.note(!moving, '静态画卷未运行循环动画', moving);
  }
}

async function gate(t) {
  const { use, check, by, ready, read, urls, shot, page } = t;
  await enter(t);
  await plate(t, 'pool');
  await motion(t);
  await shot('five');
  check(await by('[data-scroll-tab]').count() === 5, '五境卷签齐备');
  for (const [n, id, name] of plans.slice(1)) {
    await move(t, n, id);
    const copy = await by(scene).innerText();
    const digits = { 15: '十五', 25: '二十五', 35: '三十五', 50: '五十' };
    check(await by('[data-locked="' + n + '"]').count() === 1 && copy.includes(digits[n]) && !await by('[data-spot]').count() && !await by('[data-encounter]').count(),
      name + ' · 云雾中只见过关门槛', copy.slice(-130));
    if (id === 'tomb' || id === 'star') await shot(id);
  }
  check(!urls.some(path => /\/art\/exploration\/(?:kiln|tomb|ferry|star)/.test(path)), '未破关不下载其余画卷');
  await use(page.getByRole('button', { name: /前往登塔|去登塔/ }), '从未开卷签前往登塔');
  await ready('[data-tower-floor]');
  check((await read()).bestTowerWave === 5 && !(await read()).towerInk.discoveries.length, '转场未代破关、代探');
  await use('[data-route=suppress]', '入镇妖');
  await use('[data-ward-set]', '驻守');
  await ready('[data-ward-active="5"]');
  await use(explore, '驻守中游览');
  await ready(scene);
  await use('[data-route=suppress]', '回到镇妖');
  await ready('[data-ward-active="5"]');
  await shot('ward');
  check((await read()).towerInk.suppression === 5, '驻守不受切换影响');
  await use(page.getByRole('button', { name: '收回神识', exact: true }), '收回');
  check((await read()).towerInk.suppression === null, '按意愿收回');
}

async function walkSpots(t, id) {
  const { check, by, shot, use, ready, read, gone, wait } = t;
  const order = t.touch ? [2, 0, 1] : [0, 1, 2];
  const progress = [];
  await plate(t, id);
  check(await by('[data-spot]').count() === 3 && !await by('[data-encounter]').count(), id + ' 三处可探、尚无奇遇');
  await use(sense, '神识一扫 · ' + id);
  await ready('[data-sense=true]');
  await shot(id + '-sweep', 520);
  for (const index of order) {
    const title = await by(spot(index)).getAttribute('aria-label');
    await use(spot(index), title);
    await ready(note);
    if (index === 1 && id === 'kiln') await shot('kiln-focus', 640);
    await use(act, '确认 · ' + title);
    await gone(act);
    progress.push(index);
    const after = await read();
    check(same(story(after)?.seen[id], progress), '实写 ' + title, [...progress]);
    check(same(after.towerInk.discoveries, seven), '不改七条原迹 · ' + title);
    await use(back, '收镜 · ' + id);
    await ready(spot(index));
    if (progress.length < 3) check(!await by('[data-encounter]').count(), id + ' 未合三景');
  }
  const effect = '[data-resonance="' + id + '"]';
  await ready(encounter('core'));
  await wait(130);
  check(await by(effect).count() === 1, id + ' 三景合流后画中有新景');
  await shot(id + '-joined', 980);
}

async function cancel(t) {
  const { read, check, use, ready, gone, touch, page } = t;
  const before = outcomes(await read());
  await use(encounter('core'), '先看一眼');
  await ready(stage);
  await use(avg('skip'), '先看抉择');
  await ready(decision(0));
  if (touch) await use(avg('close'), '不落笔，收卷');
  else await page.keyboard.press('Escape');
  await gone(stage);
  await ready(encounter('core'));
  check(same(before, outcomes(await read())), '取消后没有信物、采撷或代选');
}

async function perform(t, key, replay = false) {
  const { page, check, ready, by, use, wait, gone, shot, info } = t;
  const label = (replay ? '旧影·' : '') + key;
  const lines = [];
  const voices = new Set();
  await ready(stage);
  const actors = '[data-portrait][data-visible=true]';
  // The ferryman scene runs in real time. Do not tap to reveal a line
  // or cut short an actor's silent pause. Only the player may answer.
  const natural = key === 'ferry-deep' && !replay;
  const start = await page.evaluate(() => performance.now());
  if (natural) await use(avg('auto'), '让《应门》自行演完');
  let pair = false;
  for (let i = 0; i < 36; i++) {
    if (await by(avg('choices')).count()) break;
    const frame = by(stage);
    const n = Number(await frame.getAttribute('data-beat'));
    if (n !== lines.length) {
      await ready(avg('choices'));
      break;
    }
    if (!natural && await frame.getAttribute('data-ready') !== 'true') {
      await use(avg('advance'), '显字 ' + label + ' ' + (n + 1));
    }
    const complete = stage + '[data-beat="' + n + '"][data-ready=true]';
    await ready(complete);
    const line = await by(avg('line')).innerText();
    const speaker = await by(avg('speaker')).innerText();
    check(!!line.trim(), label + ' · 第' + (n + 1) + '拍有字');
    lines.push([speaker, line]);
    const here = await by(actors).evaluateAll(es => es.filter(e => {
      const img = e.querySelector('img');
      return img.complete && img.naturalWidth > 0;
    }).map(e => e.dataset.portrait));
    here.forEach(id => voices.add(id));
    if (!pair && here.length === 2) {
      pair = true;
      if (!replay) await shot(key + '-pair', 510);
    }
    if (n === 2 && key === 'tomb-core' && !replay) {
      await use(avg('auto'), '开启自动');
      await use(avg('history'), '回看前文');
      await ready(avg('backlog'));
      check(same(await by('[data-avg=backlog] li p').allTextContents(), lines.map(r => r[1])), '前文不提前透露');
      await shot('history');
      check(await frame.getAttribute('data-paused') === 'true', '回看停下');
      if (t.touch) await use(avg('back'), '接着读');
      else await page.keyboard.press('Escape');
      await gone(avg('backlog'));
      await use(avg('auto'), '恢复手动逐句');
    }
    if (await by(avg('choices')).count()) break;
    if (natural) {
      await page.waitForFunction(i => document.querySelector('[data-avg=choices]') ||
        Number(document.querySelector('[data-avg=stage]')?.dataset.beat) === i + 1, n);
      continue;
    }
    await use(avg('advance'), '续读 ' + label + ' ' + (n + 1));
    if (await by(avg('choices')).count()) break;
    await wait(24);
  }
  await ready(avg('choices'));
  if (natural) {
    const elapsed = Math.round(await page.evaluate(() => performance.now()) - start);
    check(lines.length === 8 && elapsed > 15000, '《应门》八拍自然演完才见两签', { ms: elapsed, beats: lines.length });
  }
  const data = { label, lines, cast: [...voices], pair };
  info.lines.push(data);
  check(lines.length >= 4 && voices.size > 0, label + ' · 对白与立绘同幕', [lines.length, [...voices]]);
  check(pair, label + ' · 双人立绘已同时载入');
  if (replay) {
    const past = info.lines.find(e => e.label === key);
    check(past && same(past.lines, lines), key + ' 重温逐句不改');
  }
  return data;
}

async function decide(t, id, kind, select) {
  const { use, check, by, ready, gone, read, shot, info } = t;
  const key = id + '-' + kind;
  const before = await read();
  await ready(encounter(kind));
  const anchor = await by('[data-meeting=' + kind + ']').getAttribute('data-spot');
  if (kind === 'deep') {
    const label = await by('[data-meeting=deep]').getAttribute('aria-label');
    check(label.includes('再悟'), id + ' 再悟微光带文字说明', label);
  }
  await use(encounter(kind), '入戏 ' + key);
  const reading = await perform(t, key);
  if (kind === 'deep') {
    const trail = { pool: '月霜', tomb: '论道台上我输了', kiln: '一株草长过千年',
      ferry: '在鬼市压得人住口', star: '这阵眼朝外' };
    const line = reading.lines.find(([, text]) => text.includes(trail[id]));
    check(!!line, key + ' 旧经历改写了台词', line);
  }
  check(await by('[data-decision]').count() === 2 && same(outcomes(before), outcomes(await read())), key + ' 两签待选，未代落笔');
  await shot(key + '-choices');
  const label = await by(decision(select) + ' b').innerText();
  await use(decision(select), '抉择 ' + label);
  await ready(avg('result'));
  const token = (await by('.xe-verdict span').innerText()).replace(/^信物\s*·\s*/, '');
  const title = (await by('.xe-verdict small').innerText()).replace(/^长生录\s*·\s*/, '');
  check(token.length >= 2 && !await by('[data-decision]').count(), key + ' 只出现一次信物', [label, title, token]);
  info.outcomes ??= [];
  info.outcomes.push({ id, kind, select, label, title, token });
  const persisted = await read();
  const rows = records(persisted);
  const last = rows.at(-1);
  check(rows.length === records(before).length + 1 && last.id === id && last.act === kind && last.choice === select &&
    last.witness.life === 1 && same(persisted.towerInk.discoveries, seven), key + ' 一次抉择只添一笔', [rows.length, last.choice]);
  if (kind === 'deep' || id === 'ferry') await shot(key + '-verdict');
  await use(verdict, '回望画中');
  await gone(stage);
  await ready('[data-resonance="' + id + '"][data-' + kind + '="' + select + '"]');
  check(!(await by(encounter(kind)).count()), id + ' 不再可选同一幕');
  const returned = await t.page.evaluate(() => document.activeElement?.dataset.spot);
  t.note(anchor !== null && returned === anchor, key + ' 收卷回到入戏的景物', { anchor, returned });
  return last.witness;
}

async function remember(t, n, id, kind, later = false) {
  const { check, note, use, ready, gone, read, by, shot, info } = t;
  const key = id + '-' + kind;
  const prior = info.outcomes.find(v => v.id === id && v.kind === kind);
  const before = outcomes(await read());
  await use(journal, '展奇遇因果录');
  await use(leaf(n), '因果录第' + n + '关');
  const entries = await by('.xe-imprint').allInnerTexts();
  check(entries.some(s => s.includes(prior.token) && s.includes(prior.title)), '卷册收录 ' + prior.title + ' 与 ' + prior.token);
  check(await by('dialog[open]').count() === 1, '单一卷册');
  await shot(later ? 'second-life-journal' : 'journal');
  const details = by('.xe-traces details').last();
  await use(details.locator('summary'), '先展开最后一条旧迹');
  await ready('.xe-traces details[open] p');
  const line = recall(kind);
  await by(line).scrollIntoViewIfNeeded();
  const pos = await by('.xe-leaf').evaluate(e => e.scrollTop);
  await use(line, '重温 · ' + prior.title);
  await ready(stage);
  check(!await by(closeBook).count(), '收起卷册方才入戏');
  await perform(t, key, true);
  await ready(verdict);
  check(!await by('[data-decision]').count() && (await by('.xe-verdict').innerText()).includes(prior.label),
    '重温只见当年所选 · ' + key);
  await shot(later ? 'second-life-recall' : 'recall');
  await use(verdict, '回到卷册');
  await gone(stage);
  await ready(line);
  const finalPos = await by('.xe-leaf').evaluate(e => e.scrollTop);
  note(Math.abs(finalPos - pos) < 2 && await by(line).evaluate(el => document.activeElement === el),
    '原处原焦点', [pos, finalPos]);
  const expanded = await details.evaluate(d => d.open);
  note(expanded, '重温前展开的旧迹回卷后仍在原处', { expanded });
  if (!later) await shot('journal-return');
  await use(closeBook, '合卷');
  await gone(closeBook);
  note(await by(journal).evaluate(el => document.activeElement === el), '焦点回因果录签');
  check(same(outcomes(await read()), before), '重温不改旧迹、信物与药材');
}

async function exportTales(t) {
  const { check, by, use, ready, info, shot } = t;
  await use(home, '归山');
  await use(book, '长生录');
  await ready('[data-book-life]');
  await use('[data-book=lands]', '山河纪');
  const titles = await by('.cs-album h3').allInnerTexts();
  check(info.outcomes.every(r => titles.filter(s => s === r.title).length === 1), '山河纪十次抉择各一', titles);
  await shot('chronicle');
  await use('[data-book=objects]', '传世物');
  const objects = await by('.cs-album h3').allInnerTexts();
  check(info.outcomes.every(r => objects.filter(s => s === r.token).length === 1), '传世物十枚信物各一', objects);
  await shot('heirlooms');
  await use('[data-book=tiandao]', '天机阁');
  const artifact = await digest(t, 'draft');
  check(artifact.exploration?.length === 10 && artifact.exploration.every((r, i) => {
    const prev = info.outcomes[i];
    return r.id === prev.id && r.act === prev.kind && r.choice === prev.select && r.label === prev.label &&
      r.title === prev.title && r.token === prev.token && r.life === 1 && Number.isInteger(r.year);
  }), '实际导出的天道底稿逐一对应十次抉择，含年份、世次、信物');
  check(artifact.world.ghostGrudge && artifact.world.ghostInspected && artifact.world.gatheringFavor.herbalist &&
    artifact.world.hasSignatureRecipe && artifact.world.heirloomYears >= 1000 && artifact.world.beatLuQingsong,
    '底稿实见鬼市、雅集、题方、千年珍株和论道');
}

async function post(t) {
  const { use, check, read, page, ready, gone, by, shot } = t;
  const before = await read();
  await use('[data-hub-entry=gates]', '游历山门');
  await use(page.getByRole('button', { name: '轮回台', exact: true }), '轮回台');
  await use('[data-guide=prestige-rebirth]', '临行托付');
  await use('[data-story=next]', '辞山');
  await use('[data-story=rebirth]', '确认兵解');
  await ready('[data-rite=farewell]');
  await gone('[data-rite=farewell]');
  await use('[data-guide=destiny-choice] button:first-child', '择命');
  await use(page.getByRole('button', { name: '择此命格', exact: true }), '应命');
  await use(home, '归山');
  const next = await read();
  check(next.reincarnationCount === 1 && next.lives.start === next.lives.history[0].end + 61 &&
    next.bestTowerWave === 0 && same(story(before), story(next)) && same(next.towerInk.discoveries, seven),
    '实走兵解六十一年，旧迹与十笔全保留、当世塔层归零', [next.lives.start, next.bestTowerWave]);
  await page.reload();
  await ready(hub);
  check((await read()).reincarnationCount === 1 && same(story(await read()), story(next)), '第二世再刷新，旧卷在');
  await use(dock, '第二世入塔');
  await use('[data-route=suppress]', '驻守未重开');
  await ready('[data-journey=suppress]');
  check(!await by('[data-ward-set]').count(), '不能借前世塔峰派驻');
  await use(explore, '重访旧地');
  await move(t, 5, 'pool');
  await use(clue('pool'), '再读月下辨药');
  await ready(note);
  check((await by(note).innerText()).includes('月下辨药') && !await by(act).count(), '境界虽退，旧药不可再采，旧迹不抹');
  await use(back, '回潭');
  await move(t, 35, 'ferry');
  await shot('second-life');
  check(!await by('[data-encounter]').count(), '未重破此关不可新选');
  await remember(t, 35, 'ferry', 'deep', true);
}

async function main(t) {
  const { check, by, urls, use, ready, read, shot, page, info, touch } = t;
  await enter(t);
  await plate(t, 'pool');
  check(!urls.some(x => /\/art\/exploration\/(?!pool)/.test(x)), '初入返照潭不先取余下四图');
  check(same((await read()).towerInk.discoveries, seven), '固定旧版实点七条原序读入', seven);
  const old = outcomes(await read());
  await use(clue('pool'), '再访旧卷');
  check((await by(note).innerText()).includes('月下辨药') && !await by(act).count(), '原七迹不可重采');
  await use('[data-clue-remember]', '重读旧迹');
  check((await by(note).innerText()).includes('花下有铃'), '回看第一朵霜铃');
  await shot('old', 670);
  await use(back, '回潭');
  await use(journal, '因果录旧迹');
  await ready('.xe-traces');
  check(await by('.xe-traces details').count() === 7, '卷册七迹齐备');
  await use(by('.xe-traces summary').last(), '读故剑归枝');
  await shot('seven');
  await use(closeBook, '收起');
  check(same(old, outcomes(await read())), '翻看原卷未改所见、未重新收药');
  await cancel(t);
  const choose = (i, deep = false) => (i + Number(touch) + Number(deep)) % 2;
  await decide(t, 'pool', 'core', choose(0));
  const pond = await decide(t, 'pool', 'deep', choose(0, true));
  check(pond.root && pond.return && pond.frost, '旧迹实入本幕');
  for (const [i, [floor, id]] of plans.entries()) {
    if (!i || id === 'star') continue;
    await move(t, floor, id);
    await walkSpots(t, id);
    await decide(t, id, 'core', choose(i));
  }
  check(!await by(encounter('deep')).count() && !(await read()).bazaar.ghost, '首世未去鬼市，沉舟仍待风闻');
  await use(journal, '问风闻');
  await ready('.xe-leaf aside');
  await shot('rumor');
  await use(closeBook, '收卷');
  await use(home, '回山寻人');
  await market(t);
  await duel(t);
  await use(dock, '携鬼市与论道经历回塔');
  await ready('[data-route=explore] i[aria-label="故地可再悟"]');
  await use(explore, '重游五境');
  for (const [i, [floor, id]] of plans.entries()) {
    if (!i) continue;
    await move(t, floor, id);
    if (id === 'star') {
      await walkSpots(t, id);
      await decide(t, id, 'core', choose(i));
    }
    if (id === 'ferry') await shot('ferry-revisited');
    const witness = await decide(t, id, 'deep', choose(i, true));
    if (id === 'tomb') check(witness.sword >= 2 && witness.duel, '古冢见论道胜绩、剑道造诣');
    if (id === 'kiln') check(witness.plant && witness.recipe && witness.favor, '药窟见千年珍株、题名丹方和青眼');
    if (id === 'ferry') check(witness.market && witness.snub, '鬼渡因同一档真实辨宝、结怨解开');
    if (id === 'star') check(witness.dao === 'formation' && witness.array && witness.realm >= 6, '主修、阵道与化神入戏');
  }
  const complete = await read();
  check(records(complete).length === 10 && info.outcomes.length === 10, '五域十幕齐备');
  const pictures = [...new Set(urls.filter(p => p.includes('/art/exploration/')))];
  check(pictures.length === 5, '此尺寸只取五张画', pictures);
  await remember(t, 25, 'kiln', 'deep');
  await exportTales(t);
  await page.reload();
  await ready(hub);
  check(same(outcomes(await read()), outcomes(complete)), '刷新：七迹、四境三景、十幕、信物与药材不可重得');
  await use(dock, '刷新后入塔');
  await use(explore, '刷新后再开');
  await ready(scene);
  await use(journal, '刷新后的卷册');
  for (const [n, id] of plans) {
    await use(leaf(n), '翻看 ' + id);
    const items = await by('.xe-imprint').allInnerTexts();
    check(items.length === 2 && info.outcomes.filter(r => r.id === id).every(r => items.some(x => x.includes(r.token))),
      '刷新保留两枚信物 · ' + id);
  }
  await shot('reloaded');
  await use(closeBook, '合卷归山');
  await use(home, '归山');
  await post(t);
}

if (phase !== 'base') await run(phase, [
  ['gate', early, gate, true],
  ['fresh', open, original],
  ['passage', legacy, main],
]);
