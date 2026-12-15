import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const stage = '[data-ink-duel]';
const enter = '[data-guide=tower-enter]';
const named = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
const tower = (name) => '[data-tower="' + name + '"]';
const ink = (name) => '[data-ink="' + name + '"]';
const route = (name) => '[data-route="' + name + '"]';
const form = (name) => '[data-form="' + name + '"]';
const stance = (name) => '[data-stance="' + name + '"]';
const live = (p) => p.locator(stage).evaluate((node) => ({ ...node.dataset }));
const freshStart = async (client) => {
  const { p, use, snap, check, state } = client;
  const initial = await state('new journey');
  check(initial.bestTowerWave === 0 && initial.realmIndex === 0 && initial.spiritStones === 75, 'New mountain, no inherited floor');
  await snap('mountain', 450);
  await use('button.peak-combat');
  await p.locator(enter).waitFor();
  await snap('gate', 600);
  await use('.scene-back-btn');
  const quest = p.locator('.hub-quest-slip');
  await quest.waitFor();
  // The initial quest slip becomes an invitation to open 灵海穴 once qi is sufficient.
  for (let i = 0; i < 24 && await quest.isVisible(); i++) {
    await use(quest);
    await p.waitForTimeout(105);
  }
  const point = p.locator('[data-guide="meridian-qi_1"].guide-spotlight');
  await point.waitFor();
  await use(point);
  await use(named(p, '闯塔'));
  const anchor = p.locator(enter + '.guide-spotlight');
  await anchor.waitFor();
  check(await anchor.evaluate((el) => el === document.activeElement), 'Spotlight focused the actual tower challenge');
  await snap('guide', 180);
  const data = await state('after meridian');
  check(data.mainQuest.meditate === 'claimed' && data.mainQuest.first_meridian === 'claimed', 'Both quest rewards settled on the way to tower');
};

export async function oldTower(client) {
  const { p, use, snap, check } = client;
  await freshStart(client);
  await use(named(p, '开启全自动托管'));
  await use(enter);
  await p.locator('.battle-strip').waitFor();
  await snap('battle', 1450);
  const start = Date.now();
  while (Date.now() - start < 95_000) {
    if (await p.locator('.arena-boss').isVisible()) break;
    if (await p.locator('.run-choices [role=button]').first().isVisible()) {
      await use(p.locator('.run-choices [role=button]').first());
    }
    if (await p.locator('.tower-report').isVisible()) throw Error('Old tower lost before the boss');
    await p.waitForTimeout(220);
  }
  check(await p.locator('.arena-boss').isVisible(), 'Baseline reached 玄鳞妖蟒');
  await snap('boss', 2300);
}

async function setStyle(client, weapon, variant) {
  const { p, use, check, read } = client;
  await use(form(weapon));
  await use(stance(variant));
  const { towerInk } = await read();
  check(towerInk.form === weapon && towerInk.stance === variant, 'Selected ' + weapon + '/' + variant);
  assert.equal(await p.locator('[data-dream-boon]').count(), 0);
}

async function fight(client, floor) {
  const { p, use, check, action } = client;
  const lobby = p.locator('[data-tower-floor]');
  await lobby.waitFor();
  const actual = await lobby.getAttribute('data-tower-floor');
  assert.equal(Number(actual), floor, 'Current challenge');
  await use(enter);
  await p.locator(stage).waitFor({ timeout: 10_000 });
  check(await p.locator(ink('canvas')).isVisible(), 'Live canvas ' + floor);
  await p.locator(stage + '[data-control]').waitFor();
  const foe = p.locator('.ti-vital[data-enemy=true]');
  const hero = p.locator('.ti-vital[data-enemy=false]');
  const measure = async (node) => Number(await node.locator('[role=meter]').getAttribute('aria-valuemax'));
  const role = await client.read();
  const opening = {
    enemy: await foe.locator('strong').innerText(), enemyMax: await measure(foe), hpMax: await measure(hero),
    form: role.towerInk.form, stance: role.towerInk.stance, auto: role.towerInk.auto,
  };
  action('开战', { floor, ...opening, info: await live(p) });
  return opening;
}

async function result(client, floor, expect = 'win') {
  const { p, check, state, action } = client;
  const end = p.locator('[data-outcome]');
  await end.waitFor({ timeout: 68_000 });
  const actual = await end.getAttribute('data-outcome');
  const info = (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 250);
  const ending = await end.evaluate((e) => ({...e.dataset}));
  if (actual !== 'sprint') {
    assert(+ending.ticks > 0, 'Missing actual duration');
    assert(actual === 'win' ? +ending.remainingHp > 0 && +ending.remainingEnemyHp === 0 :
      +ending.remainingHp === 0 && +ending.remainingEnemyHp > 0, 'Inconsistent final health');
  }
  action('终场', { floor, actual, info, ...ending });
  console.log('Floor', floor, actual, info);
  assert.equal(actual, expect, info);
  const save = await state('floor ' + floor + ' ' + expect);
  check(save.bestTowerWave === (expect === 'loss' ? floor - 1 : floor), 'Tower progress after ' + floor + ' ' + expect);
  if (floor === 2) check(save.mainQuest.tower_two === 'claimed', 'Tower quest paid once');
  return save;
}

async function setPilot(client, pilot) {
  const { p, use, action } = client;
  const prev = await live(p);
  if (prev.control === pilot) return;
  await use(ink('mode'));
  await p.locator(stage + '[data-control="' + pilot + '"]').waitFor();
  const now = await live(p);
  assert(Number(now.tick) >= Number(prev.tick), 'Changing control reset the fight');
  action('转交', { from: prev.control, to: now.control, tick: now.tick });
}

async function buttonPoint(p, name) {
  return p.locator(ink(name)).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!el.contains(document.elementFromPoint(x, y))) throw Error('Covered: ' + el.outerHTML.slice(0, 160));
    return { x, y };
  });
}

// Input.dispatchTouchEvent generates real Chromium contacts. The second finger
// uses the skill while the first maintains a nonzero stick displacement.
async function dash(client) {
  const { p, touch, action } = client;
  const before = await live(p);
  if (touch) {
    const cdp = await p.context().newCDPSession(p);
    const finger = { ...await buttonPoint(p, 'stick'), id: 1 };
    const moving = { ...finger, x: finger.x + 18, y: finger.y - 20 };
    const hit = { ...await buttonPoint(p, 'dash'), id: 2 };
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    try {
      await send('touchStart', finger);
      await send('touchMove', moving);
      await p.waitForTimeout(90);
      await send('touchStart', moving, hit);
      await p.waitForTimeout(50);
      await send('touchEnd');
    } finally { await cdp.detach(); }
  } else {
    await p.keyboard.down('ArrowUp');
    await p.keyboard.down('d');
    await p.waitForTimeout(110);
    await p.keyboard.press('Shift');
    await p.keyboard.up('d');
    await p.keyboard.up('ArrowUp');
  }
  await p.waitForFunction((prev) => +document.querySelector('[data-ink-duel]')?.dataset.dashes > prev, +before.dashes);
  action(touch ? '摇杆同时极闪' : '↑+D+Shift', { before, after: await live(p) });
}

async function skill(client, skillName, shortcut, tally, white = false) {
  const { p, touch, action } = client;
  const target = ink(skillName);
  await p.locator(target + ':not(:disabled)').waitFor({ timeout: 14_000 });
  const before = await live(p);
  const point = touch ? await buttonPoint(p, skillName) : null;
  if (white) {
    await p.waitForFunction(() => {
      const hint = document.querySelector('[data-ink-duel]')?.dataset;
      return hint?.warning === 'white' && +hint.until > 0 && +hint.until <= 24;
    }, null, { timeout: 17_000, polling: 'raf' });
  }
  if (point) await p.touchscreen.tap(point.x, point.y); else await p.keyboard.press(shortcut);
  await p.waitForFunction(({ field, n }) => +document.querySelector('[data-ink-duel]')?.dataset[field] > n,
    { field: tally, n: +before[tally] }, { timeout: 1750 });
  action(touch ? skillName : shortcut, { before, after: await live(p) });
}

async function waitForWarning(p) {
  await p.waitForFunction(() => {
    const tell = document.querySelector('[data-ink-duel]')?.dataset;
    return tell?.warning && tell.tell && +tell.until > 25;
  }, null, { timeout: 15_000 });
}

async function gateControl(client, auto) {
  const { p, use } = client;
  const button = p.locator(tower('auto'));
  await button.waitFor();
  if (await button.getAttribute('aria-pressed') !== String(auto)) await use(button);
  assert.equal(await button.getAttribute('aria-pressed'), String(auto));
}

// No screenshots or automation commands during this window. InkDuel calls
// reflect() after paint; tick changes count distinct *updated* paintings, not
// repeated redraws of the same tick, display scan-out, GPU time or device FPS.
async function sampleCadence(client, floor, milliseconds = 2500) {
  const sample = await client.p.locator(stage).evaluate(async (el, durationMs) => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const marks = [await frame()];
    const firstTick = Number(el.dataset.tick);
    let updates = 0;
    const changes = new MutationObserver((list) => { updates += list.length; });
    changes.observe(el, { attributes: true, attributeFilter: ['data-tick'] });
    try {
      while (el.isConnected && marks.at(-1) - marks[0] < durationMs - 0.5) marks.push(await frame());
      updates += changes.takeRecords().length;
    } finally {
      changes.disconnect();
    }
    const intervals = marks.slice(1).map((t, i) => t - marks[i]).sort((a, b) => a - b);
    const duration = marks.at(-1) - marks[0];
    const round = (x) => Math.round(x * 10) / 10;
    const lastTick = Number(el.dataset.tick);
    return {
      callbacks: marks.length, duration: round(duration), hz: round(1000 * intervals.length / duration),
      median: round(intervals[Math.floor(intervals.length * .5)]), p95: round(intervals[Math.floor(intervals.length * .95)]),
      firstTick, lastTick, logicHz: round(1000 * (lastTick - firstTick) / duration),
      updates, drawHz: round(1000 * updates / duration),
    };
  }, milliseconds);
  client.check(sample.lastTick > sample.firstTick && sample.callbacks > 1, 'Observed continuing live battle ' + floor);
  client.action('浏览器动画回调', { floor, sample });
}

// The two runs differ only in 甲 / 乙. No dropped inputs or idle player to
// manufacture a defeat: both fights are left entirely to 神识.
async function reversal(client, floor, weapon) {
  const { p, check, use, snap, action } = client;
  await setStyle(client, weapon, 'A');
  await gateControl(client, true);
  await snap('approach-ten', 200);
  const firstFoe = await fight(client, floor);
  await waitForWarning(p);
  const original = await live(p);
  check(original.control === 'auto', 'First attempt delegated to 神识 at ' + floor);
  await snap('boss-ten');
  await sampleCadence(client, floor);
  const loss = await result(client, floor, 'loss');
  check(loss.towerInk.seen.includes(floor) && !loss.towerInk.conquered.includes(floor), 'Loss did not conquer ' + floor);
  await snap('defeat', 220);
  await use(tower('adapt'));
  await p.locator(enter).waitFor();
  const adapted = await client.read();
  check(adapted.towerInk.form === weapon && adapted.towerInk.stance === 'B' &&
    adapted.towerInk.auto, 'Only 甲 changed to 乙 at ' + floor);
  await snap('rematch', 180);
  const nextFoe = await fight(client, floor);
  assert.deepEqual(nextFoe, { ...firstFoe, stance: 'B' }, 'Different enemy, HP, control or form');
  check(firstFoe.stance === 'A' && firstFoe.auto && firstFoe.form === weapon, 'Same enemy and starting HP, one change only');
  const current = await live(p);
  assert.equal(current.control, 'auto');
  action('同敌换式', { floor, weapon, from: 'A', to: 'B', control: current.control });
  await p.locator(stage + '[data-enraged=true]').waitFor({ timeout: 30_000 });
  await snap('rage');
  const first = await result(client, floor);
  check(first.towerInk.conquered.includes(floor), 'Won rematch ' + floor);
  return first;
}

async function manual(client) {
  const { p, check, use, snap, action } = client;
  await setStyle(client, 'star', 'B');
  await gateControl(client, true);
  await snap('approach', 200);
  await fight(client, 5);
  await waitForWarning(p);
  await snap('boss');
  await sampleCadence(client, 5);
  const first = await result(client, 5);
  check(first.towerInk.conquered.includes(5), 'Won the first king under 神识');
  check(first.towerRewardWave < 10, 'Fifth floor did not issue the tenth floor treasure');
  await snap('victory', 240);
  await use(tower('rematch'));
  await setStyle(client, 'sword', 'A');
  await gateControl(client, false);
  await fight(client, 5);
  assert.equal((await live(p)).control, 'manual');
  await use(ink('hold'));
  await skill(client, 'guard', 'e', 'guards', true);
  await p.waitForFunction(() => +document.querySelector('[data-ink-duel]')?.dataset.counters > 0, null, { timeout: 1400 });
  await snap('guard');
  await dash(client);
  await snap('dash');
  await skill(client, 'q', 'q', 'q');
  await waitForWarning(p);
  await skill(client, 'art', 'r', 'casts');
  const evidence = await live(p);
  check(+evidence.counters > 0 && +evidence.interrupts > 0 && +evidence.q > 0 && +evidence.dashes > 0, 'White counter, dash, Q and interrupted cast');
  action('接管战果', { info: evidence });
  await snap('art');
  await setPilot(client, 'auto');
  const replay = await result(client, 5);
  check(!replay.towerInk.auto, 'In-battle takeover did not modify the starting preference');
  assert.equal(replay.towerRewardWave, first.towerRewardWave, 'Replay changed first-clear milestone');
  assert.deepEqual(replay.towerInk.conquered, first.towerInk.conquered, 'Duplicate conquest');
  check(replay.towerManualFirstClears.includes(5) && replay.ownedRelics.includes('relic_iron_cleaver'), 'Personal victory recognized and cleaver awarded');
  await use(tower('rematch'));
  await snap('familiar', 230);
  await use(tower('sprint'));
  const fast = await result(client, 5, 'sprint');
  passiveDew(client, replay, fast, 0);
  for (const field of ['towerManualFirstClears', 'spiritStones', 'herbs', 'pills']) {
    assert.deepEqual(fast[field], replay[field], 'Repeated familiar path changed ' + field);
  }
}

// Fresh role, no laws, time warp or destiny. The existing cultivation loop
// converts excess qi into up to 1 dew / 1200 s, separately from fixed prizes.
// Observe both sides of each transition rather than rounding away a duplicate.
function passiveDew(client, before, after, award) {
  const delta = after.timeDew - before.timeDew;
  const seconds = (after.lastSavedAt - before.lastSavedAt) / 1000;
  const limit = (seconds + 2) / 1200; // two seconds' slack for tick and autosave boundaries
  client.check(delta >= award - 1e-8 && delta <= award + limit,
    'Dew: fixed ' + award + '; remainder within the natural accrual bound');
  client.action('凝露', { seconds, delta, award, passiveLimit: limit });
}

async function pilgrimage(client) {
  const { p, use, snap, state, check } = client;
  await use(route('suppress'));
  await use('[data-ward-set]');
  await p.locator('[data-ward-active="5"]').waitFor();
  await snap('suppress', 300);
  const early = await state('suppression at 5');
  check(early.towerInk.suppression === 5, 'Posted to the conquered region');
  await use(route('climb'));
  for (let i = 6; i <= 9; i++) {
    if (await p.locator(tower('lobby')).isVisible()) await use(tower('lobby'));
    if (i === 6) {
      await setStyle(client, 'star', 'B');
      await gateControl(client, true);
    }
    if (i === 7) await setStyle(client, 'sword', 'B');
    await fight(client, i);
    await setPilot(client, 'auto');
    await result(client, i);
  }
  await use(tower('lobby'));
  const end = await reversal(client, 10, 'blade');
  passiveDew(client, early, end, 5);
  check(end.towerRewardWave === 10 && end.timeDew >= early.timeDew + 5, 'Fixed treasure grants five dew at 10');
  check(end.towerInk.suppression === 5 && end.towerInk.suppressionSeconds > early.towerInk.suppressionSeconds,
    'The original ward kept working during live ascent');
  await snap('reward', 180);
  await use(tower('milestones'));
  const sheet = p.locator('dialog[data-sheet="combat:milestones"]');
  await sheet.waitFor();
  const first = await sheet.locator('.tower-treasure-list li').first().innerText();
  assert.match(first, /换命签/);
  assert.match(first, /已入库|已得|已收|已取/);
  await snap('milestone', 350);
  if (client.touch) await use(sheet.locator('.ink-close')); else await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  await use(route('suppress'));
  await use(named(p, '后一处旧关'));
  await use('[data-ward-set]');
  await p.locator('[data-ward-active="10"]').waitFor();
  const changed = await state('ward moved to 10');
  check(changed.towerInk.suppressionCarry[5] >= end.towerInk.suppressionSeconds &&
    changed.towerInk.suppressionSeconds < 1, 'No credit transfer into new ward');
  await snap('repost', 250);
  await use(named(p, '前一处旧关'));
  await use('[data-ward-set]');
  await p.locator('[data-ward-active="5"]').waitFor();
  check((await client.read()).towerInk.suppressionSeconds >= changed.towerInk.suppressionCarry[5], 'Original ward credit restored');
}

async function pond(client) {
  const { p, use, state, snap, check } = client;
  const before = await state('before pond');
  await use(route('explore'));
  await p.locator('[data-journey=explore]').waitFor();
  await snap('explore', 470);
  await use('[data-clue-sense]');
  await snap('sense', 450);
  for (const [spot, note] of [['pool', 'pool'], ['plum', 'plum'], ['stele', 'stele'], ['pool', 'echo'], ['plum', 'return']]) {
    await use('[data-clue=' + spot + ']');
    if (note === 'stele') await snap('stele', 390);
    await use('[data-clue-act]');
    if (note === 'echo') await snap('echo', 380);
    check((await client.read()).towerInk.discoveries.includes(note), 'Remembered ' + note);
    await use('[data-clue-back]');
  }
  const after = await state('after pond');
  check((after.herbs.snowbell || 0) === (before.herbs.snowbell || 0) + 1 &&
    after.herbs.green_spirit_grass === (before.herbs.green_spirit_grass || 0) + 1, 'One blade of grass and one bell flower');
  await use('[data-clue=pool]');
  check(!(await p.locator('[data-clue-act]:enabled').isVisible()), 'No second flower on revisiting the pool');
  await use('[data-clue-back]');
}

async function dream(client) {
  const { p, use, snap, state, check } = client;
  const before = await state('before optional dream');
  await use(route('dream'));
  await p.locator(tower('dream-enter')).waitFor();
  await snap('dream', 400);
  await use(tower('dream-enter'));
  const offerings = p.locator('[data-dream-boon]');
  await offerings.first().waitFor();
  const ids = () => offerings.evaluateAll((items) => items.map((item) => item.dataset.dreamBoon));
  const first = await ids();
  check(first.length === 3 && new Set(first).size === 3, 'Three distinct signs');
  await snap('signs', 310);
  await use(tower('dream-reroll'));
  const last = await ids();
  check(last.length === 3 && last.some((id) => !first.includes(id)), 'Changed at least one sign');
  await use(offerings.first());
  await p.locator('[data-dream-view=live] canvas').waitFor();
  await use(named(p, '交给神识'));
  await snap('dream-fight', 1350);
  if (client.phase === 'after') {
    await use(named(p, /^梦签 /));
    await p.locator('.dream-book').waitFor();
    await p.keyboard.press('Escape');
    const battle = p.locator('[data-dream-view=live] canvas');
    await battle.waitFor();
    await p.waitForFunction(() => document.activeElement?.matches('[data-dream-view=live] canvas'));
    check(await battle.evaluate((el) => document.activeElement === el), 'Dream book Escape restored focus to battle');
  }
  await use(named(p, '收招'));
  await use(tower('dream-leave'));
  const after = await state('after optional dream');
  for (const field of ['towerRewardWave', 'towerPeakWave', 'bestTowerWave', 'pills', 'herbs', 'daoEssence', 'spiritStones']) {
    assert.deepEqual(after[field], before[field], 'Dream changed ' + field);
  }
  check(after.towerInk.bouts === before.towerInk.bouts, 'Optional run not counted as an ascent');
}

async function inspectSheet(client, id, scene) {
  const { p, use, snap } = client;
  const sheet = p.locator('dialog[data-sheet="combat:' + id + '"]');
  await sheet.waitFor();
  await snap(scene, 260);
  if (client.touch) await use(sheet.locator('.ink-close')); else await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
}

async function restored(client) {
  const { p, use, snap, check, state } = client;
  const before = await state('before reload');
  await p.reload();
  await p.locator('.hub-mountain').waitFor();
  const reloaded = await state('after reload');
  passiveDew(client, before, reloaded, 0);
  for (const field of ['bestTowerWave', 'towerPeakWave', 'towerRewardWave', 'towerManualFirstClears', 'pills']) {
    assert.deepEqual(reloaded[field], before[field], 'Changed after refresh: ' + field);
  }
  for (const field of ['form', 'stance', 'auto', 'bouts', 'conquered', 'seen', 'suppression', 'discoveries', 'proofs']) {
    assert.deepEqual(reloaded.towerInk[field], before.towerInk[field], 'Changed tower field: ' + field);
  }
  check(reloaded.towerInk.suppression === 5 && reloaded.towerRewardWave === 10, 'Ward and monument survived refresh');
  await use('button.peak-combat');
  await use(route('suppress'));
  await p.locator('[data-ward-active="5"]').waitFor();
  await snap('restored', 280);
  await use(route('explore'));
  await use('[data-clue=pool]');
  check(!await p.locator('[data-clue-act]:enabled').isVisible(), 'Harvest remains picked after refresh');
  await use('[data-clue-back]');
  await use(route('climb'));
  check(await p.locator(form('blade')).getAttribute('aria-pressed') === 'true' &&
    await p.locator(stance('B')).getAttribute('aria-pressed') === 'true', 'Weapon and stance restored on screen');
  await snap('plan', 160);
  await p.close();
}

// Only wall time is advanced between closed tabs. No localStorage setters,
// game-store calls, mocks of rewards, or virtual time during active combat.
async function offline(client) {
  const { context, key, state, snap, use, check } = client;
  const closed = (await context.storageState()).origins.find((item) => item.origin === client.origin);
  const prior = JSON.parse(closed.localStorage.find((item) => item.name === key).value);
  assert.equal(prior.towerInk.suppression, 5);
  assert.equal(prior.towerAuto.enabled, false);
  await client.open({ date: prior.lastSavedAt + 600_000, reduced: true });
  const { p } = client;
  const briefing = p.locator('dialog[data-sheet="shell:offline"]');
  await briefing.waitFor();
  const next = await state('offline +600 s via Chromium calendar');
  const herbs = (data) => data.herbs.corrosive_vine || 0;
  check(herbs(next) === herbs(prior) + 2, 'Two five-minute deliveries while closed');
  check(next.spiritStones >= prior.spiritStones + 14 && next.bestTowerWave === 10, 'Ward paid at least 14 stones; no unattended ascent');
  // Offline is not the foreground rate: 蓄势破境 converts overflow at
  // ×1.30, and 镇妖威压 applies to effective time (towerProgress.ts).
  // The fixed first life has exceeded its qi cap and chosen no other upgrades.
  assert.equal(prior.retreatIntent, 'breakthrough');
  assert.equal(prior.towerPeakWave, 10);
  const natural = 600 / 1200 * 1.30 * (1 + .0018 * (10 / (1 + 10 / 180)));
  const passive = next.timeDew - prior.timeDew;
  client.action('闭关凝露', { natural, passive });
  check(Math.abs(passive - natural) < 1e-7, 'Offline dew matches exactly pressure and retreat intent only');
  check(next.towerRewardWave === prior.towerRewardWave, 'No second milestone on return');
  client.action('闭关十分钟（仅模拟离开期间的墙钟）', {
    seconds: (next.lastSavedAt - prior.lastSavedAt) / 1000,
    stones: next.spiritStones - prior.spiritStones, vine: herbs(next) - herbs(prior),
    carry: [prior.towerInk.suppressionSeconds, next.towerInk.suppressionSeconds],
  });
  await snap('offline', 260);
  if (await briefing.locator('.return-ledger-toggle').isVisible()) {
    await use(briefing.locator('.return-ledger-toggle'));
    const list = briefing.locator('#return-ledger-rows');
    await list.waitFor();
    await list.scrollIntoViewIfNeeded();
    await snap('income', 180);
  }
  await use(briefing.locator('.ink-close'));
  await briefing.waitFor({ state: 'hidden' });
  await p.reload();
  await p.locator('.hub-mountain').waitFor();
  const again = await state('offline same calendar instant');
  check(herbs(again) === herbs(next) && again.spiritStones === next.spiritStones, 'Reload did not pay the same patrol twice');
}

export async function journey(client) {
  const { p, use, check, snap } = client;
  client.initial = await client.read();
  await freshStart(client);
  await use(tower('prepare'));
  await inspectSheet(client, 'prepare', 'prepare');
  await use(tower('atlas'));
  await p.locator('[data-tower-domain]').first().waitFor();
  check(await p.locator('[data-tower-domain]').count() === 14, 'Fourteen domains available to inspect');
  await use('[data-tower-domain="14"]');
  check(await p.locator('[data-post]').count() === 0, 'Looking at the final domain cannot skip unopened floors');
  await snap('summit', 190);
  await use('[data-tower-domain="1"]');
  await inspectSheet(client, 'atlas', 'atlas');
  for (const [i, weapon, pattern] of [[1, 'sword', 'B'], [2, 'blade', 'B'], [3, 'thunder', 'A'], [4, 'gu', 'B']]) {
    await setStyle(client, weapon, pattern);
    await gateControl(client, true);
    await fight(client, i);
    if (i === 1) {
      await p.waitForFunction(() => +document.querySelector('[data-ink-duel]')?.dataset.tick > 70);
      await snap('battle');
      await use(ink('pause'));
      await snap('pause', 100);
      const paused = await live(p);
      await p.waitForTimeout(310);
      check((await live(p)).tick === paused.tick, 'Paused combat did not advance');
      await use(ink('resume'));
      await setPilot(client, 'manual');
      await setPilot(client, 'auto');
    }
    await result(client, i);
    await use(tower('lobby'));
    if (i === 1) {
      // Turn off the separate "advance while away" plan. This keeps a fixed
      // enemy available while we examine the art; the ward still earns.
      const progress = p.locator(tower('progress'));
      if (await progress.getAttribute('aria-pressed') === 'true') await use(progress);
      check(!(await client.read()).towerAuto.enabled, 'Detached ascent disabled during this comparison');
    }
  }
  await manual(client);
  await pilgrimage(client);
  await pond(client);
  await dream(client);
  await restored(client);
  await offline(client);
}

async function importRole(client, specimen, payload = JSON.stringify(specimen)) {
  const { p, use, state, check } = client;
  await use('button[aria-label="存档与设置"]');
  const box = p.locator('#save-import');
  await box.fill(payload);
  await use(named(p, '导入并替换当前进度'));
  await box.waitFor({ state: 'hidden' });
  const migrated = await state('import v' + specimen.schemaVersion);
  check(migrated.schemaVersion === 21 && migrated.towerInk.stance === 'A' &&
    !migrated.towerInk.discoveries.length && migrated.towerInk.suppression === null, 'Safe tower defaults v' + specimen.schemaVersion);
  for (const field of ['spiritStones', 'bestTowerWave', 'towerPeakWave', 'towerRewardWave', 'pills']) {
    assert.deepEqual(migrated[field], specimen[field], 'Import changed ' + field);
  }
  return migrated;
}

// Additional synthetic roles arrive only through the public import dialog,
// after the complete fresh-save run. v19 was serialized by the historical
// engine; v20/21 are explicitly constructed old-shaped testers, not user data.
export async function exerciseImports(client) {
  const { p, use, check } = client;
  const v19 = JSON.parse(await readFile(new URL('./fixtures/v19.json', import.meta.url), 'utf8'));
  await p.clock.setFixedTime(new Date(v19.lastSavedAt));
  const nineteen = await importRole(client, v19);
  check(nineteen.qi === 357 && nineteen.spirit === 74 && nineteen.pills.qi_gathering_pill === 2,
    'Historical role retained cultivation, spirit and medicine');
  await use('button.peak-combat');
  await use(tower('milestones'));
  await inspectSheet(client, 'milestones', 'legacy');
  await use('.scene-back-btn');

  const legacy = { ...client.initial, lastSavedAt: v19.lastSavedAt, soundEnabled: false,
    towerAuto: { ...client.initial.towerAuto, enabled: false } };
  delete legacy.towerInk;
  const v20 = { ...legacy, schemaVersion: 20, spiritStones: 2048, bestTowerWave: 5, towerPeakWave: 5 };
  for (const key of ['crossRealmRecords', 'swordGrimoire', 'equippedGrimoire', 'tamedSwordSpirits',
    'boundSwordSpirits', 'swordBreakerStance', 'swordTrials', 'legacyV20Privileges']) delete v20[key];
  await importRole(client, v20);
  // Never time a live battle in the context that used a fixed calendar.
  await client.freshContext({ reduced: true });
  await medicine(client, legacy);
}

async function medicine(client, legacy) {
  const { p, use, check, state, snap } = client;
  const medicated = {
    ...legacy, lastSavedAt: Date.now(), schemaVersion: 21, realmIndex: 4, spiritStones: 2100,
    bestTowerWave: 49, towerPeakWave: 49, towerRewardWave: 40,
    unlockedSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena'],
    daoTiers: { alchemy_sage: 2 }, everDaoTiers: { alchemy_sage: 2 },
    pills: { battle_focus: 2, battle_fury: 2 }, battlePillSlots: [null, null],
    alchemy: { ...legacy.alchemy, autoCraft: false },
  };
  await importRole(client, medicated);
  check(await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), 'Reduced motion preferred');
  await use('button.peak-combat');
  await use(tower('prepare'));
  await use(named(p, '战备丹'));
  await use('[data-dose="0"]');
  await use(named(p, '凝神天元丹'));
  await use('[data-dose="1"]');
  await use(named(p, '燃血狂暴丹'));
  await inspectSheet(client, 'prepare', 'medicine');
  const pre = await state('before first frame');
  assert.deepEqual(pre.battlePillSlots, ['battle_focus', 'battle_fury'], 'Both medicines equipped in preparation');
  assert.deepEqual(pre.pills, medicated.pills, 'Opening preparation consumed pills');
  await gateControl(client, false);
  await fight(client, 50);
  await p.waitForFunction(() => +document.querySelector('[data-ink-duel]')?.dataset.tick >= 8);
  const debit = await state('after first frame');
  check(debit.pills.battle_focus === 1 && debit.pills.battle_fury === 1, 'Two battle medicines spent exactly once');
  await sampleCadence(client, 50, 1550);
  await waitForWarning(p);
  await snap('reduced');
  await use(ink('pause'));
  await p.reload();
  await p.locator('.hub-mountain').waitFor();
  const reset = await state('refresh during battle');
  assert.deepEqual(reset.pills, debit.pills, 'Reload duplicated or refunded battle medicines');
  check(reset.bestTowerWave === 49 && reset.towerRewardWave === 40, 'Interrupted run awarded no floor or treasure');
}
