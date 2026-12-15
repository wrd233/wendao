import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkRecording } from '../rebuild-arena/audit-replay.mjs';
import { checkPeak, measure } from '../rebuild-arena/measure.mjs';
import { inspect, sameFrame, sha } from './ledger.mjs';

// Copy a small readback to a detached surface. Only reading counters and
// checking the presence of a <canvas> would also pass on a blank black stage.
async function picture(root) {
  const image = await root.locator('canvas[data-action=field]').evaluate(canvas => {
    const box = canvas.getBoundingClientRect();
    const copy = new OffscreenCanvas(128, 77);
    const context = copy.getContext('2d');
    context.drawImage(canvas, 0, 0, copy.width, copy.height);
    const pixels = new Uint32Array(context.getImageData(0, 0, copy.width, copy.height).data.buffer);
    let hash = 2166136261;
    for (const n of pixels) hash = Math.imul(hash ^ n, 16777619);
    return {
      size: [canvas.width, canvas.height], css: [box.width, box.height], dpr: devicePixelRatio,
      colors: new Set(pixels).size, checksum: (hash >>> 0).toString(16),
      title: canvas.getAttribute('aria-label'),
    };
  });
  assert(image.colors > 100 && image.css[0] > 0 && image.css[1] > 0, '画布空白或不可见');
  assert.equal(image.size[0], Math.round(image.css[0] * image.dpr));
  assert.equal(image.size[1], Math.round(image.size[0] * .6));
  return image;
}

function controls(p) {
  const root = p.page.locator('[data-arena]');
  const control = id => root.locator('[data-action="' + id + '"]');
  const hit = id => p.hit('arena:' + id, control(id));
  const tick = t => p.page.waitForFunction(n => document.querySelector('[data-arena]').telemetry().tick >= n, t);
  const wait = state => p.page.locator('[data-arena][data-state="' + state + '"]').waitFor({ timeout: 150000 });
  const mode = mode => p.page.locator('[data-arena][data-mode="' + mode + '"]').waitFor();
  return { root, control, hit, tick, wait, mode };
}

// All actions below are native pointer, keyboard or touch input. The replay
// is the public download, not a state object lifted from a React instance.
async function exportTape(p, ui, label, engine) {
  const file = p.log.name + '-' + label + '.json';
  const path = join(p.dir, file);
  const [download] = await Promise.all([p.page.waitForEvent('download'), ui.hit('export')]);
  await download.saveAs(path);
  const bytes = await readFile(path);
  const packet = JSON.parse(bytes.toString());
  const verified = checkRecording(engine, packet);
  assert(verified.hits > 0 && verified.status !== 'running');
  const meters = await ui.root.locator('meter').evaluateAll(nodes => nodes.map(m => m.value));
  const enemyHp = packet.result.enemies.reduce((sum, e) => sum + Math.round(e.hp * 10000), 0) / 10000;
  assert.deepEqual(meters, [verified.hp, enemyHp], '画面气血与无头终局不符');
  await ui.hit('log');
  const dialog = ui.root.getByRole('dialog', { name: '逐击战报' });
  await dialog.waitFor();
  const shown = await dialog.locator('li span').allTextContents();
  assert.deepEqual(shown, packet.result.log.map(row => row.description), '画面逐击战报与文件不符');
  await p.page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  return { packet, summary: { file, sha256: sha(bytes), config: packet.replay.config,
    inputsByTick: packet.replay.inputs, visibleHits: shown.length, ...verified } };
}

async function steering(p, ui) {
  const { page, log } = p;
  if (log.touch) {
    const box = await ui.control('stick').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const client = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    try {
      await touch('touchStart', [{ x, y }]);
      await touch('touchMove', [{ x: x + 17, y }]);
      await page.waitForTimeout(75);
      await touch('touchEnd', []);
    } finally {
      await client.detach();
    }
    log.actions.push({ id: 'arena:stick', x, y, dx: 17 });
  } else {
    await page.keyboard.down('d');
    await page.waitForTimeout(75);
    await page.keyboard.up('d');
    log.actions.push({ id: 'arena:D' });
  }
}

async function liveTrace(p, ui) {
  const { drawMs, intervalMs, frameCount, peak, tick, dpr } = await ui.root.evaluate(node => node.telemetry());
  assert(frameCount > 1 && intervalMs.length && drawMs.length === frameCount);
  checkPeak(peak, p.log.width <= 390, p.log.reduced);
  const p95 = data => +data.slice().sort((a, b) => a - b)[Math.ceil(data.length * .95) - 1].toFixed(3);
  const span = intervalMs.reduce((a, b) => a + b, 0);
  return {
    tick, dpr, peak, frameCount, drawP95Ms: p95(drawMs), intervalP95Ms: p95(intervalMs),
    submittedFps: +(intervalMs.length * 1000 / span).toFixed(2),
  };
}

const fights = {
  tower: { floor: 5, name: '玄鳞妖蟒', title: '锁妖塔实战', rewards: { 旧鳞: 1, 寻宝令: 1 } },
  frost: { floor: 50, name: '玄冥妖尊', title: '寒潭实战', rewards: { 寻宝令: 1, 寒髓: 3, 寒潭见闻图: 1 } },
};

async function checkPost(p, before, purpose, packet) {
  const { floor, title, rewards } = fights[purpose];
  const current = await inspect(p.page, undefined, ({ domain, receipts, claims }) => {
    const arena = JSON.parse(domain.arena);
    const { last } = arena;
    const { command, result } = receipts.at(-1);
    assert.equal(command.operation, last.id);
    const action = JSON.parse(command.input.action);
    assert.equal(action.kind, 'arena');
    assert.equal(action.challenge.seen, before.version);
    assert.equal(action.challenge.id, command.operation);
    assert.equal(action.challenge.actor, domain.actor);
    assert.match(action.challenge.realm, /筑基/);
    assert.deepEqual(action.challenge.config, packet.replay.config);
    assert.notEqual(packet.replay.config.attack, 1200, '实战沿用了公架演示值');
    assert.notEqual(packet.replay.config.attack, purpose === 'tower' ? 146 : 480, '实战误用敌方层压');
    assert.deepEqual(JSON.parse(action.packet), packet, 'G05 指令录像与真实浏览器下载不同');
    assert.deepEqual(last.packet, packet, 'G05 回执与无头验算结果不同');
    assert.deepEqual([last.purpose, last.status, last.floor, last.tick, last.hits, last.hp],
      [purpose, 'win', floor, packet.result.tick, packet.result.log.length, packet.result.hp]);
    assert(last.verified && last.first);
    assert.equal(claims['G20:first:' + floor], last.id);
    assert.equal(result.status, 'accepted');
    assert(result.changes.length > 0, '应有首赏实物');
    const fact = result.facts.at(-1);
    assert.equal(fact.source, last.id);
    assert.equal(fact.action, title);
    const journal = JSON.parse(domain.voyage).entries.filter(e => e.id === last.id);
    assert.equal(journal.length, 1);
    assert.equal(journal[0].status, 'actual');
    assert(journal[0].accounts.some(line => line.evidence === fact.event && line.title === title));
    assert.equal(arena.cleared, floor);
    assert.equal(arena.merit, before.frontier.merit + 1);
    assert.equal(arena.merit, purpose === 'tower' ? 1 : 2);
    if (purpose === 'frost') assert.equal(claims['G20:first:5'], p.log.arena.tower.operation);
    assert.deepEqual(Object.fromEntries(last.drops.map(d => [d.name, d.quantity])), rewards);
  });
  assert.equal(current.previous, before.pointer);
  assert.equal(current.receipts, before.receipts + 1);
  assert.equal(current.frames, before.frames + 1);
  assert.equal(current.frontier.cleared, floor);
  for (const [name, count] of Object.entries(rewards)) {
    assert.equal(Number(current.stock[name] ?? 0) - Number(before.stock[name] ?? 0), count, name + ' 未实收到本人账上');
  }
  return current;
}

async function receipt(p, saved, packet) {
  const panel = p.page.locator('[data-qa=arena-receipt]');
  await panel.waitFor();
  const r = await panel.evaluate(el => ({ ...el.dataset }));
  assert.deepEqual([r.status, r.floor, r.verified, r.merit], ['win', String(saved.frontier.cleared), 'true',
    String(saved.frontier.merit)]);
  await p.expect({ arenaId: saved.operation, arenaStatus: 'win', cleared: saved.frontier.cleared, merit: saved.frontier.merit });
  if (!await panel.evaluate(node => node.open)) await p.hit('arena:details', panel.locator('summary'));
  const note = await panel.locator('p').innerText();
  const victory = Object.values(fights).find(fight => fight.floor === Number(r.floor));
  assert(note.includes(victory.name) && note.includes('首通') && note.includes('功德 +1'));
  for (const [name, quantity] of Object.entries(victory.rewards)) {
    assert(note.includes(name + '×' + quantity), '画面未显示实得 ' + name);
  }
  const hits = await panel.locator('ol > li').allTextContents();
  assert.deepEqual(hits, packet.result.log.map(h => h.tick + ' 刻 · ' + h.description));
  const [copy] = await Promise.all([p.page.waitForEvent('download'), p.hit('arena-save-record')]);
  assert.deepEqual(JSON.parse(await readFile(await copy.path(), 'utf8')), packet, '实战文件不能原样取回');
  return r;
}

async function real(p, before, purpose, engine, go) {
  const { floor, name, rewards } = fights[purpose];
  const ui = controls(p);
  const writes = await p.writes();
  assert.equal(before.frontier.cleared, floor - 1);
  await p.hit(purpose + '-enter');
  await ui.root.waitFor();
  await ui.wait('paused');
  const setup = await ui.root.evaluate(el => ({ ...el.dataset }));
  assert.deepEqual([setup.battle, setup.encounter, setup.floor, setup.form, setup.stance],
    ['real', purpose, String(floor), '斩岳', '乙']);
  assert.equal(await ui.control('floor').count(), 0, '实战可擅改层数');
  assert.equal(await ui.control('form').count(), 0, '实战可擅改兵形');
  const initial = await picture(ui.root);
  assert(initial.title.includes(name), initial.title);
  sameFrame(before, await p.check(purpose + '-ready'));
  assert.equal(await p.writes(), writes);
  // Enter manual mode before starting, so the first Q is not an automatic
  // skill on cooldown. The in-play handoff must preserve this exact input.
  await ui.hit('mode');
  await ui.mode('manual');
  await ui.hit('play');
  if (p.log.touch) await ui.hit('q');
  else {
    await p.page.keyboard.press('q');
    p.log.actions.push({ id: 'arena:Q' });
  }
  await steering(p, ui);
  await ui.hit('mode');
  await ui.mode('auto');
  await ui.tick(purpose === 'tower' ? 58 : 235);
  const live = await picture(ui.root);
  assert.notEqual(initial.checksum, live.checksum);
  assert.equal(await ui.root.getAttribute('data-state'), 'playing');
  await p.shot(purpose + '-live');
  await ui.wait('ended');
  const trace = await liveTrace(p, ui);
  assert.equal(await ui.root.getAttribute('data-status'), 'win');
  await p.expect({ version: Number(before.version) + 1, busy: false });
  const accepted = ui.root.locator('[data-value=arena-receipt]');
  await accepted.waitFor();
  assert.match(await accepted.innerText(), /已入账/);
  const { packet, summary } = await exportTape(p, ui, purpose, engine);
  const { inputs, config } = packet.replay;
  assert.deepEqual([config.floor, config.form, config.stance], [floor, '斩岳', '乙']);
  assert.equal(trace.tick, packet.result.tick);
  assert.deepEqual(inputs.filter(e => e.input.type === 'mode').map(e => e.input.mode), ['manual', 'auto']);
  assert(inputs.some(e => e.input.type === 'move' && e.input.x > 0));
  assert(inputs.some(e => e.input.type === 'q') && packet.result.log.some(h => h.q && h.damage > 0));
  const saved = await checkPost(p, before, purpose, packet);
  sameFrame(saved, await p.check(purpose + '-terminal', true));
  // Replay a finished, already paid tape in the stage. A replacement frame
  // with identical assets would still be a bug (and a new receipt).
  if (purpose === 'tower') {
    const count = await p.writes();
    await ui.hit('replay');
    await ui.wait('replay');
    await ui.wait('ended');
    assert.deepEqual((await exportTape(p, ui, 'tower-repeat', engine)).packet, packet);
    sameFrame(saved, await p.frame('replay-no-claim'));
    assert.equal(await p.writes(), count, '已签战报在回放时又发起写入');
  }
  await ui.hit('exit');
  await ui.root.waitFor({ state: 'detached' });
  const shown = await receipt(p, saved, packet);
  assert.deepEqual([Number(shown.tick), Number(shown.hits)], [summary.tick, summary.hits]);
  sameFrame(saved, await p.check(purpose + '-posted', true));
  await p.recover(saved, purpose + '-reload');
  await go(p, purpose === 'tower' ? 'tower' : 'fight');
  assert.deepEqual(await receipt(p, saved, packet), shown);
  sameFrame(saved, await checkPost(p, before, purpose, packet));
  sameFrame(saved, await p.check(purpose + '-restored', true));
  p.log.arena[purpose] = { name, floor, initial, live, trace, summary, rewards, operation: saved.operation,
    previous: before.pointer, pointer: saved.pointer, checksum: saved.checksum, merit: saved.frontier.merit,
    receipt: shown, history: 'actual', restored: true, paidOnce: true, replayedInStage: purpose === 'tower' };
  return saved;
}

async function trial(p, before, engine) {
  const ui = controls(p);
  const start = await p.writes();
  await p.hit('atlas-trial');
  await ui.root.waitFor();
  const setup = await ui.root.evaluate(el => ({ ...el.dataset, text: el.innerText }));
  assert.equal(setup.battle, 'trial');
  assert.equal(setup.floor, '1000');
  assert.match(setup.text, /仿影试锋\s*·\s*不计真赏/);
  assert.equal(await ui.control('domain').locator('option').count(), 14);
  assert.equal(await ui.control('form').locator('option').count(), 5);
  assert.equal(await ui.control('stance').locator('option').count(), 2);
  await ui.control('form').selectOption('周天');
  await ui.control('stance').selectOption('乙');
  sameFrame(before, await p.check('trial-ready', true));
  if (['desktop', 'phone'].includes(p.log.name)) {
    await ui.hit('play');
    await ui.tick(40);
    const sample = { settings: { viewport: { width: p.log.width } } };
    await measure(p.page, sample, p.dir);
    await p.shot('trial-live');
    await ui.wait('ended');
    const trace = await liveTrace(p, ui);
    const { packet, summary } = await exportTape(p, ui, 'trial', engine);
    assert.deepEqual([packet.replay.config.floor, packet.replay.config.form, packet.replay.config.stance],
      [1000, '周天', '乙']);
    sameFrame(before, await p.check('trial-complete', true));
    p.log.arena.trial = { trace, summary, benchmark: sample.benchmark };
  } else {
    await ui.hit('play');
    await ui.tick(96);
    await ui.hit('play');
    await ui.wait('paused');
    await p.shot('trial-paused');
    p.log.arena.trial = { partial: true };
  }
  await ui.hit('exit');
  await ui.root.waitFor({ state: 'detached' });
  const after = await p.frame('trial-isolated');
  sameFrame(before, after);
  assert.deepEqual([after.frontier, after.stock, after.receipts, after.frames, after.assetsHash, after.historyHash],
    [before.frontier, before.stock, before.receipts, before.frames, before.assetsHash, before.historyHash]);
  const writes = await p.writes() - start;
  assert.equal(writes, 0);
  Object.assign(p.log.arena.trial, { writes, pointer: after.pointer, checksum: after.checksum,
    receipts: after.receipts, stones: after.reading.stones, frontier: after.frontier });
}

async function atlas(p, content) {
  const domains = p.page.locator('[data-action^=atlas-domain-]');
  assert.equal(await domains.count(), 14);
  const before = await p.writes();
  const seen = [];
  const beats = async (floor, start) => {
    const list = p.page.locator('[data-qa=atlas-forecast] li');
    const shown = (await list.allTextContents()).map(t => t.trim().replace(/^\+\d+\s*/, ''));
    const expected = Array.from({ length: 6 }, (_, i) => content.towerForecast(floor, (start + i + 1) * 12).now);
    assert.deepEqual(shown, expected);
    return shown;
  };
  const summary = p.page.locator('[data-qa=tower-atlas] summary').filter({ hasText: '此域独战' });
  await p.hit('atlas:leaders', summary);
  let leaders = 0;
  for (const { id, start, end, boss } of content.TOWER_DOMAINS) {
    await p.hit('atlas-domain-' + id);
    assert.equal(Number(await p.page.locator('[data-qa=atlas-floor]').inputValue()), end);
    const site = await p.page.locator('[data-qa=atlas-site]').innerText();
    assert(site.includes(boss));
    const rows = p.page.locator('[data-action^=atlas-foe-]');
    const roster = await rows.evaluateAll(nodes => nodes.map(n => Number(n.dataset.action.split('-').at(-1))));
    const expected = Array.from({ length: end - start + 1 }, (_, i) => start + i).filter(n => n % 5 === 0);
    assert.deepEqual(roster, expected);
    leaders += roster.length;
    seen.push({ id, end, boss, leaders: roster.length, next: await beats(end, 0) });
    await p.check('atlas-roster-' + id);
  }
  assert.equal(leaders, 200);
  await p.hit('atlas-foe-875');
  assert.match(await p.page.locator('[data-qa=atlas-site]').innerText(), /峰影/);
  await p.hit('atlas-foe-1000');
  await p.hit('atlas:close-leaders', summary);
  await p.hit('atlas-cycle');
  const next = await beats(1000, 6);
  await p.hit('atlas-origin');
  await p.page.locator('[data-qa=atlas-floor]').fill('1001');
  assert(await p.button('atlas-open').isDisabled() && await p.button('atlas-trial').isDisabled());
  await p.page.locator('[data-qa=atlas-floor]').fill('875');
  await p.hit('atlas-open');
  assert.match(await p.page.locator('[data-qa=atlas-site]').innerText(), /峰影/);
  await p.hit('atlas-domain-14');
  assert.equal(await p.writes(), before);
  p.log.arena.atlas = { seen, leaders, next, peak: 875, invalidBlocked: 1001, writes: 0 };
}

export async function arenaWalk(p, { go, committed, domains, gear }) {
  const { engine, content } = domains;
  p.log.arena = {};
  let last = gear;
  await p.hit('tower-登塔');
  await p.check('tower-frontier');
  if (['desktop', 'phone'].includes(p.log.name)) {
    const gate = await committed(p, 'tower-push');
    await real(p, gate, 'tower', engine, go);
    await p.hit('tower-登塔');
    const ice = await committed(p, 'tower-push');
    await go(p, 'fight');
    last = await real(p, ice, 'frost', engine, go);
    await go(p, 'tower');
  }
  await p.hit('tower-镇妖');
  sameFrame(last, await p.check('tower-patrol'));
  await p.hit('tower-探幽');
  sameFrame(last, await p.check('tower-explore'));
  await p.hit('tower-千层图谱');
  await p.button('atlas-domain-14').waitFor();
  await atlas(p, content);
  sameFrame(last, await p.check('atlas', true));
  await trial(p, last, engine);
  return last;
}
