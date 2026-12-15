import assert from 'node:assert/strict';
import { steering, twoHandPause } from './hands.mjs';

const enter = '[data-guide=tower-enter]';
const stage = '[data-ink-duel]';
const canvas = '[data-ink=canvas]';
const dream = '[data-dream-view=live]';
const tower = value => '[data-tower="' + value + '"]';
const ink = value => '[data-ink="' + value + '"]';
const named = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const duel = p => p.locator(stage).evaluate(el => ({ ...el.dataset }));

async function guide({ p, inspect, check, use, snap }, capture = true) {
  const initial = await inspect('仙山');
  check(initial.realmIndex === 0 && initial.bestTowerWave === 0 && initial.spiritStones === 75, '新角色，无爬塔进度');
  if (capture) await snap('mountain', 600);
  const quest = p.locator('.hub-quest-slip');
  await quest.waitFor();
  for (let i = 0; i < 28 && await quest.isVisible(); i++) {
    await use(quest);
    await p.waitForTimeout(115);
  }
  await use('[data-guide="meridian-qi_1"].guide-spotlight');
  await use(named(p, '闯塔'));
  await p.locator(enter + '.guide-spotlight').waitFor();
  check(await p.locator(enter).evaluate(el => el === document.activeElement), '闯塔引导聚焦真实入口');
  if (capture) await snap('gate', 720);
  const state = await inspect('开穴入塔');
  check(state.mainQuest.meditate === 'claimed' && state.mainQuest.first_meridian === 'claimed', '吐纳与灵海穴均已领赏');
}

async function prepare({ p, use, read, check }, form, stance) {
  await use('[data-form="' + form + '"]');
  await use('[data-stance="' + stance + '"]');
  const pilot = p.locator(tower('auto'));
  if (await pilot.getAttribute('aria-pressed') !== 'true') await use(pilot);
  const { towerInk: role } = await read();
  check(role.form === form && role.stance === stance && role.auto, '塔前已选 ' + form + '/' + stance + ' · 神识');
}

async function enterDream({ p, use, check }) {
  await use('[data-route=dream]');
  await use(tower('dream-enter'));
  const signs = p.locator('[data-dream-boon]');
  await signs.first().waitFor();
  check(await signs.count() === 3, '幻境三签');
  await use(signs.first());
  await p.locator(dream + ' canvas').waitFor();
}

// The original V8-01 page returns to a menu at the end of every small wave.
export async function before(client) {
  const { p, use, action, snap, inspect, check, touch } = client;
  await guide(client);
  await prepare(client, 'blade', 'A');
  for (let i = 1; i <= 5; i++) {
    await use(i === 1 ? enter : tower('next'));
    await p.locator(canvas).waitFor({ timeout: 12000 });
    const original = await p.locator(canvas).elementHandle();
    if (i === 1) { await snap('early', 430); await snap('battle', 715); }
    if (i === 5) {
      await p.waitForFunction(() => document.querySelector('[data-ink-duel]')?.dataset.warning, null, { timeout: 13000 });
      await snap('boss', 120);
      await sampleCadence(client);
    }
    await p.locator('[data-outcome]').waitFor({ timeout: 35000 });
    const result = await p.locator('[data-outcome]').evaluate(el => ({ ...el.dataset }));
    action('旧版小结', { floor: i, ...result });
    check(!await original.evaluate(el => el.isConnected), '旧版第 ' + i + ' 层结束即销毁战场');
    await original.dispose();
    const data = await inspect('旧版第 ' + i + ' 层');
    if (i === 1 || i === 5) await snap(i === 1 ? 'passing' : 'summit', 300);
    assert.equal(result.outcome, 'win', 'Old climb ' + i);
    assert.equal(data.bestTowerWave, i);
  }
  await use(tower('lobby'));
  await enterDream(client);
  const field = p.locator(dream + ' canvas');
  const box = await field.boundingBox();
  const x = box.x + box.width * 0.5, y = box.y + box.height * 0.6;
  if (touch) {
    const cdp = await p.context().newCDPSession(p);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 28, y: y - 30, id: 1 }] });
      action('幻境直接拖动战场', { x, y });
      await snap('dream', 650);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await cdp.detach(); }
  } else {
    await p.keyboard.down('ArrowRight');
    await snap('dream', 650);
    await p.keyboard.up('ArrowRight');
  }
}

// Observe only visible structure and the save key. Capture commit order in
// the browser even when the Playwright process is busy writing a screenshot.
async function watchChain({ p, key }) {
  return p.evaluateHandle(saveKey => {
    const first = document.querySelector('[data-ink=canvas]');
    const started = performance.now();
    const events = [];
    const anomalies = new Set();
    const click = e => events.push({ ms: Math.round(performance.now() - started),
      button: e.target.closest('button')?.dataset.tower ?? 'other' });
    const record = () => {
      const host = document.querySelector('[data-tower-flow]');
      const stage = document.querySelector('[data-ink-duel]');
      const node = document.querySelector('[data-ink=canvas]');
      if (node !== first || !first?.isConnected) anomalies.add('画布被替换');
      if (document.querySelector('[data-guide=tower-enter]')) anomalies.add('回到了塔门');
      if (!host || !stage) { anomalies.add('战场卸载'); return; }
      const { towerFlow: flow, towerFloor } = host.dataset;
      const floor = +towerFloor;
      const prior = events.findLast(event => event.flow);
      if (prior?.flow === flow && prior?.floor === floor) return;
      if (flow === 'passing' && !(node?.width && node.height &&
          node.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) anomalies.add('捷报遮掉画布');
      const state = JSON.parse(localStorage.getItem(saveKey));
      events.push({
        ms: Math.round(performance.now() - started), flow, floor,
        best: state.bestTowerWave, stones: state.spiritStones, bouts: state.towerInk.bouts,
        tick: +stage.dataset.tick, hp: +stage.dataset.hp, enemyHp: +stage.dataset.enemyHp,
      });
    };
    const observer = new MutationObserver(list => {
      for (const change of list) {
        for (const node of change.removedNodes) {
          if (node === first || node.contains(first)) anomalies.add('画布脱离文档');
        }
        for (const node of change.addedNodes) {
          if (node.matches?.('[data-guide=tower-enter]') || node.querySelector?.('[data-guide=tower-enter]')) {
            anomalies.add('闪过塔门');
          }
        }
      }
      record();
    });
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['data-tower-flow', 'data-tower-floor'],
    });
    document.addEventListener('click', click, true);
    record();
    return () => {
      observer.disconnect();
      document.removeEventListener('click', click, true);
      return { events, anomalies: [...anomalies], same: first === document.querySelector('[data-ink=canvas]') };
    };
  }, key);
}

const flow = (name, floor) => '[data-tower-flow="' + name + '"][data-tower-floor="' + floor + '"]';
const reach = async (p, name, floor) => {
  const found = await p.waitForFunction(sel => !!document.querySelector(sel), flow(name, floor),
    { timeout: 32000, polling: 40 });
  await found.dispose();
};
const ongoing = async (p, floor) => {
  await reach(p, 'running', floor);
  await p.waitForFunction(() => {
    const s = document.querySelector('[data-ink-duel]')?.dataset;
    return s?.status === 'running' && +s.tick > 1;
  });
};

// A geometry reading, not a guess based on the bar's colour or HTML presence.
function laggingHealth() {
  const meter = document.querySelector('.ti-vital[data-enemy=true] .ti-line');
  const actual = meter?.querySelector('i');
  const delayed = meter?.querySelector('b');
  if (!delayed || !actual) return false;
  const scale = item => new DOMMatrixReadOnly(getComputedStyle(item).transform).a;
  const lead = scale(actual), tail = scale(delayed);
  const gap = (tail - lead) * meter.getBoundingClientRect().width;
  // Capture the first frame with a distinct trail, including a stale label.
  // Only the diagnostic first round can record a second, corrected reading.
  if (gap < 4 || lead <= 0) return false;
  const exact = +document.querySelector('[data-ink-duel]').dataset.enemyHp;
  const aria = +meter.getAttribute('aria-valuenow');
  const aligned = aria === Math.ceil(exact);
  return { lead, tail, exact, aligned, at: performance.now(), gap: +gap.toFixed(1), current: meter.getAttribute('aria-valuenow'),
    max: meter.getAttribute('aria-valuemax'), tick: +document.querySelector('[data-ink-duel]').dataset.tick };
}

async function delayedBar({ p, snap, action, check, phase }, shot) {
  const reading = await p.waitForFunction(laggingHealth, null, { timeout: 8000, polling: 'raf' });
  const first = await reading.jsonValue();
  let meter = first;
  if (!first.aligned && phase === 'round1') {
    const later = await p.waitForFunction(laggingHealth, null, { timeout: 900, polling: 'raf' });
    meter = await later.jsonValue();
    action('待精修', { message: '气血读数晚于实线', first, meter, delay: meter.at - first.at });
    await later.dispose();
  }
  await snap(shot);
  action('血条缓冲', { shot, ...meter });
  check(meter.aligned && meter.lead > 0 && meter.lead < meter.tail && meter.tail <= 1 &&
    Math.abs(meter.current / meter.max - meter.lead) < .01, shot + ' · 血条及时、旧血晚退');
  await reading.dispose();
}

async function foe(p) {
  const { enemy, maxEnemyHp, form, stance, control } = await duel(p);
  const hp = await p.locator('.ti-vital[data-enemy=false] [role=meter]').getAttribute('aria-valuemax');
  return { enemy, enemyHp: +maxEnemyHp, hp: +hp, control, form, stance };
}

async function outcome({ p, action, inspect, check }, floor, won) {
  await reach(p, won ? 'boss' : 'defeat', floor);
  const report = p.locator('[data-outcome]');
  const result = await report.evaluate(el => ({ ...el.dataset, text: el.innerText.replace(/\s+/g, ' ') }));
  action('战至终场', { floor, ...result });
  console.log(floor, result.outcome, result.ticks, result.text);
  assert.equal(result.outcome, won ? 'win' : 'loss');
  check(+result.ticks > 0 && (won
    ? +result.remainingHp > 0 && +result.remainingEnemyHp === 0
    : +result.remainingHp === 0 && +result.remainingEnemyHp > 0), '可核验的终场血量 · ' + floor);
  const saved = await inspect(floor + (won ? ' · 胜' : ' · 败'));
  check(saved.bestTowerWave === floor - Number(!won) && saved.towerInk.conquered.includes(floor) === won,
    '当场写回 · ' + floor + ' 层 ' + result.outcome);
  return saved;
}

// Fixed comparison from the two independent eec2acd production runs.
// Both use the real quest, no equipment change, medicine or idle bonus.
const oldFive = [
  [504, 147.01, 129, 7, 2], [348, 150, 193, 8, 2], [744, 150, 253, 8, 3],
  [624, 150, 325, 8, 3], [1272, 93.7611, 405, 9, 3],
];

function clearRetreat({ phase, action, check }, early, crossing) {
  const stop = crossing.controls.find(t => t.id === '收招');
  const skills = early.controls.filter(t => /极闪|化解|战技|老祖神通/.test(t.id));
  assert(stop?.hit && skills.length === 4, '可直接比较手指覆盖区');
  const distances = skills.map(t => ({
    id: t.id, centre: +Math.hypot(t.x - stop.x, t.y - stop.y).toFixed(1),
    apart: Math.abs(t.x - stop.x) > (t.w + stop.w) / 2 || Math.abs(t.y - stop.y) > (t.h + stop.h) / 2,
  }));
  action('收招与上一层技能', { stop, distances });
  if (phase === 'after') check(distances.every(t => t.apart && t.centre >= 44),
    '捷报收招与四个技能热区均不重叠');
}

async function uninterrupted(client) {
  const { p, use, check, action, snap, inspect } = client;
  await guide(client);
  await prepare(client, 'blade', 'A');
  await use(enter);
  await ongoing(p, 1);
  const witness = await watchChain(client);
  // Pin this comparison to combat time instead of the cost of a touch tap.
  await p.waitForFunction(() => +document.querySelector('[data-ink-duel]').dataset.tick >= 61);
  const early = await snap('early');
  check(+early.duel.tick >= 36 && +early.duel.tick <= 84, '实拍起手 0.3–0.7 秒');
  await snap('battle', 715);
  let challenge;
  for (let floor = 1; floor <= 10; floor++) {
    await ongoing(p, floor);
    const entry = await foe(p);
    action('入阵', { floor, ...entry });
    assert.equal(entry.control, 'auto');
    if (floor % 5) {
      await reach(p, 'passing', floor);
      const passed = await inspect('捷报 ' + floor);
      check(passed.bestTowerWave === floor && passed.towerInk.conquered.includes(floor) && passed.towerInk.bouts === floor,
        '捷报出现时已保存本层，尚未开下一局 · ' + floor);
      if (floor === 1) clearRetreat(client, early, await snap('passing', 300));
      if (floor === 2) {
        assert.equal(passed.mainQuest.tower_two, 'claimed');
        await snap('quest', 310);
      }
    } else if (floor === 5) {
      await p.waitForFunction(() => {
        const d = document.querySelector('[data-ink-duel]')?.dataset;
        return d?.warning && +d.until > 25;
      });
      await snap('boss', 85);
      await delayedBar(client, 'buffer');
      await sampleCadence(client);
      const cleared = await outcome(client, 5, true);
      assert.equal(cleared.towerRewardWave, 0);
      assert.equal(cleared.towerInk.bouts, 5);
      await snap('summit', 380);
      check(await p.locator(tower('explore')).isVisible(), '首破五层可探幽');
      await use(tower('next'));
    } else {
      challenge = entry;
      const defeat = await outcome(client, 10, false);
      assert.equal(defeat.towerInk.requested, 10);
      const layer = await snap('defeat', 330);
      if (client.phase === 'after') {
        check(layer.text.split('蓄力重劈').length <= 2, '败因与下一招不重复同一句');
      }
    }
  }
  await use(tower('adapt'));
  await ongoing(p, 10);
  const retry = await foe(p);
  action('只换定式', { challenge, retry });
  assert.deepEqual(retry, { ...challenge, stance: 'B' });
  check(challenge.form === 'blade' && challenge.stance === 'A' && challenge.control === 'auto' &&
    challenge.enemy === '赤煞虎王' && challenge.enemyHp === 909 && challenge.hp === 150, '同一妖王同一身家，只换甲乙');
  await snap('retry', 1400);
  const final = await outcome(client, 10, true);
  check(final.towerRewardWave === 10 && final.towerInk.bouts === 11, '十层重战胜，镇妖碑实发且共十一战');
  await snap('treasure', 340);
  const trace = await witness.evaluate(stop => stop());
  await witness.dispose();
  action('同一画布 · 全程', trace);
  assert.deepEqual(trace.anomalies, []);
  assert.deepEqual(trace.events.filter(e => e.button).map(e => e.button), ['next', 'adapt']);
  const route = trace.events.filter(e => e.flow);
  const expected = [];
  for (let floor = 1; floor <= 10; floor++) {
    expected.push('running' + floor, (floor === 10 ? 'defeat' : floor === 5 ? 'boss' : 'passing') + floor);
  }
  assert.deepEqual(route.map(e => e.flow + e.floor), [...expected, 'running10', 'boss10']);
  check(trace.same, '一至十层、败后换式和最后奖赏始终同一块 canvas');
  for (let i = 0; i < 5; i++) {
    const { tick, hp, stones } = route[2 * i + 1];
    const { herbs } = client.record.saves.find(s => s.reason === (i === 4 ? '5 · 胜' : '捷报 ' + (i + 1)));
    assert.deepEqual([tick, hp, stones, herbs.green_spirit_grass, herbs.corrosive_vine], oldFive[i], 'eec2acd 对照 ' + (i + 1));
  }
  const bridges = route.flatMap((r, i) => r.flow === 'passing' ? [route[i + 1].ms - r.ms] : []);
  action('捷报至下一层（毫秒）', { bridges });
  check(bridges.length === 8 && bridges.every(v => v >= 800 && v <= 1200), '八个小层留场各 0.8–1.2 秒');
  await use(tower('lobby'));
  await p.locator(enter).waitFor();
}

async function recovery(client) {
  await client.fresh(true);
  const { p, check, use, action, snap, inspect } = client;
  check(await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), '浏览器已开启减动');
  await guide(client, false);
  await prepare(client, 'blade', 'A');
  await use(enter);
  await ongoing(p, 1);
  await delayedBar(client, 'reduced');
  await ongoing(p, 3);
  await p.waitForFunction(() => +document.querySelector('[data-ink-duel]')?.dataset.tick > 80);
  const partial = await duel(p);
  const prior = await inspect('第三层未完');
  check(partial.status === 'running' && prior.bestTowerWave === 2 && prior.towerInk.bouts === 3 &&
    prior.mainQuest.tower_two === 'claimed', '第三层中途，前两层和主线已入档');
  await snap('mid-third');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.locator('.hub-mountain').waitFor();
  const restored = await inspect('第三层刷新');
  for (const field of ['bestTowerWave', 'towerPeakWave', 'towerRewardWave', 'mainQuest', 'spiritStones', 'herbs', 'pills']) {
    assert.deepEqual(restored[field], prior[field], '刷新不丢失，不重复给 ' + field);
  }
  assert.deepEqual(restored.towerInk.conquered, [1, 2]);
  await use('button.peak-combat');
  await p.locator(enter).waitFor();
  await snap('restored', 150);
  await use(enter);
  await ongoing(p, 3);
  const resume = await duel(p);
  const continued = await inspect('第三层重开');
  check(continued.bestTowerWave === 2 && continued.towerInk.bouts === 4 &&
    resume.enemy === partial.enemy && resume.maxEnemyHp === partial.maxEnemyHp, '刷新后从第三层重战而非白送一层');
  action('未过层重新开打', { interrupted: partial, resumed: resume });
  await use(ink('pause'));
  await p.locator(ink('resume')).waitFor();
  const frozen = await duel(p);
  await p.waitForTimeout(320);
  assert.equal((await duel(p)).tick, frozen.tick);
  await use(ink('resume'));
  await p.waitForFunction(t => +document.querySelector('[data-ink-duel]').dataset.tick > t, +frozen.tick);
  await use(ink('pause'));
  await use(ink('leave'));
  await p.locator(enter).waitFor();
  check((await inspect('主动收招')).bestTowerWave === 2, '暂停、恢复、主动收招不计胜');
}

async function controls(client) {
  await client.fresh();
  const { p, touch, check, use, inspect, action, snap } = client;
  await use('button.peak-combat');
  await p.locator(enter).waitFor();
  await p.waitForTimeout(300);
  const before = await inspect('幻境前');
  const routes = [];
  for (const route of ['suppress', 'explore', 'climb']) {
    const button = p.locator('[data-route=' + route + ']');
    const r = await button.boundingBox();
    if (touch) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    else await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await p.locator('[data-route=' + route + '][aria-current=page]').waitFor();
    routes.push({ route, ms: Math.round(await p.evaluate(() => performance.now())) });
  }
  await p.locator(enter).waitFor();
  action('三路连续切换', { routes });
  const prepareButton = p.locator(tower('prepare'));
  await use(prepareButton);
  const sheet = p.locator('dialog[open][data-sheet="combat:prepare"]');
  await sheet.waitFor();
  await snap('prepare', 310);
  if (touch) await use(sheet.locator('.ink-close'));
  else await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  if (!touch) {
    await p.waitForFunction(() => document.activeElement?.dataset.tower === 'prepare');
    check(await prepareButton.evaluate(el => el === document.activeElement), '备战合卷归还键盘焦点');
  }
  await enterDream(client);
  await steering(client, true);
  await use(ink('book'));
  await p.locator('[data-dream-view=book]').waitFor();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.activeElement?.matches('[data-dream-view=live] canvas'));
  await use(named(p, '收招'));
  await use(tower('dream-leave'));
  await p.locator(enter).waitFor();
  const left = await inspect('幻境后');
  for (const key of ['towerRewardWave', 'towerPeakWave', 'bestTowerWave', 'pills', 'herbs', 'spiritStones', 'towerInk']) {
    assert.deepEqual(left[key], before[key], '幻境不碰实物与真塔 ' + key);
  }
  await prepare(client, 'blade', 'A');
  await use(enter);
  await ongoing(p, 1);
  await steering(client, false);
  if (touch) await twoHandPause(client); else await p.keyboard.press('Escape');
  await p.locator(ink('leave')).waitFor();
  await snap('pause', 290);
  await use(ink('leave'));
  await p.locator(enter).waitFor();
  check((await inspect('切换后收招')).bestTowerWave === 0, '收招不结算未胜之战');
  await use('.scene-back-btn');
  await p.locator('.hub-mountain').waitFor();
}

// One uninterrupted production window on the same 5F encounter and stance.
// Observed rAF and distinct public ticks are not hardware scan-out or GPU time.
async function sampleCadence({ p, check, action }) {
  const cadence = await p.locator(stage).evaluate(async el => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const stamps = [await frame()];
    const first = +el.dataset.tick;
    let tick = first;
    const updates = [stamps[0]];
    while (stamps.at(-1) - stamps[0] < 2499.5 && el.isConnected) {
      const stamp = await frame();
      stamps.push(stamp);
      if (tick !== +el.dataset.tick) { updates.push(stamp); tick = +el.dataset.tick; }
    }
    const duration = stamps.at(-1) - stamps[0];
    const ms = t => +t.toFixed(1);
    const stats = times => {
      const deltas = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
      const p = f => ms(deltas[Math.floor(f * deltas.length)]);
      return { count: deltas.length, hz: ms(deltas.length * 1000 / duration), median: p(.5), p95: p(.95) };
    };
    return { first, last: tick, ms: ms(duration), logicHz: ms((tick - first) * 1000 / duration),
      raf: stats(stamps), ticks: stats(updates) };
  });
  check(cadence.last > cadence.first && cadence.ms >= 2499, '五层连续观测 2.5 秒');
  action('五层 · 帧距', cadence);
}

export async function journey(client) {
  await uninterrupted(client);
  await recovery(client);
  await controls(client);
  const { exerciseImports } = await import('./imports.mjs');
  await exerciseImports(client);
  const { checkMotion } = await import('./motion.mjs');
  await checkMotion(client);
}
